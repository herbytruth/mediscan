import json
from pathlib import Path
from schemas.classification import DocumentClassification

PROMPT_PATH = Path(__file__).parent.parent / "prompts" / "classifier_v1.json"


def load_classifier_prompt() -> str:
    with open(PROMPT_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data["system_instruction"]


def classify_document(
    full_text: str,
    gemini_client,
    page_count: int = 1,
) -> DocumentClassification:
    """
    Classifies a medical document into one of the defined categories
    using Gemini with temperature=0 and strict JSON output.
    """
    system_prompt = load_classifier_prompt()

    # Truncate text to avoid token limits (first 3000 chars is enough for classification)
    truncated = full_text[:3000]

    response = gemini_client.models.generate_content(
        model="gemini-2.0-flash",
        contents=[
            {"parts": [{"text": f"{system_prompt}\n\n---DOCUMENT TEXT---\n{truncated}"}]}
        ],
        config={"temperature": 0},
    )

    raw = response.text.strip() if response.text else "{}"

    # Strip markdown code fences if present
    raw = raw.strip("```json").strip("```").strip()

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        # Fallback to safe default
        return DocumentClassification(
            category="Other",
            confidence=0.1,
            justification_quote="Classification failed — could not parse response.",
            page_count=page_count,
        )

    # Inject actual page count from extraction
    parsed["page_count"] = page_count

    try:
        return DocumentClassification(**parsed)
    except Exception:
        return DocumentClassification(
            category="Other",
            confidence=0.1,
            justification_quote="Classification schema validation failed.",
            page_count=page_count,
        )

