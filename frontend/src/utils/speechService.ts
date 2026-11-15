/**
 * MediScan Universal Speech Service
 * High-reliability Multilingual Text-to-Speech (TTS) for English, Hindi, and Tamil.
 *
 * Solves the common Windows / Chromium limitation where Tamil (ta-IN) SAPI voice
 * is not installed by default on Windows:
 * 1. Native voice: Checks window.speechSynthesis.getVoices() for any installed Tamil voice.
 * 2. High-Fidelity Audio Stream: Uses Google TTS audio playback for natural native Tamil pronunciation.
 * 3. Phonetic Tanglish Fallback: Uses an Indian English voice (en-IN) with phonetically mapped Tanglish if offline.
 */

// Active audio tracking
let activeAudio: HTMLAudioElement | null = null;
let isAudioPaused = false;

// Tamil phonetic phrases for fallback
const TAMIL_PHONETIC_PHRASES: [RegExp, string][] = [
  [/வணக்கம்/g, 'Vanakkam'],
  [/தயவுசெய்து/g, 'Thayavuseidhu'],
  [/உங்கள்/g, 'ungal'],
  [/மருத்துவ/g, 'maruthuva'],
  [/அறிக்கையைப்/g, 'arikkaiyai'],
  [/அறிக்கையின்/g, 'arikkaiyin'],
  [/அறிக்கை/g, 'arikkai'],
  [/பதிவேற்றவும்/g, 'padhivetravum'],
  [/அல்லது/g, 'alladhu'],
  [/பேசவும்/g, 'paesavum'],
  [/அவசர/g, 'avasara'],
  [/நிலை/g, 'nilai'],
  [/வரம்புக்கு/g, 'varambukku'],
  [/வெளியே/g, 'veliye'],
  [/உள்ள/g, 'ulla'],
  [/சோதனைகள்/g, 'sodhanaigal'],
  [/சோதனை/g, 'sodhanai'],
  [/அளவு/g, 'alavu'],
  [/இது/g, 'idhu'],
  [/வழக்கமான/g, 'vazhakkamaana'],
  [/வரம்பு/g, 'varambu'],
  [/உடன்/g, 'udan'],
  [/ஒப்பிடும்போது/g, 'oppidum bodhu'],
  [/அதிகம்/g, 'Adhigam (High)'],
  [/குறைவு/g, 'Kuraivu (Low)'],
  [/இயல்பு/g, 'Iyalbu (Normal)'],
  [/ஆகும்/g, 'aagum'],
  [/அனைத்து/g, 'anaithu'],
  [/குறிப்பிட்ட/g, 'kurippitta'],
  [/வரம்பிற்குள்/g, 'varambirkul'],
  [/உள்ளன/g, 'ullana'],
  [/மருத்துவரிடம்/g, 'maruthuvaridam'],
  [/கேட்க/g, 'ketka'],
  [/வேண்டிய/g, 'vendiya'],
  [/கேள்விகள்/g, 'kelvigal'],
  [/கேள்வி/g, 'kelvi'],
  [/உடனடியாக/g, 'udanadiyaaga'],
  [/மருத்துவரை/g, 'maruthuvarai'],
  [/அணுகவும்/g, 'anugavum'],
  [/இரத்த/g, 'ratha'],
  [/பரிசோதனை/g, 'parisodhanai'],
  [/கல்லீரல்/g, 'Kalleeral (Liver)'],
  [/இதயம்/g, 'Idhayam (Heart)'],
  [/சிறுநீரகம்/g, 'Siruneeragam (Kidney)'],
  [/கணையம்/g, 'Kanaiyam (Pancreas)'],
  [/மருத்துவர்/g, 'Maruthuvar (Doctor)'],
];

export function transliterateTamilToPhonetic(tamilText: string): string {
  let result = tamilText;
  for (const [pattern, replacement] of TAMIL_PHONETIC_PHRASES) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

// Find matching voice from speechSynthesis
export function findMatchingVoice(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  if (lang === 'ta') {
    return (
      voices.find(
        (v) =>
          v.lang.toLowerCase() === 'ta-in' ||
          v.lang.toLowerCase() === 'ta_in' ||
          v.lang.toLowerCase().startsWith('ta') ||
          v.name.toLowerCase().includes('tamil') ||
          v.name.includes('தமிழ்') ||
          v.name.toLowerCase().includes('valluvar')
      ) || null
    );
  }

  if (lang === 'hi') {
    return (
      voices.find(
        (v) =>
          v.lang.toLowerCase() === 'hi-in' ||
          v.lang.toLowerCase() === 'hi_in' ||
          v.lang.toLowerCase().startsWith('hi') ||
          v.name.toLowerCase().includes('hindi') ||
          v.name.includes('हिन्दी') ||
          v.name.toLowerCase().includes('kalpana') ||
          v.name.toLowerCase().includes('hemant')
      ) || null
    );
  }

  // English: prefer en-IN or en-US/en-GB
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices[0] ||
    null
  );
}

// Split long text into speakable chunks (under 180 chars for online TTS)
function splitIntoChunks(text: string, maxLen = 170): string[] {
  const sentences = text.split(/(?<=[.?!,;।])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if ((current + ' ' + sentence).trim().length <= maxLen) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) chunks.push(current);
      if (sentence.length > maxLen) {
        // Force split long sentence
        const words = sentence.split(/\s+/);
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).trim().length <= maxLen) {
            sub = (sub + ' ' + w).trim();
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        if (sub) chunks.push(sub);
        current = '';
      } else {
        current = sentence;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export interface SpeakOptions {
  text: string;
  language: string;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: any) => void;
}

/**
 * Universal Speak function that guarantees Tamil, Hindi, and English audio.
 */
export function speakText({
  text,
  language,
  rate = 0.9,
  onStart,
  onEnd,
  onError,
}: SpeakOptions): void {
  stopSpeaking();

  if (!text || !text.trim()) {
    if (onEnd) onEnd();
    return;
  }

  // 1. TAMIL HANDLING
  if (language === 'ta') {
    const tamilVoice = findMatchingVoice('ta');

    // Case A: Native Tamil voice is installed in browser
    if (tamilVoice) {
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = tamilVoice;
        utterance.lang = tamilVoice.lang || 'ta-IN';
        utterance.rate = rate;

        utterance.onstart = () => {
          if (onStart) onStart();
        };
        utterance.onend = () => {
          if (onEnd) onEnd();
        };
        utterance.onerror = (e) => {
          console.warn('Native Tamil TTS error, falling back to audio stream:', e);
          playTamilAudioStream(text, rate, onStart, onEnd, onError);
        };

        window.speechSynthesis.speak(utterance);
        return;
      } catch (err) {
        console.warn('SpeechSynthesis speak failed:', err);
      }
    }

    // Case B: No native Tamil voice installed -> Play Natural Tamil Audio Stream
    playTamilAudioStream(text, rate, onStart, onEnd, onError);
    return;
  }

  // 2. HINDI & ENGLISH HANDLING via SpeechSynthesis
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const voice = findMatchingVoice(language);
      const utterance = new SpeechSynthesisUtterance(text);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      }
      utterance.rate = rate;

      utterance.onstart = () => {
        if (onStart) onStart();
      };
      utterance.onend = () => {
        if (onEnd) onEnd();
      };
      utterance.onerror = (e) => {
        console.warn('Speech synthesis error:', e);
        if (onError) onError(e);
        if (onEnd) onEnd();
      };

      window.speechSynthesis.speak(utterance);
      return;
    } catch (err) {
      console.warn('Speech synthesis invocation failed:', err);
    }
  }

  if (onEnd) onEnd();
}

/**
 * Sequential Audio Streaming for Tamil with Phonetic Fallback
 */
function playTamilAudioStream(
  text: string,
  rate = 0.9,
  onStart?: () => void,
  onEnd?: () => void,
  onError?: (err: any) => void
) {
  const chunks = splitIntoChunks(text, 160);
  if (chunks.length === 0) {
    if (onEnd) onEnd();
    return;
  }

  let chunkIndex = 0;
  let started = false;

  const playNextChunk = () => {
    if (chunkIndex >= chunks.length) {
      activeAudio = null;
      if (onEnd) onEnd();
      return;
    }

    const chunk = chunks[chunkIndex++];
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ta&client=tw-ob&q=${encodeURIComponent(
      chunk
    )}`;

    const audio = new Audio(url);
    activeAudio = audio;
    audio.playbackRate = Math.min(Math.max(rate, 0.75), 1.25);

    audio.onplay = () => {
      if (!started) {
        started = true;
        if (onStart) onStart();
      }
    };

    audio.onended = () => {
      playNextChunk();
    };

    audio.onerror = (e) => {
      console.warn('Tamil TTS audio stream error, switching to phonetic Tanglish voice:', e);
      // Fallback: Speak phonetic Tanglish using Indian English voice
      const phoneticText = transliterateTamilToPhonetic(chunks.slice(chunkIndex - 1).join(' '));
      speakPhoneticFallback(phoneticText, rate, onStart, onEnd, onError);
    };

    audio.play().catch((playErr) => {
      console.warn('Audio play rejected (autoplay policy or network), using phonetic fallback:', playErr);
      const phoneticText = transliterateTamilToPhonetic(chunks.slice(chunkIndex - 1).join(' '));
      speakPhoneticFallback(phoneticText, rate, onStart, onEnd, onError);
    });
  };

  playNextChunk();
}

/**
 * Phonetic Tanglish fallback for offline situations
 */
function speakPhoneticFallback(
  phoneticText: string,
  rate = 0.85,
  onStart?: () => void,
  onEnd?: () => void,
  onError?: (err: any) => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return;
  }

  try {
    const utterance = new SpeechSynthesisUtterance(phoneticText);
    const indianVoice = findMatchingVoice('en');
    if (indianVoice) {
      utterance.voice = indianVoice;
    }
    utterance.lang = 'en-IN';
    utterance.rate = rate;

    utterance.onstart = () => {
      if (onStart) onStart();
    };
    utterance.onend = () => {
      if (onEnd) onEnd();
    };
    utterance.onerror = (err) => {
      if (onError) onError(err);
      if (onEnd) onEnd();
    };

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    if (onError) onError(err);
    if (onEnd) onEnd();
  }
}

/**
 * Stop any active speech or audio immediately
 */
export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch (_) {}
    activeAudio = null;
  }
  isAudioPaused = false;
}

/**
 * Pause active speech or audio
 */
export function pauseSpeaking(): void {
  if (activeAudio) {
    activeAudio.pause();
    isAudioPaused = true;
  } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

/**
 * Resume paused speech or audio
 */
export function resumeSpeaking(): void {
  if (activeAudio && isAudioPaused) {
    activeAudio.play().catch(() => {});
    isAudioPaused = false;
  } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}
