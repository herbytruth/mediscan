import re
from schemas.extraction import ExtractedLabItem


def cross_verify_items(
    items: list[ExtractedLabItem],
    ocr_pages: dict[str, str],
) -> list[ExtractedLabItem]:
    """
    Re-checks each extracted value against the original OCR text.
    Sets needs_review=True when the value cannot be found verbatim on the stated page.
    """
    for item in items:
        page_key = str(item.source_location.page) if item.source_location else "1"
        page_text = ocr_pages.get(page_key, "")

        # Try to find the value verbatim in the page text
        value_escaped = re.escape(item.value.strip())
        found = bool(re.search(value_escaped, page_text))

        if not found and item.value.strip():
            item.needs_review = True

    return items

