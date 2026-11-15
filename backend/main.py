import io
import json
import uuid
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Add parent to path for local imports
sys.path.insert(0, str(Path(__file__).parent))

from core.config import settings
from core.security import sanitize_phi_from_logs
from schemas.classification import DocumentClassification
from schemas.extraction import ExtractedLabItem, ExtractedRadiologyItem
from schemas.evaluation import MedicalReportAnalysis, ApparentUrgency

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "MediScan — Multilingual Medical Report Explainer Backend.\n\n"
        "Safety: This service extracts facts. It does not diagnose, predict, or prescribe."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Gemini client singleton
# ---------------------------------------------------------------------------
_gemini_client = None


def get_gemini_client():
    global _gemini_client
    if _gemini_client is not None:
        return _gemini_client

    if not settings.GEMINI_API_KEY:
        return None

    try:
        from google import genai
        _gemini_client = genai.Client(api_key=settings.GEMINI_API_KEY)
        return _gemini_client
    except Exception as e:
        print(f"[warn] Gemini client init failed: {e}")
        return None


# ---------------------------------------------------------------------------
# Firebase Admin / Firestore singleton
# ---------------------------------------------------------------------------
_firestore_db = None


def get_firestore_db():
    global _firestore_db
    if _firestore_db is not None:
        return _firestore_db

    sa_path = Path(__file__).parent / "service_account.json"
    if sa_path.exists():
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore
            if not firebase_admin._apps:
                cred = credentials.Certificate(str(sa_path))
                firebase_admin.initialize_app(cred, {
                    "projectId": "labscan-a8148",
                    "storageBucket": "labscan-a8148.firebasestorage.app",
                })
            _firestore_db = firestore.client()
            return _firestore_db
        except Exception as e:
            print(f"[warn] Firestore init: {e}")
            return None
    return None


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------
@app.get("/health")
def health_check():
    client = get_gemini_client()
    db = get_firestore_db()
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "gemini_connected": client is not None,
        "firestore_connected": db is not None,
        "project_id": "labscan-a8148",
    }


# ---------------------------------------------------------------------------
# Document upload & process
# ---------------------------------------------------------------------------
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/heic",
    "image/heif",
    "image/webp",
}


@app.post("/api/process-document", response_model=MedicalReportAnalysis)
async def process_document(
    file: UploadFile = File(...),
    language: str = Form(default="en"),
    user_id: str = Form(default="anon"),
):
    """
    Main pipeline: Upload → OCR → Classify → Extract → Flag → Urgency → Return.
    """
    from services.ocr_service import (
        extract_text_from_pdf,
        extract_text_from_image_via_gemini,
        is_scan_only,
    )
    from services.classifier_service import classify_document
    from services.extraction_service import (
        extract_lab_items,
        extract_radiology_item,
        extract_lab_items_deterministic,
    )
    from services.verification_service import cross_verify_items
    from services.deterministic_eval import evaluate_all_items, determine_urgency
    from services.rag_service import generate_doctor_questions

    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type: {file.content_type}. Allowed: PDF, JPG, PNG, HEIC.",
        )

    file_bytes = await file.read()
    if len(file_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 25 MB limit.")

    gemini = get_gemini_client()

    # 1. OCR
    try:
        if file.content_type == "application/pdf":
            pages = extract_text_from_pdf(file_bytes)
        else:
            if gemini is None:
                raise HTTPException(
                    status_code=503,
                    detail="GEMINI_API_KEY not configured. Cannot OCR image files.",
                )
            pages = extract_text_from_image_via_gemini(
                file_bytes, file.content_type, gemini, language
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR failed: {str(e)}")

    full_text = "\n".join(pages.values())

    # Scan-only radiology check
    if is_scan_only(pages):
        report_id = str(uuid.uuid4())
        return MedicalReportAnalysis(
            report_id=report_id,
            classification=DocumentClassification(
                category="Radiology",
                confidence=0.5,
                justification_quote="No text extracted — raw scan image detected.",
                page_count=len(pages),
            ),
            apparent_urgency=ApparentUrgency(
                level="ROUTINE",
                justification_quotes=[],
                advisory_message=(
                    "Only a scan image was uploaded without a written radiologist report. "
                    "Please upload the printed or PDF radiologist's report to continue."
                ),
            ),
            lab_items=[],
            radiology_item=ExtractedRadiologyItem(
                modality="Unknown",
                body_part="Unknown",
                findings="",
                impression="",
                raw_scan_only=True,
            ),
            created_at=datetime.now(timezone.utc).isoformat(),
        )

    # 2. Classify
    if gemini:
        classification = classify_document(full_text, gemini, page_count=len(pages))
    else:
        # Fallback rule-based classifier
        classification = _heuristic_classify(full_text, len(pages))

    # 3. Extract
    lab_items: list[ExtractedLabItem] = []
    radiology_item: Optional[ExtractedRadiologyItem] = None

    is_echo_or_cardiac = any(
        k in full_text.lower()
        for k in (
            "echo", "thrombus", "mitral", "ejection fraction", "lvef",
            "atrium", "ventricle", "echocardiograph", "clot", "regurgita", "pasp", "lavi"
        )
    )

    if classification.category in ("Laboratory",):
        if gemini:
            lab_items = extract_lab_items(pages, gemini)
        if not lab_items:
            lab_items = extract_lab_items_deterministic(pages)
        lab_items = cross_verify_items(lab_items, pages)

    elif classification.category == "Radiology":
        if gemini:
            radiology_item = extract_radiology_item(pages, gemini)
        # Also extract structured echo measurements when echocardiography or cardiac parameters are present
        if is_echo_or_cardiac:
            echo_items = []
            if gemini:
                echo_items = extract_lab_items(pages, gemini)
            if not echo_items:
                echo_items = extract_lab_items_deterministic(pages)
            if echo_items:
                lab_items = cross_verify_items(echo_items, pages)

    elif classification.category in ("DischargeSummary", "ECG", "EmergencyNote", "Other"):
        if gemini:
            lab_items = extract_lab_items(pages, gemini)
        if not lab_items:
            lab_items = extract_lab_items_deterministic(pages)
        lab_items = cross_verify_items(lab_items, pages)

    # 4. Deterministic flag + urgency evaluation
    patient_sex = None
    if lab_items:
        patient_sex = lab_items[0].patient_sex
    lab_items = evaluate_all_items(lab_items, patient_sex)
    urgency_data = determine_urgency(lab_items, full_text)

    # 5. Explanations (Phase 4 Grounded RAG) & Doctor questions
    from services.rag_service import batch_explain_items, explain_radiology_findings, generate_doctor_questions
    explanations = batch_explain_items(lab_items, language, gemini)
    if radiology_item and radiology_item.findings:
        rad_expls = explain_radiology_findings(radiology_item.findings, language, gemini)
        for rx in rad_expls:
            explanations[rx.test_id] = rx

    doctor_questions = []
    if lab_items:
        try:
            doctor_questions = generate_doctor_questions(lab_items, language, gemini)
        except Exception:
            doctor_questions = []

    report_id = str(uuid.uuid4())
    apparent_urgency = ApparentUrgency(**urgency_data)

    # 6. HL7 FHIR R4 Bundle generation
    from services.fhir_service import build_fhir_bundle
    fhir_bundle = build_fhir_bundle(
        report_id=report_id,
        user_id=user_id,
        classification=classification,
        urgency=apparent_urgency,
        lab_items=lab_items,
        radiology_items=[radiology_item] if radiology_item else None,
    )
    fhir_bundle_json = json.dumps(fhir_bundle, indent=2)

    # Persist in Firestore if available
    db = get_firestore_db()
    if db:
        try:
            db.collection("users").document(user_id).collection("reports").document(report_id).set({
                "report_id": report_id,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "category": classification.category,
                "urgency": apparent_urgency.level,
                "fhir_bundle": fhir_bundle,
            })
        except Exception as e:
            print(f"[warn] Firestore save error: {e}")

    return MedicalReportAnalysis(
        report_id=report_id,
        classification=classification,
        apparent_urgency=apparent_urgency,
        lab_items=lab_items,
        radiology_item=radiology_item,
        explanations=explanations,
        doctor_questions=doctor_questions,
        created_at=datetime.now(timezone.utc).isoformat(),
        fhir_bundle_json=fhir_bundle_json,
    )


# ---------------------------------------------------------------------------
# Structured / quick-entry input
# ---------------------------------------------------------------------------
class StructuredInputPayload(BaseModel):
    items: list[dict]
    language: str = "en"
    user_id: str = "anon"


@app.post("/api/process-structured-input", response_model=MedicalReportAnalysis)
def process_structured_input(payload: StructuredInputPayload):
    from services.extraction_service import extract_from_structured_input
    from services.deterministic_eval import evaluate_all_items, determine_urgency
    from services.rag_service import generate_doctor_questions

    lab_items = extract_from_structured_input(payload.items)
    lab_items = evaluate_all_items(lab_items)
    urgency_data = determine_urgency(lab_items, "")

    doctor_questions = []
    gemini = get_gemini_client()
    if gemini and lab_items:
        try:
            doctor_questions = generate_doctor_questions(lab_items, payload.language, gemini)
        except Exception:
            doctor_questions = []

    report_id = str(uuid.uuid4())
    classification = DocumentClassification(
        category="Laboratory",
        confidence=1.0,
        justification_quote="Manually entered structured data.",
        page_count=1,
    )
    apparent_urgency = ApparentUrgency(**urgency_data)

    from services.fhir_service import build_fhir_bundle
    fhir_bundle = build_fhir_bundle(
        report_id=report_id,
        user_id=payload.user_id,
        classification=classification,
        urgency=apparent_urgency,
        lab_items=lab_items,
    )

    from services.rag_service import batch_explain_items
    explanations = batch_explain_items(lab_items, payload.language, gemini)

    return MedicalReportAnalysis(
        report_id=report_id,
        classification=classification,
        apparent_urgency=apparent_urgency,
        lab_items=lab_items,
        explanations=explanations,
        doctor_questions=doctor_questions,
        created_at=datetime.now(timezone.utc).isoformat(),
        fhir_bundle_json=json.dumps(fhir_bundle, indent=2),
    )


# ---------------------------------------------------------------------------
# Raw text paste input
# ---------------------------------------------------------------------------
class RawTextPayload(BaseModel):
    raw_text: str
    language: str = "en"
    user_id: str = "anon"


@app.post("/api/process-raw-text", response_model=MedicalReportAnalysis)
def process_raw_text(payload: RawTextPayload):
    from services.classifier_service import classify_document
    from services.extraction_service import (
        extract_lab_items,
        extract_radiology_item,
        extract_lab_items_deterministic,
    )
    from services.verification_service import cross_verify_items
    from services.deterministic_eval import evaluate_all_items, determine_urgency
    from services.rag_service import generate_doctor_questions

    gemini = get_gemini_client()
    pages = {"1": payload.raw_text}

    classification = (
        classify_document(payload.raw_text, gemini)
        if gemini
        else _heuristic_classify(payload.raw_text, 1)
    )

    lab_items = []
    radiology_item = None

    if classification.category == "Radiology":
        if gemini:
            radiology_item = extract_radiology_item(pages, gemini)
    else:
        if gemini:
            lab_items = extract_lab_items(pages, gemini)
        if not lab_items:
            lab_items = extract_lab_items_deterministic(pages)
        lab_items = cross_verify_items(lab_items, pages)

    lab_items = evaluate_all_items(lab_items)
    urgency_data = determine_urgency(lab_items, payload.raw_text)

    doctor_questions = []
    if lab_items:
        try:
            doctor_questions = generate_doctor_questions(lab_items, payload.language, gemini)
        except Exception:
            doctor_questions = []

    report_id = str(uuid.uuid4())
    apparent_urgency = ApparentUrgency(**urgency_data)

    from services.fhir_service import build_fhir_bundle
    fhir_bundle = build_fhir_bundle(
        report_id=report_id,
        user_id=payload.user_id,
        classification=classification,
        urgency=apparent_urgency,
        lab_items=lab_items,
        radiology_items=[radiology_item] if radiology_item else None,
    )

    from services.rag_service import batch_explain_items, explain_radiology_findings
    explanations = batch_explain_items(lab_items, payload.language, gemini)
    if radiology_item and radiology_item.findings:
        rad_expls = explain_radiology_findings(radiology_item.findings, payload.language, gemini)
        for rx in rad_expls:
            explanations[rx.test_id] = rx

    return MedicalReportAnalysis(
        report_id=report_id,
        classification=classification,
        apparent_urgency=apparent_urgency,
        lab_items=lab_items,
        radiology_item=radiology_item,
        explanations=explanations,
        doctor_questions=doctor_questions,
        created_at=datetime.now(timezone.utc).isoformat(),
        fhir_bundle_json=json.dumps(fhir_bundle, indent=2),
    )


# ---------------------------------------------------------------------------
# Data purge
# ---------------------------------------------------------------------------
@app.post("/api/purge-user-data")
def purge_user_data(payload: dict = Body(...)):
    user_id = payload.get("user_id", "")
    deleted_count = 0

    # Purge user records from Firestore if connected
    db = get_firestore_db()
    if db and user_id:
        try:
            reports_ref = db.collection("users").document(user_id).collection("reports")
            for doc in reports_ref.stream():
                doc.reference.delete()
                deleted_count += 1
            db.collection("users").document(user_id).delete()
        except Exception as e:
            print(f"[warn] Firestore purge error: {e}")

    return {
        "success": True,
        "user_id": user_id,
        "deleted_count": deleted_count,
        "message": "All session artifacts and FHIR bundles permanently removed.",
    }


# ---------------------------------------------------------------------------
# FHIR Bundle Export Endpoint
# ---------------------------------------------------------------------------
@app.get("/api/reports/{report_id}/fhir")
def get_report_fhir(report_id: str, user_id: str = "anon"):
    db = get_firestore_db()
    if db and user_id:
        try:
            doc = db.collection("users").document(user_id).collection("reports").document(report_id).get()
            if doc.exists:
                data = doc.to_dict()
                if "fhir_bundle" in data:
                    return data["fhir_bundle"]
        except Exception:
            pass
    raise HTTPException(status_code=404, detail="FHIR bundle not found for specified report.")


# ---------------------------------------------------------------------------
# Heuristic fallback classifier (no Gemini)
# ---------------------------------------------------------------------------
def _heuristic_classify(text: str, page_count: int) -> DocumentClassification:
    text_lower = text.lower()
    if any(w in text_lower for w in ["x-ray", "mri", "ct scan", "ultrasound", "radiology", "radiologist", "findings:", "impression:"]):
        return DocumentClassification(
            category="Radiology", confidence=0.7,
            justification_quote="Keyword match: radiology/imaging terminology detected.",
            page_count=page_count,
        )
    if any(w in text_lower for w in ["haemoglobin", "hemoglobin", "creatinine", "glucose", "reference range", "result", "normal range"]):
        return DocumentClassification(
            category="Laboratory", confidence=0.75,
            justification_quote="Keyword match: lab test terminology detected.",
            page_count=page_count,
        )
    if any(w in text_lower for w in ["discharge summary", "discharged", "admitted", "inpatient"]):
        return DocumentClassification(
            category="DischargeSummary", confidence=0.7,
            justification_quote="Keyword match: discharge/inpatient terminology detected.",
            page_count=page_count,
        )
    return DocumentClassification(
        category="Other", confidence=0.3,
        justification_quote="No strong category indicator found.",
        page_count=page_count,
    )
