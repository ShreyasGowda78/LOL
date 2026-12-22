import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { buildRoseGeometry } from '../geometry/roseMath';
import { createTextAtlas, ensureFontsLoaded } from '../graphics/textAtlas';
import { PHRASE_FRAGMENT_SHADER, PHRASE_VERTEX_SHADER } from '../shaders/phraseShader';
import { getThemeById } from '../config/themes';
import { flowerConfig } from '../config/flowerConfig';
import { ambientAudio } from '../audio/ambientAudio';
import { animationState, useRoseStore } from '../store/useRoseStore';

export default function RoseParticles() {
  const { gl, size, pointer } = useThree();
  const materialRef = useRef(null);
  const bloomDirRef = useRef(1);
  const uiSyncAccum = useRef(0);
  const lowFpsAccum = useRef(0);
  const qualityCooldown = useRef(0);
  const flowerCenter = useMemo(() => new THREE.Vector3(0, 1.2, 0), []);
  const [fontsReady, setFontsReady] = useState(false);

  const quality = useRoseStore((s) => s.quality);
  const setQuality = useRoseStore((s) => s.setQuality);
  const phraseCount = useRoseStore((s) => s.phraseCount);
  const viewMode = useRoseStore((s) => s.viewMode);
  const highlightedLangId = useRoseStore((s) => s.highlightedLangId);
  const hoveredLangId = useRoseStore((s) => s.hoveredLangId);
  const themeId = useRoseStore((s) => s.themeId);
  const targetThemeColors = useMemo(() => {
    const t = getThemeById(themeId);
    return {
      shadow: new THREE.Color(t.shadow),
      deep: new THREE.Color(t.deep),
      mid: new THREE.Color(t.primary),
      outer: new THREE.Color(t.outer),
      highlight: new THREE.Color(t.highlight),
      edge: new THREE.Color(t.edge),
    };
  }, [themeId]);
  const bloomPlaying = useRoseStore((s) => s.bloomPlaying);
  const setLoading = useRoseStore((s) => s.setLoading);
  const setReady = useRoseStore((s) => s.setReady);
  const setBloomUI = useRoseStore((s) => s.setBloomUI);
  const setAssemblyUI = useRoseStore((s) => s.setAssemblyUI);

  // Wait for multilingual web fonts before dynamically packing Canvas texture atlas
  useEffect(() => {
    let active = true;
    setLoading('Loading multilingual fonts…', 34);
    ensureFontsLoaded().then(() => {
      if (!active) return;
      setLoading('Packing 117-language atlas…', 62);
      setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, [setLoading]);

  const atlas = useMemo(() => {
    if (!fontsReady) return null;
    const maxTex = gl.capabilities.maxTextureSize || 2048;
    const result = createTextAtlas(maxTex);
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    result.textures.forEach((tex) => {
      tex.anisotropy = aniso;
    });
    return result;
  }, [gl, fontsReady]);

  useEffect(() => {
    return () => {
      atlas?.textures.forEach((tex) => tex.dispose());
    };
  }, [atlas]);

  // Build GPU-packed rose geometry once per phraseCount (NOT when recipient name changes!)
  const { geometry, roseData } = useMemo(() => {
    if (!fontsReady) return { geometry: null, roseData: null };
    const data = buildRoseGeometry(phraseCount);
    const baseQuad = new THREE.PlaneGeometry(1, 1, 6, 1);

    const geom = new THREE.InstancedBufferGeometry();
    geom.index = baseQuad.index;
    geom.attributes.position = baseQuad.attributes.position;
    geom.attributes.uv = baseQuad.attributes.uv;
    geom.instanceCount = data.count;

    const uvRectArr = new Float32Array(data.count * 4);
    const transformArr = new Float32Array(data.count * 4);
    const propsArr = new Float32Array(data.count * 4);

    for (let i = 0; i < data.count; i++) {
      const lid = data.langIds[i];
      const i2 = i * 2;
      const i4 = i * 4;
      transformArr[i4 + 0] = data.scales[i];
      transformArr[i4 + 1] = 2.0;
      transformArr[i4 + 2] = data.rotations[i];
      transformArr[i4 + 3] = data.curvatures[i];
      propsArr[i4 + 0] = data.rimFactors[i];
      propsArr[i4 + 1] = lid;
      propsArr[i4 + 2] = data.surfaceUV[i2];
      propsArr[i4 + 3] = data.surfaceUV[i2 + 1];
    }

    geom.setAttribute('aPosClosed', new THREE.InstancedBufferAttribute(data.posClosed, 3));
    geom.setAttribute('aPosMid', new THREE.InstancedBufferAttribute(data.posMid, 3));
    geom.setAttribute('aPosOpen', new THREE.InstancedBufferAttribute(data.posOpen, 3));
    geom.setAttribute('aTanClosed', new THREE.InstancedBufferAttribute(data.tanClosed, 3));
    geom.setAttribute('aTanOpen', new THREE.InstancedBufferAttribute(data.tanOpen, 3));
    geom.setAttribute('aNormClosed', new THREE.InstancedBufferAttribute(data.normClosed, 3));
    geom.setAttribute('aNormOpen', new THREE.InstancedBufferAttribute(data.normOpen, 3));
    geom.setAttribute('aMeta', new THREE.InstancedBufferAttribute(data.meta, 4));
    geom.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRectArr, 4));
    geom.setAttribute('aTransform', new THREE.InstancedBufferAttribute(transformArr, 4));
    geom.setAttribute('aProps', new THREE.InstancedBufferAttribute(propsArr, 4));
    geom.setAttribute('aBloomRange', new THREE.InstancedBufferAttribute(data.bloomBounds, 2));
    geom.setAttribute('aScatter', new THREE.InstancedBufferAttribute(data.scatter, 4));

    baseQuad.dispose();
    return { geometry: geom, roseData: data };
  }, [phraseCount, fontsReady]);

  // Patch ONLY UV rects, aspect ratios, and texture uniform when atlas updates in real time!
  useEffect(() => {
    if (!geometry || !roseData || !atlas) return;
    const uvAttr = geometry.getAttribute('aUvRect');
    const trAttr = geometry.getAttribute('aTransform');
    const uvArr = uvAttr.array;
    const trArr = trAttr.array;

    for (let i = 0; i < roseData.count; i++) {
      const lid = roseData.langIds[i];
      const i4 = i * 4;
      uvArr[i4 + 0] = atlas.uvRects[lid * 4 + 0];
      uvArr[i4 + 1] = atlas.uvRects[lid * 4 + 1];
      uvArr[i4 + 2] = atlas.uvRects[lid * 4 + 2];
      uvArr[i4 + 3] = atlas.uvRects[lid * 4 + 3];
      trArr[i4 + 1] = atlas.aspects[lid];
    }
    uvAttr.needsUpdate = true;
    trAttr.needsUpdate = true;

    if (materialRef.current) {
      materialRef.current.uniforms.uTextAtlas.value = atlas.texture;
    }
  }, [geometry, roseData, atlas]);

  useEffect(() => {
    if (!geometry || !roseData) return;
    animationState.roseData = roseData;
    setLoading('Sculpting 75 golden-angle petals…', 88);
    const id = requestAnimationFrame(() => setReady());
    return () => {
      cancelAnimationFrame(id);
      geometry.dispose();
    };
  }, [geometry, roseData, setLoading, setReady]);

  const shaderArgs = useMemo(() => {
    if (!fontsReady || !atlas) return null;
    const qLevel = quality === 'ultra' ? 3.0 : quality === 'high' ? 2.0 : quality === 'medium' ? 1.0 : 0.0;
    return {
      vertexShader: PHRASE_VERTEX_SHADER,
      fragmentShader: PHRASE_FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uBloomProgress: { value: animationState.bloom },
        uAssemblyProgress: { value: animationState.assembly },
        uWindStrength: { value: flowerConfig.animation.windStrength / 0.015 },
        uMousePosition: { value: new THREE.Vector2(0, 0) },
        uCameraPosition: { value: new THREE.Vector3(0, 1.4, 12) },
        uResolution: { value: new THREE.Vector2(size.width, size.height) },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
        uTextAtlas: { value: atlas.texture },
        uGlowStrength: { value: 1.0 },
        uFocusDistance: { value: 10.0 },
        uQualityLevel: { value: qLevel },
        uHighlightLang: { value: -1 },
        uHasHighlight: { value: 0 },
        uColShadow: { value: new THREE.Color('#7D1748') },
        uColDeep: { value: new THREE.Color('#C92C68') },
        uColMid: { value: new THREE.Color('#F05293') },
        uColOuter: { value: new THREE.Color('#FF83B5') },
        uColHighlight: { value: new THREE.Color('#FFC1DA') },
        uColEdge: { value: new THREE.Color('#FFD6E8') },
      },
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontsReady, gl, quality, size.width, size.height]);

  // Highlight selected language (or subtle hovered language when nothing is locked)
  useEffect(() => {
    if (!materialRef.current) return;
    const activeLang = highlightedLangId !== null ? highlightedLangId : hoveredLangId;
    materialRef.current.uniforms.uHasHighlight.value = activeLang !== null ? 1.0 : 0.0;
    materialRef.current.uniforms.uHighlightLang.value = activeLang ?? -1;
  }, [highlightedLangId, hoveredLangId]);

  useEffect(() => {
    return () => {
      materialRef.current?.dispose();
    };
  }, []);

  useFrame((state, delta) => {
    if (!materialRef.current) return;
    const dt = Math.min(delta, 0.05);

    // Section 25 hysteresis FPS watchdog: step down gradually with 12s cooldown
    if (qualityCooldown.current > 0) {
      qualityCooldown.current -= dt;
    } else if (delta > 0.055 && quality !== 'low') {
      lowFpsAccum.current += delta;
      if (lowFpsAccum.current > 4.5) {
        lowFpsAccum.current = 0;
        qualityCooldown.current = 12.0;
        const order = ['ultra', 'high', 'medium', 'low'];
        const nextIdx = Math.min(order.length - 1, order.indexOf(quality) + 1);
        setQuality(order[nextIdx]);
      }
    } else {
      lowFpsAccum.current = Math.max(0, lowFpsAccum.current - dt * 0.5);
    }

    // When the 25s GSAP cinematic timeline is active, let GSAP orchestrate assembly & bloom precisely
    if (!animationState.cinematicActive) {
      if (animationState.assembly < 1.0) {
        animationState.assembly = Math.min(1.0, animationState.assembly + dt * 0.25);
        setAssemblyUI(animationState.assembly);
      }
      if (bloomPlaying && animationState.assembly > 0.52) {
        const speed = 0.082;
        animationState.bloom += dt * speed * bloomDirRef.current;
        if (animationState.bloom >= 0.78) {
          animationState.bloom = 0.78;
          bloomDirRef.current = -1;
        } else if (animationState.bloom <= 0.02) {
          animationState.bloom = 0.02;
          bloomDirRef.current = 1;
        }

        uiSyncAccum.current += dt;
        if (uiSyncAccum.current >= 0.066) {
          uiSyncAccum.current = 0;
          setBloomUI(animationState.bloom);
        }
      }
    }

    const u = materialRef.current.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uBloomProgress.value = animationState.bloom;
    ambientAudio.setBloomIntensity(animationState.bloom);
    u.uAssemblyProgress.value = animationState.assembly;
    u.uCameraPosition.value.copy(state.camera.position);
    u.uFocusDistance.value = state.camera.position.distanceTo(flowerCenter);
    u.uMousePosition.value.set(pointer.x, pointer.y);
    u.uResolution.value.set(size.width, size.height);
    u.uQualityLevel.value =
      quality === 'ultra' ? 3.0 : quality === 'high' ? 2.0 : quality === 'medium' ? 1.0 : 0.0;

    // Section 23: Smooth GPU uniform colour interpolation between flower themes
    const lerpRate = Math.min(1, dt * 3.4);
    u.uColShadow.value.lerp(targetThemeColors.shadow, lerpRate);
    u.uColDeep.value.lerp(targetThemeColors.deep, lerpRate);
    u.uColMid.value.lerp(targetThemeColors.mid, lerpRate);
    u.uColOuter.value.lerp(targetThemeColors.outer, lerpRate);
    u.uColHighlight.value.lerp(targetThemeColors.highlight, lerpRate);
    u.uColEdge.value.lerp(targetThemeColors.edge, lerpRate);
  });

  if (!geometry || !shaderArgs || viewMode !== 'typography') return null;

  return (
    <mesh geometry={geometry} frustumCulled={false} renderOrder={1}>
      <shaderMaterial ref={materialRef} args={[shaderArgs]} />
    </mesh>
  );
}
