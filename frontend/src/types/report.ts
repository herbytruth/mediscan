export type DocumentCategory =
  | 'Laboratory'
  | 'Radiology'
  | 'Pathology'
  | 'ECG'
  | 'DischargeSummary'
  | 'Prescription'
  | 'EmergencyNote'
  | 'Other';

export type UrgencyLevel = 'ROUTINE' | 'SOON' | 'URGENT';

export type RangeFlag = 'WITHIN_RANGE' | 'BELOW' | 'ABOVE' | 'ABNORMAL' | 'NOT_STATED';

export interface SourceLocation {
  page: number;
  box?: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized
  raw_line?: string;
}

export interface ExtractedLabItem {
  id: string;
  test_name: string;
  test_name_localized?: string;
  value: string;
  numeric_value?: number | null;
  unit?: string;
  reference_range_raw?: string;
  reference_range_low?: number | null;
  reference_range_high?: number | null;
  specimen?: string;
  collected_date?: string;
  lab_name?: string;
  patient_age?: string;
  patient_sex?: string;
  method?: string;
  report_stated_flag?: string; // H / L / *
  computed_flag: RangeFlag;     // Deterministic
  is_critical: boolean;
  needs_review: boolean;
  confidence: number;           // 0.0 to 1.0
  source_location?: SourceLocation;
  organ_id?: string;
  anatomical_zone?: string;
  loinc_code?: string;
}

export interface ExtractedRadiologyItem {
  modality: string;
  body_part: string;
  study_date?: string;
  technique?: string;
  findings: string;
  impression: string;
  radiologist?: string;
  comparison_studies?: string;
  raw_scan_only?: boolean;
}

export interface DocumentClassification {
  category: DocumentCategory;
  confidence: number;
  justification_quote: string;
  page_count: number;
}

export interface EducationalExplanation {
  test_id: string;
  term_name: string;
  source_title: string;
  source_url: string;
  source_license: string;
  retrieval_date: string;
  explanation_text: string;
  is_machine_translated: boolean;
}

export interface DoctorQuestion {
  id: string;
  question_text: string;
  context_excerpt: string;
}

export interface ApparentUrgency {
  level: UrgencyLevel;
  justification_quotes: string[];
  advisory_message: string;
}

export interface MedicalReportAnalysis {
  report_id: string;
  classification: DocumentClassification;
  apparent_urgency: ApparentUrgency;
  lab_items: ExtractedLabItem[];
  radiology_item?: ExtractedRadiologyItem;
  explanations: Record<string, EducationalExplanation>;
  doctor_questions: DoctorQuestion[];
  created_at: string;
  fhir_bundle_json?: string;
}

