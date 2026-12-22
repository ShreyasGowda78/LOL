import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import gsap from 'gsap';
import * as THREE from 'three';
import { animationState, useRoseStore } from '../store/useRoseStore';

/** Dynamic hero distance keeping the full 6.4u bloom & 5.5u stem framed on portrait & landscape */
function getDynamicHeroDistance(aspect) {
  if (aspect < 0.72) return 15.8; // tall portrait phone
  if (aspect < 1.0) return 13.4;  // square/portrait tablet
  if (aspect < 1.4) return 11.4;  // compact landscape
  return 10.2;                    // wide desktop
}

function getPresets(aspect) {
  const heroDist = getDynamicHeroDistance(aspect);
  return {
    hero: { pos: [3.5, 4.8, heroDist * 0.94], look: [0.0, 0.35, 0.0], fov: 38 },
    heart: { pos: [0.15, 3.35, 1.35], look: [0.0, 1.28, 0.0], fov: 30 },
    canopy: { pos: [0.05, 7.2, 0.55], look: [0.0, 1.15, 0.0], fov: 38 },
    botanical: { pos: [4.2, -1.6, 6.2], look: [0.0, -0.55, 0.0], fov: 38 },
  };
}

export default function CameraRig() {
  const { camera, gl, size } = useThree();
  const controlsRef = useRef(null);
  const tweenRef = useRef(null);
  const flightProgressRef = useRef(0);
  const pointerDownRef = useRef({ x: 0, y: 0 });
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const tempLook = useMemo(() => new THREE.Vector3(), []);
  const introDoneRef = useRef(false);

  const activePreset = useRoseStore((s) => s.activePreset);
  const presetTrigger = useRoseStore((s) => s.presetTrigger);
  const replayTrigger = useRoseStore((s) => s.replayTrigger);
  const autoOrbit = useRoseStore((s) => s.autoOrbit);
  const clearActivePreset = useRoseStore((s) => s.clearActivePreset);
  const hideHint = useRoseStore((s) => s.hideHint);
  const setInspectedLang = useRoseStore((s) => s.setInspectedLang);
  const setHighlightedLang = useRoseStore((s) => s.setHighlightedLang);
  const setHoveredLang = useRoseStore((s) => s.setHoveredLang);
  const focusTarget = useRoseStore((s) => s.focusTarget);
  const setFocusTarget = useRoseStore((s) => s.setFocusTarget);
  const setBloomUI = useRoseStore((s) => s.setBloomUI);
  const setAssemblyUI = useRoseStore((s) => s.setAssemblyUI);
  const setFinalMessageVisible = useRoseStore((s) => s.setFinalMessageVisible);
  const lastReplayRef = useRef(0);
  const lastTapRef = useRef(0);
  const hoverAccumRef = useRef(0);
  const lastPickedRef = useRef(null);

  const aspect = size.width / Math.max(1, size.height);

  // Smooth Catmull-Rom flight path traveling through the petals & glowing heart
  const { flightCurve, lookCurve } = useMemo(() => {
    const fc = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(5.8, 2.4, 5.4),
        new THREE.Vector3(3.4, 2.8, 1.8),
        new THREE.Vector3(1.6, 2.25, -0.65),
        new THREE.Vector3(0.35, 2.55, 0.42),
        new THREE.Vector3(-1.4, 1.95, 1.95),
        new THREE.Vector3(-3.6, 0.9, 3.8),
        new THREE.Vector3(-2.6, -1.35, 4.6),
        new THREE.Vector3(2.8, -0.8, 5.4),
        new THREE.Vector3(4.9, 1.2, 4.4),
      ],
      true,
      'catmullrom',
      0.55
    );
    const lc = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 0.65, 0.0),
        new THREE.Vector3(0.0, 1.05, 0.0),
        new THREE.Vector3(0.0, 1.12, 0.0),
        new THREE.Vector3(0.0, 0.72, 0.0),
        new THREE.Vector3(0.15, 0.62, 0.0),
        new THREE.Vector3(0.0, 0.15, 0.0),
        new THREE.Vector3(0.0, -1.05, 0.0),
        new THREE.Vector3(0.0, -0.35, 0.0),
        new THREE.Vector3(0.0, 0.45, 0.0),
      ],
      true,
      'catmullrom',
      0.55
    );
    return { flightCurve: fc, lookCurve: lc };
  }, []);

  const killTween = () => {
    if (tweenRef.current) {
      tweenRef.current.kill();
      tweenRef.current = null;
    }
    animationState.cameraTransitioning = false;
    animationState.cinematicActive = false;
  };

  // Section 16: Full 25-second GSAP cinematic opening timeline + interactive preset transitions
  useEffect(() => {
    if (!controlsRef.current || !activePreset) return;
    const controls = controlsRef.current;
    const presets = getPresets(aspect);

    killTween();

    const isReplay = replayTrigger !== lastReplayRef.current;
    // First mount: frame the complete bloom immediately from the flattering 3/4 view (Section 13)
    if (!introDoneRef.current && activePreset === 'hero' && !isReplay) {
      introDoneRef.current = true;
      const hero = presets.hero;
      camera.position.set(hero.pos[0], hero.pos[1], hero.pos[2]);
      camera.fov = hero.fov;
      camera.updateProjectionMatrix();
      controls.target.set(hero.look[0], hero.look[1], hero.look[2]);
      controls.update();
      return;
    }

    // Replay button -> execute full 25-second cinematic sequence
    if (isReplay) {
      introDoneRef.current = true;
      lastReplayRef.current = replayTrigger;
      const hero = presets.hero;

      camera.position.set(0.0, 1.4, 12.0);
      camera.fov = 42;
      camera.updateProjectionMatrix();
      controls.target.set(0.0, 0.9, 0.0);
      controls.update();

      animationState.assembly = 0.0;
      animationState.bloom = 0.0;
      animationState.cameraTransitioning = true;
      animationState.cinematicActive = true;

      const tl = gsap.timeline({
        onUpdate: () => {
          camera.updateProjectionMatrix();
          setBloomUI(animationState.bloom);
          setAssemblyUI(animationState.assembly);
        },
        onComplete: () => {
          animationState.assembly = 1.0;
          animationState.bloom = 0.78;
          animationState.cameraTransitioning = false;
          animationState.cinematicActive = false;
          tweenRef.current = null;
          setBloomUI(0.78);
          setAssemblyUI(1.0);
          setFinalMessageVisible(true);
        },
      });

      // 0–2s: Floating multilingual text — slow forward movement
      tl.to(camera.position, { x: 0.4, y: 1.75, z: 9.8, duration: 2, ease: 'sine.inOut' }, 0)
        .to(animationState, { assembly: 0.28, duration: 2, ease: 'sine.inOut' }, 0)

        // 2–5s: Flower formation — gradually reveal the closed bud
        .to(camera.position, { x: 1.6, y: 2.15, z: 7.4, duration: 3, ease: 'power1.inOut' }, 2)
        .to(controls.target, { x: 0.0, y: 1.05, z: 0.0, duration: 3, ease: 'power1.inOut' }, 2)
        .to(animationState, { assembly: 1.0, duration: 3, ease: 'power2.out' }, 2)

        // 5–8s: Closed rose — gentle orbital rotation
        .to(camera.position, { x: 4.8, y: 2.35, z: 4.6, duration: 3, ease: 'sine.inOut' }, 5)

        // 8–11s: Entering the flower — smooth macro zoom (FOV 42° -> 30°)
        .to(camera.position, { x: 1.15, y: 2.85, z: 1.95, duration: 3, ease: 'power2.inOut' }, 8)
        .to(controls.target, { x: 0.0, y: 1.28, z: 0.0, duration: 3, ease: 'power2.inOut' }, 8)
        .to(camera, { fov: 30, duration: 3, ease: 'power2.inOut' }, 8)
        .to(animationState, { bloom: 0.14, duration: 3, ease: 'sine.inOut' }, 8)

        // 11–14s: Readable multilingual phrases — glide between petals
        .to(camera.position, { x: -1.1, y: 2.65, z: 1.85, duration: 3, ease: 'sine.inOut' }, 11)
        .to(animationState, { bloom: 0.26, duration: 3, ease: 'sine.inOut' }, 11)

        // 14–17s: Emerging from the flower — pull back gradually (FOV 30° -> 42°)
        .to(camera.position, { x: -4.2, y: 2.45, z: 6.8, duration: 3, ease: 'power2.inOut' }, 14)
        .to(controls.target, { x: 0.0, y: 0.6, z: 0.0, duration: 3, ease: 'power2.inOut' }, 14)
        .to(camera, { fov: 42, duration: 3, ease: 'power2.inOut' }, 14)
        .to(animationState, { bloom: 0.45, duration: 3, ease: 'sine.inOut' }, 14)

        // 17–22s: Full blooming sequence — sweeping cinematic orbit
        .to(camera.position, { x: 4.5, y: 2.85, z: 8.6, duration: 5, ease: 'sine.inOut' }, 17)
        .to(controls.target, { x: 0.0, y: 0.0, z: 0.0, duration: 5, ease: 'sine.inOut' }, 17)
        .to(animationState, { bloom: 0.78, duration: 5, ease: 'power2.inOut' }, 17)

        // 22–25s: Final reveal — settle gracefully into dynamic hero frame
        .to(
          camera.position,
          { x: hero.pos[0], y: hero.pos[1], z: hero.pos[2], duration: 3, ease: 'power2.out' },
          22
        )
        .to(
          controls.target,
          { x: hero.look[0], y: hero.look[1], z: hero.look[2], duration: 3, ease: 'power2.out' },
          22
        );

      tweenRef.current = tl;
      return () => killTween();
    }

    // Ensure assembly completes immediately if user jumps to a preset early
    animationState.assembly = 1.0;

    let destPos;
    let destLook;
    let destFov = 42;
    let duration = 1.65;

    if (activePreset === 'flight') {
      animationState.flightActive = true;
      flightCurve.getPointAt(flightProgressRef.current, tempPos);
      lookCurve.getPointAt(flightProgressRef.current, tempLook);
      destPos = [tempPos.x, tempPos.y, tempPos.z];
      destLook = [tempLook.x, tempLook.y, tempLook.z];
      destFov = 36;
      duration = 1.85;
    } else {
      animationState.flightActive = false;
      const p = presets[activePreset];
      if (!p) return;
      destPos = p.pos;
      destLook = p.look;
      destFov = p.fov;
    }

    animationState.cameraTransitioning = true;
    const tl = gsap.timeline({
      onUpdate: () => camera.updateProjectionMatrix(),
      onComplete: () => {
        animationState.cameraTransitioning = false;
        tweenRef.current = null;
      },
    });

    tl.to(
      camera.position,
      { x: destPos[0], y: destPos[1], z: destPos[2], duration, ease: 'power3.inOut' },
      0
    )
      .to(
        controls.target,
        { x: destLook[0], y: destLook[1], z: destLook[2], duration, ease: 'power3.inOut' },
        0
      )
      .to(camera, { fov: destFov, duration, ease: 'power3.inOut' }, 0);

    tweenRef.current = tl;
    return () => killTween();
  }, [activePreset, presetTrigger, replayTrigger, camera, aspect, flightCurve, lookCurve, tempPos, tempLook, setBloomUI, setAssemblyUI, setFinalMessageVisible]);

  // Smooth GSAP camera focus onto a selected phrase's animated 3D position
  useEffect(() => {
    if (!focusTarget || !controlsRef.current) return;
    const controls = controlsRef.current;
    const [px, py, pz] = focusTarget.pos;
    const [nx, ny, nz] = focusTarget.norm;
    const dist = 1.05;

    killTween();
    animationState.flightActive = false;
    animationState.cameraTransitioning = true;

    const tl = gsap.timeline({
      onUpdate: () => camera.updateProjectionMatrix(),
      onComplete: () => {
        animationState.cameraTransitioning = false;
        tweenRef.current = null;
      },
    });
    tl.to(camera.position, { x: px + nx * dist, y: py + ny * dist, z: pz + nz * dist, duration: 1.35, ease: 'power3.inOut' }, 0)
      .to(controls.target, { x: px, y: py, z: pz, duration: 1.35, ease: 'power3.inOut' }, 0)
      .to(camera, { fov: 30, duration: 1.35, ease: 'power3.inOut' }, 0);
    tweenRef.current = tl;
  }, [focusTarget, camera]);

  // Exact screen-space spatial picker checking ALL 22,186 instances (stride = 1)
  // Accounts for per-layer bloom, cubic Bézier assembly, AND full phrase horizontal span!
  const pickAnimatedPhrase = (clientX, clientY) => {
    if (!animationState.roseData) return null;
    const dom = gl.domElement;
    const rect = dom.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    camera.updateMatrixWorld();
    const mvp = new THREE.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    const m = mvp.elements;
    const {
      count,
      posClosed,
      posMid,
      posOpen,
      tanOpen,
      normOpen,
      scales,
      scatter,
      bloomBounds,
      langIds,
      meta,
    } = animationState.roseData;
    const globalB = animationState.bloom;
    const globalA = animationState.assembly;

    let bestScore = Infinity;
    let bestResult = null;

    // Check EVERY single instance (no stride skipping!)
    for (let i = 0; i < count; i++) {
      const i2 = i * 2;
      const i3 = i * 3;
      const i4 = i * 4;
      const partType = meta[i4];

      // 1. Exact bloom position (matching phraseShader.js)
      let t = partType < 0.5
        ? Math.max(0, Math.min(1, (globalB - bloomBounds[i2]) / Math.max(0.08, bloomBounds[i2 + 1] - bloomBounds[i2])))
        : partType < 1.5
          ? Math.max(0, Math.min(1, globalB * 1.18))
          : globalB;
      t = t * t * t * (t * (t * 6 - 15) + 10);
      const inv = 1 - t;

      let x = inv * inv * posClosed[i3] + 2 * inv * t * posMid[i3] + t * t * posOpen[i3];
      let y = inv * inv * posClosed[i3 + 1] + 2 * inv * t * posMid[i3 + 1] + t * t * posOpen[i3 + 1];
      let z = inv * inv * posClosed[i3 + 2] + 2 * inv * t * posMid[i3 + 2] + t * t * posOpen[i3 + 2];

      // 2. Account for assembly position when still assembling
      const delay = scatter[i4 + 3];
      let a = Math.max(0, Math.min(1, (globalA - delay) / Math.max(0.25, 1 - delay)));
      if (a < 0.999) {
        a = a * a * a * (a * (a * 6 - 15) + 10);
        const omt = 1 - a;
        x = scatter[i4] * omt + x * a;
        y = scatter[i4 + 1] * omt + y * a;
        z = scatter[i4 + 2] * omt + z * a;
      }

      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0.08) continue;

      const sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
      const sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;

      // Fast reject outside generous horizontal window for wide scripts (e.g. Kannada/Hindi/Malayalam)
      const dxC = sx - ndcX;
      const dyC = sy - ndcY;
      if (dxC * dxC + dyC * dyC > 0.045) continue;

      // Project phrase half-span along tangent so clicking either END of a wide word hits that exact word!
      const halfSpan = scales[i] * 2.2;
      const ex = x + tanOpen[i3] * halfSpan;
      const ey = y + tanOpen[i3 + 1] * halfSpan;
      const ez = z + tanOpen[i3 + 2] * halfSpan;
      const ew = m[3] * ex + m[7] * ey + m[11] * ez + m[15];
      let d2 = dxC * dxC + dyC * dyC;
      if (ew > 0.08) {
        const esx = (m[0] * ex + m[4] * ey + m[8] * ez + m[12]) / ew;
        const esy = (m[1] * ex + m[5] * ey + m[9] * ez + m[13]) / ew;
        const vx = esx - sx;
        const vy = esy - sy;
        const vLen2 = vx * vx + vy * vy;
        if (vLen2 > 1e-6) {
          const proj = Math.max(-1, Math.min(1, ((ndcX - sx) * vx + (ndcY - sy) * vy) / vLen2));
          const px = sx + vx * proj;
          const py = sy + vy * proj;
          const segD2 = (px - ndcX) ** 2 + (py - ndcY) ** 2;
          if (segD2 < d2) d2 = segD2;
        }
      }

      if (d2 > 0.0085) continue;

      // Strongly prefer phrases physically closest to the camera lens when overlapping
      const score = d2 + w * 0.00045;
      if (score < bestScore) {
        bestScore = score;
        bestResult = {
          langId: langIds[i],
          pos: [x, y, z],
          norm: [normOpen[i3], normOpen[i3 + 1], normOpen[i3 + 2]],
        };
      }
    }
    return bestResult;
  };

  // Click / Tap / Double-Click / Double-Tap & Hover picking
  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e) => {
      pointerDownRef.current = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e) => {
      if (animationState.cinematicActive) return;
      const now = performance.now();
      if (now - hoverAccumRef.current < 90) return;
      hoverAccumRef.current = now;
      const hit = pickAnimatedPhrase(e.clientX, e.clientY);
      setHoveredLang(hit ? hit.langId : null);
    };
    const onUp = (e) => {
      const dist = Math.hypot(e.clientX - pointerDownRef.current.x, e.clientY - pointerDownRef.current.y);
      if (dist >= 6) return;
      const hit = pickAnimatedPhrase(e.clientX, e.clientY);
      if (!hit) return;

      lastPickedRef.current = hit;
      setInspectedLang(hit.langId);
      setHighlightedLang(hit.langId);

      // Double-tap support on touch devices
      const now = performance.now();
      if (e.pointerType === 'touch' && now - lastTapRef.current < 340) {
        setFocusTarget({ pos: hit.pos, norm: hit.norm });
      }
      lastTapRef.current = now;
    };
    const onDblClick = (e) => {
      const hit = pickAnimatedPhrase(e.clientX, e.clientY) || lastPickedRef.current;
      if (!hit) return;
      setInspectedLang(hit.langId);
      setHighlightedLang(hit.langId);
      setFocusTarget({ pos: hit.pos, norm: hit.norm });
    };

    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('dblclick', onDblClick);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('dblclick', onDblClick);
    };
  }, [gl, camera, setInspectedLang, setHighlightedLang, setHoveredLang, setFocusTarget]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;
    if (!controls) return;

    if (animationState.flightActive && !animationState.cameraTransitioning) {
      flightProgressRef.current = (flightProgressRef.current + dt / 28) % 1;
      flightCurve.getPointAt(flightProgressRef.current, tempPos);
      lookCurve.getPointAt(flightProgressRef.current, tempLook);
      const damp = 1 - Math.exp(-dt * 4.5);
      camera.position.lerp(tempPos, damp);
      controls.target.lerp(tempLook, damp);
    }

    controls.autoRotate = autoOrbit && !animationState.cameraTransitioning && !animationState.flightActive;
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      enablePan
      screenSpacePanning
      dampingFactor={0.055}
      minDistance={0.4}
      maxDistance={20.0}
      autoRotateSpeed={0.38}
      onStart={() => {
        hideHint();
        if (animationState.cameraTransitioning || animationState.flightActive) {
          // Instant smooth handoff to user control
          if (animationState.cinematicActive) {
            animationState.assembly = 1.0;
          }
          killTween();
          animationState.flightActive = false;
          clearActivePreset();
        }
      }}
    />
  );
}
