from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

INDIA = ZoneInfo("Asia/Kolkata")


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    return now().astimezone(INDIA).date()


def day_end(day: date) -> datetime:
    """Midnight in India at the end of `day`."""
    return datetime.combine(day + timedelta(days=1), time(), INDIA).astimezone(UTC)


def week_of(day: date) -> str:
    year, week, _ = day.isocalendar()
    return f"{year}-W{week:02d}"
