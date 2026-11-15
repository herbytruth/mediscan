import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import './i18n/i18n';
import { Header } from './components/layout/Header';
import { DisclaimerBanner } from './components/layout/DisclaimerBanner';
import { Footer } from './components/layout/Footer';
import { HomePage } from './pages/HomePage';
import { ResponsibleAiPage } from './pages/ResponsibleAiPage';
import { PrivacyConsentPage } from './pages/PrivacyConsentPage';
import { VoiceModeView } from './components/voice/VoiceModeView';
import { ISLExplainerView } from './components/sign/ISLExplainerView';
import { initAnonymousUser } from './services/firebase';
import type { MedicalReportAnalysis } from './types/report';

export const App: React.FC = () => {
  const { i18n } = useTranslation();
  const [currentTab, setCurrentTab] = useState<'home' | 'voice' | 'sign' | 'responsible-ai' | 'privacy'>('home');
  const [analysis, setAnalysis] = useState<MedicalReportAnalysis | null>(null);

  useEffect(() => {
    // Initialize anonymous session
    initAnonymousUser().catch((err) => {
      console.warn('Anonymous session initialization:', err);
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink selection:bg-brand-sage selection:text-ink">
      {/* Non-negotiable persistent medical disclaimer banner */}
      <DisclaimerBanner />

      {/* Main Header with Language Switcher */}
      <Header currentTab={currentTab} onSelectTab={setCurrentTab} />

      {/* Main Content Area */}
      <div className="flex-1">
        {currentTab === 'home' && (
          <HomePage
            currentAnalysis={analysis}
            onAnalysisComplete={(res) => setAnalysis(res)}
            onSelectVoiceMode={() => setCurrentTab('voice')}
            onSelectSignMode={() => setCurrentTab('sign')}
            language={i18n.language}
          />
        )}

        {currentTab === 'voice' && (
          <VoiceModeView
            analysis={analysis}
            language={i18n.language}
            onBackToHome={() => setCurrentTab('home')}
          />
        )}

        {currentTab === 'sign' && (
          <ISLExplainerView
            analysis={analysis}
            language={i18n.language}
            onBackToHome={() => setCurrentTab('home')}
          />
        )}

        {currentTab === 'responsible-ai' && <ResponsibleAiPage />}

        {currentTab === 'privacy' && (
          <PrivacyConsentPage onBackToHome={() => setCurrentTab('home')} />
        )}
      </div>

      {/* Footer with Instant Wipe & Data Policy */}
      <Footer
        onDataPurged={() => setAnalysis(null)}
        onOpenPrivacy={() => setCurrentTab('privacy')}
      />
    </div>
  );
};

export default App;

