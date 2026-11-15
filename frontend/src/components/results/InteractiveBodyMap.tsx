import React, { useState, useMemo } from 'react';
import type { ExtractedLabItem } from '../../types/report';

type OrganId =
  | 'liver' | 'kidneys' | 'heart' | 'thyroid' | 'pancreas'
  | 'lungs' | 'blood' | 'systemic' | 'brain' | 'adrenal'
  | 'prostate' | 'uterus' | 'bone_marrow' | 'pituitary' | 'unknown';

export interface OrganStatus {
  organId: OrganId;
  hasAbove: boolean;
  hasBelow: boolean;
  isCritical: boolean;
  items: ExtractedLabItem[];
}

interface InteractiveBodyMapProps {
  labItems: ExtractedLabItem[];
  onOrganClick: (organId: OrganId, status: OrganStatus) => void;
}

function buildOrganStatusMap(items: ExtractedLabItem[]): Map<OrganId, OrganStatus> {
  const map = new Map<OrganId, OrganStatus>();

  for (const item of items) {
    if (!item.organ_id) continue;
    const oid = item.organ_id as OrganId;

    const existing = map.get(oid) ?? {
      organId: oid,
      hasAbove: false,
      hasBelow: false,
      isCritical: false,
      items: [],
    };

    existing.items.push(item);
    if (item.computed_flag === 'ABOVE') existing.hasAbove = true;
    if (item.computed_flag === 'BELOW') existing.hasBelow = true;
    if (item.is_critical) existing.isCritical = true;

    map.set(oid, existing);
  }

  return map;
}

function getOrganColor(status: OrganStatus | undefined, isHovered: boolean): string {
  if (!status) return isHovered ? '#EAF3EF' : '#F1ECE5';
  if (status.isCritical) return '#FCEEED'; // state-urgent-bg
  if (status.hasAbove || status.hasBelow) return '#FEF3C7'; // state-caution-bg
  return isHovered ? '#DCEAE2' : '#EDF6F0'; // state-normal-bg
}

function getOrganStroke(status: OrganStatus | undefined, isHovered: boolean): string {
  if (!status) return isHovered ? '#286C68' : '#C8BEB4';
  if (status.isCritical) return '#A83836';
  if (status.hasAbove || status.hasBelow) return '#B45309';
  return '#2F7448';
}

function getOrganStrokeWidth(status: OrganStatus | undefined): number {
  if (!status) return 1.2;
  if (status.isCritical) return 2.8;
  if (status.hasAbove || status.hasBelow) return 2.2;
  return 1.8;
}

const PulseStyle = () => (
  <style>{`
    @keyframes organ-pulse-urgent {
      0%, 100% { opacity: 1; filter: drop-shadow(0 0 0px #A83836); }
      50% { opacity: 0.75; filter: drop-shadow(0 0 7px #A83836); }
    }
    @keyframes organ-pulse-caution {
      0%, 100% { opacity: 1; filter: drop-shadow(0 0 0px #B45309); }
      50% { opacity: 0.80; filter: drop-shadow(0 0 6px #B45309); }
    }
    @keyframes organ-pulse-normal {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.88; }
    }
    .organ-urgent { animation: organ-pulse-urgent 1.5s ease-in-out infinite; }
    .organ-caution { animation: organ-pulse-caution 2.4s ease-in-out infinite; }
    .organ-normal { animation: organ-pulse-normal 3.2s ease-in-out infinite; }
    .organ-path { cursor: pointer; transition: fill 0.2s, stroke 0.2s; }
  `}</style>
);

function getOrganClass(status: OrganStatus | undefined): string {
  if (!status) return 'organ-path';
  if (status.isCritical) return 'organ-path organ-urgent';
  if (status.hasAbove || status.hasBelow) return 'organ-path organ-caution';
  return 'organ-path organ-normal';
}

interface OrganPathProps {
  id: OrganId;
  d: string;
  label: string;
  status: OrganStatus | undefined;
  onOrganClick: (organId: OrganId, status: OrganStatus) => void;
}

const OrganPath: React.FC<OrganPathProps> = ({ id, d, label, status, onOrganClick }) => {
  const [hovered, setHovered] = useState(false);

  const fill = getOrganColor(status, hovered);
  const stroke = getOrganStroke(status, hovered);
  const strokeWidth = getOrganStrokeWidth(status);
  const hasData = Boolean(status);

  const handleClick = () => {
    if (status) onOrganClick(id, status);
  };

  return (
    <g role="button" aria-label={`${label}${status ? ` — ${status.items.length} test results` : ' (no data in report)'}`}>
      <path
        id={id}
        d={d}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        className={getOrganClass(status)}
        style={{ cursor: hasData ? 'pointer' : 'default' }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={handleClick}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleClick(); }}
        tabIndex={hasData ? 0 : -1}
        aria-disabled={!hasData}
      />
    </g>
  );
};

export const InteractiveBodyMap: React.FC<InteractiveBodyMapProps> = ({
  labItems,
  onOrganClick,
}) => {
  const organStatusMap = useMemo(() => buildOrganStatusMap(labItems), [labItems]);

  const organs: { id: OrganId; label: string; d: string }[] = [
    {
      id: 'brain',
      label: 'Brain',
      d: 'M100,22 C115,22 128,30 128,42 C128,56 118,66 100,67 C82,66 72,56 72,42 C72,30 85,22 100,22 Z',
    },
    {
      id: 'thyroid',
      label: 'Thyroid',
      d: 'M88,88 C88,82 93,80 100,80 C107,80 112,82 112,88 C112,96 107,98 100,98 C93,98 88,96 88,88 Z',
    },
    {
      id: 'heart',
      label: 'Heart',
      d: 'M85,120 C80,114 72,114 72,122 C72,128 78,134 85,140 C92,134 98,128 98,122 C98,114 90,114 85,120 Z',
    },
    {
      id: 'lungs',
      label: 'Lungs',
      d: 'M68,118 C60,118 55,124 55,132 C55,148 60,160 68,166 C76,172 82,168 84,160 L84,124 C82,118 76,118 68,118 Z M132,118 C140,118 145,124 145,132 C145,148 140,160 132,166 C124,172 118,168 116,160 L116,124 C118,118 124,118 132,118 Z',
    },
    {
      id: 'liver',
      label: 'Liver',
      d: 'M102,180 C118,176 136,180 142,192 C148,206 140,218 126,220 C112,222 100,214 100,202 C100,194 101,182 102,180 Z',
    },
    {
      id: 'pancreas',
      label: 'Pancreas',
      d: 'M80,210 C86,206 112,206 118,212 C122,216 120,222 112,224 C100,226 82,224 76,218 C72,213 75,212 80,210 Z',
    },
    {
      id: 'kidneys',
      label: 'Kidneys',
      d: 'M66,224 C60,224 56,230 56,238 C56,246 60,252 66,252 C72,252 76,246 76,238 C76,230 72,224 66,224 Z M134,224 C128,224 124,230 124,238 C124,246 128,252 134,252 C140,252 144,246 144,238 C144,230 140,224 134,224 Z',
    },
    {
      id: 'blood',
      label: 'Blood / Haematology',
      d: 'M96,100 C96,96 104,96 104,100 L104,270 C104,274 96,274 96,270 Z',
    },
    {
      id: 'adrenal',
      label: 'Adrenal Glands',
      d: 'M62,218 C60,214 64,212 68,212 C72,212 74,215 72,218 Z M128,218 C126,214 130,212 134,212 C138,212 140,215 138,218 Z',
    },
    {
      id: 'prostate',
      label: 'Prostate',
      d: 'M94,290 C94,284 106,284 106,290 C106,298 100,302 100,302 C100,302 94,298 94,290 Z',
    },
    {
      id: 'uterus',
      label: 'Uterus',
      d: 'M88,290 C88,280 112,280 112,290 C112,302 106,312 100,316 C94,312 88,302 88,290 Z',
    },
  ];

  return (
    <div className="medical-card p-6 sm:p-8 flex flex-col items-center select-none bg-white">
      <PulseStyle />

      <div className="w-full text-center space-y-1 mb-6">
        <h3 className="text-xl font-bold font-heading text-ink">
          Interactive Anatomy Navigator
        </h3>
        <p className="text-sm text-ink-muted">
          Tap any highlighted organ to inspect its associated tests and prepare doctor questions.
        </p>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap justify-center gap-4 mb-6 text-sm font-medium text-ink bg-paper-elevated px-4 py-2.5 rounded-xl border border-paper-border">
        <span className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-state-normal-bg border-2 border-state-normal inline-block" />
          <span>Within range</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-state-caution-bg border-2 border-state-caution inline-block" />
          <span>Out of range</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-state-urgent-bg border-2 border-state-urgent inline-block" />
          <span>Critical value</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-paper-elevated border border-ink-subtle inline-block" />
          <span className="text-ink-muted">No tests in report</span>
        </span>
      </div>

      {/* SVG Canvas */}
      <div className="w-full flex justify-center py-2">
        <svg
          viewBox="0 0 200 480"
          role="img"
          aria-label="Schematic human body map showing organ systems."
          className="w-full max-w-[260px] h-auto drop-shadow-xs"
        >
          {/* Subtle body silhouette */}
          <ellipse cx="100" cy="42" rx="30" ry="22" fill="#FAF9F6" stroke="#DCEAE2" strokeWidth="1.5" />
          <rect x="90" y="64" width="20" height="20" rx="4" fill="#FAF9F6" stroke="#DCEAE2" strokeWidth="1.5" />
          <rect x="58" y="84" width="84" height="230" rx="20" fill="#FAF9F6" stroke="#DCEAE2" strokeWidth="1.5" />
          <ellipse cx="100" cy="316" rx="44" ry="20" fill="#FAF9F6" stroke="#DCEAE2" strokeWidth="1.5" />

          {/* Organs */}
          {organs.map(({ id, label, d }) => (
            <OrganPath
              key={id}
              id={id}
              d={d}
              label={label}
              status={organStatusMap.get(id)}
              onOrganClick={onOrganClick}
            />
          ))}
        </svg>
      </div>

      <p className="text-xs sm:text-sm text-ink-muted mt-4 text-center max-w-md">
        Tap the pulsing organ to view the full clinical breakdown in the contextual drawer.
      </p>
    </div>
  );
};

export type { OrganId };
