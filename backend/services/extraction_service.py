import json
import re
import uuid
from pathlib import Path
from typing import Union
from schemas.extraction import ExtractedLabItem, ExtractedRadiologyItem, ORGAN_IDS

LAB_PROMPT_PATH = Path(__file__).parent.parent / "prompts" / "extraction_lab_v1.json"
RAD_PROMPT_PATH = Path(__file__).parent.parent / "prompts" / "extraction_rad_v1.json"

MAX_RETRIES = 2


def load_lab_prompt() -> str:
    with open(LAB_PROMPT_PATH, "r", encoding="utf-8") as f:
        return json.load(f)["system_instruction"]


def load_rad_prompt() -> str:
    with open(RAD_PROMPT_PATH, "r", encoding="utf-8") as f:
        return json.load(f)["system_instruction"]


def extract_lab_items(
    pages: dict[str, str],
    gemini_client,
    patient_sex: str | None = None,
    patient_age: str | None = None,
) -> list[ExtractedLabItem]:
    """
    Extracts structured lab test rows from OCR'd text using Gemini.
    Returns validated Pydantic models with organ_id included.
    """
    system_prompt = load_lab_prompt()
    combined_text = "\n---PAGE BREAK---\n".join(
        f"[Page {page}]\n{text}" for page, text in pages.items()
    )

    # Annotate with patient demographics if available (from report header)
    context = ""
    if patient_sex:
        context += f"Patient sex (from report): {patient_sex}\n"
    if patient_age:
        context += f"Patient age (from report): {patient_age}\n"

    full_prompt = f"{system_prompt}\n\n{context}---REPORT TEXT---\n{combined_text}"

    for attempt in range(MAX_RETRIES):
        response = gemini_client.models.generate_content(
            model="gemini-2.0-flash",
            contents=[{"parts": [{"text": full_prompt}]}],
            config={"temperature": 0},
        )

        raw = response.text.strip() if response.text else "[]"
        raw = raw.strip("```json").strip("```").strip()

        try:
            parsed_list = json.loads(raw)
            if not isinstance(parsed_list, list):
                raise ValueError("Expected JSON array")
            break
        except (json.JSONDecodeError, ValueError):
            if attempt == MAX_RETRIES - 1:
                return []

    items: list[ExtractedLabItem] = []
    for raw_item in parsed_list:
        # Sanitize organ_id to known values
        organ = raw_item.get("organ_id")
        if organ and organ not in ORGAN_IDS:
            organ = "unknown"
        raw_item["organ_id"] = organ

        if not raw_item.get("anatomical_zone"):
            raw_item["anatomical_zone"] = map_test_name_to_anatomical_zone(raw_item.get("test_name", ""))

        # Ensure stable ID
        if not raw_item.get("id"):
            raw_item["id"] = str(uuid.uuid4())[:8]

        # Force computed_flag to NOT_STATED — deterministic evaluation done later
        raw_item["computed_flag"] = "NOT_STATED"
        raw_item["is_critical"] = False

        try:
            items.append(ExtractedLabItem(**raw_item))
        except Exception:
            continue

    return items


def extract_radiology_item(
    pages: dict[str, str],
    gemini_client,
) -> ExtractedRadiologyItem | None:
    """
    Extracts structured radiology report fields from report text.
    """
    system_prompt = load_rad_prompt()
    combined_text = "\n---PAGE BREAK---\n".join(
        f"[Page {page}]\n{text}" for page, text in pages.items()
    )

    full_prompt = f"{system_prompt}\n\n---REPORT TEXT---\n{combined_text}"

    response = gemini_client.models.generate_content(
        model="gemini-2.0-flash",
        contents=[{"parts": [{"text": full_prompt}]}],
        config={"temperature": 0},
    )

    raw = response.text.strip() if response.text else "{}"
    raw = raw.strip("```json").strip("```").strip()

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        return None

    # Raw scan without text
    if parsed.get("raw_scan_only") is True:
        return ExtractedRadiologyItem(
            modality="Unknown",
            body_part="Unknown",
            findings="",
            impression="",
            raw_scan_only=True,
        )

    try:
        return ExtractedRadiologyItem(**parsed)
    except Exception:
        return None


ORGAN_KEYWORD_MAP = {
    # Liver
    "bilirubin": "liver",
    "ast": "liver",
    "sgot": "liver",
    "alt": "liver",
    "sgpt": "liver",
    "alkaline phosphatase": "liver",
    "alp": "liver",
    "ggt": "liver",
    "albumin": "liver",
    "globulin": "liver",
    "total protein": "liver",
    "a/g ratio": "liver",
    "lft": "liver",
    # Kidneys
    "creatinine": "kidneys",
    "bun": "kidneys",
    "blood urea nitrogen": "kidneys",
    "urea": "kidneys",
    "egfr": "kidneys",
    "uric acid": "kidneys",
    "kft": "kidneys",
    # Heart & Echocardiography
    "troponin": "heart",
    "ck-mb": "heart",
    "bnp": "heart",
    "nt-probnp": "heart",
    "thrombus": "heart",
    "clot": "heart",
    "la thrombus": "heart",
    "mitral": "heart",
    "regurgita": "heart",
    "vena contracta": "heart",
    "atrial": "heart",
    "atrium": "heart",
    "ventricle": "heart",
    "ventricular": "heart",
    "lvef": "heart",
    "lvedd": "heart",
    "lavi": "heart",
    "ejection fraction": "heart",
    "pulmonary artery": "heart",
    "pasp": "heart",
    "echocardiograph": "heart",
    "echo": "heart",
    # Pancreas
    "glucose": "pancreas",
    "hba1c": "pancreas",
    "amylase": "pancreas",
    "lipase": "pancreas",
    "insulin": "pancreas",
    # Thyroid
    "tsh": "thyroid",
    "t3": "thyroid",
    "t4": "thyroid",
    # Blood
    "haemoglobin": "blood",
    "hemoglobin": "blood",
    "hb": "blood",
    "wbc": "blood",
    "rbc": "blood",
    "platelet": "blood",
    "hematocrit": "blood",
    "mcv": "blood",
    "mch": "blood",
    "esr": "blood",
    "ferritin": "blood",
}


def map_test_name_to_organ(test_name: str) -> str:
    name_lower = test_name.lower().strip()
    for key, organ in ORGAN_KEYWORD_MAP.items():
        if key in name_lower:
            return organ
    return "unknown"


def map_test_name_to_anatomical_zone(test_name: str) -> str | None:
    name_lower = test_name.lower().strip()
    if any(k in name_lower for k in ("thrombus", "clot", "appendage", "mass")):
        return "la_appendage_clot"
    if any(k in name_lower for k in ("left atrial", "left atrium", "la diameter", "la anteroposterior", "lavi", "atrial volume")):
        return "left_atrium"
    if any(k in name_lower for k in ("mitral", "regurgita", "vena contracta", "regurgitant volume", "mr vena")):
        return "mitral_valve"
    if any(k in name_lower for k in ("ejection fraction", "lvef", "lvedd", "left ventricular", "left ventricle", "lv end")):
        return "left_ventricle"
    if any(k in name_lower for k in ("pulmonary artery", "systolic pressure", "pasp", "estimated pulmonary")):
        return "pulmonary_artery"
    return None


def extract_lab_items_deterministic(pages: dict[str, str]) -> list[ExtractedLabItem]:
    """
    Deterministic regex/table-based extraction fallback for lab reports.
    Extracts test rows with precision when LLM is unavailable or as verification.
    """
    import re
    from services.deterministic_eval import parse_range

    row_patterns = [
        re.compile(
            r"^(?P<name>[A-Za-z0-9\s/()\-–_]+?)\s+(?P<val>[\d.]+(?:\s*[xX*×]\s*[\d.]+)?)\s+(?P<unit>[A-Za-z0-9/%μuU²³]+(?:\/[A-Za-z0-9²³]+)?)\s+(?P<range>[\d.<>≥≤\-–—\s/()MFA-Za-z]+?)\s*(?P<flag>HIGH|LOW|NORMAL|CRITICAL|ABNORMAL|NEGATIVE|POSITIVE|\*|H|L)?$",
            re.IGNORECASE,
        ),
        re.compile(
            r"^(?P<name>[A-Za-z0-9\s/()\-–_]+?)\s+(?P<val>[\d.]+(?:\s*[xX*×]\s*[\d.]+)?)\s+(?P<unit>[A-Za-z0-9/%μuU²³]+(?:\/[A-Za-z0-9²³]+)?)\s+(?P<range>[\d.<>≥≤\-–—\s/()MFA-Za-z]+)$",
            re.IGNORECASE,
        ),
    ]

    items: list[ExtractedLabItem] = []
    seen_ids = set()

    for page_key, page_text in pages.items():
        try:
            page_num = int(page_key)
        except ValueError:
            page_num = 1

        for line in page_text.splitlines():
            line_str = line.strip()
            if not line_str or line_str.lower().startswith("test name") or line_str.lower().startswith("patient"):
                continue

            # First attempt: multiple spaces (>=2) or tab separated columns
            parts = [p.strip() for p in re.split(r"\t+|\s{2,}", line_str) if p.strip()]
            if len(parts) >= 3 and any(ch.isdigit() for ch in parts[1]):
                name = parts[0]
                val_str = parts[1]
                unit = parts[2] if len(parts) > 2 else None
                rng_raw = parts[3] if len(parts) > 3 else None
                flag = parts[4] if len(parts) > 4 else None
            else:
                matched = None
                for pat in row_patterns:
                    m = pat.match(line_str)
                    if m:
                        matched = m
                        break
                if not matched:
                    continue

                name = matched.group("name").strip()
                val_str = matched.group("val").strip()
                unit = matched.group("unit").strip()
                rng_raw = matched.group("range").strip() if "range" in matched.groupdict() else None
                flag = matched.group("flag").strip() if matched.groupdict().get("flag") else None

            # Skip header words
            if name.lower() in ("test name", "test", "investigation", "parameter"):
                continue

            try:
                num_val = float(val_str)
            except ValueError:
                m_num = re.search(r"(\d+(\.\d+)?)", val_str)
                num_val = float(m_num.group(1)) if m_num else None

            low, high = parse_range(rng_raw) if rng_raw else (None, None)
            organ_id = map_test_name_to_organ(name)
            anatomical_zone = map_test_name_to_anatomical_zone(name)

            slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
            if not slug or slug in seen_ids:
                slug = f"{slug}_{uuid.uuid4().hex[:4]}"
            seen_ids.add(slug)

            item = ExtractedLabItem(
                id=slug,
                test_name=name,
                value=val_str,
                numeric_value=num_val,
                unit=unit,
                reference_range_raw=rng_raw,
                reference_range_low=low,
                reference_range_high=high,
                report_stated_flag=flag,
                computed_flag="NOT_STATED",
                is_critical=False,
                needs_review=False,
                confidence=1.0,
                organ_id=organ_id,
                anatomical_zone=anatomical_zone,
                source_location={"page": page_num, "raw_line": line_str},
            )
            items.append(item)

    return items


def extract_from_structured_input(
    rows: list[dict],
) -> list[ExtractedLabItem]:
    """
    Converts user-provided quick-entry rows into validated ExtractedLabItem objects.
    No LLM used — user input is taken at face value.
    organ_id defaults to 'unknown' if not provided.
    """
    items = []
    import re
    from services.deterministic_eval import parse_range

    for row in rows:
        row.setdefault("id", str(uuid.uuid4())[:8])
        row["computed_flag"] = "NOT_STATED"
        row["is_critical"] = False
        test_name = row.get("test_name", "")
        if not row.get("organ_id") or row.get("organ_id") == "unknown":
            row["organ_id"] = map_test_name_to_organ(test_name)
        if not row.get("anatomical_zone"):
            row["anatomical_zone"] = map_test_name_to_anatomical_zone(test_name)
        if row.get("value") and "numeric_value" not in row:
            try:
                row["numeric_value"] = float(row["value"])
            except (ValueError, TypeError):
                m_num = re.search(r"(\d+(\.\d+)?)", str(row["value"]))
                row["numeric_value"] = float(m_num.group(1)) if m_num else None
        if row.get("reference_range_raw"):
            low, high = parse_range(row["reference_range_raw"])
            row.setdefault("reference_range_low", low)
            row.setdefault("reference_range_high", high)
        row.setdefault("confidence", 1.0)
        row.setdefault("needs_review", False)
        try:
            items.append(ExtractedLabItem(**row))
        except Exception:
            continue
    return items

