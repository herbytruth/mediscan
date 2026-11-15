import requests, json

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

res = requests.post('http://127.0.0.1:8000/api/process-raw-text', json={
    'raw_text': report_text,
    'language': 'en',
    'user_id': 'test_user_01'
})

print('HTTP Status:', res.status_code)
if res.status_code == 200:
    data = res.json()
    print('Category:', data['classification']['category'])
    print('Urgency:', data['apparent_urgency']['level'])
    print('Advisory:', data['apparent_urgency']['advisory_message'])
    print('Total lab items:', len(data['lab_items']))
    for item in data['lab_items']:
        print(f"  - {item['test_name']}: {item['value']} {item['unit']} (Ref: {item['reference_range_raw']}) -> Computed: {item['computed_flag']} | Organ: {item['organ_id']}")
    print('\nDoctor Questions:')
    for q in data['doctor_questions']:
        print(f"  * {q['question_text']}")
else:
    print('Error:', res.text)
