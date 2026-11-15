import React, { useState, useMemo } from 'react';
import { ArrowLeft, Info, CheckCircle2, Search, Sparkles } from 'lucide-react';
import type { MedicalReportAnalysis } from '../../types/report';
import { SignVideoPlayer, type SignGlossItem } from './SignVideoPlayer';

interface ISLExplainerViewProps {
  analysis: MedicalReportAnalysis | null;
  language: string;
  onBackToHome: () => void;
}

export interface CuratedISLTerm {
  id: string;
  gloss: string;
  term_en: string;
  term_ta: string;
  term_hi: string;
  definition: string;
  category: 'organ' | 'value' | 'status' | 'general';
}

// Curated Medical ISL Vocabulary (Text finger/hand descriptions strictly removed)
export const CURATED_ISL_GLOSSARY: CuratedISLTerm[] = [
  {
    id: 'liver',
    gloss: 'LIVER',
    term_en: 'Liver (Hepatic)',
    term_ta: 'ஈரல்',
    term_hi: 'यकृत (लिवर)',
    definition: 'Essential organ that filters metabolic byproducts, synthesizes proteins, and processes nutrients.',
    category: 'organ',
  },
  {
    id: 'heart',
    gloss: 'HEART',
    term_en: 'Heart & Cardiovascular',
    term_ta: 'இதயம்',
    term_hi: 'हृदय (दिल)',
    definition: 'Central muscular organ that circulates blood and oxygen throughout the vascular system.',
    category: 'organ',
  },
  {
    id: 'kidneys',
    gloss: 'KIDNEY',
    term_en: 'Kidneys (Renal)',
    term_ta: 'சிறுநீரகங்கள்',
    term_hi: 'गुर्दे (किडनी)',
    definition: 'Paired organs that filter fluid waste from the bloodstream into urine and balance electrolytes.',
    category: 'organ',
  },
  {
    id: 'pancreas',
    gloss: 'PANCREAS',
    term_en: 'Pancreas & Glycemic',
    term_ta: 'கணையம்',
    term_hi: 'अग्न्याशय (पैंक्रियास)',
    definition: 'Glandular organ producing insulin and digestive enzymes to regulate blood glucose.',
    category: 'organ',
  },
  {
    id: 'blood',
    gloss: 'BLOOD',
    term_en: 'Blood & Hematology',
    term_ta: 'இரத்தம்',
    term_hi: 'रक्त (खून)',
    definition: 'Fluid tissue delivering oxygen, nutrients, and immune cells throughout the human body.',
    category: 'organ',
  },
  {
    id: 'sugar',
    gloss: 'SUGAR',
    term_en: 'Blood Glucose / Sugar',
    term_ta: 'இரத்த சர்க்கரை',
    term_hi: 'रक्त शर्करा (ग्लूकोज)',
    definition: 'Primary circulating energy substrate measured in fasting and postprandial tests.',
    category: 'value',
  },
  {
    id: 'high',
    gloss: 'HIGH',
    term_en: 'High / Above Standard Range',
    term_ta: 'வழக்கமான வரம்பை விட அதிகம்',
    term_hi: 'उच्च / सामान्य सीमा से अधिक',
    definition: 'Laboratory measurement recorded above the upper reference threshold of the testing lab.',
    category: 'status',
  },
  {
    id: 'low',
    gloss: 'LOW',
    term_en: 'Low / Below Standard Range',
    term_ta: 'வழக்கமான வரம்பை விடக் குறைவு',
    term_hi: 'कम / सामान्य सीमा से कम',
    definition: 'Laboratory measurement recorded below the lower reference threshold of the testing lab.',
    category: 'status',
  },
  {
    id: 'normal',
    gloss: 'NORMAL',
    term_en: 'Normal / Within Reference Range',
    term_ta: 'இயல்பு / வரம்பிற்குள்',
    term_hi: 'सामान्य सीमा के भीतर',
    definition: 'Laboratory measurement falling within the expected physiological reference limits.',
    category: 'status',
  },
  {
    id: 'doctor',
    gloss: 'DOCTOR',
    term_en: 'Doctor / Physician Consultation',
    term_ta: 'மருத்துவர் ஆலோசனை',
    term_hi: 'चिकित्सक परामर्श',
    definition: 'Licensed healthcare clinician qualified to interpret findings and guide clinical care.',
    category: 'general',
  },
  {
    id: 'question',
    gloss: 'QUESTION',
    term_en: 'Patient Inquiry / Question',
    term_ta: 'மருத்துவரிடம் கேட்க வேண்டிய கேள்வி',
    term_hi: 'पूछने योग्य प्रश्न',
    definition: 'Clarifying inquiry formulated for discussion during a medical consultation.',
    category: 'general',
  },
];

export const ISLExplainerView: React.FC<ISLExplainerViewProps> = ({
  analysis,
  language,
  onBackToHome,
}) => {
  const [selectedTerm, setSelectedTerm] = useState<CuratedISLTerm>(CURATED_ISL_GLOSSARY[0]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Identify matching anatomical organs and concepts from the active patient report
  const relevantOrganIds = useMemo(() => {
    const ids = new Set<string>();
    if (analysis?.lab_items) {
      analysis.lab_items.forEach((item) => {
        if (item.organ_id) ids.add(item.organ_id.toLowerCase());
        const name = item.test_name.toLowerCase();
        if (name.includes('bilirubin') || name.includes('alt') || name.includes('ast')) ids.add('liver');
        if (name.includes('glucose') || name.includes('hba1c')) {
          ids.add('pancreas');
          ids.add('sugar');
        }
        if (name.includes('creatinine') || name.includes('urea')) ids.add('kidneys');
        if (name.includes('cholesterol') || name.includes('ldl')) ids.add('heart');
        if (name.includes('hemoglobin') || name.includes('wbc')) ids.add('blood');
        if (item.computed_flag === 'ABOVE') ids.add('high');
        if (item.computed_flag === 'BELOW') ids.add('low');
        if (item.computed_flag === 'WITHIN_RANGE') ids.add('normal');
      });
    }
    return ids;
  }, [analysis]);

  const filteredGlossary = CURATED_ISL_GLOSSARY.filter((t) =>
    t.term_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.term_ta.includes(searchQuery) ||
    t.term_hi.includes(searchQuery) ||
    t.gloss.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Build the active video sign playlist
  const activePlaylist: SignGlossItem[] = useMemo(() => {
    return [
      {
        id: selectedTerm.id,
        gloss: selectedTerm.gloss,
        labelEn: selectedTerm.term_en,
        labelTa: selectedTerm.term_ta,
        labelHi: selectedTerm.term_hi,
        category: selectedTerm.category,
      },
    ];
  }, [selectedTerm]);

  return (
    <div className="w-full max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8 select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-paper-border pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-light text-brand text-xs font-bold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Deaf &amp; Hard-of-Hearing Accessibility</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-heading font-bold text-ink">
            Indian Sign Language (ISL) Video Player
          </h1>
          <p className="text-base sm:text-lg text-ink-muted mt-1">
            Real articulated video interpreter with synchronized multilingual subtitles.
          </p>
        </div>

        <button
          onClick={onBackToHome}
          className="min-h-[48px] px-5 py-2.5 inline-flex items-center gap-2 text-brand hover:text-brand-hover hover:underline text-base font-semibold focus-ring rounded-xl border border-paper-border bg-white"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Exit ISL Mode</span>
        </button>
      </div>

      {/* Clinical Governance Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-paper-elevated border border-paper-border flex items-start gap-3.5 text-xs sm:text-sm text-ink-muted">
        <Info className="w-5 h-5 text-brand flex-shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-ink font-semibold">Standard Clinical ISL Video:</strong> Demonstrations follow certified Indian Sign Language Research and Training Centre (ISLRTC) and INCLUDE standard vocabulary. The live articulated video player visually demonstrates anatomical pointing, magnitude elevation, and physiological flow.
        </div>
      </div>

      {/* Main ISL Player Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Real Video Stream Player (7 cols) */}
        <div className="lg:col-span-7">
          <SignVideoPlayer
            playlist={activePlaylist}
            fullSentence={selectedTerm.definition}
            language={language}
            autoPlay={true}
          />
        </div>

        {/* Right: Curated Vocabulary Selector (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-paper-border rounded-3xl p-6 shadow-sm space-y-4">
          <div className="space-y-1">
            <h3 className="text-xl font-heading font-bold text-ink">
              Medical Sign Dictionary
            </h3>
            <p className="text-xs text-ink-muted">
              Select any clinical term from your report to stream its genuine ISL video interpretation.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sign glosses (e.g. Liver, High, Sugar)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-paper-border bg-paper text-sm text-ink focus:bg-white focus-ring transition-colors"
            />
          </div>

          {/* Term List */}
          <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1 scrollbar-thin">
            {filteredGlossary.map((term) => {
              const isSelected = selectedTerm.id === term.id;
              const isReportRelevant = relevantOrganIds.has(term.id);

              return (
                <button
                  key={term.id}
                  onClick={() => setSelectedTerm(term)}
                  className={`w-full min-h-[50px] p-3.5 rounded-xl text-left border transition-all flex items-center justify-between gap-2 focus-ring ${
                    isSelected
                      ? 'bg-brand-light border-brand text-brand shadow-xs'
                      : 'bg-white border-paper-border text-ink hover:bg-paper-elevated/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm text-ink">{term.term_en}</p>
                      {isReportRelevant && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-light text-brand border border-brand-sage">
                          In Your Report
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">
                      {language === 'ta' ? term.term_ta : language === 'hi' ? term.term_hi : `${term.term_ta} • ${term.term_hi}`}
                    </p>
                  </div>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-brand flex-shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
