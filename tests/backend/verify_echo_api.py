import urllib.request
import json

payload = {
    "language": "en",
    "user_id": "test_echo_user",
    "items": [
        {"test_name": "LA Thrombus Dimensions", "value": "18.0 x 12.0", "unit": "mm", "reference_range_raw": "0.0 (Absent)"},
        {"test_name": "Left Atrial (LA) Anteroposterior Diameter", "value": "46.0", "unit": "mm", "reference_range_raw": "27.0 - 40.0"},
        {"test_name": "Left Atrial Volume Index (LAVI)", "value": "44.0", "unit": "mL/m²", "reference_range_raw": "16.0 - 34.0"},
        {"test_name": "Mitral Regurgitation Vena Contracta Width", "value": "5.4", "unit": "mm", "reference_range_raw": "< 3.0"},
        {"test_name": "Left Ventricular Ejection Fraction (LVEF)", "value": "58.0", "unit": "%", "reference_range_raw": "52.0 - 72.0"},
        {"test_name": "Estimated Pulmonary Artery Systolic Pressure", "value": "38.0", "unit": "mmHg", "reference_range_raw": "< 30.0"},
    ]
}

data = json.dumps(payload).encode("utf-8")
req = urllib.request.Request("http://localhost:8000/api/process-structured-input", data=data, headers={"Content-Type": "application/json"})
resp = urllib.request.urlopen(req)
result = json.loads(resp.read().decode())

print("Status:", resp.status)
print("Urgency:", result["apparent_urgency"]["level"])
print("Items count:", len(result["lab_items"]))
for it in result["lab_items"]:
    print(f"  - {it['test_name']}: val={it['value']}, flag={it['computed_flag']}, critical={it['is_critical']}, organ={it['organ_id']}, zone={it['anatomical_zone']}")

assert result["apparent_urgency"]["level"] == "URGENT", "Urgency must be URGENT due to critical thrombus"
thrombus_it = next(i for i in result["lab_items"] if "thrombus" in i["test_name"].lower())
assert thrombus_it["computed_flag"] == "ABNORMAL"
assert thrombus_it["is_critical"] is True
assert thrombus_it["organ_id"] == "heart"
assert thrombus_it["anatomical_zone"] == "la_appendage_clot"

print("\nALL LIVE ECHO API ASSERTIONS PASSED SUCCESSFULLY!")
