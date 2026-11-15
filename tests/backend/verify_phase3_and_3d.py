"""
Verification script for 3D Anatomical Map & Phase 3 FHIR R4 Bundle.
"""

import urllib.request
import json
import os
from pathlib import Path

PDF_PATH = "C:/Users/manusri/.gemini/antigravity/brain/135e8cd2-63e5-4e8b-b461-651739dfcdf3/.user_uploaded/media_1794644153158_f0fa2a86.pdf"

def main():
    print("=== 1. VERIFY 3D ASSETS ===")
    liver_path = Path("frontend/public/models/liver.glb")
    lungs_path = Path("frontend/public/models/lungs.glb")
    license_path = Path("frontend/public/models/LICENSE-MODEL.md")

    assert liver_path.exists(), "liver.glb missing"
    assert lungs_path.exists(), "lungs.glb missing"
    assert license_path.exists(), "LICENSE-MODEL.md missing"

    liver_kb = round(os.path.getsize(liver_path) / 1024, 1)
    lungs_kb = round(os.path.getsize(lungs_path) / 1024, 1)
    total_mb = round((os.path.getsize(liver_path) + os.path.getsize(lungs_path)) / 1024 / 1024, 2)

    print(f"  Liver: {liver_kb} KB")
    print(f"  Lungs: {lungs_kb} KB")
    print(f"  Combined size: {total_mb} MB (Target < 5 MB: PASS)")
    assert total_mb < 5.0, "Total size exceeds 5 MB"

    print("\n=== 2. VERIFY FASTAPI HEALTH ===")
    req = urllib.request.urlopen("http://localhost:8000/health")
    assert req.status == 200
    health = json.loads(req.read().decode())
    print("  Health:", health)

    print("\n=== 3. VERIFY END-TO-END DOCUMENT PROCESSING & FHIR R4 BUNDLE ===")
    boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
    with open(PDF_PATH, "rb") as f:
        pdf_bytes = f.read()

    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="report.pdf"\r\n'
        f"Content-Type: application/pdf\r\n\r\n"
    ).encode("utf-8") + pdf_bytes + (
        f"\r\n--{boundary}\r\n"
        f'Content-Disposition: form-data; name="language"\r\n\r\n'
        f"en\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="user_id"\r\n\r\n'
        f"test-patient-001\r\n"
        f"--{boundary}--\r\n"
    ).encode("utf-8")

    doc_req = urllib.request.Request(
        "http://localhost:8000/api/process-document",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )

    with urllib.request.urlopen(doc_req) as resp:
        assert resp.status == 200
        analysis = json.loads(resp.read().decode())

    print(f"  Report ID: {analysis['report_id']}")
    print(f"  Category: {analysis['classification']['category']}")
    print(f"  Urgency: {analysis['apparent_urgency']['level']}")
    print(f"  Items extracted: {len(analysis['lab_items'])}")
    assert len(analysis["lab_items"]) >= 9

    # Verify FHIR Bundle
    fhir_json = analysis.get("fhir_bundle_json")
    assert fhir_json, "fhir_bundle_json is null or empty"
    bundle = json.loads(fhir_json)

    assert bundle["resourceType"] == "Bundle"
    assert bundle["type"] == "document"
    assert len(bundle["entry"]) == len(analysis["lab_items"]) + 1  # 1 DiagnosticReport + N Observations
    print(f"  FHIR R4 Bundle entries: {len(bundle['entry'])} (1 DiagnosticReport + {len(analysis['lab_items'])} Observations)")

    diag = bundle["entry"][0]["resource"]
    assert diag["resourceType"] == "DiagnosticReport"
    assert diag["category"][0]["coding"][0]["code"] == "LAB"
    assert len(diag["result"]) == len(analysis["lab_items"])

    # Verify each observation matches standard FHIR format
    for entry in bundle["entry"][1:]:
        obs = entry["resource"]
        assert obs["resourceType"] == "Observation"
        assert obs["status"] == "final"
        assert obs["code"]["text"]
        assert "interpretation" in obs
        if obs.get("bodySite"):
            assert len(obs["bodySite"]["text"]) > 0

    print("  FHIR R4 DiagnosticReport & Observations structure verified: PASS")

    # Verify Phase 4 Grounded Explanations
    assert len(analysis["explanations"]) > 0, "Explanations map should not be empty"
    first_expl = next(iter(analysis["explanations"].values()))
    assert first_expl["term_name"], "Missing term_name in explanation"
    assert first_expl["source_title"], "Missing source_title in explanation"
    assert first_expl["source_url"], "Missing source_url in explanation"
    print(f"  Grounded Explanations populated: {len(analysis['explanations'])} items with provenance (PASS)")

    print("\n=== 4. VERIFY PURGE ENDPOINT ===")
    purge_payload = json.dumps({"user_id": "test-patient-001"}).encode("utf-8")
    purge_req = urllib.request.Request(
        "http://localhost:8000/api/purge-user-data",
        data=purge_payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(purge_req) as resp:
        assert resp.status == 200
        purge_res = json.loads(resp.read().decode())
        print("  Purge Response:", purge_res)
        assert purge_res["success"] is True

    print("\n=== ALL VERIFICATIONS PASSED SUCCESSFULLY ===")

if __name__ == "__main__":
    main()
