"""CRUD for admin-submitted suspension labels and the weather snapshot
captured alongside each one."""

from datetime import date as date_type, datetime
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SuspensionLabel, WeatherSnapshot, get_session
from app.heat_index import classify_heat_index, compute_heat_index


def new_snapshot(
    snapshot_date: date_type,
    rainfall: float,
    tmax: float,
    tmin: float,
    rh: float,
    wind_speed: float,
    pagasa_level: Optional[str] = None,
    tcws_signal: Optional[int] = None,
) -> WeatherSnapshot:
    heat_index = compute_heat_index(tmax, rh)
    return WeatherSnapshot(
        date=snapshot_date, rainfall=rainfall, tmax=tmax, tmin=tmin, rh=rh,
        wind_speed=wind_speed, pagasa_level=pagasa_level, tcws_signal=tcws_signal,
        heat_index=heat_index, heat_category=classify_heat_index(heat_index),
    )


def upsert_label_in(
    session: Session,
    label_date: date_type,
    pre_school: bool,
    elementary: bool,
    high_school: bool,
    college: bool,
    snapshot: WeatherSnapshot,
    notes: Optional[str] = None,
    created_by: Optional[str] = None,
) -> SuspensionLabel:
    """Create or correct the label for `label_date` inside the caller's
    transaction; `snapshot` must already be added to the session."""
    session.flush()  # assigns snapshot.id

    existing = session.execute(
        select(SuspensionLabel).where(SuspensionLabel.date == label_date)
    ).scalar_one_or_none()

    if existing is not None:
        existing.pre_school = pre_school
        existing.elementary = elementary
        existing.high_school = high_school
        existing.college = college
        existing.notes = notes
        existing.weather_snapshot_id = snapshot.id
        existing.created_by = created_by
        existing.updated_at = datetime.utcnow()
        # Correcting an already-promoted label's values in place is a
        # data fix, not "new" data -- leave included_in_live_model as-is.
        return existing

    label = SuspensionLabel(
        date=label_date, pre_school=pre_school, elementary=elementary,
        high_school=high_school, college=college, notes=notes,
        weather_snapshot_id=snapshot.id, created_by=created_by,
        included_in_live_model=False,
    )
    session.add(label)
    return label


def upsert_label(
    label_date: date_type,
    pre_school: bool,
    elementary: bool,
    high_school: bool,
    college: bool,
    rainfall: float,
    tmax: float,
    tmin: float,
    rh: float,
    wind_speed: float,
    pagasa_level: Optional[str] = None,
    tcws_signal: Optional[int] = None,
    notes: Optional[str] = None,
    created_by: Optional[str] = None,
) -> dict:
    session = get_session()
    try:
        snapshot = new_snapshot(label_date, rainfall, tmax, tmin, rh, wind_speed, pagasa_level, tcws_signal)
        session.add(snapshot)
        label = upsert_label_in(
            session, label_date, pre_school, elementary, high_school, college,
            snapshot, notes=notes, created_by=created_by,
        )
        session.commit()
        session.refresh(label)
        return _label_to_dict(label)
    finally:
        session.close()


def list_labels() -> list:
    session = get_session()
    try:
        labels = session.execute(
            select(SuspensionLabel).order_by(SuspensionLabel.date.desc())
        ).scalars().all()
        return [_label_to_dict(l) for l in labels]
    finally:
        session.close()


def _label_to_dict(label: SuspensionLabel) -> dict:
    snap = label.weather_snapshot
    return {
        "id": label.id,
        "date": label.date,
        "pre_school": label.pre_school,
        "elementary": label.elementary,
        "high_school": label.high_school,
        "college": label.college,
        "suspended": label.suspended,
        "notes": label.notes,
        "included_in_live_model": label.included_in_live_model,
        "created_by": label.created_by,
        "created_at": label.created_at,
        "weather_snapshot": None if snap is None else {
            "rainfall": snap.rainfall,
            "tmax": snap.tmax,
            "tmin": snap.tmin,
            "rh": snap.rh,
            "wind_speed": snap.wind_speed,
            "pagasa_level": snap.pagasa_level,
            "tcws_signal": snap.tcws_signal,
            "heat_index": snap.heat_index,
            "heat_category": snap.heat_category,
        },
    }
