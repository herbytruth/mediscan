from typing import Literal
from pydantic import BaseModel, Field

DocumentCategory = Literal[
    'Laboratory',
    'Radiology',
    'Pathology',
    'ECG',
    'DischargeSummary',
    'Prescription',
    'EmergencyNote',
    'Other'
]

class DocumentClassification(BaseModel):
    category: DocumentCategory = Field(
        ...,
        description="The primary classification of the medical document."
    )
    confidence: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence score for the classification decision."
    )
    justification_quote: str = Field(
        ...,
        description="A direct one-line quote from the document proving the category."
    )
    page_count: int = Field(default=1, ge=1)

