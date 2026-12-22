import * as THREE from 'three';
import languages from '../data/languages.json';
import { ROSE_CONFIG } from '../config/roseConfig.js';
import { PETAL_DESCRIPTORS, evaluatePetalSurface } from './petalSurface.js';

export const FULL_INSTANCE_COUNT = ROSE_CONFIG.particles.full;
const LANGUAGE_COUNT = languages.length;
const { dimensions, anatomy, particles, stemPoints, leafBranches } = ROSE_CONFIG;

const CENTER_Y = dimensions.centerHeight; // 1.2
const STEM_TOP_Y = 0.82;

// Catmull-Rom stem spline from tapered base up to receptacle inside blossom
const STEM_CURVE = new THREE.CatmullRomCurve3(
  [...stemPoints].reverse().map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'catmullrom',
  0.5
);

// Precompute 128 parallel transport frames (eliminates Frenet twisting)
const STEM_FRAME_SAMPLES = 128;
const STEM_FRAMES = (() => {
  const frames = [];
  const prevT = new THREE.Vector3();
  const prevN = new THREE.Vector3(1, 0, 0);
  const axis = new THREE.Vector3();
  const q = new THREE.Quaternion();

  for (let i = 0; i <= STEM_FRAME_SAMPLES; i++) {
    const t = i / STEM_FRAME_SAMPLES;
    const p = STEM_CURVE.getPointAt(t);
    const tangent = STEM_CURVE.getTangentAt(t).normalize();

    let normal;
    if (i === 0) {
      const ref = Math.abs(tangent.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
      normal = ref.clone().cross(tangent).normalize();
    } else {
      axis.crossVectors(prevT, tangent);
      if (axis.length() > 1e-6) {
        const angle = Math.acos(Math.max(-1, Math.min(1, prevT.dot(tangent))));
        q.setFromAxisAngle(axis.normalize(), angle);
        normal = prevN.clone().applyQuaternion(q).normalize();
      } else {
        normal = prevN.clone();
      }
    }
    const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();
    frames.push({
      pos: { x: p.x, y: p.y, z: p.z },
      tangent: { x: tangent.x, y: tangent.y, z: tangent.z },
      normal: { x: normal.x, y: normal.y, z: normal.z },
      binormal: { x: binormal.x, y: binormal.y, z: binormal.z },
    });
    prevT.copy(tangent);
    prevN.copy(normal);
  }
  return frames;
})();

function getStemFrame(t) {
  const idx = Math.min(STEM_FRAME_SAMPLES, Math.round(Math.max(0, Math.min(1, t)) * STEM_FRAME_SAMPLES));
  return STEM_FRAMES[idx];
}

function evalStemRadius(t) {
  const flare = t < 0.12 ? 0.16 * Math.pow(1 - t / 0.12, 1.8) : 0;
  return dimensions.stemUpperRadius + (dimensions.stemBaseRadius - dimensions.stemUpperRadius) * Math.pow(t, 0.85) + flare;
}

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalize(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function evalLeaflet(lp, u, v) {
  const up = normalize(cross(lp.side, lp.dir));
  const uC = Math.max(0.002, Math.min(0.998, u));
  const vC = Math.max(-1, Math.min(1, v));
  const absV = Math.abs(vC);

  const serration = 1.0 + 0.09 * Math.sin(uC * Math.PI * 13.0) * Math.sin(uC * Math.PI) * Math.pow(absV, 1.35);
  const asymmetry = 1.0 + lp.asym * Math.sin(uC * Math.PI) * (vC >= 0 ? 1 : -1);
  const tipTaper = 1.0 - 0.12 * Math.pow(uC, 3.0);
  const halfW = lp.width * Math.pow(Math.sin(Math.PI * uC), 0.78) * tipTaper * serration * asymmetry;

  const centralRidge = -0.05 * Math.exp(-vC * vC * 26.0) * Math.sin(uC * Math.PI * 0.92);
  const sideCurve = absV * halfW * 0.30;
  const longBend = Math.sin(uC * Math.PI * 0.78) * lp.length * 0.16 - uC * uC * lp.droop;
  const twist = Math.sin(uC * Math.PI * 1.15 + lp.phase) * 0.075 * vC;
  const wave = Math.sin(uC * Math.PI * 3.5 + lp.phase * 1.7) * 0.018 * absV;

  return {
    x: lp.origin.x + lp.dir.x * (uC * lp.length) + lp.side.x * (vC * halfW) + up.x * (longBend + centralRidge + sideCurve + twist + wave),
    y: lp.origin.y + lp.dir.y * (uC * lp.length) + lp.side.y * (vC * halfW) + up.y * (longBend + centralRidge + sideCurve + twist + wave),
    z: lp.origin.z + lp.dir.z * (uC * lp.length) + lp.side.z * (vC * halfW) + up.z * (longBend + centralRidge + sideCurve + twist + wave),
  };
}

function evalLeafletFrame(lp, u, v) {
  const eps = 0.016;
  const pos = evalLeaflet(lp, u, v);
  const pu = evalLeaflet(lp, Math.min(0.999, u + eps), v);
  const pv = evalLeaflet(lp, u, Math.min(0.999, v + eps));
  const tan = normalize(sub(pu, pos));
  let norm = normalize(cross(sub(pv, pos), sub(pu, pos)));
  if (norm.y < 0) norm = { x: -norm.x, y: -norm.y, z: -norm.z };
  return { pos, tan, norm };
}

/** Build the 5 detailed botanical leaf descriptors across 3 branches */
function buildLeafDescriptors() {
  const rng = createRng(912026);
  const list = [];
  for (const br of leafBranches) {
    const base = getStemFrame(br.stemT).pos;
    const mainDir = normalize({
      x: Math.sin(br.azimuth),
      y: Math.cos(br.pitch) * 0.34 - 0.14,
      z: Math.cos(br.azimuth),
    });
    const up = { x: 0, y: 1, z: 0 };
    const side = normalize(cross(mainDir, up));

    // Terminal leaf
    list.push({
      origin: {
        x: base.x + mainDir.x * 0.42 * br.scale,
        y: base.y + mainDir.y * 0.42 * br.scale,
        z: base.z + mainDir.z * 0.42 * br.scale,
      },
      dir: mainDir,
      side,
      length: dimensions.maxLeafLength * br.scale * 0.96,
      width: 0.64 * br.scale,
      droop: 0.46 * br.scale,
      phase: rng() * 6.28,
      asym: (rng() * 2 - 1) * 0.08,
      isTerminal: true,
    });

    if (br.leafCount >= 2) {
      const sgn = br.stemT < 0.4 ? -1 : 1;
      const latDir = normalize({
        x: mainDir.x * 0.56 + side.x * 0.83 * sgn,
        y: mainDir.y * 0.56 + 0.06,
        z: mainDir.z * 0.56 + side.z * 0.83 * sgn,
      });
      list.push({
        origin: {
          x: base.x + mainDir.x * 0.24 * br.scale,
          y: base.y + mainDir.y * 0.24 * br.scale,
          z: base.z + mainDir.z * 0.24 * br.scale,
        },
        dir: latDir,
        side: normalize(cross(latDir, up)),
        length: dimensions.maxLeafLength * br.scale * 0.68,
        width: 0.48 * br.scale,
        droop: 0.34 * br.scale,
        phase: rng() * 6.28,
        asym: (rng() * 2 - 1) * 0.08,
        isTerminal: false,
      });
    }
  }
  return list;
}

export const LEAF_DESCRIPTORS = buildLeafDescriptors();

/**
 * Generates a unified THREE.BufferGeometry for all 48 petals + stem + 5 leaves + 5 sepals
 * at a given bloom progress (0..1) for:
 *   - Solid mode (inspecting raw rose sculpture!)
 *   - Wireframe mode
 *   - Normals mode
 *   - Invisible depth-only occluder inside Typography mode (eliminates hollow dome!)
 */
export function buildSolidRoseGeometry(bloomProgress = 1.0, segU = 36, segV = 22) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  let vertexOffset = 0;

  // 1. All 48 curved English garden rose petals
  for (let pi = 0; pi < PETAL_DESCRIPTORS.length; pi++) {
    const desc = PETAL_DESCRIPTORS[pi];
    for (let iu = 0; iu <= segU; iu++) {
      const u = 0.004 + (iu / segU) * 0.992;
      for (let iv = 0; iv <= segV; iv++) {
        const v = (iv / segV) * 2 - 1;
        const s = evaluatePetalSurface(u, v, desc.petalIndex, desc.layerIndex, bloomProgress);
        positions.push(s.position.x, s.position.y, s.position.z);
        normals.push(s.normal.x, s.normal.y, s.normal.z);
        colors.push(s.color.r, s.color.g, s.color.b);
      }
    }
    const stride = segV + 1;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = vertexOffset + iu * stride + iv;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    vertexOffset += (segU + 1) * stride;
  }

  // 2. Curved Catmull-Rom green stem
  const stemSegs = 40;
  const radSegs = 12;
  const stemColor = new THREE.Color('#2E9B6C');
  for (let i = 0; i <= stemSegs; i++) {
    const t = i / stemSegs;
    const f = getStemFrame(t);
    const r = evalStemRadius(t);
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const nx = f.normal.x * Math.cos(a) + f.binormal.x * Math.sin(a);
      const ny = f.normal.y * Math.cos(a) + f.binormal.y * Math.sin(a);
      const nz = f.normal.z * Math.cos(a) + f.binormal.z * Math.sin(a);
      positions.push(f.pos.x + nx * r, f.pos.y + ny * r, f.pos.z + nz * r);
      normals.push(nx, ny, nz);
      colors.push(stemColor.r * (0.7 + 0.3 * (1 - t)), stemColor.g * (0.7 + 0.3 * (1 - t)), stemColor.b * (0.7 + 0.3 * (1 - t)));
    }
  }
  for (let i = 0; i < stemSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = vertexOffset + i * (radSegs + 1) + j;
      const b = a + 1;
      const c = a + (radSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  vertexOffset += (stemSegs + 1) * (radSegs + 1);

  // 2b. Green calyx / receptacle cup covering the underside beneath the flower petals
  const cupSegs = 14;
  const cupRadSegs = 24;
  const cupDark = new THREE.Color('#125D42');
  const cupLight = new THREE.Color('#2E9B6C');
  for (let i = 0; i <= cupSegs; i++) {
    const t = i / cupSegs;
    const y = 0.32 + t * 0.62;
    const r = 0.14 + Math.pow(t, 0.72) * 0.64; // flares smoothly beneath outer petals
    const c = cupDark.clone().lerp(cupLight, t * 0.65);
    for (let j = 0; j <= cupRadSegs; j++) {
      const a = (j / cupRadSegs) * Math.PI * 2;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      positions.push(nx * r, y, nz * r);
      normals.push(nx * 0.85, -0.52, nz * 0.85);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < cupSegs; i++) {
    for (let j = 0; j < cupRadSegs; j++) {
      const a = vertexOffset + i * (cupRadSegs + 1) + j;
      const b = a + 1;
      const c = a + (cupRadSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  vertexOffset += (cupSegs + 1) * (cupRadSegs + 1);

  // 3. 5 detailed botanical leaves
  const lSegU = 18;
  const lSegV = 12;
  const leafDark = new THREE.Color('#125D42');
  const leafBright = new THREE.Color('#47C891');
  for (const lp of LEAF_DESCRIPTORS) {
    for (let iu = 0; iu <= lSegU; iu++) {
      const u = 0.01 + (iu / lSegU) * 0.98;
      for (let iv = 0; iv <= lSegV; iv++) {
        const v = (iv / lSegV) * 2 - 1;
        const fr = evalLeafletFrame(lp, u, v);
        positions.push(fr.pos.x, fr.pos.y, fr.pos.z);
        normals.push(fr.norm.x, fr.norm.y, fr.norm.z);
        const col = leafDark.clone().lerp(leafBright, 0.25 + u * 0.45 + Math.abs(v) * 0.3);
        colors.push(col.r, col.g, col.b);
      }
    }
    const stride = lSegV + 1;
    for (let iu = 0; iu < lSegU; iu++) {
      for (let iv = 0; iv < lSegV; iv++) {
        const a = vertexOffset + iu * stride + iv;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    vertexOffset += (lSegU + 1) * stride;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  return geom;
}

/**
 * Generates exact 22,186 multilingual text particle buffers mapped onto the
 * redesigned 48-petal, 6-layer English garden rose using dA area-weighted blue-noise sampling.
 */
export function buildRoseGeometry(targetCount = FULL_INSTANCE_COUNT) {
  const rng = createRng(20260917);
  const ratio = targetCount / FULL_INSTANCE_COUNT;
  const alloc = particles.allocation;

  const layerBudgets = {
    spiralCore: Math.round(alloc.spiralCore * ratio),
    inner: Math.round(alloc.inner * ratio),
    innerMiddle: Math.round(alloc.innerMiddle * ratio),
    middle: Math.round(alloc.middle * ratio),
    outer: Math.round(alloc.outer * ratio),
    guard: Math.round(alloc.guard * ratio),
  };
  const stemBudget = Math.round(alloc.stem * ratio);
  const sepalBudget = Math.round(alloc.sepals * ratio);
  const petalSum =
    layerBudgets.spiralCore +
    layerBudgets.inner +
    layerBudgets.innerMiddle +
    layerBudgets.middle +
    layerBudgets.outer +
    layerBudgets.guard;
  const leafBudget = targetCount - petalSum - stemBudget - sepalBudget;

  const posClosed = new Float32Array(targetCount * 3);
  const posMid = new Float32Array(targetCount * 3);
  const posOpen = new Float32Array(targetCount * 3);
  const tanClosed = new Float32Array(targetCount * 3);
  const tanOpen = new Float32Array(targetCount * 3);
  const normClosed = new Float32Array(targetCount * 3);
  const normOpen = new Float32Array(targetCount * 3);
  const meta = new Float32Array(targetCount * 4);
  const surfaceUV = new Float32Array(targetCount * 2);
  const ids = new Float32Array(targetCount * 3);
  const scatter = new Float32Array(targetCount * 4);
  const scales = new Float32Array(targetCount);
  const rotations = new Float32Array(targetCount);
  const curvatures = new Float32Array(targetCount);
  const bloomBounds = new Float32Array(targetCount * 2);
  const langIds = new Uint16Array(targetCount);
  const rimFactors = new Float32Array(targetCount);

  let langCursor = 0;
  const langOrder = new Uint16Array(LANGUAGE_COUNT);
  for (let i = 0; i < LANGUAGE_COUNT; i++) langOrder[i] = i;
  const nextLang = () => {
    if (langCursor % LANGUAGE_COUNT === 0) {
      for (let i = LANGUAGE_COUNT - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = langOrder[i];
        langOrder[i] = langOrder[j];
        langOrder[j] = tmp;
      }
    }
    return langOrder[langCursor++ % LANGUAGE_COUNT];
  };

  const MAX_ROT_RAD = (6.0 * Math.PI) / 180;
  let writeIdx = 0;
  const writeInstance = (
    cFrame,
    oFrame,
    partType,
    tierNorm,
    vCoord,
    phase,
    scale,
    rim,
    curvature = 0.0,
    petalId = -1,
    surfU = 0.5,
    surfV = 0.0,
    mPos = null,
    bloomStart = 0.0,
    bloomEnd = 1.0
  ) => {
    if (writeIdx >= targetCount) return;
    const i2 = writeIdx * 2;
    const i3 = writeIdx * 3;
    const i4 = writeIdx * 4;

    posClosed[i3] = cFrame.pos.x;
    posClosed[i3 + 1] = cFrame.pos.y;
    posClosed[i3 + 2] = cFrame.pos.z;

    if (mPos) {
      posMid[i3] = mPos.x;
      posMid[i3 + 1] = mPos.y;
      posMid[i3 + 2] = mPos.z;
    } else {
      posMid[i3] = (cFrame.pos.x + oFrame.pos.x) * 0.5;
      posMid[i3 + 1] = (cFrame.pos.y + oFrame.pos.y) * 0.5;
      posMid[i3 + 2] = (cFrame.pos.z + oFrame.pos.z) * 0.5;
    }

    posOpen[i3] = oFrame.pos.x;
    posOpen[i3 + 1] = oFrame.pos.y;
    posOpen[i3 + 2] = oFrame.pos.z;

    tanClosed[i3] = cFrame.tan.x;
    tanClosed[i3 + 1] = cFrame.tan.y;
    tanClosed[i3 + 2] = cFrame.tan.z;

    tanOpen[i3] = oFrame.tan.x;
    tanOpen[i3 + 1] = oFrame.tan.y;
    tanOpen[i3 + 2] = oFrame.tan.z;

    normClosed[i3] = cFrame.norm.x;
    normClosed[i3 + 1] = cFrame.norm.y;
    normClosed[i3 + 2] = cFrame.norm.z;

    normOpen[i3] = oFrame.norm.x;
    normOpen[i3 + 1] = oFrame.norm.y;
    normOpen[i3 + 2] = oFrame.norm.z;

    meta[i4] = partType;
    meta[i4 + 1] = tierNorm;
    meta[i4 + 2] = vCoord;
    meta[i4 + 3] = phase;

    surfaceUV[i2] = surfU;
    surfaceUV[i2 + 1] = surfV;

    const lid = nextLang();
    ids[i3] = writeIdx;
    ids[i3 + 1] = petalId;
    ids[i3 + 2] = lid;

    const sTheta = rng() * Math.PI * 2;
    const sPhi = Math.acos(2 * rng() - 1);
    const sRadius = 4.0 + rng() * 8.0;
    scatter[i4] = sRadius * Math.sin(sPhi) * Math.cos(sTheta);
    scatter[i4 + 1] = sRadius * Math.cos(sPhi) + CENTER_Y * 0.45;
    scatter[i4 + 2] = sRadius * Math.sin(sPhi) * Math.sin(sTheta);
    scatter[i4 + 3] = partType < 0.5 ? (1.0 - tierNorm) * 0.22 + rng() * 0.14 : rng() * 0.16;

    scales[writeIdx] = scale;
    rotations[writeIdx] = (rng() * 2 - 1) * MAX_ROT_RAD;
    curvatures[writeIdx] = curvature;
    bloomBounds[i2] = bloomStart;
    bloomBounds[i2 + 1] = bloomEnd;
    langIds[writeIdx] = lid;
    rimFactors[writeIdx] = rim;
    writeIdx++;
  };

  // Group 48 petals into the 6 exact layers
  const byLayer = {
    spiralCore: [],
    inner: [],
    innerMiddle: [],
    middle: [],
    outer: [],
    guard: [],
  };
  for (const d of PETAL_DESCRIPTORS) {
    byLayer[d.layerId]?.push(d);
  }

  // Area-weighted CDF + stratified jittered sampling per petal
  const samplePetal = (desc, count) => {
    const uBins = 26;
    const vBins = 20;
    const totalBins = uBins * vBins;
    const cdf = new Float32Array(totalBins);
    const cellDA = new Float32Array(totalBins);
    let sum = 0;

    for (let bi = 0; bi < uBins; bi++) {
      const u = 0.03 + ((bi + 0.5) / uBins) * 0.94;
      for (let bj = 0; bj < vBins; bj++) {
        const v = -0.94 + ((bj + 0.5) / vBins) * 1.88;
        const s = evaluatePetalSurface(u, v, desc.petalIndex, desc.layerIndex, 1.0);
        // Subtle denser coverage near rounded silhouettes so petal borders read clearly!
        const edgeBoost = 1.0 + 0.42 * Math.pow(Math.abs(v), 2.2) + 0.30 * Math.pow(u, 2.0);
        const w = Math.max(1e-4, s.surfaceAreaElement) * edgeBoost;
        const idx = bi * vBins + bj;
        sum += w;
        cdf[idx] = sum;
        cellDA[idx] = s.surfaceAreaElement;
      }
    }
    const meanDA = Math.max(1e-4, sum / totalBins);
    const pickBin = (target) => {
      let lo = 0;
      let hi = totalBins - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (cdf[mid] < target) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };

    const outU = new Float32Array(count);
    const outV = new Float32Array(count);
    const outDA = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const bin = pickBin(((i + rng()) / count) * sum);
      const bi = Math.floor(bin / vBins);
      const bj = bin % vBins;
      outU[i] = Math.min(0.97, Math.max(0.03, 0.03 + ((bi + rng()) / uBins) * 0.94));
      outV[i] = Math.min(0.95, Math.max(-0.95, -0.94 + ((bj + rng()) / vBins) * 1.88));
      outDA[i] = cellDA[bin];
    }
    return { outU, outV, outDA, meanDA };
  };

  // ── 1. ALL 48 BROAD PETALS (19,700 phrases) ───────────────────────────────
  for (const layerId of Object.keys(byLayer)) {
    const group = byLayer[layerId];
    const budget = layerBudgets[layerId] || 0;
    let assigned = 0;

    for (let g = 0; g < group.length; g++) {
      const desc = group[g];
      const count =
        g === group.length - 1 ? budget - assigned : Math.round(budget / group.length);
      assigned += count;

      const { outU, outV, outDA, meanDA } = samplePetal(desc, count);
      const pStart = Math.max(0, Math.min(0.84, desc.bloomStart + desc.bloomDelay));
      const pEnd = Math.max(pStart + 0.16, Math.min(1, desc.bloomEnd + desc.bloomDelay));

      for (let i = 0; i < count; i++) {
        const uu = outU[i];
        const vv = outV[i];
        const cE = evaluatePetalSurface(uu, vv, desc.petalIndex, desc.layerIndex, 0.0);
        const mE = evaluatePetalSurface(uu, vv, desc.petalIndex, desc.layerIndex, 0.52);
        const oE = evaluatePetalSurface(uu, vv, desc.petalIndex, desc.layerIndex, 1.0);

        // Tiny outward normal bias (0.008) prevents z-fighting with the invisible depth occluder!
        const bias = 0.008;
        const cPos = { x: cE.position.x + cE.normal.x * bias, y: cE.position.y + cE.normal.y * bias, z: cE.position.z + cE.normal.z * bias };
        const mPos = { x: mE.position.x + mE.normal.x * bias, y: mE.position.y + mE.normal.y * bias, z: mE.position.z + mE.normal.z * bias };
        const oPos = { x: oE.position.x + oE.normal.x * bias, y: oE.position.y + oE.normal.y * bias, z: oE.position.z + oE.normal.z * bias };

        // Full silky phrase scale so petals read lush and continuous with zero black gaps
        const areaRatio = Math.min(1.22, Math.max(0.84, Math.sqrt(outDA[i] / meanDA)));
        const scale = (0.032 + desc.layerNorm * 0.020 + uu * 0.010) * areaRatio * (0.90 + rng() * 0.22);
        const rim = Math.min(1, 1.0 - oE.edgeDistance * 0.85);

        writeInstance(
          { pos: cPos, tan: cE.tangent, norm: cE.normal },
          { pos: oPos, tan: oE.tangent, norm: oE.normal },
          0.0,
          desc.layerNorm,
          uu,
          desc.phase / (Math.PI * 2),
          scale,
          rim,
          oE.curvature,
          desc.petalIndex,
          uu,
          vv,
          mPos,
          pStart,
          pEnd
        );
      }
    }
  }

  // ── 2. 5 POINTED GREEN SEPALS (286 phrases) ───────────────────────────────
  const sepalCount = anatomy.sepalCount;
  let assignedSepal = 0;
  for (let s = 0; s < sepalCount; s++) {
    const baseAngle = (s / sepalCount) * Math.PI * 2 + 0.35;
    const count = s === sepalCount - 1 ? sepalBudget - assignedSepal : Math.floor(sepalBudget / sepalCount);
    assignedSepal += count;
    for (let i = 0; i < count; i++) {
      const v = Math.pow(rng(), 0.78);
      const widthEnv = Math.sin(Math.pow(v, 0.52) * Math.PI * 0.94) * (1.0 - Math.pow(v, 1.45) * 0.88);
      const u = (rng() * 2 - 1) * widthEnv;
      const sepalPoint = (bloom, uu, vv) => {
        const len = 1.65;
        const openAngle = 0.65 + bloom * 1.48;
        const tipHook = Math.pow(vv, 2.2) * 0.24 * bloom;
        const r = 0.22 + Math.sin(openAngle * (0.48 + 0.52 * vv) + tipHook) * len * vv;
        const y = STEM_TOP_Y - 0.05 + Math.cos(openAngle * (0.48 + 0.52 * vv)) * len * vv * (1.0 - vv * 0.28);
        const theta = baseAngle + uu * (0.34 / Math.max(r, 0.3));
        return { x: Math.sin(theta) * r, y, z: Math.cos(theta) * r };
      };
      const mkFrame = (bloom) => {
        const pos = sepalPoint(bloom, u, v);
        const pu = sepalPoint(bloom, u + 0.02, v);
        const pv = sepalPoint(bloom, u, Math.min(0.99, v + 0.02));
        return { pos, tan: normalize(sub(pv, pos)), norm: normalize(cross(sub(pu, pos), sub(pv, pos))) };
      };
      writeInstance(mkFrame(0), mkFrame(1), 1.0, 0.5, v, rng(), 0.032 + (1 - v) * 0.014, v * 0.8, 0.2);
    }
  }

  // ── 3. CLEARLY DEFINED GREEN STEM (1,000 phrases) ─────────────────────────
  for (let i = 0; i < stemBudget; i++) {
    const f = i / Math.max(1, stemBudget - 1);
    const t = 0.02 + f * 0.98;
    const sFrame = getStemFrame(t);
    const angle = i * 1.45 + f * 28.0;
    const rad = evalStemRadius(t) + 0.008;
    const nrm = {
      x: sFrame.normal.x * Math.cos(angle) + sFrame.binormal.x * Math.sin(angle),
      y: sFrame.normal.y * Math.cos(angle) + sFrame.binormal.y * Math.sin(angle),
      z: sFrame.normal.z * Math.cos(angle) + sFrame.binormal.z * Math.sin(angle),
    };
    const frame = {
      pos: { x: sFrame.pos.x + nrm.x * rad, y: sFrame.pos.y + nrm.y * rad, z: sFrame.pos.z + nrm.z * rad },
      tan: normalize(cross(nrm, sFrame.tangent)),
      norm: normalize(nrm),
    };
    writeInstance(frame, frame, 2.0, t, 1.0 - f, rng(), 0.028 + (1 - f) * 0.012, 0.45 + (1 - f) * 0.4, 0.35);
  }

  // ── 4. 5 DETAILED BOTANICAL LEAVES (1,200 phrases) ────────────────────────
  const totalLeafWeight = LEAF_DESCRIPTORS.reduce((a, l) => a + (l.isTerminal ? 1.35 : 0.92), 0);
  let assignedLeaf = 0;
  for (let l = 0; l < LEAF_DESCRIPTORS.length; l++) {
    const lp = LEAF_DESCRIPTORS[l];
    const weight = lp.isTerminal ? 1.35 : 0.92;
    const count =
      l === LEAF_DESCRIPTORS.length - 1
        ? leafBudget - assignedLeaf
        : Math.max(40, Math.round((weight / totalLeafWeight) * leafBudget));
    assignedLeaf += count;

    const veinCount = Math.round(count * 0.22);
    for (let i = 0; i < count; i++) {
      const isVein = i < veinCount;
      const u = isVein
        ? 0.03 + (i / Math.max(1, veinCount - 1)) * 0.92
        : Math.max(0.03, Math.min(0.98, Math.pow(rng(), 0.85)));
      const v = isVein ? (rng() - 0.5) * 0.05 : (rng() * 2 - 1) * 0.95;
      const fr = evalLeafletFrame(lp, u, v);
      const pos = { x: fr.pos.x + fr.norm.x * 0.008, y: fr.pos.y + fr.norm.y * 0.008, z: fr.pos.z + fr.norm.z * 0.008 };
      const rim = isVein ? 0.96 : Math.min(0.78, Math.abs(v) * 0.55 + u * 0.30);
      writeInstance(
        { pos, tan: fr.tan, norm: fr.norm },
        { pos, tan: fr.tan, norm: fr.norm },
        3.0,
        l / LEAF_DESCRIPTORS.length,
        u,
        rng(),
        0.028 + (lp.isTerminal ? 0.012 : 0.006) + rng() * 0.012,
        rim,
        0.18
      );
    }
  }

  // Exact safety pad
  while (writeIdx < targetCount) {
    const desc = PETAL_DESCRIPTORS[Math.floor(rng() * PETAL_DESCRIPTORS.length)];
    const uu = 0.2 + rng() * 0.72;
    const vv = rng() * 1.6 - 0.8;
    const cE = evaluatePetalSurface(uu, vv, desc.petalIndex, desc.layerIndex, 0.0);
    const oE = evaluatePetalSurface(uu, vv, desc.petalIndex, desc.layerIndex, 1.0);
    writeInstance(
      { pos: cE.position, tan: cE.tangent, norm: cE.normal },
      { pos: oE.position, tan: oE.tangent, norm: oE.normal },
      0.0,
      desc.layerNorm,
      uu,
      desc.phase / (Math.PI * 2),
      0.048,
      0.5
    );
  }

  return {
    count: targetCount,
    posClosed,
    posMid,
    posOpen,
    tanClosed,
    tanOpen,
    normClosed,
    normOpen,
    meta,
    surfaceUV,
    ids,
    scatter,
    scales,
    rotations,
    curvatures,
    bloomBounds,
    langIds,
    rimFactors,
  };
}
