import React from 'react';
import type { ExtractedLabItem } from '../types/report';
import {
  Activity,
  Droplets,
  Heart,
  Flame,
  Sparkles,
} from 'lucide-react';

export type DetectedOrganType = 'heart' | 'liver' | 'kidneys' | 'pancreas' | 'thyroid' | 'blood_vessel';

export interface OrganConfig {
  id: DetectedOrganType;
  label: string;
  hindi: string;
  tamil: string;
  icon: React.ElementType;
  primaryColor: string;
}

export const ORGAN_CONFIGS: Record<DetectedOrganType, OrganConfig> = {
  liver: {
    id: 'liver',
    label: 'Liver (Hepatic)',
    hindi: 'यकृत (लिवर)',
    tamil: 'ஈரல்',
    icon: Flame,
    primaryColor: '#6E221E',
  },
  kidneys: {
    id: 'kidneys',
    label: 'Kidneys (Renal)',
    hindi: 'गुर्दे (किडनी)',
    tamil: 'சிறுநீரகங்கள்',
    icon: Droplets,
    primaryColor: '#7A2828',
  },
  heart: {
    id: 'heart',
    label: 'Heart & Cardiovascular',
    hindi: 'हृदय (कार्डियो)',
    tamil: 'இதயம்',
    icon: Heart,
    primaryColor: '#8B1E24',
  },
  pancreas: {
    id: 'pancreas',
    label: 'Pancreas & Glycemic',
    hindi: 'अग्न्याशय (पैंक्रियास)',
    tamil: 'கணையம்',
    icon: Sparkles,
    primaryColor: '#D98A6C',
  },
  thyroid: {
    id: 'thyroid',
    label: 'Thyroid (Endocrine)',
    hindi: 'थायरॉयड',
    tamil: 'தைராய்டு',
    icon: Activity,
    primaryColor: '#9E2A2B',
  },
  blood_vessel: {
    id: 'blood_vessel',
    label: 'Bloodstream & CBC',
    hindi: 'रक्त वाहिका (सीबीसी)',
    tamil: 'இரத்த ஓட்டம்',
    icon: Droplets,
    primaryColor: '#590D12',
  },
};

export function classifyLabItemToOrgan(item: ExtractedLabItem): DetectedOrganType | null {
  const name = item.test_name.toLowerCase();
  const rawOrgan = (item.organ_id || '').toLowerCase();

  // 1. Pancreas / Glycemic
  if (
    rawOrgan === 'pancreas' ||
    name.includes('glucose') ||
    name.includes('hba1c') ||
    name.includes('sugar') ||
    name.includes('insulin') ||
    name.includes('c-peptide') ||
    name.includes('amylase') ||
    name.includes('lipase') ||
    name.includes('fbs') ||
    name.includes('ppbs') ||
    name.includes('rbs')
  ) {
    return 'pancreas';
  }

  // 2. Liver / Hepatic
  if (
    rawOrgan === 'liver' ||
    name.includes('sgpt') ||
    name.includes('alt') ||
    name.includes('sgot') ||
    name.includes('ast') ||
    name.includes('bilirubin') ||
    name.includes('alkaline phosphatase') ||
    name.includes('alp') ||
    name.includes('ggt') ||
    name.includes('albumin') ||
    name.includes('globulin') ||
    name.includes('protein') ||
    name.includes('lft')
  ) {
    return 'liver';
  }

  // 3. Kidneys / Renal
  if (
    rawOrgan === 'kidneys' ||
    rawOrgan === 'kidney' ||
    name.includes('creatinine') ||
    name.includes('urea') ||
    name.includes('uric acid') ||
    name.includes('bun') ||
    name.includes('egfr') ||
    name.includes('kft') ||
    name.includes('rft') ||
    name.includes('microalbumin')
  ) {
    return 'kidneys';
  }

  // 4. Heart & Cardiovascular / Lipids / Echocardiography
  if (
    rawOrgan === 'heart' ||
    name.includes('cholesterol') ||
    name.includes('ldl') ||
    name.includes('hdl') ||
    name.includes('vldl') ||
    name.includes('triglycerides') ||
    name.includes('lipid') ||
    name.includes('troponin') ||
    name.includes('ck-mb') ||
    name.includes('bnp') ||
    name.includes('thrombus') ||
    name.includes('clot') ||
    name.includes('mitral') ||
    name.includes('atrial') ||
    name.includes('atrium') ||
    name.includes('ventricle') ||
    name.includes('ventricular') ||
    name.includes('lvef') ||
    name.includes('lvedd') ||
    name.includes('lavi') ||
    name.includes('ejection fraction') ||
    name.includes('pulmonary artery') ||
    name.includes('pasp') ||
    name.includes('regurgita') ||
    name.includes('echo')
  ) {
    return 'heart';
  }

  // 5. Thyroid / Endocrine
  if (
    rawOrgan === 'thyroid' ||
    name.includes('tsh') ||
    name.includes('t3') ||
    name.includes('t4') ||
    name.includes('thyroid') ||
    name.includes('ft3') ||
    name.includes('ft4')
  ) {
    return 'thyroid';
  }

  // 6. Bloodstream & CBC
  if (
    rawOrgan === 'blood' ||
    rawOrgan === 'blood_vessel' ||
    rawOrgan === 'systemic' ||
    name.includes('hemoglobin') ||
    name.includes('hb') ||
    name.includes('wbc') ||
    name.includes('white blood') ||
    name.includes('rbc') ||
    name.includes('red blood') ||
    name.includes('platelet') ||
    name.includes('hematocrit') ||
    name.includes('pcv') ||
    name.includes('mcv') ||
    name.includes('mch') ||
    name.includes('mchc') ||
    name.includes('esr') ||
    name.includes('cbc') ||
    name.includes('neutrophil') ||
    name.includes('lymphocyte')
  ) {
    return 'blood_vessel';
  }

  return null;
}

export function resolveAnatomicalZone(item: ExtractedLabItem): string {
  if (item.anatomical_zone) return item.anatomical_zone;
  const name = item.test_name.toLowerCase();
  if (name.includes('thrombus') || name.includes('clot') || name.includes('mass') || name.includes('appendage')) {
    return 'la_appendage_clot';
  }
  if (name.includes('left atrial') || name.includes('left atrium') || name.includes('la diameter') || name.includes('lavi') || name.includes('anteroposterior')) {
    return 'left_atrium';
  }
  if (name.includes('mitral') || name.includes('regurgita') || name.includes('vena contracta') || name.includes('regurgitant volume')) {
    return 'mitral_valve';
  }
  if (name.includes('ejection fraction') || name.includes('lvef') || name.includes('lvedd') || name.includes('left ventricular') || name.includes('left ventricle') || name.includes('diastolic diameter')) {
    return 'left_ventricle';
  }
  if (name.includes('pulmonary artery') || name.includes('systolic pressure') || name.includes('pasp') || name.includes('estimated pulmonary')) {
    return 'pulmonary_artery';
  }
  return 'general';
}

export interface DetectedOrganGroup {
  organId: DetectedOrganType;
  config: OrganConfig;
  items: ExtractedLabItem[];
  hasHighOrLow: boolean;
  isCritical: boolean;
}

export function groupItemsByDetectedOrgan(labItems: ExtractedLabItem[]): DetectedOrganGroup[] {
  const groups = new Map<DetectedOrganType, ExtractedLabItem[]>();

  for (const item of labItems) {
    const organ = classifyLabItemToOrgan(item);
    if (!organ) continue;
    if (!groups.has(organ)) {
      groups.set(organ, []);
    }
    groups.get(organ)!.push(item);
  }

  const result: DetectedOrganGroup[] = [];
  groups.forEach((items, organId) => {
    const hasHighOrLow = items.some(
      (i) => i.computed_flag === 'ABOVE' || i.computed_flag === 'BELOW' || i.computed_flag === 'ABNORMAL' || i.is_critical
    );
    const isCritical = items.some((i) => i.is_critical || i.computed_flag === 'ABNORMAL');
    result.push({
      organId,
      config: ORGAN_CONFIGS[organId],
      items,
      hasHighOrLow,
      isCritical,
    });
  });

  return result;
}
