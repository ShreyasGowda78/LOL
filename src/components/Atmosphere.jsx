import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { STARDUST_FRAGMENT_SHADER, STARDUST_VERTEX_SHADER } from '../shaders/atmosphereShader';

/**
 * Section 19 deep-space-inspired romantic background:
 * 640 subtle stars & distant floating dust across multiple depth layers,
 * strictly separate from the 22,186 multilingual flower phrases.
 */
export default function Atmosphere({ count = 640 }) {
  const pointsRef = useRef(null);
  const matRef = useRef(null);
  const { gl, pointer } = useThree();

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const palette = [
      new THREE.Color('#FFF1FA'), // Soft white star highlight
      new THREE.Color('#FFF1FA'),
      new THREE.Color('#FFD6E8'), // Faint light pink dust
      new THREE.Color('#FFC1DA'), // Faint blush dust
      new THREE.Color('#86FFD0'), // Rare mint glint
    ];

    for (let i = 0; i < count; i++) {
      // Three subtle depth layers: near dust, mid haze, far starfield
      const layerRoll = Math.random();
      const r =
        layerRoll < 0.25
          ? 7.5 + Math.random() * 5.0
          : layerRoll < 0.65
            ? 12.5 + Math.random() * 10.0
            : 22.5 + Math.random() * 18.0;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.78;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      sizes[i] = layerRoll > 0.65 ? 0.55 + Math.random() * 1.15 : 0.75 + Math.random() * 1.65;
      phases[i] = Math.random();

      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3 + 0] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, [count]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const shaderArgs = useMemo(
    () => ({
      vertexShader: STARDUST_VERTEX_SHADER,
      fragmentShader: STARDUST_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      },
    }),
    [gl]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
    if (pointsRef.current) {
      // Very slow rotation + gentle pointer parallax
      pointsRef.current.rotation.y += dt * 0.012;
      pointsRef.current.rotation.x = THREE.MathUtils.lerp(
        pointsRef.current.rotation.x,
        pointer.y * 0.035,
        dt * 1.5
      );
      pointsRef.current.rotation.z = THREE.MathUtils.lerp(
        pointsRef.current.rotation.z,
        -pointer.x * 0.025,
        dt * 1.5
      );
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <shaderMaterial ref={matRef} args={[shaderArgs]} />
    </points>
  );
}
