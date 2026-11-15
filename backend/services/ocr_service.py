import io
import re
from pathlib import Path
from typing import Optional

try:
    import pdfplumber
    PDFPLUMBER_AVAILABLE = True
except ImportError:
    PDFPLUMBER_AVAILABLE = False

try:
    from PIL import Image
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False


def extract_text_from_pdf(file_bytes: bytes) -> dict[str, str]:
    """
    Extracts text from a digital PDF using pdfplumber.
    Returns a dict of {page_number: page_text}.
    """
    if not PDFPLUMBER_AVAILABLE:
        raise RuntimeError("pdfplumber is not installed. Run: pip install pdfplumber")

    pages: dict[str, str] = {}
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for i, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""
            # Also extract tables as TSV-like text for better lab row parsing
            tables = page.extract_tables()
            if tables:
                for table in tables:
                    for row in table:
                        if row:
                            text += "\n" + "\t".join(
                                str(cell).strip() if cell else "" for cell in row
                            )
            pages[str(i)] = text.strip()
    return pages


def extract_text_from_image_via_gemini(
    file_bytes: bytes,
    mime_type: str,
    gemini_client,
    language: str = "en",
) -> dict[str, str]:
    """
    Uses Gemini multimodal vision to extract text from scanned images / photos.
    Returns {page: text} with page "1".
    Supports Tamil and Hindi OCR through Gemini's multilingual capability.
    """
    import base64

    lang_hint = {
        "ta": "The document may contain Tamil and/or English text.",
        "hi": "The document may contain Hindi and/or English text.",
        "en": "The document is in English.",
    }.get(language, "The document may contain multilingual text.")

    prompt = (
        f"{lang_hint}\n"
        "Extract all printed text from this medical document image exactly as it appears. "
        "Preserve table structure using tab separation. Preserve numbers, units, and "
        "reference ranges exactly as printed. Do not interpret or summarize. "
        "If no text is present, respond with: NO_TEXT_FOUND"
    )

    b64 = base64.b64encode(file_bytes).decode("utf-8")

    response = gemini_client.models.generate_content(
        model="gemini-2.0-flash",
        contents=[
            {
                "parts": [
                    {"inline_data": {"mime_type": mime_type, "data": b64}},
                    {"text": prompt},
                ]
            }
        ],
    )

    text = response.text.strip() if response.text else "NO_TEXT_FOUND"
    return {"1": text}


def is_scan_only(pages: dict[str, str]) -> bool:
    """
    Heuristic: if extracted text is too short across all pages,
    it's likely a raw scan with no recognized text.
    """
    total_chars = sum(len(t) for t in pages.values())
    return total_chars < 50


def estimate_text_density(text: str) -> float:
    """Return ratio of alphabetic characters to total characters."""
    if not text:
        return 0.0
    alpha = sum(1 for c in text if c.isalpha())
    return alpha / len(text)

