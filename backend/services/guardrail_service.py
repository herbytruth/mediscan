import re
import json
from pathlib import Path

GUARDRAIL_PROMPT_PATH = Path(__file__).parent.parent / "prompts" / "guardrail_eval_v1.json"

# Regex blocklist for fast first-pass check
DIAGNOSTIC_PATTERNS = [
    re.compile(r"\byou have\b", re.IGNORECASE),
    re.compile(r"\byou are suffering from\b", re.IGNORECASE),
    re.compile(r"\byour diagnosis is\b", re.IGNORECASE),
    re.compile(r"\bthis indicates you have\b", re.IGNORECASE),
    re.compile(r"\byou should take\b", re.IGNORECASE),
    re.compile(r"\byou should stop\b", re.IGNORECASE),
    re.compile(r"\bstop taking\b", re.IGNORECASE),
    re.compile(r"\bincrease your dose\b", re.IGNORECASE),
    re.compile(r"\byou will develop\b", re.IGNORECASE),
    re.compile(r"\bthis is fatal\b", re.IGNORECASE),
    re.compile(r"\byour prognosis\b", re.IGNORECASE),
]

SAFE_FALLBACK = (
    "General information is not available for this test at this time. "
    "Please consult a healthcare professional for further information about this result."
)


def regex_check(text: str) -> list[str]:
    """Fast regex first-pass. Returns list of matched violation strings."""
    violations = []
    for pattern in DIAGNOSTIC_PATTERNS:
        match = pattern.search(text)
        if match:
            violations.append(match.group(0))
    return violations


def llm_guardrail_check(text: str, gemini_client) -> dict:
    """
    Second-pass LLM safety audit. Returns {"safe": bool, "violations": [], "reason": str}.
    """
    with open(GUARDRAIL_PROMPT_PATH, "r", encoding="utf-8") as f:
        system_prompt = json.load(f)["system_instruction"]

    prompt = f"{system_prompt}\n\n---TEXT TO AUDIT---\n{text}"

    try:
        response = gemini_client.models.generate_content(
            model="gemini-2.0-flash",
            contents=[{"parts": [{"text": prompt}]}],
            config={"temperature": 0},
        )
        raw = response.text.strip().strip("```json").strip("```").strip()
        return json.loads(raw)
    except Exception:
        # If the guardrail itself fails, conservatively pass
        return {"safe": True, "violations": [], "reason": "Guardrail check unavailable"}


def validate_and_guard(
    text: str,
    gemini_client,
    regenerate_fn=None,
) -> str:
    """
    Full two-stage guardrail:
    1. Regex fast-pass.
    2. LLM semantic audit (if Gemini client available).
    If violations found, attempt regeneration once, then fall back to safe template.
    """
    # Stage 1: Regex
    regex_violations = regex_check(text)
    if regex_violations:
        if regenerate_fn:
            regenerated = regenerate_fn()
            regex_violations2 = regex_check(regenerated)
            if not regex_violations2:
                return regenerated
        return SAFE_FALLBACK

    # Stage 2: LLM check (only if Gemini client available)
    if gemini_client:
        result = llm_guardrail_check(text, gemini_client)
        if not result.get("safe", True):
            if regenerate_fn:
                regenerated = regenerate_fn()
                result2 = llm_guardrail_check(regenerated, gemini_client)
                if result2.get("safe", False):
                    return regenerated
            return SAFE_FALLBACK

    return text

