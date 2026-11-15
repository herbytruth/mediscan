import type { MedicalReportAnalysis, ExtractedLabItem } from '../types/report';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export async function checkBackendHealth(): Promise<{ status: string; version: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/health`);
    if (!res.ok) throw new Error('Health check failed');
    return await res.json();
  } catch (err) {
    return { status: 'offline', version: 'unknown' };
  }
}

export async function processUploadedFile(
  file: File,
  language: string,
  userId: string
): Promise<MedicalReportAnalysis> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('language', language);
  formData.append('user_id', userId);

  const res = await fetch(`${API_BASE_URL}/api/process-document`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to process document');
  }

  return await res.json();
}

export async function processStructuredInput(
  items: Partial<ExtractedLabItem>[],
  language: string,
  userId: string
): Promise<MedicalReportAnalysis> {
  const res = await fetch(`${API_BASE_URL}/api/process-structured-input`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items,
      language,
      user_id: userId,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to process structured entry');
  }

  return await res.json();
}

export async function processRawTextInput(
  rawText: string,
  language: string,
  userId: string
): Promise<MedicalReportAnalysis> {
  const res = await fetch(`${API_BASE_URL}/api/process-raw-text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      raw_text: rawText,
      language,
      user_id: userId,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to process text input');
  }

  return await res.json();
}

export async function purgeAllUserData(userId: string): Promise<{ success: boolean; deleted_count: number }> {
  const res = await fetch(`${API_BASE_URL}/api/purge-user-data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId }),
  });

  if (!res.ok) {
    throw new Error('Failed to purge data');
  }

  return await res.json();
}

