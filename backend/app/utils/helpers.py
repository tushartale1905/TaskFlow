from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from app.models.task import TaskStatus


def generate_task_id() -> str:
    return str(uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def normalize_text(text: str) -> str:
    return " ".join(text.split())


def is_task_overdue(
    deadline: datetime | None,
    status: TaskStatus,
    now: datetime | None = None,
) -> bool:
    if deadline is None:
        return False
    if status in (TaskStatus.DONE, TaskStatus.CANCELLED):
        return False
    reference_time = ensure_utc(now) if now is not None else utc_now()
    return ensure_utc(deadline) < reference_time