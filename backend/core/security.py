import re

# Regex patterns for redacting sensitive Protected Health Information (PHI)
PHONE_REGEX = re.compile(r'\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b')
AADHAAR_REGEX = re.compile(r'\b\d{4}\s?\d{4}\s?\d{4}\b')
EMAIL_REGEX = re.compile(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b')

def sanitize_phi_from_logs(text: str) -> str:
    """
    Sanitizes string before logging to prevent PHI leakage into stdout or cloud logging.
    """
    if not text:
        return ""
    sanitized = PHONE_REGEX.sub("[REDACTED_PHONE]", text)
    sanitized = AADHAAR_REGEX.sub("[REDACTED_ID]", sanitized)
    sanitized = EMAIL_REGEX.sub("[REDACTED_EMAIL]", sanitized)
    return sanitized

