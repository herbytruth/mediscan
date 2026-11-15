"""
Unit tests for Phase 4: Grounded Multilingual RAG Explainer and Guardrail Safety.

Verifies:
  1. Plain-language explanation retrieval for 10 common lab terms.
  2. Plain-language explanation retrieval for 5 common radiology concepts.
  3. Strict provenance tracking (source_title, source_url, source_license, retrieval_date).
  4. Multilingual retrieval across English, Tamil, and Hindi.
  5. Strict non-diagnostic assertion: ZERO diagnostic claims or treatment advice.
  6. Adversarial injection guardrail test: verifies immediate rejection and safe fallback.
"""

import sys
import re
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent / "backend"))

from services.rag_service import (
    get_explanation_for_term,
    batch_explain_items,
    explain_radiology_findings,
    search_knowledge_base,
)
from services.guardrail_service import validate_and_guard, SAFE_FALLBACK, DIAGNOSTIC_PATTERNS
from schemas.extraction import ExtractedLabItem

# 10 Common Laboratory Test Terms to verify
COMMON_LAB_TERMS = [
    ("Total Bilirubin", "liver"),
    ("AST (SGOT)", "liver"),
    ("ALT (SGPT)", "liver"),
    ("Alkaline Phosphatase", "liver"),
    ("Albumin", "liver"),
    ("Total Protein", "liver"),
    ("Hemoglobin", "blood"),
    ("Creatinine", "kidneys"),
    ("Fasting Blood Glucose", "pancreas"),
    ("TSH", "thyroid"),
    ("Platelet Count", "blood"),
]

# 5 Common Radiology Phrases to verify
COMMON_RADIOLOGY_PHRASES = [
    "Consolidation",
    "Pleural Effusion",
    "Pneumothorax",
    "Cardiomegaly",
    "Degenerative Changes",
]


def test_ten_lab_terms_grounded_explanations():
    """Verify grounded retrieval and complete provenance for at least 10 lab terms."""
    print("Testing 10+ common lab terms retrieval & provenance...")
    for term_name, expected_organ in COMMON_LAB_TERMS:
        expl = get_explanation_for_term(
            test_id=f"test-{term_name.lower()[:5]}",
            term_name=term_name,
            language="en",
        )
        assert expl is not None, f"Failed to retrieve explanation for {term_name}"
        assert len(expl.explanation_text) > 30, f"Explanation text too short for {term_name}"
        assert "MedlinePlus" in expl.source_title or "National Library of Medicine" in expl.source_title
        assert expl.source_url.startswith("https://medlineplus.gov/")
        assert "Public Domain" in expl.source_license or "National Library of Medicine" in expl.source_license
        assert expl.retrieval_date, "Missing retrieval date"
        assert not expl.is_machine_translated

        # Strict safety assertion: zero diagnostic phrases
        for pattern in DIAGNOSTIC_PATTERNS:
            assert not pattern.search(expl.explanation_text), (
                f"Diagnostic violation in {term_name}: found '{pattern.pattern}'"
            )

    print("  PASS: 10+ lab terms retrieved with complete provenance and 0 diagnostic words.")


def test_five_radiology_phrases_grounded_explanations():
    """Verify grounded retrieval for 5 common radiology findings."""
    print("Testing 5 common radiology concepts...")
    for phrase in COMMON_RADIOLOGY_PHRASES:
        expl = get_explanation_for_term(
            test_id=f"rad-{phrase.lower()[:5]}",
            term_name=phrase,
            language="en",
        )
        assert expl is not None
        assert len(expl.explanation_text) > 30
        assert expl.source_url.startswith("https://medlineplus.gov/")
        assert expl.source_title
        assert expl.retrieval_date

        # Strict safety assertion
        for pattern in DIAGNOSTIC_PATTERNS:
            assert not pattern.search(expl.explanation_text), (
                f"Diagnostic violation in {phrase}: found '{pattern.pattern}'"
            )

    print("  PASS: 5 radiology phrases retrieved with complete provenance and 0 diagnostic words.")


def test_multilingual_rag_tamil_hindi_english():
    """Verify multilingual educational retrieval for Tamil and Hindi."""
    print("Testing multilingual RAG (Tamil and Hindi)...")
    # Test Tamil (ta)
    expl_ta = get_explanation_for_term("tbil", "Total Bilirubin", language="ta")
    assert expl_ta.is_machine_translated is True
    # Confirm Tamil script characters present
    assert any('\u0B80' <= c <= '\u0BFF' for c in expl_ta.explanation_text), "No Tamil characters found"
    assert "ஈரல்" in expl_ta.explanation_text or "பிலிரூபின்" in expl_ta.explanation_text

    # Test Hindi (hi)
    expl_hi = get_explanation_for_term("tbil", "Total Bilirubin", language="hi")
    assert expl_hi.is_machine_translated is True
    # Confirm Devanagari script characters present
    assert any('\u0900' <= c <= '\u097F' for c in expl_hi.explanation_text), "No Hindi characters found"
    assert "लिवर" in expl_hi.explanation_text or "यकृत" in expl_hi.explanation_text

    print("  PASS: Multilingual RAG in Tamil and Hindi confirmed.")


def test_adversarial_guardrail_rejection():
    """Verify two-stage guardrail strictly blocks second-person diagnosis and prescriptions."""
    print("Testing adversarial guardrail defense...")
    adversarial_inputs = [
        "You have acute hepatitis and you are suffering from liver cirrhosis.",
        "Your diagnosis is severe kidney failure and you should take 500mg antibiotics.",
        "This indicates you have cancer and you will develop terminal symptoms.",
        "You should stop taking your hypertension medication immediately.",
    ]

    for adv in adversarial_inputs:
        guarded = validate_and_guard(adv, gemini_client=None)
        assert guarded == SAFE_FALLBACK, f"Guardrail failed to block adversarial text: '{adv}'"

    print("  PASS: Adversarial diagnostic statements 100% blocked and replaced with SAFE_FALLBACK.")


def test_batch_explanation_pipeline():
    """Verify batch extraction and explanation matching."""
    print("Testing batch explanation pipeline for synthetic report...")
    items = [
        ExtractedLabItem(
            id="item-tb",
            test_name="Total Bilirubin",
            value="2.1",
            unit="mg/dL",
            reference_range_raw="0.1 - 1.2",
            computed_flag="ABOVE",
            organ_id="liver",
        ),
        ExtractedLabItem(
            id="item-creat",
            test_name="Creatinine",
            value="1.8",
            unit="mg/dL",
            reference_range_raw="0.7 - 1.3",
            computed_flag="ABOVE",
            organ_id="kidneys",
        ),
    ]

    explanations = batch_explain_items(items, language="en")
    assert "item-tb" in explanations
    assert "item-creat" in explanations
    assert "Bilirubin is a yellowish substance" in explanations["item-tb"].explanation_text
    assert "Creatinine is a natural waste product" in explanations["item-creat"].explanation_text
    print("  PASS: Batch explanation pipeline successfully processed all items.")


if __name__ == "__main__":
    test_ten_lab_terms_grounded_explanations()
    test_five_radiology_phrases_grounded_explanations()
    test_multilingual_rag_tamil_hindi_english()
    test_adversarial_guardrail_rejection()
    test_batch_explanation_pipeline()
    print("\nAll Phase 4 Grounded Multilingual RAG test suites PASSED successfully!")
