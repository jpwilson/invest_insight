import { useRef, useEffect, useState, useCallback } from "react";
import maplibregl from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { HexagonLayer } from "@deck.gl/aggregation-layers";
import { ScatterplotLayer } from "@deck.gl/layers";
import type { AnalysisResponse, BusinessSearchResult } from "../types";

interface MapViewProps {
  analysis: AnalysisResponse | null;
  businesses: BusinessSearchResult | null;
  liveRadius: number;
  center: { lat: number; lng: number } | null;
  zipBoundaries: GeoJSON.FeatureCollection | null;
  selectedZips: Set<string>;
}

const DARK_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

// Dense clusters = red (saturated), sparse = green (opportunity)
const COLOR_RANGE: [number, number, number][] = [
  [16, 185, 129],   // sparse — green (opportunity)
  [52, 211, 153],
  [251, 191, 36],   // medium — amber
  [245, 158, 11],
  [239, 68, 68],    // dense — red (saturated)
  [220, 38, 38],
];

function createCircleGeoJSON(lng: number, lat: number, radiusKm: number, steps = 64) {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const dx = radiusKm * Math.cos(angle);
    const dy = radiusKm * Math.sin(angle);
    const dLat = dy / 111.32;
    const dLng = dx / (111.32 * Math.cos((lat * Math.PI) / 180));
    coords.push([lng + dLng, lat + dLat]);
  }
  return {
    type: "Feature" as const,
    geometry: { type: "Polygon" as const, coordinates: [coords] },
    properties: {},
  };
}

export default function MapView({
  analysis,
  businesses,
  liveRadius,
  center,
  zipBoundaries,
  selectedZips,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DARK_STYLE,
      center: [-98.5, 39.8],
      zoom: 4,
      pitch: 0,
      bearing: 0,
      antialias: true,
      dragRotate: true,
      pitchWithRotate: true,
    });

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true }),
      "bottom-right"
    );

    const overlay = new MapboxOverlay({
      layers: [],
      interleaved: true,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      getTooltip: (info: any) => {
        if (!info.object || info.layer?.id !== "business-dots") return null;
        return {
          html: `<b>${info.object.name || "Unknown"}</b>`,
          style: {
            backgroundColor: "rgba(0,0,0,0.85)",
            color: "#fff",
            fontSize: "12px",
            borderRadius: "6px",
            padding: "6px 10px",
            border: "1px solid rgba(255,255,255,0.15)",
            backdropFilter: "blur(4px)",
          },
        };
      },
    });
    map.addControl(overlay as unknown as maplibregl.IControl);

    map.on("load", () => {
      // Zip code boundary polygons (below everything else)
      map.addSource("zip-boundaries", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "zip-fill",
        type: "fill",
        source: "zip-boundaries",
        paint: {
          "fill-color": [
            "case",
            ["boolean", ["get", "selected"], false],
            "#10B981",
            "rgba(0,0,0,0)",
          ],
          "fill-opacity": 0.15,
        },
      });
      map.addLayer({
        id: "zip-border",
        type: "line",
        source: "zip-boundaries",
        paint: {
          "line-color": [
            "case",
            ["boolean", ["get", "selected"], false],
            "#10B981",
            "rgba(255,255,255,0.08)",
          ],
          "line-width": [
            "case",
            ["boolean", ["get", "selected"], false],
            2,
            0.5,
          ],
          "line-opacity": 0.7,
        },
      });

      // Zip code labels
      map.addSource("zip-labels", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "zip-label-text",
        type: "symbol",
        source: "zip-labels",
        layout: {
          "text-field": ["get", "zip"],
          "text-size": 11,
          "text-font": ["Open Sans Regular", "Arial Unicode MS Regular"],
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "rgba(255,255,255,0.5)",
          "text-halo-color": "rgba(0,0,0,0.8)",
          "text-halo-width": 1,
        },
      });

      // Radius circle (faint guide now that zip boundaries are primary)
      map.addSource("radius-circle", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "radius-fill",
        type: "fill",
        source: "radius-circle",
        paint: { "fill-color": "#10B981", "fill-opacity": 0.03 },
      });
      map.addLayer({
        id: "radius-border",
        type: "line",
        source: "radius-circle",
        paint: {
          "line-color": "#10B981",
          "line-width": 1.5,
          "line-opacity": 0.25,
          "line-dasharray": [4, 3],
        },
      });

      mapRef.current = map;
      overlayRef.current = overlay;
      setMapReady(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  // Update zip boundary polygons
  useEffect(() => {
    if (!mapRef.current || !mapReady) return;
    const map = mapRef.current;

    const boundarySource = map.getSource("zip-boundaries") as maplibregl.GeoJSONSource | undefined;
    const labelSource = map.getSource("zip-labels") as maplibregl.GeoJSONSource | undefined;

    if (boundarySource && zipBoundaries) {
      // Enrich features with selected state
      const enriched: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: zipBoundaries.features.map((f) => ({
          ...f,
          properties: {
            ...f.properties,
            selected: selectedZips.has(f.properties?.zip || ""),
          },
        })),
      };
      boundarySource.setData(enriched);

      // Generate label points at centroids
      if (labelSource) {
        const labelFeatures: GeoJSON.Feature[] = zipBoundaries.features
          .filter((f) => selectedZips.has(f.properties?.zip || ""))
          .map((f) => {
            // Approximate centroid from first coordinate ring
            const coords = f.geometry.type === "Polygon"
              ? f.geometry.coordinates[0]
              : f.geometry.type === "MultiPolygon"
                ? f.geometry.coordinates[0][0]
                : [];
            if (coords.length === 0) return null;
            const sumLng = coords.reduce((s: number, c: number[]) => s + c[0], 0);
            const sumLat = coords.reduce((s: number, c: number[]) => s + c[1], 0);
            return {
              type: "Feature" as const,
              geometry: {
                type: "Point" as const,
                coordinates: [sumLng / coords.length, sumLat / coords.length],
              },
              properties: { zip: f.properties?.zip || "" },
            };
          })
          .filter(Boolean) as GeoJSON.Feature[];
        labelSource.setData({ type: "FeatureCollection", features: labelFeatures });
      }
    } else if (boundarySource) {
      boundarySource.setData({ type: "FeatureCollection", features: [] });
    }
  }, [zipBoundaries, selectedZips, mapReady]);

  // Live radius circle update
  useEffect(() => {
    if (!mapRef.current || !mapReady || !center) return;
    const source = mapRef.current.getSource("radius-circle") as maplibregl.GeoJSONSource | undefined;
    if (source) {
      const circle = createCircleGeoJSON(center.lng, center.lat, liveRadius);
      source.setData({ type: "FeatureCollection", features: [circle] } as GeoJSON.FeatureCollection);
    }
  }, [liveRadius, center, mapReady]);

  // Update deck.gl layers when business data changes
  const updateLayers = useCallback(() => {
    if (!overlayRef.current || !mapReady) return;

    const layers: (HexagonLayer | ScatterplotLayer)[] = [];

    if (businesses && businesses.businesses.length > 0) {
      const points = businesses.businesses
        .filter((b) => b.lat && b.lng)
        .map((b) => ({
          position: [b.lng, b.lat],
          name: b.name || "Unknown",
        }));

      if (points.length > 0) {
        // Flat heat map hexagons — green (sparse) to red (dense)
        layers.push(
          new HexagonLayer({
            id: "hex-layer",
            data: points,
            getPosition: (d: { position: number[] }) => d.position as [number, number],
            radius: 200,
            extruded: false,
            colorRange: COLOR_RANGE,
            coverage: 0.85,
            opacity: 0.4,
            pickable: false,
          })
        );

        // Individual business dots
        layers.push(
          new ScatterplotLayer({
            id: "business-dots",
            data: points,
            getPosition: (d: { position: number[] }) => d.position as [number, number],
            getRadius: 30,
            getFillColor: [255, 255, 255, 220],
            getLineColor: [0, 0, 0, 120],
            lineWidthMinPixels: 1,
            stroked: true,
            radiusMinPixels: 3,
            radiusMaxPixels: 7,
            opacity: 0.9,
            pickable: true,
          })
        );
      }
    }

    overlayRef.current.setProps({ layers });
  }, [businesses, mapReady]);

  useEffect(() => {
    updateLayers();
  }, [updateLayers]);

  // Fly to location when analysis arrives
  useEffect(() => {
    if (!mapRef.current || !analysis) return;
    const map = mapRef.current;

    map.flyTo({
      center: [analysis.longitude, analysis.latitude],
      zoom: 12,
      pitch: 0,
      bearing: 0,
      duration: 2000,
    });

    if (markerRef.current) markerRef.current.remove();
    markerRef.current = new maplibregl.Marker({ color: "#10B981" })
      .setLngLat([analysis.longitude, analysis.latitude])
      .addTo(map);
  }, [analysis]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute bottom-2 left-2 text-gray-500 text-xs pointer-events-none">
        <p>Ctrl + drag to tilt | Right-click + drag to rotate</p>
      </div>
    </div>
  );
}
