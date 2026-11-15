import React, { useState, useMemo, useRef, useEffect, Component, type ErrorInfo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Html, Float } from '@react-three/drei';
import * as THREE from 'three';
import { BodyMap2DFallback, type OrganId, type OrganStatus } from './BodyMap2DFallback';
import type { ExtractedLabItem, EducationalExplanation } from '../../types/report';
import { SignLanguageModal } from '../sign/SignLanguageModal';
import type { SignGlossItem } from '../sign/SignVideoPlayer';
import {
  Info,
  Sparkles,
  Volume2,
  Video,
} from 'lucide-react';

import {
  DetectedOrganType,
  groupItemsByDetectedOrgan,
  resolveAnatomicalZone,
} from '../../utils/organClassifier';
import { speakText } from '../../utils/speechService';

// ==========================================
// 2. ERROR BOUNDARY FOR WEBGL CRASH SAFETY
// ==========================================
interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ThreeErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(_: Error): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('3D Canvas WebGL context error caught gracefully:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

// Helper for speaking marker values aloud with universal Tamil, Hindi, and English support
function speakMarkerValue(item: ExtractedLabItem, organLabel: string, lang: string) {
  const isAbnormal = item.computed_flag === 'ABNORMAL' || item.is_critical;
  const flagText = isAbnormal
    ? 'Critical Abnormal Finding'
    : item.computed_flag === 'ABOVE'
    ? 'High'
    : item.computed_flag === 'BELOW'
    ? 'Low'
    : 'Normal';

  let text = '';
  if (lang === 'ta') {
    const flagTa = isAbnormal
      ? 'அவசர மருத்துவக் கவனிப்பு தேவைப்படும் மாறுபட்ட அளவு'
      : item.computed_flag === 'ABOVE'
      ? 'அதிகம்'
      : item.computed_flag === 'BELOW'
      ? 'குறைவு'
      : 'இயல்பு';
    text = `${item.test_name} அளவு ${item.value} ${item.unit || ''}, இது வழக்கமான வரம்பு ${item.reference_range_raw || 'வரம்பு'} உடன் ஒப்பிடும்போது ${flagTa} ஆகும்.`;
  } else if (lang === 'hi') {
    const flagHi = isAbnormal
      ? 'महत्वपूर्ण असामान्य निष्कर्ष'
      : item.computed_flag === 'ABOVE'
      ? 'उच्च'
      : item.computed_flag === 'BELOW'
      ? 'कम'
      : 'सामान्य';
    text = `${item.test_name} स्तर ${item.value} ${item.unit || ''} है, जो सामान्य सीमा ${item.reference_range_raw || 'सीमा'} की तुलना में ${flagHi} है।`;
  } else {
    text = `${organLabel ? `${organLabel}: ` : ''}${item.test_name} is ${item.value} ${item.unit || ''}, which is evaluated as ${flagText} compared to the stated reference range of ${item.reference_range_raw || 'standard limit'}.`;
  }

  speakText({
    text,
    language: lang,
    rate: 0.9,
  });
}

// ==========================================
// 3. COMPACT 3D HOTSPOT PIN (NO OVERLAPPING CARDS)
// ==========================================
interface CompactPinProps {
  item: ExtractedLabItem;
  position: [number, number, number];
  isSelected: boolean;
  onSelect: (item: ExtractedLabItem) => void;
}

const CompactHotspotPin: React.FC<CompactPinProps> = ({ item, position, isSelected, onSelect }) => {
  const isAbnormal = item.computed_flag === 'ABNORMAL' || item.is_critical;
  const isHigh = item.computed_flag === 'ABOVE';
  const isLow = item.computed_flag === 'BELOW';

  const dotColor = isAbnormal ? 'bg-state-urgent' : isHigh ? 'bg-state-urgent' : isLow ? 'bg-amber-600' : 'bg-emerald-600';
  const ringColor = isAbnormal ? 'border-state-urgent ring-2 ring-red-400' : isHigh ? 'border-state-urgent' : isLow ? 'border-amber-600' : 'border-emerald-600';

  return (
    <group position={position}>
      {/* Glowing 3D Hotspot Sphere */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect(item);
        }}
      >
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial
          color={isAbnormal ? '#C73438' : isHigh ? '#C73438' : isLow ? '#D97706' : '#1B6B6D'}
          emissive={isAbnormal ? '#C73438' : isHigh ? '#C73438' : isLow ? '#D97706' : '#1B6B6D'}
          emissiveIntensity={isSelected ? 1.8 : isAbnormal ? 1.4 : 0.8}
        />
      </mesh>

      {/* Tiny Compact Non-Overlapping Pill Badge */}
      <Html center distanceFactor={8.5} zIndexRange={[50, 0]}>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect(item);
          }}
          className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-xs whitespace-nowrap transition-transform duration-150 cursor-pointer select-none focus-ring ${
            isSelected
              ? `bg-white text-ink border-2 scale-110 shadow-md ${ringColor}`
              : 'bg-white/95 text-ink hover:bg-white border border-paper-border hover:scale-105'
          }`}
          title="Click to view full test value and hear pronunciation"
        >
          <span className={`w-2 h-2 rounded-full ${dotColor} ${isAbnormal ? 'animate-ping' : ''}`} />
          <span>{item.test_name}</span>
        </button>
      </Html>
    </group>
  );
};

// Camera Lerp Controller for smooth zoom to clot / chamber
const CameraController: React.FC<{
  targetPosition: [number, number, number] | null;
  targetLookAt: [number, number, number] | null;
  controlsRef: React.MutableRefObject<any>;
  onComplete?: () => void;
}> = ({ targetPosition, targetLookAt, controlsRef, onComplete }) => {
  useFrame((state, delta) => {
    if (!targetPosition) return;
    const cam = state.camera.position;
    const dest = new THREE.Vector3(...targetPosition);
    cam.lerp(dest, Math.min(delta * 3.5, 0.18));

    if (controlsRef.current && targetLookAt) {
      const currentTarget = controlsRef.current.target;
      const destTarget = new THREE.Vector3(...targetLookAt);
      currentTarget.lerp(destTarget, Math.min(delta * 3.5, 0.18));
      controlsRef.current.update();
    }

    if (cam.distanceTo(dest) < 0.04) {
      if (onComplete) onComplete();
    }
  });
  return null;
};

// Cardiac Sub-region coordinate mapper
function getHeartItemPosition(item: ExtractedLabItem, idx: number): [number, number, number] {
  const zone = resolveAnatomicalZone(item);
  switch (zone) {
    case 'la_appendage_clot':
      return [0.62, 0.48, 0.88];
    case 'left_atrium':
      return [0.35, 0.88, 0.55];
    case 'mitral_valve':
      return [0.18, 0.12, 0.72];
    case 'left_ventricle':
      return [-0.55, -0.65, 0.88];
    case 'pulmonary_artery':
      return [-0.45, 1.35, 0.48];
    default: {
      const fallbacks: [number, number, number][] = [
        [0.0, -1.0, 0.7],    // Apex
        [-0.6, 0.2, 0.85],   // LV Wall
        [0.5, 0.2, 0.75],    // RV Wall
        [-0.1, 1.3, 0.4],    // Aortic Arch
        [0.7, 1.2, 0.4],     // SVC
        [-0.1, 0.5, 0.95],   // Coronary Sulcus
      ];
      return fallbacks[idx % fallbacks.length];
    }
  }
}

// ==========================================
// 4. REALISTIC PROCEDURAL 3D ORGAN MODELS
// ==========================================

// --- A. 4-CHAMBER CUTAWAY HEART MODEL ---
const HeartModel: React.FC<{
  items: ExtractedLabItem[];
  selectedMarkerId?: string;
  onSelectTest: (item: ExtractedLabItem) => void;
  isCutawayMode: boolean;
  onClotClick?: (item: ExtractedLabItem) => void;
}> = ({ items, selectedMarkerId, onSelectTest, isCutawayMode, onClotClick }) => {
  const heartGroupRef = useRef<THREE.Group>(null);
  const lvGroupRef = useRef<THREE.Group>(null);
  const clotGroupRef = useRef<THREE.Group>(null);
  const targetRingRef = useRef<THREE.Mesh>(null);
  const dopplerGroupRef = useRef<THREE.Group>(null);
  const secParticlesGroupRef = useRef<THREE.Group>(null);

  // Identify specific items if present
  const clotItem = useMemo(() => {
    return (
      items.find((i) => resolveAnatomicalZone(i) === 'la_appendage_clot') ||
      items.find((i) => {
        const n = i.test_name.toLowerCase();
        return n.includes('thrombus') || n.includes('clot') || n.includes('mass');
      })
    );
  }, [items]);

  // 1. Left Ventricle Geometry (Apex & thick lateral muscular wall)
  const lvAnteriorGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.15, -1.35);
    shape.bezierCurveTo(-0.7, -1.0, -1.35, -0.2, -1.25, 0.6);
    shape.bezierCurveTo(-1.05, 1.15, -0.3, 1.15, 0.05, 0.75);
    shape.bezierCurveTo(0.2, 0.5, 0.1, -0.5, -0.15, -1.35);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.9,
      bevelEnabled: true,
      bevelSegments: 8,
      bevelSize: 0.4,
      bevelThickness: 0.45,
    });
  }, []);

  const lvPosteriorGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.15, -1.35);
    shape.bezierCurveTo(-0.6, -1.0, -1.2, -0.2, -1.1, 0.5);
    shape.bezierCurveTo(-0.9, 0.9, -0.2, 0.9, 0.0, 0.6);
    shape.bezierCurveTo(0.1, 0.3, 0.0, -0.6, -0.15, -1.35);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.5,
      bevelEnabled: true,
      bevelSegments: 6,
      bevelSize: 0.25,
      bevelThickness: 0.3,
    });
  }, []);

  // 2. Right Ventricle & Atrium Geometries
  const rvGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.05, -1.1);
    shape.bezierCurveTo(0.3, -0.8, 0.7, -0.2, 0.65, 0.45);
    shape.bezierCurveTo(0.5, 0.8, 0.15, 0.75, 0.0, 0.5);
    shape.bezierCurveTo(-0.1, 0.0, -0.1, -0.6, -0.05, -1.1);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.75,
      bevelEnabled: true,
      bevelSegments: 6,
      bevelSize: 0.3,
      bevelThickness: 0.35,
    });
  }, []);

  const raGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0.72, 0.55, 0.42, 0.55, 0, Math.PI * 2, false, 0);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.6,
      bevelEnabled: true,
      bevelSegments: 6,
      bevelSize: 0.25,
      bevelThickness: 0.25,
    });
  }, []);

  // 3. Dilated Left Atrium (Reflecting 46 mm diameter / 44 mL/m² LAVI)
  const laAnteriorGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0.32, 0.72, 0.62, 0.52, 0, Math.PI * 2, false, 0);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.65,
      bevelEnabled: true,
      bevelSegments: 8,
      bevelSize: 0.32,
      bevelThickness: 0.32,
    });
  }, []);

  const laPosteriorGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0.32, 0.72, 0.64, 0.54, 0, Math.PI * 2, false, 0);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.4,
      bevelEnabled: true,
      bevelSegments: 6,
      bevelSize: 0.2,
      bevelThickness: 0.2,
    });
  }, []);

  // Left Atrial Appendage (LAA) Diverticulum
  const laaGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.42, 0.65, 0.35),
      new THREE.Vector3(0.55, 0.52, 0.55),
      new THREE.Vector3(0.62, 0.45, 0.72),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.16, 12, false);
  }, []);

  // 4. Mitral Valve Leaflets
  const mitralAnteriorLeaflet = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, 0.14, 0.08, 0, Math.PI, false, 0);
    return new THREE.ShapeGeometry(shape);
  }, []);

  const mitralPosteriorLeaflet = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, 0.12, 0.06, Math.PI, Math.PI * 2, false, 0);
    return new THREE.ShapeGeometry(shape);
  }, []);

  // 5. Great Vessels
  const aortaGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.05, 0.7, 0.2),
      new THREE.Vector3(-0.08, 1.6, 0.1),
      new THREE.Vector3(0.35, 1.95, -0.1),
      new THREE.Vector3(0.75, 1.5, -0.3),
      new THREE.Vector3(0.75, 0.3, -0.4),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.23, 16, false);
  }, []);

  const svcGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.85, 1.9, 0.2),
      new THREE.Vector3(0.78, 1.1, 0.25),
      new THREE.Vector3(0.72, 0.4, 0.2),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.19, 14, false);
  }, []);

  const ivcGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.72, 0.2, 0.1),
      new THREE.Vector3(0.70, -0.7, 0.0),
    ]);
    return new THREE.TubeGeometry(curve, 12, 0.18, 12, false);
  }, []);

  const pulmonaryGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.65, 0.6),
      new THREE.Vector3(-0.35, 1.25, 0.5),
      new THREE.Vector3(-0.75, 1.45, 0.1),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.20, 14, false);
  }, []);

  // Spontaneous Echo Contrast particles (swirling in dilated atrium)
  const secParticles = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2,
      rX: 0.18 + (i % 5) * 0.04,
      rZ: 0.14 + (i % 4) * 0.03,
      y: 0.62 + ((i % 7) - 3) * 0.045,
      speed: 0.8 + (i % 3) * 0.3,
    }));
  }, []);

  // Color Doppler Stream particles (cyan/amber/red turbulent mosaic)
  const dopplerStream = useMemo(() => {
    return Array.from({ length: 24 }, (_, i) => ({
      color: i % 3 === 0 ? '#C73438' : i % 3 === 1 ? '#D97706' : '#1B6B6D',
      offsetX: ((i % 5) - 2) * 0.025,
      offsetZ: ((i % 4) - 1.5) * 0.025,
    }));
  }, []);

  // Physiological Heartbeat Animation (useFrame)
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const cycle = t * 4.2; // ~72-76 bpm
    const isSystole = Math.sin(cycle) > 0.25;
    const pulseFactor = isSystole ? Math.sin(cycle) * 0.055 : 0;

    // LV contracts inwards ~58% EF
    if (lvGroupRef.current) {
      const s = 1.0 - pulseFactor * 0.58;
      lvGroupRef.current.scale.set(s, s, s);
    }

    // Blood Clot wobbling animation
    if (clotGroupRef.current) {
      clotGroupRef.current.position.y = 0.45 + Math.sin(t * 3.5) * 0.012;
      clotGroupRef.current.rotation.z = Math.sin(t * 2.8) * 0.06;
    }

    // Highlight target ring pulsing
    if (targetRingRef.current) {
      const ringScale = 1.0 + Math.sin(t * 5.0) * 0.18;
      targetRingRef.current.scale.set(ringScale, ringScale, ringScale);
    }

    // Doppler jet surges into Left Atrium during ventricular contraction
    if (dopplerGroupRef.current) {
      if (isSystole) {
        dopplerGroupRef.current.visible = true;
        const surge = Math.sin(cycle);
        dopplerGroupRef.current.scale.set(0.85 + surge * 0.35, 0.9 + surge * 0.45, 0.85 + surge * 0.35);
      } else {
        dopplerGroupRef.current.visible = false;
      }
    }

    // Swirling Spontaneous Echo Contrast particles
    if (secParticlesGroupRef.current) {
      secParticlesGroupRef.current.children.forEach((child, i) => {
        const p = secParticles[i];
        if (p) {
          const currentAngle = p.angle + t * p.speed * 0.5;
          child.position.x = 0.32 + Math.cos(currentAngle) * p.rX;
          child.position.z = 0.20 + Math.sin(currentAngle) * p.rZ;
        }
      });
    }
  });

  return (
    <group ref={heartGroupRef} position={[0, 0, 0]}>
      {/* 1. LEFT VENTRICLE (Contracting with LVEF 58%) */}
      <group ref={lvGroupRef}>
        {/* Posterior / Myocardial Base */}
        <mesh geometry={lvPosteriorGeometry} position={[0, 0, -0.3]}>
          <meshPhysicalMaterial
            color="#7A1C24"
            roughness={0.4}
            metalness={0.05}
            clearcoat={0.9}
            clearcoatRoughness={0.2}
          />
        </mesh>

        {/* Anterior LV Wall (Translucent in Cutaway Mode) */}
        <mesh
          geometry={lvAnteriorGeometry}
          castShadow
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            const lvItem = items.find((i) => resolveAnatomicalZone(i) === 'left_ventricle');
            if (lvItem) onSelectTest(lvItem);
          }}
        >
          <meshPhysicalMaterial
            color={isCutawayMode ? '#9E242B' : '#8B1E24'}
            roughness={0.35}
            metalness={0.05}
            clearcoat={1.0}
            clearcoatRoughness={0.15}
            transparent={isCutawayMode}
            opacity={isCutawayMode ? 0.28 : 1.0}
            depthWrite={!isCutawayMode}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* 2. RIGHT ATRIUM & RIGHT VENTRICLE */}
      <mesh geometry={rvGeometry} castShadow>
        <meshPhysicalMaterial
          color="#7A1C24"
          roughness={0.38}
          metalness={0.05}
          clearcoat={0.9}
        />
      </mesh>
      <mesh geometry={raGeometry} castShadow position={[0, 0, 0.05]}>
        <meshPhysicalMaterial
          color="#6E1B22"
          roughness={0.35}
          metalness={0.05}
          clearcoat={0.95}
        />
      </mesh>

      {/* 3. DILATED LEFT ATRIUM & LAA */}
      {/* LA Posterior Wall (Solid back wall) */}
      <mesh
        geometry={laPosteriorGeometry}
        position={[0, 0, -0.15]}
        onClick={(e) => {
          e.stopPropagation();
          const laItem = items.find((i) => resolveAnatomicalZone(i) === 'left_atrium');
          if (laItem) onSelectTest(laItem);
        }}
      >
        <meshPhysicalMaterial
          color="#721B21"
          roughness={0.4}
          metalness={0.05}
          clearcoat={0.9}
        />
      </mesh>

      {/* LA Anterior Wall (Translucent in Cutaway Mode to reveal Clot & Jet) */}
      <mesh
        geometry={laAnteriorGeometry}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          const laItem = items.find((i) => resolveAnatomicalZone(i) === 'left_atrium');
          if (laItem) onSelectTest(laItem);
        }}
      >
        <meshPhysicalMaterial
          color={isCutawayMode ? '#9E242B' : '#8B1E24'}
          roughness={0.3}
          metalness={0.05}
          clearcoat={1.0}
          clearcoatRoughness={0.15}
          transparent={isCutawayMode}
          opacity={isCutawayMode ? 0.28 : 1.0}
          depthWrite={!isCutawayMode}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Left Atrial Appendage (LAA) Diverticulum */}
      <mesh geometry={laaGeometry}>
        <meshPhysicalMaterial
          color={isCutawayMode ? '#A82B32' : '#8B1E24'}
          roughness={0.32}
          clearcoat={1.0}
          transparent={isCutawayMode}
          opacity={isCutawayMode ? 0.38 : 1.0}
          depthWrite={!isCutawayMode}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 4. 3D BLOOD CLOT (THROMBUS) IN LEFT ATRIAL APPENDAGE */}
      <group
        ref={clotGroupRef}
        position={[0.60, 0.45, 0.72]}
        onClick={(e) => {
          e.stopPropagation();
          if (clotItem) onSelectTest(clotItem);
          else if (onClotClick && items.length > 0) onClotClick(items[0]);
        }}
      >
        {/* Lobulated Coagulated 18 x 12 mm Thrombus */}
        <mesh castShadow scale={[1.25, 0.85, 0.9]}>
          <sphereGeometry args={[0.18, 24, 24]} />
          <meshPhysicalMaterial
            color="#2A0406"
            roughness={0.65}
            metalness={0.05}
            clearcoat={0.6}
            clearcoatRoughness={0.35}
          />
        </mesh>
        <mesh position={[0.08, 0.06, 0.04]} scale={[0.9, 0.8, 0.85]}>
          <sphereGeometry args={[0.10, 16, 16]} />
          <meshPhysicalMaterial color="#220305" roughness={0.7} />
        </mesh>
        <mesh position={[-0.07, -0.05, 0.05]} scale={[0.85, 0.9, 0.8]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshPhysicalMaterial color="#300508" roughness={0.68} />
        </mesh>
        <mesh position={[0.03, 0.08, -0.05]} scale={[0.75, 0.75, 0.8]}>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshPhysicalMaterial color="#260306" roughness={0.72} />
        </mesh>

        {/* Pulsing Brick-Red Target Ring */}
        <mesh ref={targetRingRef} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.26, 0.31, 32]} />
          <meshBasicMaterial color="#EF4444" side={THREE.DoubleSide} transparent opacity={0.9} />
        </mesh>
      </group>

      {/* 5. SPONTANEOUS ECHO CONTRAST (SEC Particles drifting in dilated LA) */}
      <group ref={secParticlesGroupRef}>
        {secParticles.map((_, i) => (
          <mesh key={i} position={[0.32, 0.62, 0.20]}>
            <sphereGeometry args={[0.016, 8, 8]} />
            <meshBasicMaterial color="#DCEAE2" transparent opacity={0.45} />
          </mesh>
        ))}
      </group>

      {/* 6. MITRAL VALVE LEAFLETS & COLOR-DOPPLER REGURGITATION JET */}
      <group position={[0.18, 0.10, 0.58]}>
        {/* Fibrous White Leaflets */}
        <mesh
          geometry={mitralAnteriorLeaflet}
          rotation={[Math.PI / 3, 0, 0]}
          position={[0, 0.04, 0]}
        >
          <meshStandardMaterial color="#E8E4DC" roughness={0.4} side={THREE.DoubleSide} />
        </mesh>
        <mesh
          geometry={mitralPosteriorLeaflet}
          rotation={[-Math.PI / 3, 0, 0]}
          position={[0, -0.04, 0]}
        >
          <meshStandardMaterial color="#E8E4DC" roughness={0.4} side={THREE.DoubleSide} />
        </mesh>

        {/* Color Doppler Turbulent Jet Shooting into Left Atrium */}
        <group ref={dopplerGroupRef} position={[0.05, 0.28, -0.15]} rotation={[-Math.PI / 4, 0.2, 0]}>
          <mesh>
            <coneGeometry args={[0.18, 0.65, 20, 1, true]} />
            <meshPhysicalMaterial
              color="#D97706"
              roughness={0.2}
              transparent
              opacity={0.55}
              clearcoat={1.0}
              side={THREE.DoubleSide}
            />
          </mesh>
          {dopplerStream.map((d, idx) => (
            <mesh key={idx} position={[d.offsetX, ((idx % 6) - 2.5) * 0.08, d.offsetZ]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshBasicMaterial color={d.color} transparent opacity={0.8} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 7. GREAT VESSELS */}
      {/* Aortic Arch (#A62626) */}
      <mesh geometry={aortaGeometry} castShadow>
        <meshPhysicalMaterial color="#A62626" roughness={0.28} clearcoat={0.9} />
      </mesh>
      {/* Superior Vena Cava (#2B4C7E) */}
      <mesh geometry={svcGeometry} castShadow>
        <meshPhysicalMaterial color="#2B4C7E" roughness={0.3} clearcoat={0.9} />
      </mesh>
      {/* Inferior Vena Cava (#2B4C7E) */}
      <mesh geometry={ivcGeometry} castShadow>
        <meshPhysicalMaterial color="#2B4C7E" roughness={0.3} clearcoat={0.9} />
      </mesh>
      {/* Pulmonary Artery (#4A3B69) */}
      <mesh
        geometry={pulmonaryGeometry}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          const paItem = items.find((i) => resolveAnatomicalZone(i) === 'pulmonary_artery');
          if (paItem) onSelectTest(paItem);
        }}
      >
        <meshPhysicalMaterial color="#4A3B69" roughness={0.32} clearcoat={0.85} />
      </mesh>

      {/* 8. SPACED ANATOMICAL HOTSPOT PINS */}
      {items.map((item, idx) => {
        const pos = getHeartItemPosition(item, idx);
        return (
          <CompactHotspotPin
            key={item.id}
            item={item}
            position={pos}
            isSelected={selectedMarkerId === item.id}
            onSelect={onSelectTest}
          />
        );
      })}
    </group>
  );
};

// --- B. LIVER MODEL ---
const LiverModel: React.FC<{
  items: ExtractedLabItem[];
  selectedMarkerId?: string;
  onSelectTest: (item: ExtractedLabItem) => void;
}> = ({ items, selectedMarkerId, onSelectTest }) => {
  const liverGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-2.3, -0.3);
    shape.bezierCurveTo(-1.9, 0.5, -0.8, 1.3, 0.4, 1.4);
    shape.bezierCurveTo(1.7, 1.5, 2.4, 1.1, 2.5, 0.1);
    shape.bezierCurveTo(2.5, -0.9, 1.9, -1.4, 1.0, -1.3);
    shape.bezierCurveTo(0.4, -1.2, 0.2, -0.9, -0.1, -0.9);
    shape.bezierCurveTo(-0.7, -0.9, -1.6, -0.7, -2.3, -0.3);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 1.5,
      bevelEnabled: true,
      bevelSegments: 10,
      bevelSize: 0.6,
      bevelThickness: 0.65,
    });
  }, []);

  const gallbladderGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, 0.32, 0.6, 0, Math.PI * 2, false, 0);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.35,
      bevelEnabled: true,
      bevelSegments: 6,
      bevelSize: 0.16,
      bevelThickness: 0.18,
    });
  }, []);

  const fissureGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 1.45, 0.8),
      new THREE.Vector3(-0.28, 0.6, 0.95),
      new THREE.Vector3(-0.2, -0.8, 0.8),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.06, 8, false);
  }, []);

  // Anatomically spaced hotspot pin coordinates for Liver
  const liverCoords: [number, number, number][] = [
    [-1.2, 0.4, 0.8],   // Right Upper Lobe
    [1.1, 0.3, 0.7],    // Left Lobe Tip
    [0.0, 0.9, 0.6],    // Superior Ridge
    [-0.6, -0.6, 0.9],  // Inferior Margin / Gallbladder
    [0.3, -0.2, 1.0],   // Hilum / Porta Hepatis
    [1.3, -0.4, 0.5],   // Left Inferior Margin
    [-1.4, -0.2, 0.6],  // Right Lateral Flank
    [0.6, 0.5, 0.8],    // Mid Left Dome
    [-0.2, 0.1, 1.1],   // Falciform Region
  ];

  return (
    <group position={[0, 0, 0]}>
      <mesh
        geometry={liverGeometry}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (items.length > 0) {
            const next = items.find((i) => i.id !== selectedMarkerId) || items[0];
            onSelectTest(next);
          }
        }}
      >
        <meshPhysicalMaterial
          color="#6E221E"
          roughness={0.32}
          metalness={0.05}
          clearcoat={1.0}
          clearcoatRoughness={0.12}
          ior={1.42}
        />
      </mesh>

      <mesh geometry={fissureGeometry}>
        <meshPhysicalMaterial color="#8A3430" roughness={0.4} clearcoat={0.8} />
      </mesh>

      <mesh geometry={gallbladderGeometry} position={[0.7, -0.9, -0.1]} rotation={[0.2, 0.3, -0.2]}>
        <meshPhysicalMaterial color="#3F612D" roughness={0.28} clearcoat={1.0} />
      </mesh>

      {/* Spaced Anatomical Hotspot Pins */}
      {items.map((item, idx) => {
        const pos = liverCoords[idx % liverCoords.length];
        return (
          <CompactHotspotPin
            key={item.id}
            item={item}
            position={pos}
            isSelected={selectedMarkerId === item.id}
            onSelect={onSelectTest}
          />
        );
      })}
    </group>
  );
};

// --- C. KIDNEYS MODEL ---
const KidneysModel: React.FC<{
  items: ExtractedLabItem[];
  selectedMarkerId?: string;
  onSelectTest: (item: ExtractedLabItem) => void;
}> = ({ items, selectedMarkerId, onSelectTest }) => {
  const kidneyGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0.1, 1.3);
    shape.bezierCurveTo(0.9, 1.1, 1.25, 0.5, 1.25, -0.1);
    shape.bezierCurveTo(1.25, -0.7, 0.85, -1.2, 0.1, -1.3);
    shape.bezierCurveTo(-0.35, -1.1, -0.45, -0.6, -0.35, -0.2);
    shape.bezierCurveTo(-0.1, 0.0, -0.1, 0.25, -0.35, 0.45);
    shape.bezierCurveTo(-0.5, 0.85, -0.2, 1.2, 0.1, 1.3);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.95,
      bevelEnabled: true,
      bevelSegments: 10,
      bevelSize: 0.48,
      bevelThickness: 0.5,
    });
  }, []);

  const aortaTrunk = useMemo(() => new THREE.CylinderGeometry(0.2, 0.2, 3.4, 16), []);
  const ivcTrunk = useMemo(() => new THREE.CylinderGeometry(0.23, 0.23, 3.4, 16), []);

  const leftArtery = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.1, 0),
      new THREE.Vector3(-0.8, 0.1, 0),
      new THREE.Vector3(-1.35, 0.15, 0.1),
    ]);
    return new THREE.TubeGeometry(c, 16, 0.09, 10, false);
  }, []);

  const rightArtery = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.15, -0.1, 0),
      new THREE.Vector3(0.8, -0.1, 0),
      new THREE.Vector3(1.35, -0.05, 0.1),
    ]);
    return new THREE.TubeGeometry(c, 16, 0.09, 10, false);
  }, []);

  const leftUreter = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.4, -0.1, -0.1),
      new THREE.Vector3(-0.95, -0.9, -0.1),
      new THREE.Vector3(-0.6, -2.1, -0.1),
    ]);
    return new THREE.TubeGeometry(c, 20, 0.06, 8, false);
  }, []);

  const rightUreter = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.4, -0.3, -0.1),
      new THREE.Vector3(0.95, -1.0, -0.1),
      new THREE.Vector3(0.6, -2.1, -0.1),
    ]);
    return new THREE.TubeGeometry(c, 20, 0.06, 8, false);
  }, []);

  // Anatomically spaced hotspot pin coordinates for Kidneys
  const kidneyCoords: [number, number, number][] = [
    [-1.7, 0.6, 0.65],  // Left Upper Pole
    [-1.7, -0.4, 0.65], // Left Lower Pole
    [-1.1, 0.1, 0.55],  // Left Renal Hilum
    [1.7, 0.4, 0.65],   // Right Upper Pole
    [1.7, -0.6, 0.65],  // Right Lower Pole
    [1.1, -0.1, 0.55],  // Right Renal Hilum
  ];

  return (
    <group position={[0, 0.2, 0]}>
      <mesh geometry={aortaTrunk} position={[-0.15, 0, -0.1]} castShadow>
        <meshPhysicalMaterial color="#9E2226" roughness={0.3} clearcoat={0.9} />
      </mesh>
      <mesh geometry={ivcTrunk} position={[0.2, 0, -0.1]} castShadow>
        <meshPhysicalMaterial color="#204A70" roughness={0.3} clearcoat={0.9} />
      </mesh>
      <mesh geometry={leftArtery}>
        <meshPhysicalMaterial color="#9E2226" roughness={0.3} clearcoat={0.9} />
      </mesh>
      <mesh geometry={rightArtery}>
        <meshPhysicalMaterial color="#9E2226" roughness={0.3} clearcoat={0.9} />
      </mesh>
      <mesh geometry={leftUreter}>
        <meshPhysicalMaterial color="#D6CEB2" roughness={0.4} clearcoat={0.7} />
      </mesh>
      <mesh geometry={rightUreter}>
        <meshPhysicalMaterial color="#D6CEB2" roughness={0.4} clearcoat={0.7} />
      </mesh>

      <mesh
        geometry={kidneyGeometry}
        position={[-1.7, 0.2, 0]}
        rotation={[0, Math.PI, 0.1]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (items.length > 0) {
            const next = items.find((i) => i.id !== selectedMarkerId) || items[0];
            onSelectTest(next);
          }
        }}
      >
        <meshPhysicalMaterial
          color="#7A2828"
          roughness={0.34}
          metalness={0.05}
          clearcoat={0.95}
          clearcoatRoughness={0.15}
        />
      </mesh>

      <mesh
        geometry={kidneyGeometry}
        position={[1.7, -0.1, 0]}
        rotation={[0, 0, -0.1]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (items.length > 0) {
            const next = items.find((i) => i.id !== selectedMarkerId) || items[0];
            onSelectTest(next);
          }
        }}
      >
        <meshPhysicalMaterial
          color="#7A2828"
          roughness={0.34}
          metalness={0.05}
          clearcoat={0.95}
          clearcoatRoughness={0.15}
        />
      </mesh>

      {/* Spaced Anatomical Hotspot Pins */}
      {items.map((item, idx) => {
        const pos = kidneyCoords[idx % kidneyCoords.length];
        return (
          <CompactHotspotPin
            key={item.id}
            item={item}
            position={pos}
            isSelected={selectedMarkerId === item.id}
            onSelect={onSelectTest}
          />
        );
      })}
    </group>
  );
};

// --- D. PANCREAS MODEL ---
const PancreasModel: React.FC<{
  items: ExtractedLabItem[];
  selectedMarkerId?: string;
  onSelectTest: (item: ExtractedLabItem) => void;
}> = ({ items, selectedMarkerId, onSelectTest }) => {
  const pancreasGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(1.4, 0.7);
    shape.bezierCurveTo(1.7, 0.3, 1.7, -0.5, 1.3, -0.8);
    shape.bezierCurveTo(1.0, -1.0, 0.5, -0.6, 0.4, -0.3);
    shape.bezierCurveTo(0.1, 0.1, -0.6, 0.2, -1.2, 0.3);
    shape.bezierCurveTo(-1.8, 0.4, -2.4, 0.5, -2.5, 0.3);
    shape.bezierCurveTo(-2.4, 0.1, -1.8, 0.0, -1.1, -0.1);
    shape.bezierCurveTo(-0.4, -0.2, 0.2, -0.2, 0.6, 0.0);
    shape.bezierCurveTo(1.0, 0.2, 1.2, 0.7, 1.4, 0.7);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.65,
      bevelEnabled: true,
      bevelSegments: 8,
      bevelSize: 0.38,
      bevelThickness: 0.38,
    });
  }, []);

  const duodenumGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, 1.4, 0),
      new THREE.Vector3(1.9, 1.1, 0),
      new THREE.Vector3(2.3, 0.0, 0),
      new THREE.Vector3(1.8, -1.2, 0),
      new THREE.Vector3(0.5, -1.4, 0),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.28, 16, false);
  }, []);

  const ductGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.3, 0.3, 0.4),
      new THREE.Vector3(-1.2, 0.2, 0.4),
      new THREE.Vector3(0.0, 0.0, 0.4),
      new THREE.Vector3(1.1, -0.1, 0.4),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.045, 8, false);
  }, []);

  const pancreasCoords: [number, number, number][] = [
    [1.4, 0.0, 0.65],  // Head / Duodenum
    [0.5, 0.1, 0.65],  // Neck
    [-0.6, 0.2, 0.65], // Body
    [-1.8, 0.3, 0.65], // Tail
  ];

  return (
    <group position={[0, 0, 0]}>
      <mesh geometry={duodenumGeometry} castShadow>
        <meshPhysicalMaterial color="#C87A65" roughness={0.35} clearcoat={0.8} />
      </mesh>
      <mesh
        geometry={pancreasGeometry}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (items.length > 0) {
            const next = items.find((i) => i.id !== selectedMarkerId) || items[0];
            onSelectTest(next);
          }
        }}
      >
        <meshPhysicalMaterial
          color="#D98A6C"
          roughness={0.4}
          metalness={0.05}
          clearcoat={0.9}
          clearcoatRoughness={0.18}
          ior={1.4}
        />
      </mesh>
      <mesh geometry={ductGeometry}>
        <meshPhysicalMaterial color="#F2EDE4" roughness={0.25} clearcoat={0.9} />
      </mesh>

      {/* Spaced Anatomical Hotspot Pins */}
      {items.map((item, idx) => {
        const pos = pancreasCoords[idx % pancreasCoords.length];
        return (
          <CompactHotspotPin
            key={item.id}
            item={item}
            position={pos}
            isSelected={selectedMarkerId === item.id}
            onSelect={onSelectTest}
          />
        );
      })}
    </group>
  );
};

// --- E. THYROID MODEL ---
const ThyroidModel: React.FC<{
  items: ExtractedLabItem[];
  selectedMarkerId?: string;
  onSelectTest: (item: ExtractedLabItem) => void;
}> = ({ items, selectedMarkerId, onSelectTest }) => {
  const thyroidGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.35, -0.15);
    shape.bezierCurveTo(-0.75, -0.35, -1.25, -0.75, -1.45, -0.45);
    shape.bezierCurveTo(-1.65, 0.1, -1.55, 0.95, -1.25, 1.45);
    shape.bezierCurveTo(-0.95, 1.55, -0.85, 0.85, -0.65, 0.45);
    shape.bezierCurveTo(-0.35, 0.25, 0.35, 0.25, 0.65, 0.45);
    shape.bezierCurveTo(0.85, 0.85, 0.95, 1.55, 1.25, 1.45);
    shape.bezierCurveTo(1.55, 0.95, 1.65, 0.1, 1.45, -0.45);
    shape.bezierCurveTo(1.25, -0.75, 0.75, -0.35, 0.35, -0.15);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.55,
      bevelEnabled: true,
      bevelSegments: 8,
      bevelSize: 0.32,
      bevelThickness: 0.32,
    });
  }, []);

  const tracheaGeometry = useMemo(() => new THREE.CylinderGeometry(0.78, 0.78, 3.5, 24), []);

  const thyroidCoords: [number, number, number][] = [
    [-1.0, 0.6, 0.65],  // Left Upper Pole
    [-1.0, -0.3, 0.65], // Left Lower Pole
    [0.0, 0.1, 0.65],   // Isthmus
    [1.0, 0.6, 0.65],   // Right Upper Pole
    [1.0, -0.3, 0.65],  // Right Lower Pole
  ];

  return (
    <group position={[0, 0, 0]}>
      <mesh geometry={tracheaGeometry} position={[0, 0, -0.2]}>
        <meshPhysicalMaterial
          color="#E2DFD8"
          roughness={0.4}
          transparent
          opacity={0.7}
          clearcoat={0.6}
        />
      </mesh>
      <mesh
        geometry={thyroidGeometry}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (items.length > 0) {
            const next = items.find((i) => i.id !== selectedMarkerId) || items[0];
            onSelectTest(next);
          }
        }}
      >
        <meshPhysicalMaterial
          color="#9E2A2B"
          roughness={0.34}
          metalness={0.05}
          clearcoat={1.0}
          clearcoatRoughness={0.15}
          ior={1.4}
        />
      </mesh>

      {/* Spaced Anatomical Hotspot Pins */}
      {items.map((item, idx) => {
        const pos = thyroidCoords[idx % thyroidCoords.length];
        return (
          <CompactHotspotPin
            key={item.id}
            item={item}
            position={pos}
            isSelected={selectedMarkerId === item.id}
            onSelect={onSelectTest}
          />
        );
      })}
    </group>
  );
};

// --- F. BLOODSTREAM MODEL ---
const BloodstreamModel: React.FC<{
  items: ExtractedLabItem[];
  selectedMarkerId?: string;
  onSelectTest: (item: ExtractedLabItem) => void;
}> = ({ items, selectedMarkerId, onSelectTest }) => {
  const arteryGeometry = useMemo(() => {
    return new THREE.CylinderGeometry(1.65, 1.65, 5.5, 32, 1, true, 0, Math.PI * 1.55);
  }, []);

  const rbcGeometry = useMemo(() => {
    const points: THREE.Vector2[] = [];
    points.push(new THREE.Vector2(0, 0.05));
    points.push(new THREE.Vector2(0.12, 0.08));
    points.push(new THREE.Vector2(0.28, 0.18));
    points.push(new THREE.Vector2(0.42, 0.16));
    points.push(new THREE.Vector2(0.48, 0.08));
    points.push(new THREE.Vector2(0.5, 0));
    return new THREE.LatheGeometry(points, 24);
  }, []);

  const rbcRefs = useRef<THREE.Mesh[]>([]);
  const rbcData = useMemo(() => {
    return Array.from({ length: 18 }, () => ({
      x: (Math.random() - 0.5) * 1.8,
      y: (Math.random() - 0.5) * 4.8,
      z: (Math.random() - 0.5) * 1.8,
      speed: 0.9 + Math.random() * 0.9,
      rotSpeedX: (Math.random() - 0.5) * 2,
      rotSpeedY: (Math.random() - 0.5) * 2,
    }));
  }, []);

  useFrame((_, delta) => {
    rbcData.forEach((d, i) => {
      const mesh = rbcRefs.current[i];
      if (!mesh) return;
      d.y += d.speed * delta;
      if (d.y > 2.5) d.y = -2.5;
      mesh.position.set(d.x, d.y, d.z);
      mesh.rotation.x += d.rotSpeedX * delta;
      mesh.rotation.y += d.rotSpeedY * delta;
    });
  });

  const bloodCoords: [number, number, number][] = [
    [0.5, 1.5, 0.85],
    [0.7, 0.5, 0.95],
    [0.6, -0.5, 0.95],
    [0.5, -1.5, 0.85],
  ];

  return (
    <group position={[0, 0, 0]} rotation={[0, 0, Math.PI / 4]}>
      <mesh
        geometry={arteryGeometry}
        onClick={(e) => {
          e.stopPropagation();
          if (items.length > 0) {
            const next = items.find((i) => i.id !== selectedMarkerId) || items[0];
            onSelectTest(next);
          }
        }}
      >
        <meshPhysicalMaterial
          color="#590D12"
          roughness={0.25}
          side={THREE.DoubleSide}
          transparent
          opacity={0.65}
          transmission={0.3}
          clearcoat={0.9}
        />
      </mesh>

      {rbcData.map((d, i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) rbcRefs.current[i] = el;
          }}
          geometry={rbcGeometry}
          position={[d.x, d.y, d.z]}
        >
          <meshPhysicalMaterial
            color="#A8181D"
            roughness={0.3}
            metalness={0.05}
            clearcoat={1.0}
            clearcoatRoughness={0.15}
          />
        </mesh>
      ))}

      {/* Spaced Anatomical Hotspot Pins */}
      {items.map((item, idx) => {
        const pos = bloodCoords[idx % bloodCoords.length];
        return (
          <CompactHotspotPin
            key={item.id}
            item={item}
            position={pos}
            isSelected={selectedMarkerId === item.id}
            onSelect={onSelectTest}
          />
        );
      })}
    </group>
  );
};

// ==========================================
// 5. MAIN REPORT-DRIVEN 3D ORGAN INSPECTOR
// ==========================================
interface RealisticOrgan3DProps {
  labItems: ExtractedLabItem[];
  explanations?: Record<string, EducationalExplanation>;
  onOrganClick: (organId: OrganId, status: OrganStatus) => void;
  onSelectTest?: (item: ExtractedLabItem) => void;
  language?: string;
}

export const RealisticOrgan3D: React.FC<RealisticOrgan3DProps> = ({
  labItems,
  explanations,
  onOrganClick,
  onSelectTest,
  language = 'en',
}) => {
  // Dynamically filter organs to ONLY those present in the current report
  const detectedOrgans = useMemo(() => groupItemsByDetectedOrgan(labItems), [labItems]);

  const [selectedOrganId, setSelectedOrganId] = useState<DetectedOrganType>(() => {
    const flagged = detectedOrgans.find((o) => o.hasHighOrLow || o.isCritical);
    return flagged ? flagged.organId : detectedOrgans[0]?.organId || 'liver';
  });

  const activeGroup = useMemo(() => {
    return detectedOrgans.find((o) => o.organId === selectedOrganId) || detectedOrgans[0];
  }, [detectedOrgans, selectedOrganId]);

  // Active Selected Marker for the Top-Right HUD Inspector Card
  const [selectedMarker, setSelectedMarker] = useState<ExtractedLabItem | null>(() => {
    if (!activeGroup || activeGroup.items.length === 0) return null;
    const flagged = activeGroup.items.find((i) => i.computed_flag !== 'WITHIN_RANGE');
    return flagged || activeGroup.items[0];
  });

  // Keep selected marker in sync when user changes active organ
  useEffect(() => {
    if (activeGroup && activeGroup.items.length > 0) {
      const flagged = activeGroup.items.find((i) => i.computed_flag !== 'WITHIN_RANGE');
      setSelectedMarker(flagged || activeGroup.items[0]);
    }
  }, [activeGroup]);

  // State for Sign Language Video Modal
  const [signModalMarker, setSignModalMarker] = useState<ExtractedLabItem | null>(null);

  // Camera & Cutaway View Controls
  const [isCutawayMode, setIsCutawayMode] = useState<boolean>(() => {
    return labItems.some((i) => {
      const n = i.test_name.toLowerCase();
      return (
        n.includes('thrombus') ||
        n.includes('clot') ||
        n.includes('mitral') ||
        n.includes('regurgita') ||
        i.computed_flag === 'ABNORMAL' ||
        i.is_critical
      );
    });
  });

  const [cameraTargetPos, setCameraTargetPos] = useState<[number, number, number] | null>(null);
  const [cameraTargetLookAt, setCameraTargetLookAt] = useState<[number, number, number] | null>(null);
  const controlsRef = useRef<any>(null);

  // Clot Item Detection
  const clotItem = useMemo(() => {
    return labItems.find((i) => {
      const name = i.test_name.toLowerCase();
      return (
        name.includes('thrombus') ||
        name.includes('clot') ||
        name.includes('mass') ||
        i.anatomical_zone === 'la_appendage_clot'
      );
    });
  }, [labItems]);

  const handleLocateClot = () => {
    if (!clotItem) return;
    setIsCutawayMode(true);
    setSelectedOrganId('heart');
    setSelectedMarker(clotItem);
    setCameraTargetPos([0.72, 0.48, 2.1]);
    setCameraTargetLookAt([0.60, 0.45, 0.72]);
    speakMarkerValue(clotItem, 'Heart & Left Atrial Appendage', language);
    if (onSelectTest) onSelectTest(clotItem);
  };

  const handleResetCamera = () => {
    setCameraTargetPos([0, 0, 5.5]);
    setCameraTargetLookAt([0, 0, 0]);
  };

  // Handle marker selection + auto-voice readout
  const handleMarkerSelect = (item: ExtractedLabItem) => {
    setSelectedMarker(item);
    speakMarkerValue(item, activeGroup?.config.label || '', language);
    if (onSelectTest) onSelectTest(item);
    if (activeGroup) {
      onOrganClick(activeGroup.organId as OrganId, {
        organId: activeGroup.organId as OrganId,
        hasAbove: activeGroup.items.some((i) => i.computed_flag === 'ABOVE'),
        hasBelow: activeGroup.items.some((i) => i.computed_flag === 'BELOW'),
        isCritical: activeGroup.isCritical,
        items: activeGroup.items,
      });
    }
  };

  // Build sign language playlist for the active modal marker
  const signModalPlaylist: SignGlossItem[] = useMemo(() => {
    if (!signModalMarker) return [];
    const organGloss = activeGroup?.organId.toUpperCase() || 'LIVER';
    const flagGloss =
      signModalMarker.computed_flag === 'ABOVE'
        ? 'HIGH'
        : signModalMarker.computed_flag === 'BELOW'
        ? 'LOW'
        : 'NORMAL';

    return [
      {
        id: 'organ',
        gloss: organGloss,
        labelEn: activeGroup?.config.label || 'Organ',
        labelTa: activeGroup?.config.tamil,
        labelHi: activeGroup?.config.hindi,
        category: 'organ',
      },
      {
        id: 'status',
        gloss: flagGloss,
        labelEn: flagGloss === 'HIGH' ? 'High / Above Range' : flagGloss === 'LOW' ? 'Low / Below Range' : 'Normal / Within Range',
        category: 'status',
      },
      {
        id: 'doctor',
        gloss: 'DOCTOR',
        labelEn: 'Consult Healthcare Professional',
        category: 'general',
      },
    ];
  }, [signModalMarker, activeGroup]);

  // Fallback to 2D view if no organs detected
  if (detectedOrgans.length === 0) {
    return (
      <BodyMap2DFallback
        labItems={labItems}
        onOrganClick={onOrganClick}
        selectedOrganId={null}
      />
    );
  }

  return (
    <div className="w-full bg-white border border-paper-border rounded-3xl overflow-hidden shadow-xs space-y-4 p-5 sm:p-6">
      {/* Header & Organ Selector Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-paper-border pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-light text-brand text-xs font-bold uppercase tracking-wider mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Report-Driven 3D Organ Inspector</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-heading font-bold text-ink">
              Anatomical Pathology Visualizer
            </h3>
            <p className="text-xs sm:text-sm text-ink-muted">
              Displaying ONLY organs with biomarkers from your report. Tap any pin to reveal full values and listen aloud.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-muted font-semibold">
              Detected in Report: <strong className="text-brand font-bold">{detectedOrgans.length} systems</strong>
            </span>
          </div>
        </div>

        {/* Interactive Organ Selector Bar (Strictly Detected Organs) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {detectedOrgans.map((group) => {
            const isSelected = group.organId === selectedOrganId;
            const Icon = group.config.icon;
            const localizedName =
              language === 'ta'
                ? group.config.tamil
                : language === 'hi'
                ? group.config.hindi
                : group.config.label;

            return (
              <button
                key={group.organId}
                onClick={() => setSelectedOrganId(group.organId)}
                className={`min-h-[44px] px-4 py-2 rounded-2xl flex items-center gap-2.5 text-sm font-bold border transition-all flex-shrink-0 focus-ring ${
                  isSelected
                    ? 'bg-brand text-white border-brand shadow-sm'
                    : 'bg-paper text-ink border-paper-border hover:bg-paper-elevated'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{localizedName}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-mono font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-paper-border text-ink-muted'
                  }`}
                >
                  {group.items.length}
                </span>

                {group.hasHighOrLow && (
                  <span className="relative flex h-2.5 w-2.5 ml-0.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-state-urgent opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-state-urgent" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3D Canvas Viewport Wrapped in Crash Error Boundary */}
      <ThreeErrorBoundary
        fallback={
          <div className="space-y-4">
            <div className="p-3 bg-paper-elevated border border-paper-border rounded-xl text-xs text-ink-muted flex items-center gap-2">
              <Info className="w-4 h-4 text-brand flex-shrink-0" />
              <span>3D WebGL acceleration fallback active. Rendering high-precision anatomical chart.</span>
            </div>
            <BodyMap2DFallback
              labItems={labItems}
              onOrganClick={onOrganClick}
              selectedOrganId={selectedOrganId as OrganId}
            />
          </div>
        }
      >
        <div className="relative w-full h-[520px] sm:h-[580px] rounded-2xl bg-[#FAF8F4] border border-paper-border overflow-hidden select-none">
          {/* Top Left: Canvas Controls & Cutaway / Locate Clot Buttons */}
          <div className="absolute top-4 left-4 z-20 flex flex-col gap-2 max-w-[calc(100%-22rem)]">
            {/* View Mode Toggle: Internal Cutaway vs Exterior */}
            {activeGroup?.organId === 'heart' && (
              <div className="flex items-center gap-1 bg-white/95 backdrop-blur-md border border-paper-border p-1 rounded-xl shadow-xs">
                <button
                  onClick={() => setIsCutawayMode(true)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    isCutawayMode
                      ? 'bg-brand text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink hover:bg-paper'
                  }`}
                  title="Reveal interior cardiac chambers, clot, and valve leaflets"
                >
                  🔍 Internal Cutaway (Clot View)
                </button>
                <button
                  onClick={() => setIsCutawayMode(false)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    !isCutawayMode
                      ? 'bg-brand text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink hover:bg-paper'
                  }`}
                  title="View solid outer myocardial muscle surface"
                >
                  Exterior Surface
                </button>
              </div>
            )}

            {/* Quick Action: Locate Blood Clot Button (when clot present) */}
            {activeGroup?.organId === 'heart' && clotItem && (
              <button
                onClick={handleLocateClot}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-state-urgent text-white text-xs font-bold shadow-md hover:bg-red-800 transition-all focus-ring animate-pulse cursor-pointer w-fit"
                title="Zoom camera directly to the Left Atrial Appendage thrombus"
              >
                <span>🎯</span>
                <span>Locate Blood Clot (LA Thrombus: {clotItem.value} {clotItem.unit || 'mm'})</span>
              </button>
            )}

            {/* Helper Info & Camera Reset */}
            <div className="flex items-center gap-2 bg-white/90 backdrop-blur-sm border border-paper-border px-3 py-1.5 rounded-xl shadow-xs text-xs font-semibold text-ink w-fit">
              <span className="w-2 h-2 rounded-full bg-brand animate-pulse" />
              <span>Drag to Rotate &bull; Scroll to Zoom</span>
              <button
                onClick={handleResetCamera}
                className="ml-2 text-[11px] text-ink-muted hover:text-brand font-bold underline cursor-pointer"
              >
                Reset View
              </button>
            </div>
          </div>

          {/* TOP-RIGHT HUD: SINGLE ACTIVE GLASSMORPHIC INSPECTOR CARD */}
          {selectedMarker && (
            <div className="absolute top-4 right-4 z-20 w-80 max-w-[calc(100%-2rem)] p-4 sm:p-5 rounded-2xl bg-white/95 backdrop-blur-md border border-paper-border shadow-xl space-y-3 animate-fade-in select-none">
              <div className="flex items-start justify-between gap-2 border-b border-paper-border pb-2.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand block">
                    {activeGroup?.config.label}
                  </span>
                  <h4 className="text-base sm:text-lg font-heading font-black text-ink leading-tight">
                    {selectedMarker.test_name}
                  </h4>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-wider ${
                    selectedMarker.computed_flag === 'ABNORMAL' || selectedMarker.is_critical
                      ? 'bg-state-urgent text-white ring-2 ring-red-400'
                      : selectedMarker.computed_flag === 'ABOVE'
                      ? 'bg-state-urgent text-white'
                      : selectedMarker.computed_flag === 'BELOW'
                      ? 'bg-state-caution text-white'
                      : 'bg-brand text-white'
                  }`}
                >
                  {selectedMarker.computed_flag === 'ABNORMAL' || selectedMarker.is_critical
                    ? 'ABNORMAL (CRITICAL)'
                    : selectedMarker.computed_flag === 'ABOVE'
                    ? 'HIGH'
                    : selectedMarker.computed_flag === 'BELOW'
                    ? 'LOW'
                    : 'NORMAL'}
                </span>
              </div>

              {/* Measured Value & Reference Range */}
              <div className="bg-paper-elevated/70 p-3 rounded-xl border border-paper-border">
                <div className="text-xs text-ink-muted font-medium">Extracted Result</div>
                <div className="text-2xl font-mono font-black text-ink">
                  {selectedMarker.value}{' '}
                  <span className="text-sm font-sans font-normal text-ink-muted">
                    {selectedMarker.unit || ''}
                  </span>
                </div>
                <div className="text-xs text-ink-muted font-mono mt-0.5">
                  Reference:{' '}
                  <strong className="text-ink">
                    {selectedMarker.reference_range_raw || 'Standard Limit'}
                  </strong>
                </div>
              </div>

              {/* Grounded Plain-Language Explanation */}
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed line-clamp-3">
                {explanations?.[selectedMarker.id]?.explanation_text ||
                  `${selectedMarker.test_name} is a key clinical biomarker for ${activeGroup?.config.label}. Consult your physician to review this finding in your overall health context.`}
              </p>

              {/* Action Buttons: Speak Aloud & Sign Video */}
              <div className="flex items-center gap-2 pt-1 border-t border-paper-border">
                <button
                  onClick={() =>
                    speakMarkerValue(selectedMarker, activeGroup?.config.label || '', language)
                  }
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-brand text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-brand-hover focus-ring transition-colors shadow-xs cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Listen</span>
                </button>

                <button
                  onClick={() => setSignModalMarker(selectedMarker)}
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-paper-elevated border border-paper-border text-brand hover:text-brand-hover text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-paper focus-ring transition-colors cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Sign Video</span>
                </button>
              </div>
            </div>
          )}

          {/* 3D WebGL Canvas */}
          <Canvas
            camera={{ position: [0, 0, 5.5], fov: 45 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.65} />
            <directionalLight position={[5, 8, 5]} intensity={1.3} color="#FFF8F0" castShadow />
            <directionalLight position={[-5, 3, -5]} intensity={0.85} color="#C4E0E5" />
            <directionalLight position={[0, -5, 2]} intensity={0.35} color="#FFFFFF" />

            <CameraController
              targetPosition={cameraTargetPos}
              targetLookAt={cameraTargetLookAt}
              controlsRef={controlsRef}
              onComplete={() => setCameraTargetPos(null)}
            />

            <Float speed={1.2} rotationIntensity={0.2} floatIntensity={0.2}>
              {activeGroup && activeGroup.organId === 'heart' && (
                <HeartModel
                  items={activeGroup.items}
                  selectedMarkerId={selectedMarker?.id}
                  onSelectTest={handleMarkerSelect}
                  isCutawayMode={isCutawayMode}
                  onClotClick={handleLocateClot}
                />
              )}
              {activeGroup && activeGroup.organId === 'liver' && (
                <LiverModel
                  items={activeGroup.items}
                  selectedMarkerId={selectedMarker?.id}
                  onSelectTest={handleMarkerSelect}
                />
              )}
              {activeGroup && activeGroup.organId === 'kidneys' && (
                <KidneysModel
                  items={activeGroup.items}
                  selectedMarkerId={selectedMarker?.id}
                  onSelectTest={handleMarkerSelect}
                />
              )}
              {activeGroup && activeGroup.organId === 'pancreas' && (
                <PancreasModel
                  items={activeGroup.items}
                  selectedMarkerId={selectedMarker?.id}
                  onSelectTest={handleMarkerSelect}
                />
              )}
              {activeGroup && activeGroup.organId === 'thyroid' && (
                <ThyroidModel
                  items={activeGroup.items}
                  selectedMarkerId={selectedMarker?.id}
                  onSelectTest={handleMarkerSelect}
                />
              )}
              {activeGroup && activeGroup.organId === 'blood_vessel' && (
                <BloodstreamModel
                  items={activeGroup.items}
                  selectedMarkerId={selectedMarker?.id}
                  onSelectTest={handleMarkerSelect}
                />
              )}
            </Float>

            <ContactShadows position={[0, -2.2, 0]} opacity={0.35} scale={7} blur={2.2} far={4} />

            <OrbitControls
              ref={controlsRef}
              enablePan={false}
              autoRotate={!cameraTargetPos}
              autoRotateSpeed={1.0}
              minDistance={2.0}
              maxDistance={8.0}
              minPolarAngle={Math.PI / 4}
              maxPolarAngle={Math.PI / 1.7}
            />
          </Canvas>

          {/* BOTTOM HORIZONTAL SCROLLABLE MARKER PILL BAR */}
          <div className="absolute bottom-4 left-4 right-4 z-10 flex items-center gap-2 overflow-x-auto p-2.5 bg-white/95 backdrop-blur-md border border-paper-border rounded-2xl shadow-md scrollbar-thin">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider px-2 flex-shrink-0">
              Markers:
            </span>
            {activeGroup?.items.map((item) => {
              const isSelected = selectedMarker?.id === item.id;
              const isAbnormal = item.computed_flag === 'ABNORMAL' || item.is_critical;
              const isHigh = item.computed_flag === 'ABOVE';
              const isLow = item.computed_flag === 'BELOW';
              const dotColor = isAbnormal ? 'bg-state-urgent' : isHigh ? 'bg-state-urgent' : isLow ? 'bg-amber-600' : 'bg-emerald-600';

              return (
                <button
                  key={item.id}
                  onClick={() => handleMarkerSelect(item)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 border flex-shrink-0 focus-ring ${
                    isSelected
                      ? 'bg-brand text-white border-brand shadow-xs'
                      : 'bg-paper text-ink border-paper-border hover:bg-paper-elevated'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${isSelected ? 'bg-white' : dotColor} ${isAbnormal ? 'animate-ping' : ''}`} />
                  <span>{item.test_name}</span>
                  <span
                    className={`font-mono text-[11px] ${
                      isSelected ? 'text-white/80' : 'text-ink-muted'
                    }`}
                  >
                    {item.value} {item.unit || ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </ThreeErrorBoundary>

      {/* Glassmorphic Sign Language Video Modal */}
      {signModalMarker && (
        <SignLanguageModal
          isOpen={Boolean(signModalMarker)}
          onClose={() => setSignModalMarker(null)}
          title={`${signModalMarker.test_name} (${activeGroup?.config.label})`}
          playlist={signModalPlaylist}
          fullSentence={`${signModalMarker.test_name} was recorded as ${signModalMarker.value} ${
            signModalMarker.unit || ''
          }, evaluated as ${
            signModalMarker.computed_flag === 'ABOVE'
              ? 'High'
              : signModalMarker.computed_flag === 'BELOW'
              ? 'Low'
              : 'Normal'
          } compared to the stated reference limit of ${
            signModalMarker.reference_range_raw || 'standard limits'
          }.`}
          language={language}
        />
      )}
    </div>
  );
};
