from datetime import datetime, timedelta, timezone

from sentinel import scoring

NOW = datetime(2026, 12, 26, 12, 0, tzinfo=timezone.utc)


def hours(days, value=10.0, spikes=()):
    """Hourly counts ending at NOW; spikes maps hours-ago to a value."""
    spikes = dict(spikes)
    return {NOW - timedelta(hours=i): spikes.get(i, value + (i % 3)) for i in range(days * 24)}


def test_baseline_is_the_median_of_the_same_hour_on_earlier_days():
    values = {NOW - timedelta(days=d): v for d, v in [(1, 5.0), (2, 7.0), (3, 100.0)]}
    baseline, spread = scoring.baseline(values, NOW)
    assert baseline == 7.0
    assert spread > 0


def test_a_flat_history_still_has_a_usable_spread():
    values = {NOW - timedelta(days=d): 4.0 for d in range(1, 10)}
    assert scoring.baseline(values, NOW) == (4.0, 1.0)


def test_no_history_means_no_baseline():
    assert scoring.baseline({}, NOW) == (None, None)


def test_attention_score_ranks_today_against_earlier_days():
    quiet = hours(30)
    assert scoring.attention_score(hours(30, spikes={i: 200.0 for i in range(24)}), NOW) == 100.0
    assert scoring.attention_score({k: (0.0 if NOW - k < timedelta(hours=24) else v) for k, v in quiet.items()}, NOW) == 0.0


def test_too_little_history_gives_no_score():
    assert scoring.attention_score(hours(2), NOW) is None


def test_change_over_24_hours():
    values = {NOW - timedelta(hours=i): (15.0 if i < 24 else 10.0) for i in range(48)}
    assert scoring.change_24h(values, NOW) == 50.0
    assert scoring.change_24h({NOW: 3.0}, NOW) is None


def test_corroboration_is_the_share_of_reporting_sources_that_moved():
    moved = hours(30, spikes={1: 500.0})
    still = hours(30)
    assert scoring.corroboration({"news": moved, "fire": still}, NOW) == 0.5
    assert scoring.corroboration({}, NOW) is None


def test_attention_level_comes_from_score_and_corroboration():
    assert scoring.level(None, None) == "UNKNOWN"
    assert scoring.level(40, 0.0) == "NORMAL"
    assert scoring.level(70, 0.0) == "GUARDED"
    assert scoring.level(85, 0.0) == "ELEVATED"
    assert scoring.level(97, 0.0) == "ELEVATED"  # one source alone is never critical
    assert scoring.level(97, 0.5) == "CRITICAL"


def test_one_kind_of_source_cannot_corroborate_itself():
    assert scoring.corroboration({"news": hours(30, spikes={1: 500.0})}, NOW) is None
