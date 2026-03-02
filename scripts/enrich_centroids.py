"""One-time script: download Census Gazetteer centroids and merge into zip_demographics.json.

Downloads the 2020 ZCTA Gazetteer file from the Census Bureau, extracts lat/lng
centroids for each zip code, and adds them to the existing demographics cache.

Usage:
    python scripts/enrich_centroids.py
"""

import csv
import io
import json
import os
import sys
import zipfile
from urllib.request import urlopen

GAZETTEER_URL = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/2020_Gaz_zcta_national.zip"
DEMOGRAPHICS_PATH = os.path.join(os.path.dirname(__file__), "..", "app", "data", "zip_demographics.json")


def main():
    print(f"Downloading Census Gazetteer from {GAZETTEER_URL}...")
    resp = urlopen(GAZETTEER_URL)
    data = resp.read()
    print(f"Downloaded {len(data) / 1024:.0f} KB")

    # Extract the text file from the zip
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        names = zf.namelist()
        txt_name = [n for n in names if n.endswith(".txt")][0]
        print(f"Extracting {txt_name}...")
        content = zf.read(txt_name).decode("utf-8")

    # Parse tab-delimited gazetteer
    # Columns: GEOID, ALAND, AWATER, ALAND_SQMI, AWATER_SQMI, INTPTLAT, INTPTLONG
    # Note: headers have trailing whitespace — strip all keys
    centroids = {}
    reader = csv.DictReader(io.StringIO(content), delimiter="\t")
    for row in reader:
        cleaned = {k.strip(): v.strip() for k, v in row.items() if k}
        geoid = cleaned.get("GEOID", "")
        lat_str = cleaned.get("INTPTLAT", "")
        lng_str = cleaned.get("INTPTLONG", "")
        if geoid and lat_str and lng_str:
            try:
                centroids[geoid] = {
                    "lat": round(float(lat_str), 6),
                    "lng": round(float(lng_str), 6),
                }
            except ValueError:
                continue

    print(f"Parsed {len(centroids)} ZCTA centroids from Gazetteer")

    # Load existing demographics
    with open(DEMOGRAPHICS_PATH) as f:
        demographics = json.load(f)

    print(f"Existing demographics: {len(demographics)} zip codes")

    # Merge centroids
    matched = 0
    for zip_code, demo in demographics.items():
        if zip_code in centroids:
            demo["lat"] = centroids[zip_code]["lat"]
            demo["lng"] = centroids[zip_code]["lng"]
            matched += 1

    # Also add zips that are in Gazetteer but not in demographics (centroid-only)
    added = 0
    for zip_code, coords in centroids.items():
        if zip_code not in demographics:
            demographics[zip_code] = {
                "population": None,
                "median_income": None,
                "median_age": None,
                "lat": coords["lat"],
                "lng": coords["lng"],
            }
            added += 1

    print(f"Matched centroids for {matched} existing zip codes")
    print(f"Added {added} new zip codes (centroid-only, no demographics)")

    # Write back
    with open(DEMOGRAPHICS_PATH, "w") as f:
        json.dump(demographics, f, separators=(",", ":"))

    file_size = os.path.getsize(DEMOGRAPHICS_PATH) / 1024 / 1024
    print(f"Written {len(demographics)} zip codes to {DEMOGRAPHICS_PATH} ({file_size:.1f} MB)")


if __name__ == "__main__":
    main()
