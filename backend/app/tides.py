"""
Sea level in Subic Bay for the next 3 days, from Open-Meteo's Marine API
(free, no API key). High tide matters here because it slows drainage, so
heavy rain at high tide floods low-lying Olongapo faster.

The values are a modelled sea level including tides, at about 8 km
resolution. They are not a PAGASA or NAMRIA tide table and not for
navigation.
"""

from datetime import datetime
from typing import List, Tuple
from zoneinfo import ZoneInfo

import httpx

MARINE_URL = "https://marine-api.open-meteo.com/v1/marine"
MANILA = ZoneInfo("Asia/Manila")
# A water point in Subic Bay off Olongapo: the model has no sea level on land.
SUBIC_BAY = {"lat": 14.80, "lon": 120.25}
FORECAST_DAYS = 3

TidePoint = Tuple[datetime, float]  # (Manila-aware time, metres above mean sea level)


def fetch_sea_level(timeout: float = 4.0) -> List[TidePoint]:
    resp = httpx.get(
        MARINE_URL,
        params={
            "latitude": SUBIC_BAY["lat"],
            "longitude": SUBIC_BAY["lon"],
            "hourly": "sea_level_height_msl",
            "timezone": "Asia/Manila",
            "forecast_days": FORECAST_DAYS,
        },
        timeout=timeout,
    )
    resp.raise_for_status()
    hourly = resp.json()["hourly"]
    return [
        (datetime.fromisoformat(ts).replace(tzinfo=MANILA), float(m))
        for ts, m in zip(hourly["time"], hourly["sea_level_height_msl"])
        if m is not None
    ]


def turning_points(points: List[TidePoint]) -> List[Tuple[datetime, float, str]]:
    """High and low tides: hours higher (or lower) than both neighbours.
    A flat top across two equal hours counts once, at its first hour."""
    extremes = []
    for (_, before), (ts, level), (_, after) in zip(points, points[1:], points[2:]):
        if level > before and level >= after:
            extremes.append((ts, level, "high"))
        elif level < before and level <= after:
            extremes.append((ts, level, "low"))
    return extremes
