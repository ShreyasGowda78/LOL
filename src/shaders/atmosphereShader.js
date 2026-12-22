export const STARDUST_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * 0.16 + aPhase * 6.2831) * 0.55;
    pos.x += cos(uTime * 0.12 + aPhase * 5.0) * 0.35;
    pos.z += sin(uTime * 0.14 + aPhase * 4.2) * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * (18.0 / max(-mvPos.z, 1.0));

    vColor = aColor;
    vAlpha = 0.22 + 0.38 * (0.5 + 0.5 * sin(uTime * 0.9 + aPhase * 12.56));
  }
`;

export const STARDUST_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(1.0 - d * 2.0, 2.4);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;
