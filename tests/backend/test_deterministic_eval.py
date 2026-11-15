"""
Unit tests for deterministic_eval.py
Tests pure Python logic only. No LLM. Zero synthetic data loaded into the app.
"""
import sys, os
from pathlib import Path
backend_dir = Path(__file__).parent.parent.parent / "backend"
sys.path.insert(0, str(backend_dir))
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from schemas.extraction import ExtractedLabItem
from services.deterministic_eval import compute_flag, assess_criticality, determine_urgency, parse_range


def test_glucose_above():
    item = ExtractedLabItem(
        id="glucose", test_name="Glucose", value="210",
        numeric_value=210.0, unit="mg/dL",
        reference_range_low=70.0, reference_range_high=100.0,
        computed_flag="NOT_STATED", organ_id="pancreas"
    )
    assert compute_flag(item) == "ABOVE", "glucose 210 vs 70-100 should be ABOVE"


def test_hb_within_range():
    item = ExtractedLabItem(
        id="hb", test_name="Haemoglobin", value="13.5",
        numeric_value=13.5, reference_range_low=12.0, reference_range_high=17.0,
        computed_flag="NOT_STATED", organ_id="blood"
    )
    assert compute_flag(item) == "WITHIN_RANGE"


def test_hb_below():
    item = ExtractedLabItem(
        id="hb2", test_name="Haemoglobin", value="10.0",
        numeric_value=10.0, reference_range_low=12.0, reference_range_high=17.0,
        computed_flag="NOT_STATED", organ_id="blood"
    )
    assert compute_flag(item) == "BELOW"


def test_no_range_not_stated():
    item = ExtractedLabItem(
        id="x", test_name="SomeTest", value="5.0",
        numeric_value=5.0, computed_flag="NOT_STATED", organ_id="unknown"
    )
    assert compute_flag(item) == "NOT_STATED"


def test_critical_low_hb():
    item = ExtractedLabItem(
        id="hb3", test_name="Haemoglobin", value="5.5",
        numeric_value=5.5, unit="g/dL",
        reference_range_low=12.0, reference_range_high=17.0,
        computed_flag="NOT_STATED", organ_id="blood"
    )
    assert assess_criticality(item) is True


def test_critical_flag_keyword():
    item = ExtractedLabItem(
        id="k", test_name="Potassium", value="7.1",
        numeric_value=7.1, unit="mEq/L",
        report_stated_flag="Critical",
        computed_flag="NOT_STATED", organ_id="kidneys"
    )
    assert assess_criticality(item) is True


def test_urgency_urgent():
    item = ExtractedLabItem(
        id="hb4", test_name="Haemoglobin", value="5.5",
        numeric_value=5.5, is_critical=True,
        computed_flag="BELOW", organ_id="blood"
    )
    result = determine_urgency([item], "")
    assert result["level"] == "URGENT"


def test_urgency_soon():
    item = ExtractedLabItem(
        id="g2", test_name="Glucose", value="150",
        numeric_value=150.0,
        reference_range_low=70.0, reference_range_high=100.0,
        computed_flag="ABOVE", is_critical=False, organ_id="pancreas"
    )
    item.computed_flag = "ABOVE"
    result = determine_urgency([item], "")
    assert result["level"] == "SOON"


def test_urgency_routine():
    item = ExtractedLabItem(
        id="hb5", test_name="Haemoglobin", value="14.0",
        numeric_value=14.0,
        reference_range_low=12.0, reference_range_high=17.0,
        computed_flag="WITHIN_RANGE", is_critical=False, organ_id="blood"
    )
    result = determine_urgency([item], "all results normal")
    assert result["level"] == "ROUTINE"


def test_parse_range_lt():
    low, high = parse_range("<200")
    assert low is None and high == 200.0


def test_parse_range_gte():
    low, high = parse_range(">=40")
    assert low == 40.0 and high is None


def test_parse_range_hyphen():
    low, high = parse_range("4.0 - 6.0")
    assert low == 4.0 and high == 6.0


def test_parse_range_qualitative():
    low, high = parse_range("Negative")
    assert low is None and high is None


if __name__ == "__main__":
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    passed = 0
    failed = 0
    for t in tests:
        try:
            t()
            print(f"  PASS  {t.__name__}")
            passed += 1
        except AssertionError as e:
            print(f"  FAIL  {t.__name__}: {e}")
            failed += 1

    print(f"\n{passed} passed, {failed} failed.")
    if failed:
        sys.exit(1)

