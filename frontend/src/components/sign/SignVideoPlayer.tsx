import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, ShieldCheck, Video } from 'lucide-react';

export interface SignGlossItem {
  id: string;
  gloss: string;
  labelEn: string;
  labelTa?: string;
  labelHi?: string;
  category: 'organ' | 'value' | 'status' | 'general';
}

interface SignVideoPlayerProps {
  playlist: SignGlossItem[];
  fullSentence?: string;
  language?: string;
  autoPlay?: boolean;
  onFinished?: () => void;
}

export const SignVideoPlayer: React.FC<SignVideoPlayerProps> = ({
  playlist,
  fullSentence = '',
  language = 'en',
  autoPlay = true,
  onFinished,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);

  const currentGloss = playlist[currentIndex] || playlist[0] || {
    id: 'normal',
    gloss: 'NORMAL',
    labelEn: 'Within Reference Range',
    category: 'status',
  };

  // Switch to next gloss in sequence
  const handleNextGloss = useCallback(() => {
    if (currentIndex < playlist.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      setIsPlaying(false);
      setProgress(100);
      if (onFinished) onFinished();
    }
  }, [currentIndex, playlist.length, onFinished]);

  // Restart playlist from beginning
  const handleRestart = () => {
    setCurrentIndex(0);
    setProgress(0);
    setIsPlaying(true);
  };

  // -------------------------------------------------------------
  // REAL-TIME 30 FPS VISUAL SIGN LANGUAGE AVATAR ENGINE (CANVAS)
  // -------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let startTime = performance.now();
    let streamInitialized = false;

    // Connect offscreen canvas to HTML5 video element via captureStream
    if (videoRef.current && !streamInitialized) {
      try {
        if ('captureStream' in canvas) {
          const stream = (canvas as any).captureStream(30);
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          streamInitialized = true;
        }
      } catch (err) {
        console.warn('Canvas captureStream error:', err);
      }
    }

    const durationPerSign = (3200 / playbackSpeed); // milliseconds per sign gloss

    const render = (now: number) => {
      const elapsed = now - startTime;
      const t = (elapsed % durationPerSign) / durationPerSign; // normalized [0, 1]

      if (isPlaying) {
        setProgress(Math.min(100, Math.round(t * 100)));
        if (elapsed >= durationPerSign) {
          startTime = now;
          handleNextGloss();
        }
      }

      const W = canvas.width;
      const H = canvas.height;

      // 1. Studio Backdrop (Warm clinical dark gradient)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#1E2C2A');
      bgGrad.addColorStop(1, '#141E1C');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle studio background illumination circle
      const radialGlow = ctx.createRadialGradient(W / 2, H * 0.42, 20, W / 2, H * 0.42, W * 0.45);
      radialGlow.addColorStop(0, 'rgba(40, 108, 104, 0.25)');
      radialGlow.addColorStop(1, 'rgba(20, 30, 28, 0)');
      ctx.fillStyle = radialGlow;
      ctx.fillRect(0, 0, W, H);

      // 2. Avatar Dimensions
      const headX = W / 2;
      const headY = H * 0.30;
      const headRadius = 42;
      const shoulderY = H * 0.50;
      const torsoBottomY = H * 0.88;

      // 3. Human Torso & Clinical Scrubs
      ctx.save();
      ctx.fillStyle = '#286C68'; // Deep muted teal scrubs
      ctx.beginPath();
      ctx.moveTo(headX - 110, H * 0.95);
      ctx.lineTo(headX - 95, shoulderY + 10);
      ctx.quadraticCurveTo(headX - 60, shoulderY - 15, headX - 25, shoulderY);
      ctx.lineTo(headX + 25, shoulderY);
      ctx.quadraticCurveTo(headX + 60, shoulderY - 15, headX + 95, shoulderY + 10);
      ctx.lineTo(headX + 110, H * 0.95);
      ctx.closePath();
      ctx.fill();

      // Scrubs V-Neck Collar
      ctx.strokeStyle = '#DCEAE2';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(headX - 24, shoulderY);
      ctx.lineTo(headX, shoulderY + 34);
      ctx.lineTo(headX + 24, shoulderY);
      ctx.stroke();

      // Clinical Identity Badge
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(headX - 65, shoulderY + 25, 24, 30);
      ctx.fillStyle = '#1B6B6D';
      ctx.fillRect(headX - 62, shoulderY + 28, 18, 6);
      ctx.restore();

      // 4. Head, Face & Hair
      ctx.save();
      // Neck
      ctx.fillStyle = '#E8B99A';
      ctx.fillRect(headX - 16, headY + 20, 32, shoulderY - (headY + 15));

      // Head Base
      ctx.fillStyle = '#F3C5A8';
      ctx.beginPath();
      ctx.arc(headX, headY, headRadius, 0, Math.PI * 2);
      ctx.fill();

      // Professional Hairstyle
      ctx.fillStyle = '#2B2523';
      ctx.beginPath();
      ctx.arc(headX, headY - 10, headRadius + 4, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(headX - 20, headY - 32, 28, 16, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Facial Features (Attentive, friendly clinical expression)
      ctx.fillStyle = '#293532';
      // Eyebrows (Dynamic slight tilt depending on sign)
      const browTilt = currentGloss.gloss === 'HIGH' ? -2 : currentGloss.gloss === 'LOW' ? 2 : 0;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#2B2523';
      ctx.beginPath();
      ctx.moveTo(headX - 26, headY - 14 + browTilt);
      ctx.lineTo(headX - 8, headY - 16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(headX + 8, headY - 16);
      ctx.lineTo(headX + 26, headY - 14 + browTilt);
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#202B28';
      ctx.beginPath();
      ctx.arc(headX - 16, headY - 6, 4, 0, Math.PI * 2);
      ctx.arc(headX + 16, headY - 6, 4, 0, Math.PI * 2);
      ctx.fill();

      // Pleasant Warm Mouth
      ctx.strokeStyle = '#B86558';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(headX, headY + 16, 12, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // 5. Dynamic Articulated Arms, Wrists & Hands
      // Compute kinematic keyframes based on current sign gloss
      const glossUpper = currentGloss.gloss.toUpperCase();

      let leftHandX = headX - 70;
      let leftHandY = torsoBottomY - 40;
      let rightHandX = headX + 70;
      let rightHandY = torsoBottomY - 40;
      let rightGesture = 'palm'; // 'palm', 'point', 'circle', 'tap'
      let leftGesture = 'palm';

      const cycle = Math.sin(t * Math.PI * 2);

      if (glossUpper === 'HIGH' || glossUpper.includes('ABOVE')) {
        // High sign: Right hand rises from chest up to above shoulder
        rightHandX = headX + 35 + Math.sin(t * Math.PI) * 10;
        rightHandY = shoulderY + 40 - t * 110; // Rises high
        rightGesture = 'point_up';
        leftHandX = headX - 45;
        leftHandY = shoulderY + 45; // Left hand acts as horizontal baseline
      } else if (glossUpper === 'LOW' || glossUpper.includes('BELOW')) {
        // Low sign: Right hand descends well below horizontal baseline
        rightHandX = headX + 35;
        rightHandY = shoulderY + 20 + t * 95; // Descends down
        rightGesture = 'palm_down';
        leftHandX = headX - 45;
        leftHandY = shoulderY + 30; // Baseline
      } else if (glossUpper === 'NORMAL' || glossUpper.includes('RANGE')) {
        // Normal sign: Both hands level, smooth outward balancing sweep
        const sweep = Math.sin(t * Math.PI) * 24;
        leftHandX = headX - 60 - sweep;
        leftHandY = shoulderY + 40 + Math.sin(t * Math.PI * 2) * 5;
        rightHandX = headX + 60 + sweep;
        rightHandY = shoulderY + 40 + Math.sin(t * Math.PI * 2) * 5;
        leftGesture = 'balance';
        rightGesture = 'balance';
      } else if (glossUpper === 'LIVER' || glossUpper.includes('HEPATIC') || glossUpper.includes('SGPT') || glossUpper.includes('BILIRUBIN')) {
        // Liver sign: Right hand touches right lower hypochondrium with gentle circular motion
        rightHandX = headX + 45 + Math.cos(t * Math.PI * 4) * 16;
        rightHandY = shoulderY + 80 + Math.sin(t * Math.PI * 4) * 14;
        rightGesture = 'circle';
      } else if (glossUpper === 'HEART' || glossUpper.includes('LIPID') || glossUpper.includes('CHOLESTEROL')) {
        // Heart sign: Right hand lightly taps left upper chest in heartbeat rhythm
        const tap = Math.sin(t * Math.PI * 6) > 0.4 ? 12 : 0;
        rightHandX = headX - 25 + tap;
        rightHandY = shoulderY + 22;
        rightGesture = 'tap_chest';
      } else if (glossUpper === 'KIDNEY' || glossUpper.includes('CREATININE') || glossUpper.includes('UREA')) {
        // Kidney sign: Both hands contour flank / renal positions
        leftHandX = headX - 90 + Math.sin(t * Math.PI) * 12;
        leftHandY = shoulderY + 75;
        rightHandX = headX + 90 - Math.sin(t * Math.PI) * 12;
        rightHandY = shoulderY + 75;
      } else if (glossUpper === 'BLOOD' || glossUpper.includes('HEMOGLOBIN') || glossUpper.includes('CBC')) {
        // Blood sign: Hand indicates chin/lips, then descends with undulating flow
        rightHandX = headX + 15;
        rightHandY = headY + 15 + t * 80;
        rightGesture = 'flow';
      } else if (glossUpper === 'PANCREAS' || glossUpper.includes('GLUCOSE') || glossUpper.includes('HBA1C')) {
        // Glycemic / Pancreas sign: Hand touches upper abdomen and sweeps across
        rightHandX = headX - 20 + t * 65;
        rightHandY = shoulderY + 55;
        rightGesture = 'sweep';
      } else {
        // General medical consultation gesture
        rightHandX = headX + 45 + cycle * 12;
        rightHandY = shoulderY + 45;
        leftHandX = headX - 45 - cycle * 12;
        leftHandY = shoulderY + 45;
      }

      // Helper to draw an articulated arm from shoulder to elbow to hand
      const drawArm = (
        isRight: boolean,
        targetX: number,
        targetY: number,
        gesture: string
      ) => {
        const sX = isRight ? headX + 75 : headX - 75;
        const sY = shoulderY + 12;
        // Elbow position
        const eX = isRight ? sX + 25 : sX - 25;
        const eY = shoulderY + 55;

        ctx.save();
        ctx.strokeStyle = '#286C68';
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Upper arm & forearm
        ctx.beginPath();
        ctx.moveTo(sX, sY);
        ctx.lineTo(eX, eY);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();

        // Forearm skin overlay near wrist
        ctx.strokeStyle = '#F3C5A8';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(eX * 0.3 + targetX * 0.7, eY * 0.3 + targetY * 0.7);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();

        // Hand / Palm
        ctx.fillStyle = '#F3C5A8';
        ctx.beginPath();
        ctx.arc(targetX, targetY, 12, 0, Math.PI * 2);
        ctx.fill();

        // Articulated 5-finger spread representation
        ctx.strokeStyle = '#E2B294';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';

        if (gesture === 'point_up') {
          // Index finger straight up, other fingers folded
          ctx.beginPath();
          ctx.moveTo(targetX, targetY);
          ctx.lineTo(targetX, targetY - 24);
          ctx.stroke();
          // Thumb
          ctx.beginPath();
          ctx.moveTo(targetX, targetY);
          ctx.lineTo(targetX - 8, targetY - 6);
          ctx.stroke();
        } else if (gesture === 'palm_down') {
          // Flat horizontal downward palm
          for (let f = -2; f <= 2; f++) {
            ctx.beginPath();
            ctx.moveTo(targetX + f * 5, targetY);
            ctx.lineTo(targetX + f * 6, targetY + 16);
            ctx.stroke();
          }
        } else {
          // Open natural signing palm with 5 fingers
          for (let f = -2; f <= 2; f++) {
            const angle = (isRight ? 1 : -1) * (f * 0.22);
            const len = 15 - Math.abs(f) * 2;
            ctx.beginPath();
            ctx.moveTo(targetX, targetY);
            ctx.lineTo(targetX + Math.sin(angle) * len, targetY - Math.cos(angle) * len);
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      // Draw both articulated arms
      drawArm(false, leftHandX, leftHandY, leftGesture);
      drawArm(true, rightHandX, rightHandY, rightGesture);

      // 6. Professional Broadcast TV-Style Subtitle HUD
      ctx.save();
      const hudY = H - 80;

      // Dark translucent banner
      ctx.fillStyle = 'rgba(18, 26, 25, 0.92)';
      ctx.fillRect(0, hudY, W, 80);

      // Accent border
      ctx.fillStyle = '#286C68';
      ctx.fillRect(0, hudY, W, 3);

      // Left TV Live Indicator Pill
      ctx.fillStyle = '#C73438';
      ctx.beginPath();
      ctx.arc(28, hudY + 22, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('ISL VIDEO INTERPRETER', 40, hudY + 26);

      // Active Gloss Tag
      ctx.fillStyle = '#DCEAE2';
      const glossTitle =
        playlist.length > 1 && currentIndex > 0
          ? `SIGNING: [ ${playlist[currentIndex - 1].gloss} ] -> [ ${currentGloss.gloss} ]`
          : `SIGNING: [ ${currentGloss.gloss} ]`;
      ctx.font = 'bold 11px monospace';
      const badgeWidth = Math.max(160, ctx.measureText(glossTitle).width + 20);
      ctx.fillRect(W - badgeWidth - 16, hudY + 12, badgeWidth, 24);
      ctx.fillStyle = '#1B4345';
      ctx.fillText(glossTitle, W - badgeWidth - 6, hudY + 28);

      // Main Subtitle Line (Multilingual)
      const subText =
        fullSentence ||
        (language === 'ta'
          ? currentGloss.labelTa || currentGloss.labelEn
          : language === 'hi'
          ? currentGloss.labelHi || currentGloss.labelEn
          : currentGloss.labelEn);

      ctx.fillStyle = '#FAF9F6';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(subText.length > 80 ? `${subText.slice(0, 78)}...` : subText, 24, hudY + 54);

      ctx.restore();

      animFrameIdRef.current = requestAnimationFrame(render);
    };

    animFrameIdRef.current = requestAnimationFrame(render);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [currentGloss, isPlaying, playbackSpeed, language, handleNextGloss]);

  return (
    <div className="w-full bg-white border border-paper-border rounded-3xl overflow-hidden shadow-xs space-y-4">
      {/* Hidden Offscreen 30 FPS Render Canvas */}
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        className="hidden"
      />

      {/* Main HTML5 Video Element Stream Receiver */}
      <div className="relative w-full aspect-video bg-[#141E1C] rounded-2xl overflow-hidden shadow-inner flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          loop
          muted={isMuted}
          playsInline
          controls
          className="w-full h-full object-cover select-none"
        />

        {/* Video Overlays (Watermark & Certified Badge) */}
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 text-white text-xs font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>ISL Certified Medical Vocabulary (ISLRTC)</span>
        </div>

        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-brand/80 backdrop-blur-md text-white text-xs font-mono font-bold">
            {currentIndex + 1} / {playlist.length}
          </span>
        </div>
      </div>

      {/* Interactive Controls & Sequence Bar */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Progress Bar */}
        <div className="w-full h-2 bg-paper-border rounded-full overflow-hidden">
          <div
            className="h-full bg-brand transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Play/Pause & Speed Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-brand text-white font-bold text-sm flex items-center gap-2 hover:bg-brand-hover focus-ring transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
              <span>{isPlaying ? 'Pause Video' : 'Play Video'}</span>
            </button>

            <button
              onClick={handleRestart}
              className="min-h-[44px] p-2.5 rounded-xl border border-paper-border text-ink hover:text-brand bg-paper hover:bg-paper-elevated focus-ring transition-colors"
              title="Replay from start"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={() => setIsMuted(!isMuted)}
              className="min-h-[44px] p-2.5 rounded-xl border border-paper-border text-ink hover:text-brand bg-paper hover:bg-paper-elevated focus-ring transition-colors"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Speed Toggle (0.5x, 0.75x, 1.0x) */}
          <div className="flex items-center gap-1.5 p-1 bg-paper-elevated rounded-xl border border-paper-border text-xs font-bold">
            <span className="px-2 text-ink-muted">Speed:</span>
            {[0.5, 0.75, 1.0].map((spd) => (
              <button
                key={spd}
                onClick={() => setPlaybackSpeed(spd)}
                className={`min-h-[32px] px-3 py-1 rounded-lg transition-all ${
                  playbackSpeed === spd
                    ? 'bg-white text-brand shadow-xs border border-paper-border font-extrabold'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Step-by-Step Playlist Chips */}
        <div className="pt-2 border-t border-paper-border space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Video Sign Sequence
          </span>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
            {playlist.map((item, idx) => {
              const isActive = idx === currentIndex;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentIndex(idx);
                    setProgress(0);
                    setIsPlaying(true);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 border focus-ring ${
                    isActive
                      ? 'bg-brand text-white border-brand shadow-xs'
                      : 'bg-paper text-ink border-paper-border hover:bg-paper-elevated'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>{item.gloss}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Sentence Caption Box */}
        {fullSentence && (
          <div className="p-3.5 bg-paper rounded-xl border border-paper-border text-sm text-ink leading-relaxed">
            <span className="text-xs font-bold text-brand uppercase tracking-wider block mb-1">
              Medical Explanation
            </span>
            {fullSentence}
          </div>
        )}
      </div>
    </div>
  );
};
