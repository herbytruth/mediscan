import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, Mic, MicOff, Play, Pause, ArrowLeft } from 'lucide-react';
import type { MedicalReportAnalysis } from '../../types/report';
import {
  speakText,
  stopSpeaking,
  pauseSpeaking,
  resumeSpeaking,
} from '../../utils/speechService';

interface VoiceModeViewProps {
  analysis: MedicalReportAnalysis | null;
  language: string;
  onBackToHome: () => void;
  onTextDictated?: (text: string) => void;
}

export const VoiceModeView: React.FC<VoiceModeViewProps> = ({
  analysis,
  language,
  onBackToHome,
  onTextDictated,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(0.9); // Slightly slower for elderly comprehension
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [announcement, setAnnouncement] = useState<string>('');

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
      recognitionRef.current?.stop();
    };
  }, []);

  // Configure Speech Recognition
  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setAnnouncement('Microphone turned off.');
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setAnnouncement('Speech recognition is not supported in this browser. Please use keyboard text entry.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language === 'ta' ? 'ta-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        setAnnouncement('Microphone is listening. Speak your medical report values or questions clearly.');
      };

      recognition.onresult = (event: any) => {
        let current = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          current += event.results[i][0].transcript;
        }
        setLiveTranscript(current);
        if (onTextDictated && event.results[event.results.length - 1].isFinal) {
          onTextDictated(current);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsListening(false);
        setAnnouncement(`Microphone notice: ${event.error}`);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn('Failed to start speech recognition:', err);
      setIsListening(false);
    }
  };

  // Compile full spoken report text
  const compileReportSpeechText = (): string => {
    if (!analysis) {
      if (language === 'ta') {
        return 'வணக்கம். தயவுசெய்து உங்கள் மருத்துவ அறிக்கையைப் பதிவேற்றவும் அல்லது பேசவும்.';
      } else if (language === 'hi') {
        return 'नमस्ते। कृपया अपनी मेडिकल रिपोर्ट अपलोड करें या बोलकर बताएं।';
      }
      return 'Welcome to MediScan voice mode. Please upload a medical report or speak your test values.';
    }

    const parts: string[] = [];

    // 1. Urgency announcement
    const urgency = analysis.apparent_urgency;
    if (language === 'ta') {
      parts.push(`அறிக்கையின் அவசர நிலை: ${urgency.level}.`);
      parts.push(urgency.advisory_message);
    } else if (language === 'hi') {
      parts.push(`रिपोर्ट की तात्कालिकता: ${urgency.level}.`);
      parts.push(urgency.advisory_message);
    } else {
      parts.push(`Apparent report urgency: ${urgency.level}.`);
      parts.push(urgency.advisory_message);
    }

    // 2. Out-of-range observations
    const flagged = analysis.lab_items.filter(
      (i) => i.computed_flag === 'ABOVE' || i.computed_flag === 'BELOW' || i.is_critical
    );

    if (flagged.length > 0) {
      if (language === 'ta') {
        parts.push(`வரம்புக்கு வெளியே உள்ள சோதனைகள் ${flagged.length}:`);
      } else if (language === 'hi') {
        parts.push(`सामान्य सीमा से अलग ${flagged.length} परीक्षण:`);
      } else {
        parts.push(`There are ${flagged.length} test results outside the laboratory reference range:`);
      }

      for (const item of flagged) {
        const flag = item.computed_flag === 'ABOVE' ? 'High' : 'Low';
        parts.push(`${item.test_name}: measured ${item.value} ${item.unit || ''}, stated reference ${item.reference_range_raw || 'not stated'}, evaluated as ${flag}.`);
      }
    } else {
      if (language === 'ta') {
        parts.push('அனைத்து சோதனைகளும் குறிப்பிட்ட வரம்பிற்குள் உள்ளன.');
      } else if (language === 'hi') {
        parts.push('सभी परीक्षण प्रयोगशाला की सामान्य सीमा के भीतर हैं।');
      } else {
        parts.push('All extracted laboratory tests were evaluated within their stated reference range.');
      }
    }

    // 3. Doctor questions
    if (analysis.doctor_questions.length > 0) {
      if (language === 'ta') {
        parts.push('மருத்துவரிடம் கேட்க வேண்டிய கேள்விகள்:');
      } else if (language === 'hi') {
        parts.push('डॉक्टर से पूछने योग्य मुख्य प्रश्न:');
      } else {
        parts.push('Questions prepared for your physician consultation:');
      }

      for (let i = 0; i < analysis.doctor_questions.length; i++) {
        parts.push(`Question ${i + 1}: ${analysis.doctor_questions[i].question_text}`);
      }
    }

    return parts.join(' ');
  };

  const handleSpeak = () => {
    if (isPaused) {
      resumeSpeaking();
      setIsPaused(false);
      setIsSpeaking(true);
      return;
    }

    const fullText = compileReportSpeechText();
    speakText({
      text: fullText,
      language,
      rate: speechRate,
      onStart: () => {
        setIsSpeaking(true);
        setIsPaused(false);
        setAnnouncement('Reading medical report aloud.');
      },
      onEnd: () => {
        setIsSpeaking(false);
        setIsPaused(false);
        setAnnouncement('Finished audio readout.');
      },
      onError: (err) => {
        console.warn('VoiceMode speech error:', err);
        setIsSpeaking(false);
        setIsPaused(false);
      },
    });
  };

  const handlePause = () => {
    if (isSpeaking) {
      pauseSpeaking();
      setIsPaused(true);
      setIsSpeaking(false);
      setAnnouncement('Audio playback paused.');
    }
  };

  const handleStop = () => {
    stopSpeaking();
    setIsSpeaking(false);
    setIsPaused(false);
    setAnnouncement('Audio playback stopped.');
  };

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-8 select-none">
      {/* Accessibility Announcement Region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-paper-border pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-light text-brand text-xs font-bold uppercase tracking-wider mb-2">
            WCAG 2.2 AAA Audio Interface
          </div>
          <h1 className="text-3xl sm:text-4xl font-heading font-bold text-ink">
            Voice-First Accessibility Mode
          </h1>
          <p className="text-base sm:text-lg text-ink-muted mt-1">
            Optimized for elderly patients and individuals with visual impairments.
          </p>
        </div>

        <button
          onClick={onBackToHome}
          className="min-h-[48px] px-5 py-2.5 inline-flex items-center gap-2 text-brand hover:text-brand-hover hover:underline text-base font-semibold focus-ring rounded-xl border border-paper-border bg-white"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Exit Voice Mode</span>
        </button>
      </div>

      {/* Main High-Contrast Audio Controls Card */}
      <section className="bg-white border-2 border-brand rounded-3xl p-6 sm:p-10 shadow-md space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-brand text-white flex items-center justify-center">
              <Volume2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold font-heading text-ink">
                Audio Reader
              </h2>
              <p className="text-base text-ink-muted">
                {isSpeaking ? 'Currently reading aloud…' : isPaused ? 'Audio paused' : 'Ready to read report'}
              </p>
            </div>
          </div>

          {/* Speed Toggle */}
          <div className="flex items-center gap-2 bg-paper-elevated p-1.5 rounded-xl border border-paper-border">
            <span className="text-xs font-bold text-ink-muted px-2">Speed:</span>
            {[0.8, 1.0].map((rate) => (
              <button
                key={rate}
                onClick={() => setSpeechRate(rate)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-all focus-ring ${
                  speechRate === rate ? 'bg-brand text-white shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {rate === 0.8 ? 'Slow & Clear (0.8x)' : 'Normal (1.0x)'}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Audio Control Buttons (Large 56px touch targets) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            onClick={handleSpeak}
            className={`min-h-[56px] flex items-center justify-center gap-3 px-6 py-4 rounded-2xl text-lg font-bold text-white shadow-md focus-ring transition-transform active:scale-95 ${
              isSpeaking ? 'bg-brand-hover' : 'bg-brand hover:bg-brand-hover'
            }`}
          >
            <Play className="w-6 h-6 fill-white" />
            <span>{isPaused ? 'Resume Readout' : 'Read Report Aloud'}</span>
          </button>

          <button
            onClick={handlePause}
            disabled={!isSpeaking}
            className="min-h-[56px] flex items-center justify-center gap-3 px-6 py-4 rounded-2xl text-lg font-bold bg-paper-elevated border-2 border-paper-border text-ink hover:bg-paper disabled:opacity-40 focus-ring transition-colors"
          >
            <Pause className="w-6 h-6" />
            <span>Pause</span>
          </button>

          <button
            onClick={handleStop}
            disabled={!isSpeaking && !isPaused}
            className="min-h-[56px] flex items-center justify-center gap-3 px-6 py-4 rounded-2xl text-lg font-bold bg-state-urgent-bg border-2 border-state-urgent-border text-state-urgent hover:bg-red-100 disabled:opacity-40 focus-ring transition-colors"
          >
            <VolumeX className="w-6 h-6" />
            <span>Stop Audio</span>
          </button>
        </div>

        {/* Live Audio Transcript Box */}
        <div className="p-5 bg-paper rounded-2xl border border-paper-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Report Content Audio Summary
            </span>
            <span className="text-xs text-brand font-semibold capitalize">
              Language: {language === 'ta' ? 'தமிழ் (Tamil)' : language === 'hi' ? 'हिन्दी (Hindi)' : 'English'}
            </span>
          </div>
          <p className="text-base sm:text-lg text-ink font-medium leading-relaxed">
            {compileReportSpeechText()}
          </p>
        </div>
      </section>

      {/* Voice Dictation (Microphone) Section */}
      <section className="bg-white border border-paper-border rounded-3xl p-6 sm:p-10 shadow-xs space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white ${
              isListening ? 'bg-state-urgent animate-pulse' : 'bg-brand'
            }`}>
              {isListening ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-2xl font-bold font-heading text-ink">
                Voice Dictation & Questions
              </h2>
              <p className="text-base text-ink-muted">
                {isListening ? 'Listening… speak clearly into your microphone.' : 'Press below to dictate values or questions.'}
              </p>
            </div>
          </div>

          <button
            onClick={toggleListening}
            className={`min-h-[56px] px-8 py-3.5 rounded-2xl text-base font-bold flex items-center gap-3 focus-ring transition-all ${
              isListening
                ? 'bg-state-urgent text-white animate-pulse shadow-md'
                : 'bg-brand text-white hover:bg-brand-hover shadow-sm'
            }`}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>{isListening ? 'Stop Listening' : 'Start Push-to-Talk'}</span>
          </button>
        </div>

        {liveTranscript && (
          <div className="p-5 bg-brand-light/60 border border-brand-sage rounded-2xl space-y-2">
            <span className="text-xs font-bold text-brand uppercase tracking-wider">
              Live Dictation Transcript
            </span>
            <p className="text-lg font-medium text-ink">
              &ldquo;{liveTranscript}&rdquo;
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
