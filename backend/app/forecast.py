"""Scores a run of 3-hour forecast steps with the suspension model.

Shared by the live forecast (OpenWeatherMap) and the storm replay demo
(app/storm_replay.py), so both go through exactly the same scoring.
"""

from datetime import timedelta
from typing import List, Optional

from app import ml_model
from app.rain_history import RainEvent, trailing_sums
from app.schemas import ForecastStepResponse
from app.weather_openweather import ForecastStep


def score_steps(steps: List[ForecastStep], history: Optional[List[RainEvent]]) -> List[ForecastStepResponse]:
    """Each step is scored on the trailing 24h / 72h / 168h rain ending at it.
    A step's rainfall_mm fell in the 3 hours ending at its timestamp; history
    events only fill the time before the first step's period."""
    forecast_events = [(step.timestamp, step.rainfall_mm) for step in steps]
    forecast_start = steps[0].timestamp - timedelta(hours=3) if steps else None
    events = [e for e in (history or []) if forecast_start is None or e[0] <= forecast_start] + forecast_events

    results = []
    for step in steps:
        rain_24h, rain_3day_sum, rain_7day_sum = trailing_sums(events, step.timestamp)
        prediction = ml_model.predict(
            rainfall=rain_24h, tmax=step.tmax, tmin=step.tmin, rh=step.rh,
            wind_speed=step.wind_speed, month=step.timestamp.month,
            rain_3day_sum=rain_3day_sum, rain_7day_sum=rain_7day_sum,
        )
        results.append(ForecastStepResponse(
            timestamp=step.timestamp,
            tmax=step.tmax,
            tmin=step.tmin,
            rh=step.rh,
            wind_speed=step.wind_speed,
            rainfall=step.rainfall_mm,
            rain_24h=rain_24h,
            rain_3day_sum=rain_3day_sum,
            weather_id=step.weather_id,
            weather_main=step.weather_main,
            probability=prediction.probability,
            risk_level=prediction.risk_level,
            recommendation=prediction.recommendation,
        ))
    return results
