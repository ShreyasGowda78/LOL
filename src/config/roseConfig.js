import { flowerConfig } from './flowerConfig.js';

/**
 * Redesigned Section 03–08 English Garden Rose configuration:
 * - 48 broad, richly overlapping petals across 6 distinct layers (4 + 5 + 7 + 9 + 11 + 12)
 * - Tightly wound Archimedean spiral core
 * - Exact 22,186 phrase particle allocation
 * - Restrained studio lighting (bloomIntensity: 0.18, bloomThreshold: 0.85, exposure: 1.0)
 */
export const ROSE_CONFIG = {
  // Adaptive quality tiers
  qualityPresets: {
    low: {
      id: 'low',
      label: 'Low',
      phrases: 4000,
      pixelRatioCap: 1.0,
      backgroundParticles: 100,
      bloomIntensity: 0.10,
      dofEnabled: false,
      samplingKey: 'low',
      level: 0.0,
    },
    medium: {
      id: 'medium',
      label: 'Medium',
      phrases: 10000,
      pixelRatioCap: 1.25,
      backgroundParticles: 300,
      bloomIntensity: 0.14,
      dofEnabled: false,
      samplingKey: 'medium',
      level: 1.0,
    },
    high: {
      id: 'high',
      label: 'High',
      phrases: 18000,
      pixelRatioCap: 1.5,
      backgroundParticles: 500,
      bloomIntensity: 0.16,
      dofEnabled: true,
      samplingKey: 'high',
      level: 2.0,
    },
    ultra: {
      id: 'ultra',
      label: 'Ultra',
      phrases: 22186,
      pixelRatioCap: flowerConfig.rendering.maxPixelRatio,
      backgroundParticles: 640,
      bloomIntensity: 0.18,
      dofEnabled: true,
      samplingKey: 'ultra',
      level: 3.0,
    },
  },

  // Exact Section 08 allocation summing strictly to 22,186
  particles: {
    full: 22186,
    balanced: 10000,
    mobile: 4000,
    allocation: {
      spiralCore: 1800,
      inner: 2200,
      innerMiddle: 3000,
      middle: 3800,
      outer: 4400,
      guard: 4500,
      stem: 1000,
      leaves: 1200,
      sepals: 286,
    },
  },

  // Exact Section 03 flower proportions
  dimensions: {
    openDiameter: 6.4,
    radius: 3.2,
    closedBudDiameter: 1.75,
    bloomHeight: 2.3,
    centerHeight: 1.2,
    center: [0, 1.2, 0],
    stemLength: 5.5,
    stemRadius: 0.085,
    stemBaseRadius: 0.072,
    stemUpperRadius: 0.115,
    maxLeafLength: 1.85,
  },

  // Exact Section 04 6-layer petal architecture (4 + 5 + 7 + 9 + 11 + 12 = 48 petals)
  anatomy: {
    petalCount: 48,
    layerCount: 6,
    leafCount: 5,
    leafBranches: 3,
    sepalCount: 5,
    petalLayers: [
      {
        id: 'spiralCore',
        label: 'Spiral Core',
        count: 4,
        length: 0.85,
        width: 0.65,
        angleDeg: 12,
        closedAngleDeg: 3,
        cup: 0.48,
        curl: 0.08,
        twist: 0.55,
        tipStrength: 0.14,
        baseRadius: 0.055,
        baseYOffset: 0.14,
        bloomStart: 0.56,
        bloomEnd: 1.00,
      },
      {
        id: 'inner',
        label: 'Inner',
        count: 5,
        length: 1.15,
        width: 0.95,
        angleDeg: 22,
        closedAngleDeg: 6,
        cup: 0.45,
        curl: 0.12,
        twist: 0.48,
        tipStrength: 0.18,
        baseRadius: 0.12,
        baseYOffset: 0.06,
        bloomStart: 0.42,
        bloomEnd: 0.96,
      },
      {
        id: 'innerMiddle',
        label: 'Inner-Middle',
        count: 7,
        length: 1.60,
        width: 1.35,
        angleDeg: 38,
        closedAngleDeg: 10,
        cup: 0.40,
        curl: 0.16,
        twist: 0.35,
        tipStrength: 0.24,
        baseRadius: 0.21,
        baseYOffset: -0.04,
        bloomStart: 0.28,
        bloomEnd: 0.88,
      },
      {
        id: 'middle',
        label: 'Middle',
        count: 9,
        length: 2.00,
        width: 1.75,
        angleDeg: 53,
        closedAngleDeg: 8,
        cup: 0.34,
        curl: 0.20,
        twist: 0.24,
        tipStrength: 0.30,
        baseRadius: 0.31,
        baseYOffset: -0.16,
        bloomStart: 0.16,
        bloomEnd: 0.78,
      },
      {
        id: 'outer',
        label: 'Outer',
        count: 11,
        length: 2.55,
        width: 2.05,
        angleDeg: 70,
        closedAngleDeg: 10,
        cup: 0.27,
        curl: 0.25,
        twist: 0.16,
        tipStrength: 0.36,
        baseRadius: 0.42,
        baseYOffset: -0.30,
        bloomStart: 0.06,
        bloomEnd: 0.66,
      },
      {
        id: 'guard',
        label: 'Guard',
        count: 12,
        length: 3.00,
        width: 2.25,
        angleDeg: 84,
        closedAngleDeg: 12,
        cup: 0.20,
        curl: 0.32,
        twist: 0.12,
        tipStrength: 0.42,
        baseRadius: 0.54,
        baseYOffset: -0.44,
        bloomStart: 0.00,
        bloomEnd: 0.55,
      },
    ],
  },

  // Exact Section 10 botanical rose palette
  palette: {
    deepCore: '#8E174D',
    innerPetals: '#C32968',
    middlePetals: '#E64B87',
    outerPetals: '#F77FA9',
    highlights: '#FFB5CF',
    edges: '#FFD1E1',
    deepShadows: '#651235',
  },

  // Exact Section 11 studio-style restrained lighting
  lighting: {
    ambientIntensity: 0.35,
    keyIntensity: 1.15,
    fillIntensity: 0.45,
    rimIntensity: 0.65,
    exposure: 1.0,
    bloomIntensity: 0.18,
    bloomThreshold: 0.85,
  },

  // Exact Section 13 flattering three-quarter camera framing
  camera: {
    position: [3.5, 4.8, 9.5],
    target: [0, 0.8, 0],
    fov: 38,
    near: 0.01,
    far: 100,
  },

  // Exact Section 07 petal surface resolution
  surfaceResolution: {
    low: { longitudinal: 28, width: 18 },
    medium: { longitudinal: 48, width: 30 },
    high: { longitudinal: 96, width: 60 },
    ultra: { longitudinal: 160, width: 96 },
  },

  // Catmull-Rom stem spline from tapered base up to receptacle beneath calyx (never peeks through spiral heart!)
  stemPoints: [
    [0.18, -4.3, 0.10],
    [-0.14, -2.9, 0.06],
    [0.14, -1.65, -0.08],
    [-0.08, -0.45, 0.02],
    [0.00, 0.56, 0.00],
  ],

  // 3 branches holding 5 lush botanical rose leaves (2 + 2 + 1 = 5)
  leafBranches: [
    { stemT: 0.28, azimuth: 0.78, pitch: 0.24, scale: 1.0, leafCount: 2 },
    { stemT: 0.50, azimuth: -1.68, pitch: 0.30, scale: 1.06, leafCount: 2 },
    { stemT: 0.70, azimuth: 1.48, pitch: 0.36, scale: 0.90, leafCount: 1 },
  ],
};
