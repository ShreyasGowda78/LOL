/**
 * Section 27 centralized flower customization config.
 * Connected directly to geometry, shaders, camera, and postprocessing systems.
 */
export const flowerConfig = {
  seed: 2026,

  particleCount: 22186,

  languageCount: 117,

  flower: {
    radius: 3.2,
    height: 2.4,
    center: [0, 1.2, 0],
    petalCount: 75,
    layerCount: 5,
    goldenAngle: 137.507764,
  },

  petals: {
    layers: [8, 13, 18, 24, 12],
    openingAngles: [12, 28, 52, 76, 102],
    relativeSizes: [0.3, 0.48, 0.68, 0.9, 1],
    curvature: 0.65,
    cupStrength: 0.35,
    edgeCurl: 0.18,
    tipCurl: 0.25,
    rippleStrength: 0.018,
    asymmetry: 0.08,
    twist: 0.12,
    resolution: {
      u: 128,
      v: 80,
    },
  },

  stem: {
    length: 5.5,
    topRadius: 0.12,
    bottomRadius: 0.075,
    curvature: 0.15,
  },

  leaves: {
    count: 7,
    maxLength: 1.8,
    maxWidth: 0.65,
    serration: 0.025,
  },

  sepals: {
    count: 5,
  },

  thorns: {
    count: 6,
  },

  animation: {
    duration: 25,
    assemblyDuration: 5,
    bloomDuration: 8,
    rotationSpeed: 0.12,
    windStrength: 0.015,
    breathingStrength: 0.008,
  },

  rendering: {
    maxPixelRatio: 2,
    antialias: true,
    bloomIntensity: 0.45,
    exposure: 1.1,
  },
};
