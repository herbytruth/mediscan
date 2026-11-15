"""
Unit tests for FHIR R4 Bundle generation and JSON schema validation (Phase 3).
Tests 3 distinct report types:
  1. Laboratory Report (e.g., Liver Function Test)
  2. Radiology Report (e.g., Chest X-Ray / CT)
  3. Pathology / Urinalysis Report
"""

import sys
import json
from pathlib import Path
from datetime import datetime, timezone

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent / "backend"))

from schemas.classification import DocumentClassification
from schemas.extraction import ExtractedLabItem, ExtractedRadiologyItem
from schemas.evaluation import ApparentUrgency, UrgencyLevel
from services.fhir_service import build_fhir_bundle, validate_fhir_bundle


def test_laboratory_report_fhir_bundle():
    """Test 1: Laboratory report (e.g., LFT) exports valid FHIR R4 bundle."""
    classification = DocumentClassification(
        category="Laboratory",
        confidence=0.98,
        justification_quote="Liver Function Test Panel",
    )
    urgency = ApparentUrgency(
        level="URGENT",
        justification_quotes=["Critical out of range values detected"],
        advisory_message="This report contains values marked as critical. Please contact a doctor.",
    )
    lab_items = [
        ExtractedLabItem(
            id="total-bilirubin",
            test_name="Total Bilirubin",
            value="2.1",
            unit="mg/dL",
            reference_range_raw="0.1 - 1.2",
            reference_range_low=0.1,
            reference_range_high=1.2,
            computed_flag="ABOVE",
            is_critical=True,
            organ_id="liver",
            loinc_code="1975-2",
        ),
        ExtractedLabItem(
            id="alk-phos",
            test_name="Alkaline Phosphatase",
            value="145",
            unit="U/L",
            reference_range_raw="44 - 147",
            reference_range_low=44.0,
            reference_range_high=147.0,
            computed_flag="WITHIN_RANGE",
            is_critical=False,
            organ_id="liver",
            loinc_code="6768-6",
        ),
    ]

    bundle = build_fhir_bundle(
        report_id="rpt-lab-001",
        user_id="user-12345",
        classification=classification,
        urgency=urgency,
        lab_items=lab_items,
    )

    is_valid, errors = validate_fhir_bundle(bundle)
    assert is_valid, f"Lab bundle validation failed with errors: {errors}"
    assert bundle["resourceType"] == "Bundle"
    assert bundle["type"] == "document"
    assert len(bundle["entry"]) == 3  # 1 DiagnosticReport + 2 Observations

    diag = bundle["entry"][0]["resource"]
    assert diag["resourceType"] == "DiagnosticReport"
    assert diag["category"][0]["coding"][0]["code"] == "LAB"
    assert len(diag["result"]) == 2

    # Check first observation
    obs1 = bundle["entry"][1]["resource"]
    assert obs1["resourceType"] == "Observation"
    assert obs1["code"]["text"] == "Total Bilirubin"
    assert obs1["valueQuantity"]["value"] == 2.1
    assert obs1["interpretation"][0]["coding"][0]["code"] == "CR"
    assert obs1["bodySite"]["text"] == "Liver"
    print("  PASS: test_laboratory_report_fhir_bundle")


def test_radiology_report_fhir_bundle():
    """Test 2: Radiology report (e.g., Chest X-Ray) exports valid FHIR R4 bundle."""
    classification = DocumentClassification(
        category="Radiology",
        confidence=0.95,
        justification_quote="Chest Radiograph PA View",
    )
    urgency = ApparentUrgency(
        level="ROUTINE",
        justification_quotes=["Normal study"],
        advisory_message="No critical flags. Discuss at your next routine clinical appointment.",
    )
    radiology_items = [
        ExtractedRadiologyItem(
            modality="X-Ray",
            body_part="Chest",
            technique="PA chest view upright digital radiography",
            findings="The lungs are clear without focal consolidation, pneumothorax, or pleural effusion. Cardiomediastinal silhouette is normal.",
            impression="No acute cardiopulmonary disease.",
            primary_organ_id="lungs",
        )
    ]

    bundle = build_fhir_bundle(
        report_id="rpt-rad-002",
        user_id="user-12345",
        classification=classification,
        urgency=urgency,
        lab_items=[],
        radiology_items=radiology_items,
    )

    is_valid, errors = validate_fhir_bundle(bundle)
    assert is_valid, f"Radiology bundle validation failed with errors: {errors}"
    assert len(bundle["entry"]) == 2  # 1 DiagnosticReport + 1 Imaging Observation

    diag = bundle["entry"][0]["resource"]
    assert diag["category"][0]["coding"][0]["code"] == "RAD"

    obs = bundle["entry"][1]["resource"]
    assert obs["category"][0]["coding"][0]["code"] == "imaging"
    assert "clear without focal consolidation" in obs["valueString"]
    print("  PASS: test_radiology_report_fhir_bundle")


def test_pathology_urinalysis_report_fhir_bundle():
    """Test 3: Pathology / Urinalysis report exports valid FHIR R4 bundle."""
    classification = DocumentClassification(
        category="Pathology",
        confidence=0.92,
        justification_quote="Urinalysis and Microscopic Examination",
    )
    urgency = ApparentUrgency(
        level="SOON",
        justification_quotes=["Trace protein and WBCs noted"],
        advisory_message="Values are outside standard reference range. Discuss with a clinician soon.",
    )
    lab_items = [
        ExtractedLabItem(
            id="urine-protein",
            test_name="Urine Protein",
            value="30",
            unit="mg/dL",
            reference_range_raw="Negative (<15)",
            reference_range_low=0.0,
            reference_range_high=15.0,
            computed_flag="ABOVE",
            is_critical=False,
            organ_id="kidneys",
            loinc_code="2888-6",
        ),
        ExtractedLabItem(
            id="urine-sp-grav",
            test_name="Urine Specific Gravity",
            value="1.020",
            unit="",
            reference_range_raw="1.005 - 1.030",
            reference_range_low=1.005,
            reference_range_high=1.030,
            computed_flag="WITHIN_RANGE",
            is_critical=False,
            organ_id="kidneys",
            loinc_code="2965-2",
        ),
    ]

    bundle = build_fhir_bundle(
        report_id="rpt-path-003",
        user_id="user-67890",
        classification=classification,
        urgency=urgency,
        lab_items=lab_items,
    )

    is_valid, errors = validate_fhir_bundle(bundle)
    assert is_valid, f"Pathology bundle validation failed with errors: {errors}"
    assert len(bundle["entry"]) == 3

    diag = bundle["entry"][0]["resource"]
    assert diag["category"][0]["coding"][0]["code"] == "PAT"

    # Verify JSON serializability
    serialized = json.dumps(bundle, indent=2)
    assert len(serialized) > 500
    deserialized = json.loads(serialized)
    assert deserialized["resourceType"] == "Bundle"
    print("  PASS: test_pathology_urinalysis_report_fhir_bundle")


if __name__ == "__main__":
    test_laboratory_report_fhir_bundle()
    test_radiology_report_fhir_bundle()
    test_pathology_urinalysis_report_fhir_bundle()
    print("\nAll 3 FHIR R4 bundle test suites passed successfully!")
