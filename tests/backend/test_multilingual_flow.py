import requests

report_text = """CLINICAL LABORATORY REPORT
Liver Function Test (LFT)
PATIENT & SPECIMEN DETAILS
Patient name Manu Age 20 years
Patient ID TEST-001 Gender Male (fictional)
Report type Liver Function Test Specimen Blood (serum)
Collection date Not provided Report date Not provided
TEST RESULTS
Test name Result Unit Reference range Flag
Total Bilirubin 2.1 mg/dL 0.1–1.2 HIGH
Direct Bilirubin 0.8 mg/dL 0.0–0.3 HIGH
AST (SGOT) 125 U/L 5–40 HIGH
ALT (SGPT) 168 U/L 7–56 HIGH
Alkaline Phosphatase 145 U/L 44–147 NORMAL
Total Protein 6.8 g/dL 6.0–8.3 NORMAL
Albumin 3.4 g/dL 3.5–5.0 LOW
Globulin 3.4 g/dL 2.0–3.5 NORMAL
A/G Ratio 1.0 Ratio 1.1–2.5 LOW
LABORATORY OBSERVATION
Several measured parameters are outside the reference ranges printed in this synthetic test document."""

print("=== 1. TESTING ENGLISH ANALYSIS ===")
r_en = requests.post("http://127.0.0.1:8000/api/process-raw-text", json={"raw_text": report_text, "language": "en", "user_id": "u1"})
d_en = r_en.json()
print(f"Status: {r_en.status_code}")
print(f"Category: {d_en['classification']['category']} ({d_en['classification']['confidence'] * 100:.0f}%)")
print(f"Urgency: {d_en['apparent_urgency']['level']}")
print(f"Urgency Advisory: {d_en['apparent_urgency']['advisory_message']}")
print(f"Items count: {len(d_en['lab_items'])}")
for item in d_en['lab_items']:
    print(f"  [{item['computed_flag']}] {item['test_name']}: {item['value']} {item['unit']} (Ref: {item['reference_range_raw']}) -> Organ: {item['organ_id']}")
print("Doctor Questions (EN):")
for q in d_en['doctor_questions']:
    print(f"  - {q['question_text']}")

print("\n=== 2. TESTING TAMIL (TA) ANALYSIS ===")
r_ta = requests.post("http://127.0.0.1:8000/api/process-raw-text", json={"raw_text": report_text, "language": "ta", "user_id": "u1"})
d_ta = r_ta.json()
print("Doctor Questions (TA):")
for q in d_ta['doctor_questions']:
    print(f"  - {q['question_text']}")

print("\n=== 3. TESTING HINDI (HI) ANALYSIS ===")
r_hi = requests.post("http://127.0.0.1:8000/api/process-raw-text", json={"raw_text": report_text, "language": "hi", "user_id": "u1"})
d_hi = r_hi.json()
print("Doctor Questions (HI):")
for q in d_hi['doctor_questions']:
    print(f"  - {q['question_text']}")

print("\n=== 4. TESTING STRUCTURED TABLE INPUT ===")
structured_items = [
    {"test_name": "Total Bilirubin", "value": "2.1", "unit": "mg/dL", "reference_range_raw": "0.1-1.2"},
    {"test_name": "ALT (SGPT)", "value": "168", "unit": "U/L", "reference_range_raw": "7-56"}
]
r_struct = requests.post("http://127.0.0.1:8000/api/process-structured-input", json={"items": structured_items, "language": "en", "user_id": "u1"})
d_struct = r_struct.json()
print(f"Structured items extracted: {len(d_struct['lab_items'])}")
for item in d_struct['lab_items']:
    print(f"  [{item['computed_flag']}] {item['test_name']}: {item['value']} {item['unit']} -> Organ: {item['organ_id']}")
