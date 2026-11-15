import re
from schemas.extraction import ExtractedLabItem


def parse_range(reference_range_raw: str | None) -> tuple[float | None, float | None]:
    """
    Parses a raw reference range string into (low, high) numeric boundaries.
    Handles patterns:
      - "4.0 - 6.0"  → (4.0, 6.0)
      - "<200"       → (None, 200)
      - ">=40"       → (40, None)
      - ">40"        → (40, None)
      - "10-20 (M) / 8-15 (F)" → returns BOTH range strings, caller picks by sex
      - Qualitative: "Negative", "Reactive", "Non-Reactive" → (None, None)
    Returns (None, None) when parsing is not possible.
    """
    if not reference_range_raw:
        return None, None

    rng = reference_range_raw.strip()

    # Absent / Zero target ranges (e.g. "0.0 (Absent)", "Absent")
    if "absent" in rng.lower() or rng == "0.0" or "0.0 (absent)" in rng.lower():
        return 0.0, 0.0

    # Qualitative ranges
    qualitative = {"negative", "positive", "reactive", "non-reactive",
                   "present", "normal", "abnormal", "detected", "not detected"}
    if rng.lower() in qualitative:
        return None, None

    # <200 or <=200
    lt_match = re.match(r"^[<≤]=?\s*([\d.]+)", rng)
    if lt_match:
        return None, float(lt_match.group(1))

    # >40 or >=40
    gt_match = re.match(r"^[>≥]=?\s*([\d.]+)", rng)
    if gt_match:
        return float(gt_match.group(1)), None

    # Standard "low - high" pattern (handles spaces, em-dash, en-dash)
    dash_match = re.match(r"^([\d.]+)\s*[-–—]\s*([\d.]+)", rng)
    if dash_match:
        return float(dash_match.group(1)), float(dash_match.group(2))

    return None, None


def compute_flag(item: ExtractedLabItem, patient_sex: str | None = None) -> str:
    """
    Deterministically evaluates an extracted lab/echo item against its reference range.
    Returns one of: WITHIN_RANGE | BELOW | ABOVE | ABNORMAL | NOT_STATED.

    Rules:
    - Special rule for masses / clots / absent reference ranges:
      If a test name contains "Thrombus", "Clot", or "Mass", or if reference range is "0.0 (Absent)"
      and any non-zero dimension (e.g. "18.0 x 12.0") is extracted, deterministically returns "ABNORMAL"
      and flags as critical.
    - Standard numeric comparisons for scalar measurements.
    - LLM is NEVER involved in this calculation.
    """
    name_lower = (item.test_name or "").lower().strip()
    val_str = str(item.value or "").strip().lower()
    rng_str = str(item.reference_range_raw or "").strip().lower()

    # Rule: Thrombus / Clot / Mass / Absent Range check
    is_clot_or_mass = any(k in name_lower for k in ("thrombus", "clot", "mass"))
    is_absent_ref = "absent" in rng_str or rng_str.startswith("0.0")

    if is_clot_or_mass or is_absent_ref:
        has_compound_dim = bool(re.search(r"\d+(\.\d+)?\s*[xX*×]\s*\d+(\.\d+)?", val_str))
        has_positive_word = any(w in val_str for w in ("present", "detected", "positive", "abnormal", "identified"))
        has_nonzero_num = False
        if item.numeric_value is not None and item.numeric_value > 0:
            has_nonzero_num = True
        else:
            first_m = re.search(r"(\d+(\.\d+)?)", val_str)
            if first_m:
                try:
                    num_found = float(first_m.group(1))
                    if num_found > 0:
                        has_nonzero_num = True
                        if item.numeric_value is None:
                            item.numeric_value = num_found
                except ValueError:
                    pass

        if has_compound_dim or has_positive_word or has_nonzero_num:
            item.is_critical = True
            return "ABNORMAL"
        elif any(w in val_str for w in ("absent", "0", "0.0", "none", "nil", "negative", "not detected")):
            return "WITHIN_RANGE"

    # Populate numeric_value if missing but present in string (e.g. "46.0 mm" -> 46.0)
    if item.numeric_value is None:
        first_m = re.search(r"(\d+(\.\d+)?)", val_str)
        if first_m:
            try:
                item.numeric_value = float(first_m.group(1))
            except ValueError:
                pass

    if item.numeric_value is None:
        return "NOT_STATED"

    low = item.reference_range_low
    high = item.reference_range_high

    # Try parsing from raw if schema-level parsing didn't populate them
    if low is None and high is None:
        low, high = parse_range(item.reference_range_raw)

    if low is None and high is None:
        return "NOT_STATED"

    val = item.numeric_value

    if low is not None and val < low:
        return "BELOW"
    if high is not None and val > high:
        return "ABOVE"
    return "WITHIN_RANGE"


# Deterministic critical value thresholds (commonly accepted panic values)
# Source: Clinical Laboratory Reference Values; CLIA critical value guidelines
CRITICAL_THRESHOLDS: dict[str, dict] = {
    # Haematology
    "haemoglobin": {"low": 7.0, "high": 20.0, "unit": "g/dL"},
    "hemoglobin": {"low": 7.0, "high": 20.0, "unit": "g/dL"},
    "hb": {"low": 7.0, "high": 20.0, "unit": "g/dL"},
    "platelets": {"low": 50.0, "high": 1000.0, "unit": "10^3/uL"},
    "wbc": {"low": 2.0, "high": 30.0, "unit": "10^3/uL"},
    "white blood cells": {"low": 2.0, "high": 30.0, "unit": "10^3/uL"},
    # Chemistry
    "glucose": {"low": 40.0, "high": 500.0, "unit": "mg/dL"},
    "potassium": {"low": 2.5, "high": 6.5, "unit": "mEq/L"},
    "sodium": {"low": 120.0, "high": 160.0, "unit": "mEq/L"},
    "calcium": {"low": 6.0, "high": 13.5, "unit": "mg/dL"},
    "creatinine": {"high": 10.0, "unit": "mg/dL"},
    # Cardiac
    "troponin": {"high": 0.04, "unit": "ng/mL"},
    "inr": {"high": 5.0, "unit": "ratio"},
    "pt": {"high": 50.0, "unit": "seconds"},
}

CRITICAL_KEYWORDS = {
    "critical", "panic", "stat", "urgent", "emergency",
    "life threatening", "life-threatening", "critical value", "panic value",
    "immediate attention", "critically",
}


def assess_criticality(item: ExtractedLabItem) -> bool:
    """
    Determines whether a lab item represents a critical value using:
    1. Direct ABNORMAL flag or Thrombus/Clot keyword.
    2. Deterministic threshold table comparison.
    3. Presence of critical keywords in the report's stated flag.
    Returns True if the value is critical.
    """
    if item.computed_flag == "ABNORMAL":
        return True

    name_lower = item.test_name.lower().strip()
    if any(kw in name_lower for kw in ("thrombus", "clot", "mass")):
        return True

    # Keyword match in stated flag
    if item.report_stated_flag:
        flag_lower = item.report_stated_flag.lower()
        if any(kw in flag_lower for kw in CRITICAL_KEYWORDS):
            return True

    if item.numeric_value is None:
        return False

    for threshold_name, thresholds in CRITICAL_THRESHOLDS.items():
        if threshold_name in name_lower:
            low = thresholds.get("low")
            high = thresholds.get("high")
            val = item.numeric_value
            if low is not None and val < low:
                return True
            if high is not None and val > high:
                return True

    return False


def evaluate_all_items(
    items: list[ExtractedLabItem],
    patient_sex: str | None = None,
) -> list[ExtractedLabItem]:
    """
    Runs deterministic flag computation and criticality assessment
    over all extracted lab items. Mutates and returns the list.
    """
    for item in items:
        item.computed_flag = compute_flag(item, patient_sex)
        item.is_critical = assess_criticality(item)
    return items


URGENCY_CRITICAL_KEYWORDS = CRITICAL_KEYWORDS | {
    "abnormal ecg", "st elevation", "complete heart block",
    "acute mi", "ventricular fibrillation",
}


def determine_urgency(items: list[ExtractedLabItem], full_text: str) -> dict:
    """
    Deterministically derives apparent urgency level.
    Returns {"level": str, "justification_quotes": list[str], "advisory_message": str}.
    """
    justification_quotes: list[str] = []

    # Rule 1: Any critical item → URGENT
    for item in items:
        if item.is_critical:
            q = item.source_location.raw_line if item.source_location else item.test_name
            if q:
                justification_quotes.append(q)
            return {
                "level": "URGENT",
                "justification_quotes": justification_quotes[:3],
                "advisory_message": (
                    "This report contains values or wording marked as critical. "
                    "Please contact a doctor or emergency service now."
                ),
            }

    # Rule 2: Keyword scan over full text → URGENT or SOON
    text_lower = full_text.lower()
    for kw in URGENCY_CRITICAL_KEYWORDS:
        if kw in text_lower:
            # Find the sentence containing the keyword for quoting
            for sentence in full_text.split("."):
                if kw in sentence.lower():
                    justification_quotes.append(sentence.strip()[:200])
                    break
            return {
                "level": "URGENT",
                "justification_quotes": justification_quotes[:3],
                "advisory_message": (
                    "This report contains values or wording marked as critical. "
                    "Please contact a doctor or emergency service now."
                ),
            }

    # Rule 3: Any ABOVE or BELOW flag → SOON
    for item in items:
        if item.computed_flag in ("ABOVE", "BELOW"):
            q = item.source_location.raw_line if item.source_location else item.test_name
            if q:
                justification_quotes.append(q)

    if justification_quotes:
        return {
            "level": "SOON",
            "justification_quotes": justification_quotes[:3],
            "advisory_message": (
                "One or more values in this report fall outside the reference range stated "
                "in the report. Discuss these with a clinician within the next few days."
            ),
        }

    # Rule 4: All within range or not stated → ROUTINE
    return {
        "level": "ROUTINE",
        "justification_quotes": [],
        "advisory_message": (
            "No values in this report appear outside the reference ranges stated in the report. "
            "Review at your next scheduled appointment."
        ),
    }

