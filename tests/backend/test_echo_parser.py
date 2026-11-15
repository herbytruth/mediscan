"""
Unit tests for Echocardiography report parsing, compound dimensions, absent reference ranges,
and 3D cardiac anatomical zone mapping.
"""
import sys, os
from pathlib import Path

# Add backend directory to path
backend_dir = Path(__file__).parent.parent.parent / "backend"
sys.path.insert(0, str(backend_dir))

from schemas.extraction import ExtractedLabItem
from services.deterministic_eval import compute_flag, assess_criticality, parse_range
from services.extraction_service import (
    map_test_name_to_organ,
    map_test_name_to_anatomical_zone,
    extract_lab_items_deterministic,
)


def test_absent_range_parsing():
    low, high = parse_range("0.0 (Absent)")
    assert low == 0.0 and high == 0.0, f"Expected (0.0, 0.0), got ({low}, {high})"

    low2, high2 = parse_range("Absent")
    assert low2 == 0.0 and high2 == 0.0, f"Expected (0.0, 0.0), got ({low2}, {high2})"


def test_la_thrombus_abnormal_and_critical():
    item = ExtractedLabItem(
        id="la_thrombus",
        test_name="LA Thrombus Dimensions",
        value="18.0 x 12.0",
        unit="mm",
        reference_range_raw="0.0 (Absent)",
        computed_flag="NOT_STATED",
        organ_id="heart",
    )
    flag = compute_flag(item)
    assert flag == "ABNORMAL", f"Expected ABNORMAL, got {flag}"
    assert item.is_critical is True, "Expected is_critical=True for thrombus dimensions"
    assert item.numeric_value == 18.0, f"Expected numeric_value 18.0, got {item.numeric_value}"
    assert assess_criticality(item) is True, "assess_criticality should return True for thrombus"


def test_echo_anatomical_zone_mappings():
    # 1. LA Thrombus Dimensions -> la_appendage_clot
    zone1 = map_test_name_to_anatomical_zone("LA Thrombus Dimensions")
    organ1 = map_test_name_to_organ("LA Thrombus Dimensions")
    assert zone1 == "la_appendage_clot", f"Expected la_appendage_clot, got {zone1}"
    assert organ1 == "heart", f"Expected heart, got {organ1}"

    # 2. Left Atrial (LA) Anteroposterior Diameter & LAVI -> left_atrium
    zone2a = map_test_name_to_anatomical_zone("Left Atrial (LA) Anteroposterior Diameter")
    zone2b = map_test_name_to_anatomical_zone("Left Atrial Volume Index (LAVI)")
    assert zone2a == "left_atrium", f"Expected left_atrium, got {zone2a}"
    assert zone2b == "left_atrium", f"Expected left_atrium, got {zone2b}"

    # 3. Mitral Regurgitation Vena Contracta Width & Regurgitant Volume -> mitral_valve
    zone3a = map_test_name_to_anatomical_zone("Mitral Regurgitation Vena Contracta Width")
    zone3b = map_test_name_to_anatomical_zone("Regurgitant Volume")
    assert zone3a == "mitral_valve", f"Expected mitral_valve, got {zone3a}"
    assert zone3b == "mitral_valve", f"Expected mitral_valve, got {zone3b}"

    # 4. Left Ventricular Ejection Fraction (LVEF) & LVEDD -> left_ventricle
    zone4a = map_test_name_to_anatomical_zone("Left Ventricular Ejection Fraction (LVEF)")
    zone4b = map_test_name_to_anatomical_zone("LV End-Diastolic Diameter (LVEDD)")
    assert zone4a == "left_ventricle", f"Expected left_ventricle, got {zone4a}"
    assert zone4b == "left_ventricle", f"Expected left_ventricle, got {zone4b}"

    # 5. Estimated Pulmonary Artery Systolic Pressure -> pulmonary_artery
    zone5 = map_test_name_to_anatomical_zone("Estimated Pulmonary Artery Systolic Pressure")
    assert zone5 == "pulmonary_artery", f"Expected pulmonary_artery, got {zone5}"


def test_deterministic_table_extraction_with_echo_data():
    raw_text = (
        "Investigation\tResult\tUnit\tReference Range\tFlag\n"
        "LA Thrombus Dimensions\t18.0 x 12.0\tmm\t0.0 (Absent)\tABNORMAL\n"
        "Left Atrial (LA) Anteroposterior Diameter\t46.0\tmm\t27.0 - 40.0\tHIGH\n"
        "Left Atrial Volume Index (LAVI)\t44.0\tmL/m²\t16.0 - 34.0\tHIGH\n"
        "Mitral Regurgitation Vena Contracta Width\t5.4\tmm\t< 3.0\tHIGH\n"
        "Regurgitant Volume\t42.0\tmL/beat\t< 30.0\tHIGH\n"
        "Left Ventricular Ejection Fraction (LVEF)\t58.0\t%\t52.0 - 72.0\tNORMAL\n"
        "LV End-Diastolic Diameter (LVEDD)\t51.0\tmm\t42.0 - 59.0\tNORMAL\n"
        "Estimated Pulmonary Artery Systolic Pressure\t38.0\tmmHg\t< 30.0\tHIGH\n"
    )

    items = extract_lab_items_deterministic({"1": raw_text})
    assert len(items) == 8, f"Expected 8 extracted items, got {len(items)}"

    # Check thrombus item
    thrombus = next((i for i in items if "thrombus" in i.test_name.lower()), None)
    assert thrombus is not None, "Thrombus item should be extracted"
    assert thrombus.organ_id == "heart", f"Expected organ_id heart, got {thrombus.organ_id}"
    assert thrombus.anatomical_zone == "la_appendage_clot", f"Expected zone la_appendage_clot, got {thrombus.anatomical_zone}"
    assert thrombus.value == "18.0 x 12.0"
    assert thrombus.numeric_value == 18.0

    flag = compute_flag(thrombus)
    assert flag == "ABNORMAL"
    assert thrombus.is_critical is True

    # Check LVEF item
    lvef = next((i for i in items if "lvef" in i.test_name.lower()), None)
    assert lvef is not None, "LVEF should be extracted"
    assert lvef.organ_id == "heart"
    assert lvef.anatomical_zone == "left_ventricle"
    assert compute_flag(lvef) == "WITHIN_RANGE"

    # Check LA Diameter
    la_diam = next((i for i in items if "anteroposterior" in i.test_name.lower()), None)
    assert la_diam is not None
    assert la_diam.anatomical_zone == "left_atrium"
    assert compute_flag(la_diam) == "ABOVE"

    # Check Mitral Regurgitation
    mr = next((i for i in items if "vena contracta" in i.test_name.lower()), None)
    assert mr is not None
    assert mr.anatomical_zone == "mitral_valve"
    assert compute_flag(mr) == "ABOVE"

    # Check PASP
    pasp = next((i for i in items if "pulmonary" in i.test_name.lower()), None)
    assert pasp is not None
    assert pasp.anatomical_zone == "pulmonary_artery"
    assert compute_flag(pasp) == "ABOVE"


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
