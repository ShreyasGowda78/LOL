import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import RoseParticles from './RoseParticles';
import Atmosphere from './Atmosphere';
import CameraRig from './CameraRig';
import GeometryDebug from './GeometryDebug';
import { ROSE_CONFIG } from '../config/roseConfig';
import { flowerConfig } from '../config/flowerConfig';
import { useRoseStore } from '../store/useRoseStore';

// Section 11 restrained studio postprocessing defaults
const POST_PROCESSING = {
  luminanceThreshold: 0.85,
  luminanceSmoothing: 0.25,
  vignetteDarkness: 0.32,
  grainIntensity: 0.012,
  exposure: 1.0,
};

export default function SceneCanvas() {
  const quality = useRoseStore((s) => s.quality);
  const preset = ROSE_CONFIG.qualityPresets[quality] || ROSE_CONFIG.qualityPresets.ultra;
  const [tabHidden, setTabHidden] = useState(false);

  // Pause unnecessary WebGL rendering when browser tab is hidden (Section 25)
  useEffect(() => {
    const onVis = () => setTabHidden(Boolean(document.hidden));
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  return (
    <Canvas
      className="scene-canvas"
      frameloop={tabHidden ? 'never' : 'always'}
      dpr={[1, preset.pixelRatioCap]}
      camera={{ fov: 38, near: 0.01, far: 100, position: [3.5, 4.8, 9.5] }}
      gl={{
        antialias: flowerConfig.rendering.antialias,
        alpha: false,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: POST_PROCESSING.exposure,
      }}
      role="img"
      aria-label="Interactive 3D Language of Love rose visualization"
    >
      <color attach="background" args={['#050208']} />
      <fogExp2 attach="fog" args={['#050208', 0.022]} />

      {/* Studio-style lighting for Solid mode inspection */}
      <ambientLight intensity={0.38} color="#ffd6e6" />
      <directionalLight position={[5, 8, 6]} intensity={1.25} color="#fff5eb" />
      <directionalLight position={[-6, 3, -4]} intensity={0.5} color="#b488cc" />
      <directionalLight position={[0, -5, 2]} intensity={0.42} color="#86ffd0" />

      <GeometryDebug />
      <RoseParticles />
      <Atmosphere count={preset.backgroundParticles} />
      <CameraRig />

      <EffectComposer multisampling={quality === 'low' ? 0 : 4}>
        <Bloom
          mipmapBlur
          luminanceThreshold={POST_PROCESSING.luminanceThreshold}
          luminanceSmoothing={POST_PROCESSING.luminanceSmoothing}
          intensity={preset.bloomIntensity}
          radius={0.62}
        />
        <Noise opacity={POST_PROCESSING.grainIntensity} />
        <Vignette offset={0.30} darkness={POST_PROCESSING.vignetteDarkness} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
