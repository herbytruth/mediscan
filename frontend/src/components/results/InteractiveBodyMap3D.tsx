import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useGLTF, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { BodyMap2DFallback, buildOrganStatusMap, type OrganId, type OrganStatus } from './BodyMap2DFallback';
import type { ExtractedLabItem } from '../../types/report';
import { Eye, RotateCcw, Layers, Info } from 'lucide-react';

interface InteractiveBodyMap3DProps {
  labItems: ExtractedLabItem[];
  onOrganClick: (organId: OrganId, status: OrganStatus) => void;
  language?: string;
}

// Multilingual labels for organ tooltips and accessibility
const ORGAN_TRANSLATIONS: Record<string, { en: string; ta: string; hi: string }> = {
  liver: { en: 'Liver', ta: 'ஈரல் (Liver)', hi: 'यकृत / लिवर (Liver)' },
  lungs: { en: 'Lungs', ta: 'நுரையீரல் (Lungs)', hi: 'फेफड़े (Lungs)' },
  heart: { en: 'Heart', ta: 'இதயம் (Heart)', hi: 'हृदय (Heart)' },
  kidneys: { en: 'Kidneys', ta: 'சிறுநீரகங்கள் (Kidneys)', hi: 'गुर्दे (Kidneys)' },
  blood: { en: 'Blood & Systemic', ta: 'இரத்தம் மற்றும் உடலியல் (Blood)', hi: 'रक्त और प्रणालीगत (Blood)' },
  systemic: { en: 'Whole Body / Systemic', ta: 'முழு உடல் (Systemic)', hi: 'संपूर्ण शरीर (Systemic)' },
};

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

// Organ mesh component that handles materials, pulsing emissive color, and hover
interface OrganMeshProps {
  url: string;
  organId: OrganId;
  position: [number, number, number];
  scale: number | [number, number, number];
  rotation?: [number, number, number];
  status?: OrganStatus;
  isIsolated: boolean;
  isSelected: boolean;
  onSelect: (id: OrganId) => void;
  onHover: (id: OrganId | null) => void;
}

const OrganMesh: React.FC<OrganMeshProps> = ({
  url,
  organId,
  position,
  scale,
  rotation = [0, 0, 0],
  status,
  isIsolated,
  isSelected,
  onSelect,
  onHover,
}) => {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  // Compute status colors
  const statusColor = useMemo(() => {
    if (!status) return '#B8B2A6'; // Neutral grey-beige for no data
    if (status.isCritical) return '#A83836'; // Brick red for critical
    if (status.hasAbove || status.hasBelow) return '#B45309'; // Warm amber for out-of-range
    return '#286C68'; // Clinical teal for within range
  }, [status]);

  const hasData = Boolean(status);
  const isFlagged = Boolean(status && (status.hasAbove || status.hasBelow || status.isCritical));

  // Clone scene materials so changes are local
  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = new THREE.MeshStandardMaterial({
          color: new THREE.Color(statusColor),
          roughness: 0.45,
          metalness: 0.1,
          transparent: true,
          opacity: 1.0,
        });
      }
    });
    return clone;
  }, [scene, statusColor]);

  // Handle gentle emissive breathing pulse (~2.5s cycle) and opacity
  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();

    // Pulse only flagged organs
    let emissiveIntensity = 0;
    if (isFlagged) {
      emissiveIntensity = Math.sin(t * (Math.PI * 2 / 2.5)) * 0.35 + 0.35;
    } else if (hovered && hasData) {
      emissiveIntensity = 0.25;
    }

    const targetOpacity = isIsolated && !isSelected ? 0.25 : 1.0;

    groupRef.current.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.emissive = new THREE.Color(statusColor);
        mat.emissiveIntensity = emissiveIntensity;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, 0.1);
      }
    });

    // Slight hover lift
    if (hovered && hasData) {
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, position[1] + 0.03, 0.1);
    } else {
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, position[1], 0.1);
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        if (hasData) onSelect(organId);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        onHover(organId);
      }}
      onPointerOut={() => {
        setHovered(false);
        onHover(null);
      }}
    >
      <primitive object={clonedScene} />
    </group>
  );
};

// Translucent anatomical body silhouette shell
const AnatomicalBodyShell: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) return null;

  return (
    <group position={[0, 0, 0]}>
      {/* Torso capsule */}
      <mesh position={[0, 0.1, -0.05]}>
        <capsuleGeometry args={[0.42, 0.9, 16, 32]} />
        <meshStandardMaterial
          color="#FAF9F6"
          roughness={0.9}
          transparent={true}
          opacity={0.12}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Subtle rib cage wireframe indicators */}
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.38, 0.42, 0.6, 24, 4, true]} />
        <meshBasicMaterial
          color="#DCEAE2"
          wireframe={true}
          transparent={true}
          opacity={0.18}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};

export const InteractiveBodyMap3D: React.FC<InteractiveBodyMap3DProps> = ({
  labItems,
  onOrganClick,
  language = 'en',
}) => {
  const [hasWebGL, setHasWebGL] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [showShell, setShowShell] = useState<boolean>(true);
  const [selectedOrgan, setSelectedOrgan] = useState<OrganId | null>(null);
  const [hoveredOrgan, setHoveredOrgan] = useState<OrganId | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const controlsRef = useRef<any>(null);

  useEffect(() => {
    setHasWebGL(checkWebGLSupport());
  }, []);

  // Stop auto-rotate after 3 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      setAutoRotate(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  const organStatusMap = useMemo(() => buildOrganStatusMap(labItems), [labItems]);

  const handleSelectOrgan = (organId: OrganId) => {
    const status = organStatusMap.get(organId);
    if (!status) return;
    setSelectedOrgan(organId);
    onOrganClick(organId, status);
  };

  const handleResetView = () => {
    setSelectedOrgan(null);
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  // Keyboard shortcut Esc to reset
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleResetView();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!hasWebGL || viewMode === '2d') {
    return (
      <div className="space-y-4">
        {hasWebGL && (
          <div className="flex justify-end">
            <button
              onClick={() => setViewMode('3d')}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-light text-brand hover:bg-brand-sage transition-colors focus-ring"
            >
              <Eye className="w-4 h-4" />
              <span>Switch to 3D Anatomy View</span>
            </button>
          </div>
        )}
        <BodyMap2DFallback labItems={labItems} onOrganClick={onOrganClick} selectedOrganId={selectedOrgan} />
      </div>
    );
  }

  const currentHoverName = hoveredOrgan ? (ORGAN_TRANSLATIONS[hoveredOrgan]?.[language as 'ta' | 'hi' | 'en'] || ORGAN_TRANSLATIONS[hoveredOrgan]?.en || hoveredOrgan) : null;
  const currentHoverStatus = hoveredOrgan ? organStatusMap.get(hoveredOrgan) : null;

  return (
    <div className="medical-card p-6 sm:p-8 flex flex-col items-center bg-white shadow-sm border border-paper-border select-none relative">
      {/* Header and Controls */}
      <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-light text-brand text-xs font-semibold uppercase tracking-wider mb-2">
            3D Anatomical Reference
          </div>
          <h3 className="text-xl sm:text-2xl font-bold font-heading text-ink">
            Interactive Anatomy Navigator
          </h3>
          <p className="text-sm text-ink-muted mt-0.5">
            Rotate, zoom, and tap an organ to see which tests in your report relate to it.
          </p>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowShell(!showShell)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors focus-ring ${
              showShell ? 'bg-brand-light border-brand text-brand' : 'bg-paper-elevated border-paper-border text-ink-muted'
            }`}
            title="Toggle Body Silhouette"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Body Shell</span>
          </button>

          <button
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-paper-elevated border border-paper-border text-ink hover:bg-paper transition-colors focus-ring"
            title="Reset 3D camera angle"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>

          <button
            onClick={() => setViewMode('2d')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-paper-elevated border border-paper-border text-ink hover:bg-paper transition-colors focus-ring"
            title="Switch to 2D Diagram"
          >
            <span>2D Diagram</span>
          </button>
        </div>
      </div>

      {/* Parallel Screen-Reader & Keyboard Accessible Organ List */}
      <div className="w-full mb-4 sr-only focus-within:not-sr-only">
        <h4 className="text-sm font-semibold text-ink mb-2">Accessible Organ Test List</h4>
        <div className="flex flex-wrap gap-2">
          {(['liver', 'lungs', 'heart', 'kidneys'] as OrganId[]).map((oid) => {
            const st = organStatusMap.get(oid);
            return (
              <button
                key={oid}
                onClick={() => handleSelectOrgan(oid)}
                className="px-3 py-1.5 text-xs rounded bg-brand text-white focus-ring"
              >
                {ORGAN_TRANSLATIONS[oid]?.en || oid}: {st ? `${st.items.length} tests` : 'No tests'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status Legend */}
      <div className="flex flex-wrap justify-center gap-4 mb-4 text-xs sm:text-sm font-medium text-ink bg-paper-elevated px-4 py-2.5 rounded-xl border border-paper-border w-full max-w-xl">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-state-normal-bg border-2 border-state-normal inline-block" />
          <span>Within range</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-state-caution-bg border-2 border-state-caution inline-block" />
          <span>Out of range</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-state-urgent-bg border-2 border-state-urgent inline-block" />
          <span>Critical value</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-paper-elevated border border-ink-subtle inline-block" />
          <span className="text-ink-muted">No tests in report</span>
        </span>
      </div>

      {/* 3D Canvas Viewport */}
      <div className="relative w-full h-[420px] sm:h-[480px] rounded-2xl overflow-hidden bg-[#FAF8F4] border border-paper-border">
        {/* Floating Live Hover Tooltip */}
        {currentHoverName && (
          <div className="absolute top-4 left-4 z-10 pointer-events-none bg-white/95 backdrop-blur-sm border border-paper-border rounded-xl px-3.5 py-2 shadow-md">
            <p className="font-heading font-semibold text-sm text-ink">{currentHoverName}</p>
            {currentHoverStatus ? (
              <p className="text-xs text-ink-muted mt-0.5">
                Tests related to {currentHoverName}: {currentHoverStatus.items.length} (
                {currentHoverStatus.hasAbove || currentHoverStatus.hasBelow
                  ? `${currentHoverStatus.items.filter((i) => i.computed_flag !== 'WITHIN_RANGE').length} outside report range`
                  : 'All within range'}
                )
              </p>
            ) : (
              <p className="text-xs text-ink-muted mt-0.5">No tests in this report for this organ.</p>
            )}
          </div>
        )}

        {/* Systemic / Whole Body Chip */}
        <div className="absolute bottom-4 left-4 z-10">
          {organStatusMap.get('blood') || organStatusMap.get('systemic') ? (
            <button
              onClick={() => handleSelectOrgan('blood')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur-sm border border-brand-sage text-ink text-xs font-semibold shadow-sm hover:border-brand focus-ring transition-colors"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-brand" />
              <span>Blood & Whole Body Markers</span>
            </button>
          ) : (
            <div className="px-3 py-1.5 rounded-lg bg-white/80 border border-paper-border text-xs text-ink-muted">
              Systemic: No separate blood markers
            </div>
          )}
        </div>

        {/* 3D Scene */}
        <Canvas
          shadows
          camera={{ position: [0, 0.2, 2.2], fov: 45 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onPointerMissed={handleResetView}
        >
          {/* Studio Lighting */}
          <ambientLight intensity={0.75} />
          <directionalLight position={[3, 5, 4]} intensity={1.1} castShadow />
          <directionalLight position={[-3, 2, -2]} intensity={0.4} color="#DCEAE2" />

          <Suspense fallback={null}>
            {/* Translucent Body Shell */}
            <AnatomicalBodyShell visible={showShell} />

            {/* Lungs (Visible Human Female, CC BY 4.0, 1.72 MB) */}
            <OrganMesh
              url="/models/lungs.glb"
              organId="lungs"
              position={[0, 0.22, 0.02]}
              scale={0.0032}
              rotation={[0, 0, 0]}
              status={organStatusMap.get('lungs')}
              isIsolated={Boolean(selectedOrgan)}
              isSelected={selectedOrgan === 'lungs'}
              onSelect={handleSelectOrgan}
              onHover={setHoveredOrgan}
            />

            {/* Liver (Visible Human Male, CC BY 4.0, 188 KB) */}
            <OrganMesh
              url="/models/liver.glb"
              organId="liver"
              position={[-0.04, -0.06, 0.05]}
              scale={0.0034}
              rotation={[0, 0, 0]}
              status={organStatusMap.get('liver')}
              isIsolated={Boolean(selectedOrgan)}
              isSelected={selectedOrgan === 'liver'}
              onSelect={handleSelectOrgan}
              onHover={setHoveredOrgan}
            />

            {/* Subtle Contact Shadow */}
            <ContactShadows position={[0, -0.65, 0]} opacity={0.35} scale={2.5} blur={1.5} far={1.5} />
          </Suspense>

          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            autoRotate={autoRotate}
            autoRotateSpeed={1.2}
            minPolarAngle={Math.PI / 4}
            maxPolarAngle={Math.PI / 1.7}
            minDistance={1.0}
            maxDistance={3.8}
            dampingFactor={0.05}
          />
        </Canvas>
      </div>

      {/* Safety Mandatory Caption */}
      <div className="w-full mt-4 p-3.5 rounded-xl bg-paper-elevated border border-paper-border flex items-start gap-2.5 text-xs sm:text-sm text-ink-muted">
        <Info className="w-4 h-4 text-brand flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Clinical Transparency:</strong> Colours show whether the report&apos;s own stated range was met. They do not mean something is wrong with this organ. Please discuss any out-of-range observations directly with a clinician.
        </p>
      </div>

      {/* Model Attribution Footer */}
      <div className="w-full mt-2 text-[11px] text-ink-subtle text-center flex flex-wrap justify-center gap-x-3 gap-y-1">
        <span>3D Models: NIH 3D Print Exchange / Visible Human (Kristen Browne &amp; Heidi Schlehlein, HuBMAP)</span>
        <span>•</span>
        <span>License: CC BY 4.0</span>
        <span>•</span>
        <a href="/models/LICENSE-MODEL.md" target="_blank" rel="noreferrer" className="underline hover:text-brand">
          View Model License
        </a>
      </div>
    </div>
  );
};
