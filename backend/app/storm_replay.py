"""Demo forecast: replays the real recorded weather around a past suspension
day as if it were the upcoming forecast, so the forecast strip can be shown
doing its job in the dry season (or with no network at a venue).

"Now" is 6 PM the evening before the suspension day -- when an LGU usually
decides on the next day's classes -- so the dashboard's 24-hour outlook
covers the suspension day itself. The station data is daily, so each day's
rain is spread evenly over its eight 3-hour steps and temperature follows a
simple day/night curve between the day's min and max. The model is the live
model, which was trained on these days -- this is a demonstration of the
pipeline, not a held-out test (the simulator's replay covers that).
"""

import math
from datetime import date, datetime, timedelta
from typing import List, Optional, Tuple
from zoneinfo import ZoneInfo

import pandas as pd

from app import replay, training_data
from app.rain_history import RainEvent
from app.weather_openweather import ForecastStep

MANILA = ZoneInfo("Asia/Manila")
HISTORY_DAYS = 8   # the 7-day rain sum needs a week before "now"
FORECAST_DAYS = 5  # same span as OpenWeatherMap's forecast
STEP_HOURS = 3
# Steps end at 2, 5, 8, ... 23 Manila time: the same grid as OpenWeatherMap's
# UTC 00/03/06 steps, so a replay reads like the live strip.
FIRST_STEP_HOUR = 2


def _weather(rain_3h: float, rh: float) -> Tuple[int, str]:
    """OpenWeatherMap-style condition code, so the strip picks its icons."""
    if rain_3h >= 7.5:
        return 502, "Rain"
    if rain_3h >= 2.5:
        return 501, "Rain"
    if rain_3h > 0.3:
        return 500, "Rain"
    return (804, "Clouds") if rh >= 85 else (802, "Clouds")


def _temperature(tmin: float, tmax: float, hour: int) -> float:
    """Coolest around 5 AM, warmest around 2 PM (local time)."""
    swing = (1 + math.cos(2 * math.pi * (hour - 14) / 24)) / 2
    return round(tmin + (tmax - tmin) * swing, 1)


def storm_forecast(day: date) -> Optional[Tuple[List[ForecastStep], List[RainEvent]]]:
    """(forecast steps, rain history) around `day`, or None if `day` isn't a
    recorded suspension day or the week of weather before it is missing."""
    if not replay.replay_day_exists(day):
        return None

    daily = training_data.csv_training_data().set_index("DATE").sort_index()
    first = pd.Timestamp(day) - pd.Timedelta(days=HISTORY_DAYS)
    last = pd.Timestamp(day) + pd.Timedelta(days=FORECAST_DAYS - 1)
    window = daily.loc[first:last]
    needed = pd.date_range(first, pd.Timestamp(day))
    if not needed.isin(window.index).all():
        return None

    now = datetime.combine(day - timedelta(days=1), datetime.min.time(), MANILA) + timedelta(hours=18)
    steps, history = [], []
    for ts, row in window.iterrows():
        rain_3h = round(float(row["RAINFALL"]) / (24 // STEP_HOURS), 1)
        midnight = datetime.combine(ts.date(), datetime.min.time(), MANILA)
        for hour in range(FIRST_STEP_HOUR, 24, STEP_HOURS):
            end = midnight + timedelta(hours=hour)
            if end <= now:
                history.append((end, rain_3h))
                continue
            weather_id, weather_main = _weather(rain_3h, float(row["RH"]))
            temp = _temperature(float(row["TMIN"]), float(row["TMAX"]), hour)
            steps.append(ForecastStep(
                timestamp=end, tmax=temp, tmin=temp, rh=float(row["RH"]),
                wind_speed=float(row["WIND_SPEED"]), rainfall_mm=rain_3h,
                weather_id=weather_id, weather_main=weather_main,
            ))
    return steps[: FORECAST_DAYS * 24 // STEP_HOURS], history
