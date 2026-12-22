import { ROSE_CONFIG } from '../config/roseConfig.js';

const { dimensions, anatomy, palette } = ROSE_CONFIG;
const CENTER_Y = dimensions.centerHeight; // 1.2

/** Deterministic Mulberry32 PRNG keyed per petal */
function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(x) {
  return Math.min(Math.max(x, 0), 1);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function normalize3(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross3(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

function lerpColor(a, b, t) {
  const k = clamp01(t);
  return { r: lerp(a.r, b.r, k), g: lerp(a.g, b.g, k), b: lerp(a.b, b.b, k) };
}

const PAL = {
  deepShadows: hexToRgb(palette.deepShadows),     // #651235
  deepCore: hexToRgb(palette.deepCore),           // #8E174D
  innerPetals: hexToRgb(palette.innerPetals),     // #C32968
  middlePetals: hexToRgb(palette.middlePetals),   // #E64B87
  outerPetals: hexToRgb(palette.outerPetals),     // #F77FA9
  highlights: hexToRgb(palette.highlights),       // #FFB5CF
  edges: hexToRgb(palette.edges),                 // #FFD1E1
};

/**
 * Generates deterministic descriptors for all 48 petals across 6 staggered layers:
 *   Layer 0 (Spiral Core):   4 petals  (Archimedean spiral wrap)
 *   Layer 1 (Inner):         5 petals
 *   Layer 2 (Inner-Middle):  7 petals
 *   Layer 3 (Middle):        9 petals
 *   Layer 4 (Outer):        11 petals
 *   Layer 5 (Guard):        12 petals
 * Total = 4 + 5 + 7 + 9 + 11 + 12 = 48 exact petals.
 */
function buildPetalDescriptors() {
  const list = [];
  let globalIdx = 0;

  anatomy.petalLayers.forEach((layer, layerIndex) => {
    // Stagger each layer rotationally so petals interlock like bricks (never line up vertically)
    const layerPhaseOffset = layerIndex * 1.18;

    for (let k = 0; k < layer.count; k++) {
      const rng = createSeededRng(20260917 + globalIdx * 4099);
      const signed = () => rng() * 2 - 1;
      const frac = k / layer.count;

      // Exact Archimedean spiral placement for inner core (radius = a + b * theta)
      let baseAngle;
      let baseRadius;
      let baseY;

      if (layerIndex === 0) {
        const theta = frac * Math.PI * 2.0 + 0.25;
        baseAngle = theta;
        baseRadius = 0.055 + 0.022 * theta; // tight Archimedean spiral with natural tiny opening
        baseY = CENTER_Y + layer.baseYOffset - frac * 0.045;
      } else if (layerIndex === 1) {
        const theta = frac * Math.PI * 2.0 + layerPhaseOffset;
        baseAngle = theta;
        baseRadius = 0.13 + 0.015 * frac;
        baseY = CENTER_Y + layer.baseYOffset + signed() * 0.025;
      } else {
        baseAngle = frac * Math.PI * 2.0 + layerPhaseOffset + signed() * 0.09;
        baseRadius = layer.baseRadius + signed() * 0.025;
        baseY = CENTER_Y + layer.baseYOffset + signed() * 0.035;
      }

      // Subtle natural per-petal variation so no two petals are identical
      const length = layer.length * (1 + signed() * 0.06);
      const width = layer.width * (1 + signed() * 0.07);
      const openAngleRad = ((layer.angleDeg + signed() * 3.0) * Math.PI) / 180;
      const closedAngleRad = ((layer.closedAngleDeg + signed() * 1.5) * Math.PI) / 180;

      list.push({
        petalIndex: globalIdx,
        layerIndex,
        layerId: layer.id,
        layerNorm: layerIndex / (anatomy.layerCount - 1),
        baseAngle,
        baseRadius,
        baseY,
        length,
        width,
        openAngleRad,
        closedAngleRad,
        cupStrength: layer.cup * (1 + signed() * 0.08),
        curlStrength: layer.curl * (1 + signed() * 0.12),
        twistStrength: layer.twist * (layerIndex % 2 === 0 ? 1 : -1) * (1 + signed() * 0.10),
        tipStrength: layer.tipStrength * (1 + signed() * 0.12),
        phase: rng() * Math.PI * 2,
        asymSign: signed() * 0.055,
        colorVar: signed() * 0.04,
        bloomStart: layer.bloomStart,
        bloomEnd: layer.bloomEnd,
        bloomDelay: signed() * 0.04,
      });

      globalIdx++;
    }
  });

  return list;
}

export const PETAL_DESCRIPTORS = buildPetalDescriptors();

export function getPetalDescriptor(petalIndex) {
  return PETAL_DESCRIPTORS[Math.max(0, Math.min(PETAL_DESCRIPTORS.length - 1, petalIndex))];
}

/**
 * Computes raw 3D position for a single rose petal at:
 *   u in [0, 1]  (base -> rounded notched tip)
 *   v in [-1, 1] (left margin -> right margin)
 *   bloom in [0, 1] (closed bud -> full garden rose)
 *
 * Designed in local petal space (+Y up from base, +Z outward away from rose centre, +X lateral),
 * then cleanly wrapped/rotated around the rose vertical axis at (baseAngle, baseRadius, baseY).
 */
function evalLocalPetal(desc, u, v, bloomProgress) {
  const uC = clamp01(u);
  const vC = Math.max(-1, Math.min(1, v));
  const absV = Math.abs(vC);
  const bloom = clamp01(bloomProgress);

  // Smoothly tapered width profile — converges cleanly to 0 at base & tip (no cracks!)
  const sinTerm = Math.max(0, Math.sin(Math.PI * uC));
  const endpointSeal = Math.sin(Math.PI * uC); // strictly 0 at u=0 and u=1
  const widthProfile = Math.pow(sinTerm, 0.55) * (0.55 + 0.85 * uC);
  // Subtle rounded broad shoulders near u=0.68..0.85
  const shoulderFullness = 1.0 + 0.12 * Math.sin(Math.PI * Math.pow(uC, 1.4));
  const halfW = desc.width * 0.5 * widthProfile * shoulderFullness;

  // F. Subtle natural asymmetry (vanishes cleanly at u=0,1)
  const asymShift = Math.sin(uC * Math.PI) * vC * desc.asymSign * desc.width * 0.5;
  const xLocal = vC * halfW + asymShift;

  // Opening angle from vertical +Y axis — capped gracefully so petals form a LUSH CUPPED ROSE BOWL (never an umbrella!)
  const maxOpenCupped = Math.min(desc.openAngleRad, (68 * Math.PI) / 180);
  const baseTilt = lerp(desc.closedAngleRad, maxOpenCupped, bloom);
  // Progressive gentle outward curve from upright base to gracefully rolled rim
  const archProgress = Math.pow(uC, 0.92);
  const tiltAngle = baseTilt * archProgress;

  // Softly rolled upper lip ONLY on outermost 20% (never pulls whole petal downward!)
  const tipBend = Math.pow(Math.max(0, (uC - 0.72) / 0.28), 2.2) * desc.tipStrength * 0.42 * (0.1 + 0.9 * bloom);
  const totalTilt = tiltAngle + tipBend;

  // Smooth rounded garden-rose upper edge (removes sharp pinched V-notch crease!)
  const roundedTip = 0.012 * desc.length * Math.pow(absV, 2.4) * Math.pow(uC, 3.0);

  // Centreline spine coordinates (anchored strictly at local (0, 0, 0) when u=0)
  const segLen = (desc.length - roundedTip) * uC * (0.88 + 0.12 * bloom);
  const spineR = Math.sin(totalTilt) * segLen * 0.95;
  const spineY = Math.cos(totalTilt) * segLen;

  // Individual petal bowl cupping (gentle concave hollow facing INWARD toward rose heart!)
  const cup =
    Math.pow(absV, 1.9) * desc.cupStrength * desc.width * 0.36 * endpointSeal * (0.7 + 0.3 * bloom);

  // Delicate rolled outer edge curl (turns rim gently outward like velvety silk)
  const edgeCurl =
    Math.pow(absV, 3.6) * Math.pow(Math.max(0, (uC - 0.55) / 0.45), 2.0) * desc.curlStrength * 0.28 * (0.3 + 0.7 * bloom);

  // Soft tissue-like edge waves concentrated near upper margin
  const waves =
    (Math.sin(vC * 6.0 + desc.phase) * 0.020 +
      Math.sin(vC * 11.0 + desc.phase * 1.4) * 0.009) *
    Math.pow(uC, 2.8) *
    (0.35 + 0.65 * bloom);

  // Radial offset relative to centreline: -cup pulls edges INWARD (toward rose heart) to form a bowl!
  // +edgeCurl rolls the very rim gently OUTWARD!
  const localOut = -cup + edgeCurl + waves;

  // Convert outward displacement along local normal perpendicular to tilted petal spine
  const nR = Math.cos(totalTilt);
  const nY = -Math.sin(totalTilt);

  // G. Natural spiral wrap around the flower's vertical axis (+ strong wrap for spiral core)
  const wrapRadius = Math.max(0.28, desc.baseRadius + spineR * 0.72 + 0.25);
  const wrapTheta = (xLocal / wrapRadius) * (1.0 + (1.0 - desc.layerNorm) * 0.42);
  const twistTheta = desc.twistStrength * Math.pow(uC, 1.45) * (1.0 - bloom * 0.32);
  const theta = desc.baseAngle + wrapTheta + twistTheta;

  // Combine final world coordinates
  const worldR = desc.baseRadius * (0.72 + 0.28 * bloom) + spineR + nR * localOut;
  const worldY = desc.baseY + spineY + nY * localOut;

  return {
    x: Math.sin(theta) * worldR,
    y: worldY,
    z: Math.cos(theta) * worldR,
    edgeDistance: clamp01(1.0 - Math.max(Math.pow(absV, 1.35), Math.pow(uC, 2.4) * 0.85)),
    curvature: Math.min(1.0, Math.abs(cup) + Math.abs(edgeCurl) + Math.abs(tipBend) * 0.35),
  };
}

/**
 * Primary continuous parametric surface evaluator.
 * Returns { position, normal, tangent, bitangent, curvature, edgeDistance, surfaceAreaElement, color, opacity }.
 */
export function evaluatePetalSurface(u, v, petalIndex, layerIndex, bloomProgress = 1.0) {
  const desc = getPetalDescriptor(petalIndex);
  // Clamp away from exact singular endpoints so normals & tangents never collapse
  const uC = Math.max(0.004, Math.min(0.996, u));
  const vC = Math.max(-0.995, Math.min(0.995, v));
  const epsU = 0.012;
  const epsV = 0.016;

  const p0 = evalLocalPetal(desc, uC, vC, bloomProgress);
  const uNext = Math.min(0.999, uC + epsU);
  const vNext = Math.min(0.999, vC + epsV);
  const pu = evalLocalPetal(desc, uNext, vC, bloomProgress);
  const pv = evalLocalPetal(desc, uC, vNext, bloomProgress);

  const dPdu = sub3(pu, p0);
  const dPdv = sub3(pv, p0);
  const crossUV = cross3(dPdv, dPdu);
  const du = Math.max(1e-5, uNext - uC);
  const dv = Math.max(1e-5, vNext - vC);
  const surfaceAreaElement = Math.hypot(crossUV.x, crossUV.y, crossUV.z) / (du * dv);

  const tangent = normalize3(dPdv);    // left-to-right across petal width (natural text reading line)
  const bitangent = normalize3(dPdu);  // base-to-tip along petal length
  let normal = normalize3(crossUV);

  // Orient normal consistently outward away from blossom centre
  const outward = { x: p0.x, y: p0.y - CENTER_Y + 0.5, z: p0.z };
  if (normal.x * outward.x + normal.y * outward.y + normal.z * outward.z < 0) {
    normal = { x: -normal.x, y: -normal.y, z: -normal.z };
  }

  // Exact Section 10 botanical rose gradient
  const ln = Number.isFinite(layerIndex) ? clamp01(layerIndex / (anatomy.layerCount - 1)) : desc.layerNorm;
  let layerBase = lerpColor(PAL.deepCore, PAL.innerPetals, clamp01(ln / 0.25));
  layerBase = lerpColor(layerBase, PAL.middlePetals, clamp01((ln - 0.22) / 0.35));
  layerBase = lerpColor(layerBase, PAL.outerPetals, clamp01((ln - 0.55) / 0.45));

  // Darker inside petal folds & attachment root, luminous blush along outer curled lips
  let col = lerpColor(PAL.deepShadows, layerBase, clamp01((uC - 0.02) / 0.42));
  col = lerpColor(col, PAL.highlights, clamp01((uC - 0.62) / 0.32) * (0.38 + 0.62 * ln));
  col = lerpColor(col, PAL.edges, clamp01((1.0 - p0.edgeDistance) * 0.55));

  const cMul = 1.0 + desc.colorVar;
  const color = {
    r: clamp01(col.r * cMul),
    g: clamp01(col.g * cMul),
    b: clamp01(col.b * cMul),
  };

  return {
    position: { x: p0.x, y: p0.y, z: p0.z },
    normal,
    tangent,
    bitangent,
    curvature: p0.curvature,
    edgeDistance: p0.edgeDistance,
    surfaceAreaElement: Math.max(1e-5, surfaceAreaElement),
    color,
    opacity: clamp01(0.84 + 0.16 * uC),
  };
}

/** High-resolution surface sampler for debugging / wireframe / normals */
export function samplePetalSurfaceGrid(
  petalIndex,
  layerIndex,
  bloomProgress = 1.0,
  resolutionKey = 'medium'
) {
  const res = ROSE_CONFIG.surfaceResolution[resolutionKey] ?? ROSE_CONFIG.surfaceResolution.medium;
  const samples = [];
  for (let i = 0; i < res.longitudinal; i++) {
    const u = i / Math.max(1, res.longitudinal - 1);
    for (let j = 0; j < res.width; j++) {
      const v = (j / Math.max(1, res.width - 1)) * 2 - 1;
      samples.push(evaluatePetalSurface(u, v, petalIndex, layerIndex, bloomProgress));
    }
  }
  return { longitudinal: res.longitudinal, width: res.width, samples };
}
