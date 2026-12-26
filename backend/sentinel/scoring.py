"""The rules that turn hourly counts into the numbers on screen. No source supplies these:
they are choices, shown to the reader on the "Sources and method" page."""
from datetime import timedelta
from statistics import median

BASELINE_DAYS = 30
RANK_DAYS = 90
MIN_HISTORY = 7
SPIKE_AT = 3.0
MOVED_AT = 2.0


def robust(values):
    """Median and a spread that a few extreme values cannot inflate (1.4826 x MAD, at least 1)."""
    middle = median(values)
    spread = 1.4826 * median(abs(v - middle) for v in values)
    return middle, max(spread, 1.0)


def baseline(values, at, step=timedelta(days=1)):
    """The usual value at this hour (or day), from the earlier days that have data."""
    earlier = [values[at - step * d] for d in range(1, BASELINE_DAYS + 1) if at - step * d in values]
    return robust(earlier) if earlier else (None, None)


def _day(values, end):
    present = [values[end - timedelta(hours=h)] for h in range(24) if end - timedelta(hours=h) in values]
    return sum(present) if present else None


def _earlier_days(values, at, limit):
    totals = (_day(values, at - timedelta(days=d)) for d in range(1, limit + 1))
    return [t for t in totals if t is not None]


def attention_score(values, at):
    """Where the last 24 hours ranks, 0 to 100, against earlier days of the same region."""
    today, history = _day(values, at), _earlier_days(values, at, RANK_DAYS)
    if today is None or len(history) < MIN_HISTORY:
        return None
    below = sum(h < today for h in history) + 0.5 * sum(h == today for h in history)
    return round(100 * below / len(history), 1)


def change_24h(values, at):
    today, before = _day(values, at), _day(values, at - timedelta(days=1))
    if today is None or not before:
        return None
    return round((today / before - 1) * 100, 1)


def moved(values, at):
    """True or False if there is enough history to say, else None."""
    today, history = _day(values, at), _earlier_days(values, at, BASELINE_DAYS)
    if today is None or len(history) < MIN_HISTORY:
        return None
    middle, spread = robust(history)
    return (today - middle) / spread >= MOVED_AT


def corroboration(series_by_family, at):
    """The share of independent sources that moved in the last 24 hours. None unless at
    least two kinds of source can say: one cannot confirm itself."""
    answers = [m for m in (moved(v, at) for v in series_by_family.values()) if m is not None]
    return round(sum(answers) / len(answers), 2) if len(answers) > 1 else None


def level(score, corroborated):
    """An attention level, not a threat level: it measures volume, not danger."""
    if score is None:
        return "UNKNOWN"
    if score >= 95 and (corroborated or 0) >= 0.5:
        return "CRITICAL"
    if score >= 80:
        return "ELEVATED"
    return "GUARDED" if score >= 60 else "NORMAL"
