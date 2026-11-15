from typing import Literal, List, Dict, Optional
from pydantic import BaseModel, Field
from .classification import DocumentClassification
from .extraction import ExtractedLabItem, ExtractedRadiologyItem

UrgencyLevel = Literal['ROUTINE', 'SOON', 'URGENT']

class ApparentUrgency(BaseModel):
    level: UrgencyLevel
    justification_quotes: List[str]
    advisory_message: str

class EducationalExplanation(BaseModel):
    test_id: str
    term_name: str
    source_title: str
    source_url: str
    source_license: str
    retrieval_date: str
    explanation_text: str
    is_machine_translated: bool = False

class DoctorQuestion(BaseModel):
    id: str
    question_text: str
    context_excerpt: str

class MedicalReportAnalysis(BaseModel):
    report_id: str
    classification: DocumentClassification
    apparent_urgency: ApparentUrgency
    lab_items: List[ExtractedLabItem] = []
    radiology_item: Optional[ExtractedRadiologyItem] = None
    explanations: Dict[str, EducationalExplanation] = {}
    doctor_questions: List[DoctorQuestion] = []
    created_at: str
    fhir_bundle_json: Optional[str] = None

