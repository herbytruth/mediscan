from typing import Optional, List
from pydantic import BaseModel, Field

ORGAN_IDS = [
    "liver",
    "kidneys",
    "heart",
    "thyroid",
    "pancreas",
    "lungs",
    "blood",
    "systemic",
    "brain",
    "bone_marrow",
    "prostate",
    "uterus",
    "adrenal",
    "pituitary",
    "unknown",
]

class SourceLocation(BaseModel):
    page: int = 1
    box: Optional[List[float]] = None  # [ymin, xmin, ymax, xmax] normalized 0-1
    raw_line: Optional[str] = None

class ExtractedLabItem(BaseModel):
    id: str = Field(..., description="Unique slug for this test row, e.g. 'haemoglobin'")
    test_name: str = Field(..., description="Test name exactly as printed on the report")
    test_name_localized: Optional[str] = None
    value: str = Field(..., description="Raw value string as printed on the report — NEVER rewritten")
    numeric_value: Optional[float] = None
    unit: Optional[str] = Field(None, description="Unit as printed; never silently converted")
    reference_range_raw: Optional[str] = Field(None, description="Reference range as printed, e.g. '4.0-6.0', '<200', 'Negative'")
    reference_range_low: Optional[float] = None
    reference_range_high: Optional[float] = None
    specimen: Optional[str] = None
    collected_date: Optional[str] = None
    lab_name: Optional[str] = None
    patient_age: Optional[str] = None
    patient_sex: Optional[str] = None
    method: Optional[str] = None
    report_stated_flag: Optional[str] = Field(None, description="Flag as printed: H / L / * / High / Low / Critical")
    computed_flag: str = Field(
        "NOT_STATED",
        description="Deterministic flag: WITHIN_RANGE | BELOW | ABOVE | NOT_STATED. Set by Python logic only, never by LLM."
    )
    is_critical: bool = False
    needs_review: bool = Field(False, description="True when extracted value does not match OCR source text")
    confidence: float = Field(1.0, ge=0.0, le=1.0)
    source_location: Optional[SourceLocation] = None
    loinc_code: Optional[str] = Field(None, description="Standard LOINC code for this laboratory observation")
    organ_id: Optional[str] = Field(
        None,
        description=(
            "Standard anatomical system this test is associated with. "
            "Must be one of: liver, kidneys, heart, thyroid, pancreas, lungs, "
            "blood, systemic, brain, bone_marrow, prostate, uterus, adrenal, pituitary, unknown. "
            "Systemic markers (e.g. WBC, CRP) use 'blood' or 'systemic'. "
            "LOINC guidance should inform this where available."
        )
    )
    anatomical_zone: Optional[str] = Field(
        None,
        description=(
            "Specific anatomical sub-region or zone for high-fidelity 3D placement. "
            "For echocardiography / heart: la_appendage_clot, left_atrium, mitral_valve, left_ventricle, pulmonary_artery."
        )
    )

class ExtractedRadiologyItem(BaseModel):
    modality: str = Field(..., description="E.g., X-Ray, MRI, CT, Ultrasound")
    body_part: str = Field(..., description="E.g., Chest, Brain, Abdomen")
    study_date: Optional[str] = None
    technique: Optional[str] = None
    findings: str = Field(..., description="Verbatim radiologist findings — never rewritten by LLM")
    impression: str = Field(..., description="Verbatim radiologist impression/conclusion — never rewritten by LLM")
    radiologist: Optional[str] = None
    comparison_studies: Optional[str] = None
    raw_scan_only: bool = Field(False, description="True when only an image was submitted with no written report text")
    primary_organ_id: Optional[str] = Field(None, description="Primary organ/system in the imaging study")
