"""
Writes "Open-Meteo Daily Data 2026.csv": daily weather for Olongapo City for
2026, in the same columns and units as "Cubi Point Daily Data.csv", so the
2026 suspension days (scraped from the mayor's Facebook page) can be used for
training.

Why Open-Meteo: there is no PAGASA station data for 2026 in this project yet.
Open-Meteo's historical archive is modelled (reanalysis) data, not station
readings, and it underestimates heavy rain at this location: over 2023-2024
its wettest day is 112.7 mm against 282.7 mm at Cubi Point, and daily
rainfall correlates only r = 0.64 with the station. Treat 2026 rows as a
different, weaker source; suspension_model.py tags them with SOURCE.

The date range is fixed so the CSV is reproducible. It starts a week before
2026 so the first days' 3- and 7-day rain sums aren't cut short.

Run: .venv/bin/python fetch_open_meteo_2026.py
"""

import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

import pandas as pd

OLONGAPO = (14.8292, 120.2828)  # same point as app/weather_openweather.py
START, END = "2025-12-25", "2026-11-20"
OUT_CSV = Path(__file__).resolve().parent / "Open-Meteo Daily Data 2026.csv"

# Open-Meteo daily variable -> Cubi Point column. Wind is requested in m/s,
# the unit of the station's WIND_SPEED column.
VARIABLES = {
    "precipitation_sum": "RAINFALL",
    "temperature_2m_max": "TMAX",
    "temperature_2m_min": "TMIN",
    "relative_humidity_2m_mean": "RH",
    "wind_speed_10m_mean": "WIND_SPEED",
}


def fetch() -> pd.DataFrame:
    query = urlencode({
        "latitude": OLONGAPO[0],
        "longitude": OLONGAPO[1],
        "start_date": START,
        "end_date": END,
        "daily": ",".join(VARIABLES),
        "wind_speed_unit": "ms",
        "timezone": "Asia/Manila",
    })
    with urlopen(f"https://archive-api.open-meteo.com/v1/archive?{query}", timeout=30) as resp:
        daily = json.load(resp)["daily"]

    df = pd.DataFrame(daily).rename(columns=VARIABLES)
    if df[list(VARIABLES.values())].isna().any().any():
        raise ValueError("Open-Meteo returned missing values; pick an earlier END date")

    dates = pd.to_datetime(df.pop("time"))
    df.insert(0, "YEAR", dates.dt.year)
    df.insert(1, "MONTH", dates.dt.month)
    df.insert(2, "DAY", dates.dt.day)
    return df.round(1)


if __name__ == "__main__":
    data = fetch()
    data.to_csv(OUT_CSV, index=False)
    print(f"Wrote {len(data)} days ({START} to {END}) to {OUT_CSV.name}")
