"""The decision log: every class-suspension decision an official published,
with what the system said at that moment, so each public call can later be
traced to who made it, when, and on what data.

The model reading and weather are taken from the live prediction at the
moment of approval (passed in by the API layer), never from the client, so
a record can't claim the model said something it didn't.
"""

import datetime
from typing import Optional
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app import labels
from app.db import Announcement, get_session
from app.schemas import LivePredictionResponse

MANILA = ZoneInfo("Asia/Manila")


def model_agreement(suspended: bool, risk_level: str, tcws_signal: Optional[int]) -> str:
    """How a decision relates to the system's advice.

    "signal_policy": suspended under a wind signal (DepEd's automatic rule).
    "overrode": suspended on a low-risk reading, or held classes despite a
        high-risk reading or an active wind signal.
    "followed": anything else (a moderate reading supports either call).
    """
    if suspended and tcws_signal:
        return "signal_policy"
    if (suspended and risk_level == "low") or (not suspended and (risk_level == "high" or tcws_signal)):
        return "overrode"
    return "followed"


def create_announcement(
    date: datetime.date,
    pre_school: bool,
    elementary: bool,
    high_school: bool,
    college: bool,
    post_text: str,
    sms_text: str,
    notes: Optional[str],
    published_by: Optional[str],
    live: LivePredictionResponse,
) -> dict:
    notes = (notes or "").strip() or None
    suspended = pre_school or elementary or high_school or college
    if model_agreement(suspended, live.risk_level, live.tcws.signal) == "overrode" and notes is None:
        raise ValueError(
            f"This decision goes against the current reading ({live.risk_level} risk, "
            f"{round(live.probability * 100)}%"
            f"{f', Signal No. {live.tcws.signal}' if live.tcws.signal else ''}). "
            "Add a reason for the record."
        )

    conditions = live.conditions_used
    session = get_session()
    try:
        snapshot = labels.new_snapshot(
            date, conditions.rainfall, conditions.tmax, conditions.tmin, conditions.rh,
            conditions.wind_speed, live.pagasa_warning.level, live.tcws.signal,
        )
        session.add(snapshot)

        # The live weather only describes today, so only a same-day decision
        # becomes training data; for other dates use Label Today on the day.
        saved_as_label = date == datetime.datetime.now(MANILA).date()
        if saved_as_label:
            labels.upsert_label_in(
                session, date, pre_school, elementary, high_school, college,
                snapshot, notes=notes, created_by=published_by,
            )

        announcement = Announcement(
            date=date, pre_school=pre_school, elementary=elementary, high_school=high_school,
            college=college, notes=notes, post_text=post_text, sms_text=sms_text,
            model_probability=live.probability, model_risk_level=live.risk_level,
            model_recommendation=live.recommendation,
            model_explanation=[f.model_dump() for f in live.explanation],
            rain_3day_sum=conditions.rain_3day_sum, weather_snapshot=snapshot,
            saved_as_label=saved_as_label, published_by=published_by,
        )
        session.add(announcement)
        session.commit()
        session.refresh(announcement)
        return _to_dict(announcement)
    finally:
        session.close()


def list_announcements(limit: int = 200) -> list:
    session = get_session()
    try:
        rows = session.execute(
            select(Announcement)
            .options(selectinload(Announcement.weather_snapshot))
            .order_by(Announcement.published_at.desc())
            .limit(limit)
        ).scalars().all()
        return [_to_dict(a) for a in rows]
    finally:
        session.close()


def _to_dict(a: Announcement) -> dict:
    snap = a.weather_snapshot
    return {
        "id": a.id,
        "date": a.date,
        "pre_school": a.pre_school,
        "elementary": a.elementary,
        "high_school": a.high_school,
        "college": a.college,
        "suspended": a.suspended,
        "notes": a.notes,
        "post_text": a.post_text,
        "sms_text": a.sms_text,
        "model_probability": a.model_probability,
        "model_risk_level": a.model_risk_level,
        "model_recommendation": a.model_recommendation,
        "model_explanation": a.model_explanation,
        "model_agreement": model_agreement(a.suspended, a.model_risk_level, snap.tcws_signal),
        "rainfall": snap.rainfall,
        "rain_3day_sum": a.rain_3day_sum,
        "pagasa_level": snap.pagasa_level,
        "tcws_signal": snap.tcws_signal,
        "saved_as_label": a.saved_as_label,
        "published_by": a.published_by,
        "published_at": a.published_at,
    }
