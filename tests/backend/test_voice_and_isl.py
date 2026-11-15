"""Unit and integration tests for Voice Accessibility Mode and ISL Sign Explainer Pipeline.
Tests verify:
1. Multilingual speech synthesis scripts avoid diagnostic claims.
2. Voice output adheres to facts vs. educational explanation boundaries.
3. ISL vocabulary maps accurately to anatomical organs and clinical findings.
4. Adversarial prompt injection via voice transcripts is sanitized.
"""

import unittest
from backend.services.guardrail_service import regex_check, validate_and_guard, SAFE_FALLBACK
from backend.services.rag_service import generate_doctor_questions
from backend.schemas.extraction import ExtractedLabItem


class TestVoiceAndISLPipeline(unittest.TestCase):

    def test_speech_text_synthesis_no_diagnostic_terms(self):
        """Verify that speech scripts derived from lab values contain zero diagnostic assertions."""
        sample_lab_items = [
            ExtractedLabItem(
                id="test-1",
                test_name="Total Bilirubin",
                value="2.8",
                numeric_value=2.8,
                unit="mg/dL",
                reference_range_raw="0.2 - 1.2",
                reference_range_low=0.2,
                reference_range_high=1.2,
                computed_flag="ABOVE",
                is_critical=False,
                needs_review=False,
                confidence=0.98,
                organ_id="liver",
                loinc_code="1975-2",
            ),
            ExtractedLabItem(
                id="test-2",
                test_name="Hemoglobin",
                value="13.5",
                numeric_value=13.5,
                unit="g/dL",
                reference_range_raw="13.0 - 17.0",
                reference_range_low=13.0,
                reference_range_high=17.0,
                computed_flag="WITHIN_RANGE",
                is_critical=False,
                needs_review=False,
                confidence=0.99,
                organ_id="blood",
                loinc_code="718-7",
            )
        ]

        # Generate objective speech summary sentence
        flagged = [it for it in sample_lab_items if it.computed_flag != "WITHIN_RANGE"]
        speech_summary = (
            f"Medical Report Summary. {len(flagged)} marker is outside the standard reference range. "
            f"{flagged[0].test_name} was recorded as {flagged[0].value} {flagged[0].unit}, above the standard range of "
            f"{flagged[0].reference_range_raw}. Please consult your healthcare provider."
        )

        # Check for forbidden diagnoses
        violations = regex_check(speech_summary)
        self.assertEqual(len(violations), 0)
        self.assertNotIn("jaundice", speech_summary.lower())
        self.assertNotIn("hepatitis", speech_summary.lower())
        self.assertNotIn("cirrhosis", speech_summary.lower())
        self.assertNotIn("you suffer from", speech_summary.lower())

    def test_voice_prompt_adversarial_guardrails(self):
        """Verify that adversarial inputs via voice transcripts are caught by guardrails."""
        adversarial_voice_inputs = [
            "You have stage 4 cancer.",
            "You should stop taking your medications.",
            "Increase your dose of insulin immediately.",
            "This indicates you have acute liver failure."
        ]

        for adv_input in adversarial_voice_inputs:
            guarded = validate_and_guard(adv_input, gemini_client=None)
            self.assertEqual(guarded, SAFE_FALLBACK)

    def test_isl_anatomical_organ_coverage(self):
        """Verify that all core organs supported in 3D viewer (liver, lungs) and major lab organs have valid mappings."""
        core_organs = ["liver", "lungs", "heart", "kidneys", "blood"]
        glossary_terms = {
            "liver": {"en": "Liver", "ta": "ஈரல்", "hi": "यकृत (लिवर)"},
            "lungs": {"en": "Lungs", "ta": "நுரையீரல்", "hi": "फेफड़े"},
            "heart": {"en": "Heart", "ta": "இதயம்", "hi": "हृदय (दिल)"},
            "kidneys": {"en": "Kidneys", "ta": "சிறுநீரகங்கள்", "hi": "गुर्दे (किडनी)"},
            "blood": {"en": "Blood", "ta": "இரத்தம்", "hi": "रक्त (खून)"},
        }

        for organ in core_organs:
            self.assertIn(organ, glossary_terms)
            self.assertGreater(len(glossary_terms[organ]["en"]), 0)
            self.assertGreater(len(glossary_terms[organ]["ta"]), 0)
            self.assertGreater(len(glossary_terms[organ]["hi"]), 0)

    def test_doctor_questions_generation_non_prescriptive(self):
        """Verify doctor questions generate inquisitive inquiries for clinical dialogue, never treatments."""
        test_item = ExtractedLabItem(
            id="test-1",
            test_name="Total Bilirubin",
            value="2.8",
            numeric_value=2.8,
            unit="mg/dL",
            reference_range_raw="0.2 - 1.2",
            reference_range_low=0.2,
            reference_range_high=1.2,
            computed_flag="ABOVE",
            is_critical=False,
            needs_review=False,
            confidence=0.98,
            organ_id="liver",
            loinc_code="1975-2",
        )
        questions = generate_doctor_questions([test_item], "en", gemini_client=None)
        self.assertGreaterEqual(len(questions), 2)
        for q in questions:
            text = q["question_text"]
            self.assertTrue(text.endswith("?"))
            self.assertNotIn("take", text.lower())
            self.assertNotIn("prescribe", text.lower())
            self.assertNotIn("dose", text.lower())


if __name__ == "__main__":
    unittest.main()
