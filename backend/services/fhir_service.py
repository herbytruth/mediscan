"""
FHIR R4 Bundle Service for MediScan.

Transforms extracted report data (DiagnosticReport + Observations) into
standards-compliant HL7 FHIR R4 JSON bundles and validates them against
the FHIR R4 specification schema.
"""

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
import jsonschema

from schemas.classification import DocumentClassification
from schemas.extraction import ExtractedLabItem, ExtractedRadiologyItem
from schemas.evaluation import ApparentUrgency

# Standard HL7 FHIR R4 Terminology Systems
SYSTEM_DIAGNOSTIC_SERVICE = "http://terminology.hl7.org/CodeSystem/v2-0074"
SYSTEM_OBSERVATION_CATEGORY = "http://terminology.hl7.org/CodeSystem/observation-category"
SYSTEM_INTERPRETATION = "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation"
SYSTEM_LOINC = "http://loinc.org"
SYSTEM_UCUM = "http://unitsofmeasure.org"
SYSTEM_SNOMED = "http://snomed.info/sct"

# Mapping categories to FHIR DiagnosticServiceSection codes
CATEGORY_TO_SERVICE_CODE = {
    "Laboratory": "LAB",
    "Radiology": "RAD",
    "Pathology": "PAT",
    "Cardiology": "ECG",
    "Other": "OTH",
}

# Standard SNOMED CT codes for anatomical organ_ids
ORGAN_TO_SNOMED = {
    "liver": {"code": "10200004", "display": "Liver structure"},
    "kidneys": {"code": "64033007", "display": "Kidney structure"},
    "heart": {"code": "80891009", "display": "Heart structure"},
    "lungs": {"code": "39607008", "display": "Lung structure"},
    "thyroid": {"code": "69748006", "display": "Thyroid gland structure"},
    "pancreas": {"code": "15776009", "display": "Pancreas structure"},
    "stomach": {"code": "69695003", "display": "Stomach structure"},
    "intestines": {"code": "113276009", "display": "Intestinal structure"},
    "brain": {"code": "12738006", "display": "Brain structure"},
    "bladder": {"code": "89837001", "display": "Urinary bladder structure"},
    "spleen": {"code": "78961009", "display": "Spleen structure"},
    "blood": {"code": "87612001", "display": "Blood structure"},
}

# FHIR R4 Bundle Minimal Strict JSON Schema
FHIR_R4_BUNDLE_SCHEMA: Dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "required": ["resourceType", "id", "type", "timestamp", "entry"],
    "properties": {
        "resourceType": {"type": "string", "enum": ["Bundle"]},
        "id": {"type": "string"},
        "type": {"type": "string", "enum": ["document", "collection", "transaction"]},
        "timestamp": {"type": "string", "format": "date-time"},
        "entry": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["fullUrl", "resource"],
                "properties": {
                    "fullUrl": {"type": "string"},
                    "resource": {
                        "type": "object",
                        "required": ["resourceType", "id", "status"],
                        "properties": {
                            "resourceType": {
                                "type": "string",
                                "enum": ["DiagnosticReport", "Observation", "Composition", "Patient"]
                            },
                            "id": {"type": "string"},
                            "status": {"type": "string"},
                        }
                    }
                }
            }
        }
    }
}


def build_observation_resource(
    item: ExtractedLabItem,
    report_id: str,
    patient_id: str,
    issued_iso: str,
) -> Dict[str, Any]:
    """Constructs a FHIR R4 Observation resource for an extracted lab item."""
    obs_id = f"obs-{item.id[:8]}"

    # Map interpretation flag
    interpretation_code = "N"
    interpretation_display = "Normal"
    if item.is_critical:
        interpretation_code = "CR"
        interpretation_display = "Critical"
    elif item.computed_flag == "ABOVE":
        interpretation_code = "H"
        interpretation_display = "High"
    elif item.computed_flag == "BELOW":
        interpretation_code = "L"
        interpretation_display = "Low"

    obs: Dict[str, Any] = {
        "resourceType": "Observation",
        "id": obs_id,
        "status": "final",
        "category": [
            {
                "coding": [
                    {
                        "system": SYSTEM_OBSERVATION_CATEGORY,
                        "code": "laboratory",
                        "display": "Laboratory",
                    }
                ]
            }
        ],
        "code": {
            "text": item.test_name,
            "coding": []
        },
        "subject": {
            "reference": f"Patient/{patient_id}",
            "display": "Anonymous Patient",
        },
        "effectiveDateTime": issued_iso,
        "issued": issued_iso,
        "interpretation": [
            {
                "coding": [
                    {
                        "system": SYSTEM_INTERPRETATION,
                        "code": interpretation_code,
                        "display": interpretation_display,
                    }
                ]
            }
        ],
    }

    # LOINC coding if present
    if item.loinc_code:
        obs["code"]["coding"].append({
            "system": SYSTEM_LOINC,
            "code": item.loinc_code,
            "display": item.test_name,
        })
    else:
        obs["code"]["coding"].append({
            "display": item.test_name,
        })

    # Value: Quantity or String
    try:
        numeric_val = float(item.value.replace(",", "").strip())
        obs["valueQuantity"] = {
            "value": numeric_val,
            "unit": item.unit or "",
            "system": SYSTEM_UCUM,
            "code": item.unit or "",
        }
    except (ValueError, AttributeError):
        obs["valueString"] = str(item.value)

    # Reference Range
    if item.reference_range_raw:
        range_entry: Dict[str, Any] = {"text": item.reference_range_raw}
        low_val = getattr(item, 'reference_range_low', None)
        high_val = getattr(item, 'reference_range_high', None)
        if low_val is not None:
            range_entry["low"] = {
                "value": low_val,
                "unit": item.unit or "",
                "system": SYSTEM_UCUM,
            }
        if high_val is not None:
            range_entry["high"] = {
                "value": high_val,
                "unit": item.unit or "",
                "system": SYSTEM_UCUM,
            }
        obs["referenceRange"] = [range_entry]

    # Anatomical BodySite from organ_id
    if item.organ_id and item.organ_id in ORGAN_TO_SNOMED:
        snomed = ORGAN_TO_SNOMED[item.organ_id]
        obs["bodySite"] = {
            "text": item.organ_id.capitalize(),
            "coding": [
                {
                    "system": SYSTEM_SNOMED,
                    "code": snomed["code"],
                    "display": snomed["display"],
                }
            ]
        }

    return obs


def build_radiology_observation_resource(
    item: ExtractedRadiologyItem,
    report_id: str,
    patient_id: str,
    issued_iso: str,
) -> Dict[str, Any]:
    """Constructs a FHIR R4 Observation resource for a radiology observation/finding."""
    obs_id = f"rad-obs-{uuid.uuid4().hex[:8]}"

    obs: Dict[str, Any] = {
        "resourceType": "Observation",
        "id": obs_id,
        "status": "final",
        "category": [
            {
                "coding": [
                    {
                        "system": SYSTEM_OBSERVATION_CATEGORY,
                        "code": "imaging",
                        "display": "Imaging",
                    }
                ]
            }
        ],
        "code": {
            "text": "Radiology Findings & Impression",
            "coding": [
                {
                    "system": SYSTEM_LOINC,
                    "code": "18748-4",
                    "display": "Diagnostic imaging study",
                }
            ]
        },
        "subject": {
            "reference": f"Patient/{patient_id}",
            "display": "Anonymous Patient",
        },
        "effectiveDateTime": issued_iso,
        "issued": issued_iso,
        "valueString": f"Findings: {item.findings}\nImpression: {item.impression}",
    }

    if item.technique:
        obs["note"] = [{"text": f"Technique: {item.technique}"}]

    return obs


def build_fhir_bundle(
    report_id: str,
    user_id: str,
    classification: DocumentClassification,
    urgency: ApparentUrgency,
    lab_items: List[ExtractedLabItem],
    radiology_items: Optional[List[ExtractedRadiologyItem]] = None,
    created_at: Optional[datetime] = None,
) -> Dict[str, Any]:
    """
    Constructs a complete HL7 FHIR R4 DiagnosticReport + Observation Bundle.
    """
    now = created_at or datetime.now(timezone.utc)
    issued_iso = now.isoformat()
    bundle_id = f"bundle-{report_id}"
    diag_id = f"diag-{report_id[:8]}"
    patient_id = f"pat-{user_id[:8]}" if user_id else "pat-anonymous"

    entries: List[Dict[str, Any]] = []
    observation_references: List[Dict[str, str]] = []

    # 1. Create Observation resources for Lab Items
    for item in lab_items:
        obs = build_observation_resource(item, report_id, patient_id, issued_iso)
        obs_ref = f"Observation/{obs['id']}"
        observation_references.append({"reference": obs_ref})
        entries.append({
            "fullUrl": f"urn:uuid:{obs['id']}",
            "resource": obs,
        })

    # 2. Create Observation resources for Radiology Items
    if radiology_items:
        for rad in radiology_items:
            obs = build_radiology_observation_resource(rad, report_id, patient_id, issued_iso)
            obs_ref = f"Observation/{obs['id']}"
            observation_references.append({"reference": obs_ref})
            entries.append({
                "fullUrl": f"urn:uuid:{obs['id']}",
                "resource": obs,
            })

    # 3. Create DiagnosticReport resource
    service_code = CATEGORY_TO_SERVICE_CODE.get(classification.category, "OTH")
    diag_report: Dict[str, Any] = {
        "resourceType": "DiagnosticReport",
        "id": diag_id,
        "status": "final",
        "category": [
            {
                "coding": [
                    {
                        "system": SYSTEM_DIAGNOSTIC_SERVICE,
                        "code": service_code,
                        "display": classification.category,
                    }
                ]
            }
        ],
        "code": {
            "text": f"{classification.category} Medical Report",
            "coding": [
                {
                    "system": SYSTEM_LOINC,
                    "code": "11502-2",
                    "display": "Laboratory report",
                }
            ]
        },
        "subject": {
            "reference": f"Patient/{patient_id}",
            "display": "Anonymous Patient",
        },
        "effectiveDateTime": issued_iso,
        "issued": issued_iso,
        "result": observation_references,
        "conclusion": f"Apparent report urgency: {urgency.level}. {urgency.advisory_message}",
    }

    # DiagnosticReport is always the first entry in a document bundle
    entries.insert(0, {
        "fullUrl": f"urn:uuid:{diag_id}",
        "resource": diag_report,
    })

    bundle: Dict[str, Any] = {
        "resourceType": "Bundle",
        "id": bundle_id,
        "type": "document",
        "timestamp": issued_iso,
        "entry": entries,
    }

    return bundle


def validate_fhir_bundle(bundle_dict: Dict[str, Any]) -> Tuple[bool, List[str]]:
    """
    Validates a FHIR R4 Bundle dictionary against the schema.
    Returns (is_valid, error_messages).
    """
    validator = jsonschema.Draft7Validator(FHIR_R4_BUNDLE_SCHEMA)
    errors = []
    for error in validator.iter_errors(bundle_dict):
        errors.append(f"{error.jsonpath}: {error.message}")

    # Additional HL7 FHIR semantic checks
    if bundle_dict.get("resourceType") != "Bundle":
        errors.append("Root resourceType must be 'Bundle'")

    entries = bundle_dict.get("entry", [])
    if not entries:
        errors.append("Bundle must contain at least one entry")
    else:
        first_res = entries[0].get("resource", {})
        if first_res.get("resourceType") != "DiagnosticReport":
            errors.append("First entry of clinical document bundle must be a DiagnosticReport")

    return (len(errors) == 0, errors)
