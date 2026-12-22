export const PHRASE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uBloomProgress;
  uniform float uAssemblyProgress;
  uniform float uWindStrength;
  uniform vec2 uMousePosition;
  uniform vec3 uCameraPosition;
  uniform vec2 uResolution;
  uniform float uPixelRatio;
  uniform float uFocusDistance;
  uniform float uQualityLevel;
  uniform float uHighlightLang;
  uniform float uHasHighlight;

  attribute vec3 aPosClosed;
  attribute vec3 aPosMid;
  attribute vec3 aPosOpen;
  attribute vec3 aTanClosed;
  attribute vec3 aTanOpen;
  attribute vec3 aNormClosed;
  attribute vec3 aNormOpen;
  /** (partType: 0=petal, 1=sepal, 2=stem, 3=leaf, 4=thorn, tierNorm, vCoord, phase) */
  attribute vec4 aMeta;
  attribute vec4 aUvRect;
  /** Packed (scale, aspect, rotation, curvature) */
  attribute vec4 aTransform;
  /** Packed (rimFactor, langId, surfaceU, surfaceV) */
  attribute vec4 aProps;
  /** (bloomStart, bloomEnd) exact Section 11 layer sequencing */
  attribute vec2 aBloomRange;
  /** (P0.x, P0.y, P0.z, assemblyDelay) Section 12 spherical scatter */
  attribute vec4 aScatter;

  varying vec2 vUv;
  varying vec2 vLocalUv;
  varying float vPartType;
  varying float vTier;
  varying float vVCoord;
  varying float vRim;
  varying float vDepthFade;
  varying float vDofBlur;
  varying float vCloseReadable;
  varying float vHighlight;
  varying float vDim;
  varying float vFacing;
  varying float vPulse;
  varying float vLightDiff;
  varying float vBottomLight;
  varying float vCentreGlow;

  float smootherStep(float t) {
    t = clamp(t, 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  void main() {
    float partType = aMeta.x;
    float tier = aMeta.y;
    float vCoord = aMeta.z;
    float phase = aMeta.w;
    float aScale = aTransform.x;
    float aAspect = aTransform.y;
    float aRot = aTransform.z;
    float aCurvature = aTransform.w;
    float aRim = aProps.x;
    float aLangId = aProps.y;

    // ── 1. Petal unfolding (Section 11 exact per-layer schedule & smootherStep) ──
    float span = max(0.08, aBloomRange.y - aBloomRange.x);
    float tipLag = partType < 0.5 ? vCoord * 0.06 : 0.0;
    float localBloom = partType < 0.5
      ? smootherStep((uBloomProgress - aBloomRange.x - tipLag) / span)
      : partType < 1.5
        ? smootherStep(uBloomProgress * 1.18)
        : uBloomProgress;

    // Quadratic Bézier curved unfolding through intermediate bloom state
    float invB = 1.0 - localBloom;
    vec3 center =
      invB * invB * aPosClosed +
      2.0 * invB * localBloom * aPosMid +
      localBloom * localBloom * aPosOpen;

    // Secondary relaxation / settling motion right after unfolding
    if (partType < 0.5) {
      float settle = sin(localBloom * 3.14159265) * 0.032 * vCoord;
      vec2 radialXZ = normalize(center.xz + vec2(0.0001));
      center.xz += radialXZ * settle * 0.45;
      center.y += settle * 0.25;
    }

    // ── 2. Particle assembly (Section 12 cubic Bézier P0 -> P1 -> P2 -> P3) ──
    float localAssembly = smootherStep((uAssemblyProgress - aScatter.w) / max(0.25, 1.0 - aScatter.w));
    if (localAssembly < 0.9999) {
      vec3 p0 = aScatter.xyz;
      float floatAmp = (1.0 - localAssembly) * 0.35;
      p0.x += sin(uTime * 0.45 + phase * 6.283) * floatAmp;
      p0.y += cos(uTime * 0.38 + phase * 5.1) * floatAmp;
      p0.z += sin(uTime * 0.41 + phase * 4.4) * floatAmp;

      vec3 p3 = center;
      vec3 swirlAxis = normalize(vec3(sin(phase * 6.283), 0.72, cos(phase * 6.283)));
      vec3 toTarget = p3 - p0;
      vec3 tangentArc = normalize(cross(toTarget, swirlAxis) + vec3(0.0001));
      float arcDist = length(toTarget) * (0.28 + 0.14 * sin(phase * 6.283));

      vec3 p1 = mix(p0, p3, 0.32) + tangentArc * arcDist;
      vec3 p2 = mix(p0, p3, 0.74) - tangentArc * (arcDist * 0.38) + vec3(0.0, 0.45, 0.0);

      float omt = 1.0 - localAssembly;
      float t2 = localAssembly * localAssembly;
      float omt2 = omt * omt;
      center =
        (omt2 * omt) * p0 +
        (3.0 * omt2 * localAssembly) * p1 +
        (3.0 * omt * t2) * p2 +
        (t2 * localAssembly) * p3;
    }

    // ── 3. Wind movement, subtle mouse parallax & organic breathing ──
    float breezeAmp = (partType < 0.5 ? (0.012 + tier * 0.030) * vCoord : (partType > 2.5 && partType < 3.5 ? 0.034 * vCoord : 0.010)) * uWindStrength;
    center.x += sin(uTime * 0.72 + phase * 6.283 + center.y * 0.55) * breezeAmp;
    center.y += sin(uTime * 0.65 + phase * 4.0) * breezeAmp * 0.35;
    center.z += cos(uTime * 0.58 + phase * 5.12 + center.x * 0.48) * breezeAmp * 0.85;

    // Gentle living breathing
    float breathe = sin(uTime * 0.95 + tier * 3.2) * 0.014 * (0.4 + 0.6 * localBloom);
    center.x += center.x * breathe + uMousePosition.x * 0.08 * (0.2 + tier * 0.8);
    center.y += uMousePosition.y * 0.05 * (0.2 + tier * 0.8);
    center.z += center.z * breathe;

    // ── 4. Surface orientation, rotation & anti-mirroring ──
    vec3 tanDir = normalize(mix(aTanClosed, aTanOpen, localBloom) + vec3(0.00001));
    vec3 normDir = normalize(mix(aNormClosed, aNormOpen, localBloom) + vec3(0.00001));
    vec3 bitanDir = normalize(cross(normDir, tanDir) + vec3(0.00001));
    tanDir = normalize(cross(bitanDir, normDir));

    vec4 centerWorld = modelMatrix * vec4(center, 1.0);
    float camDist = length(uCameraPosition - centerWorld.xyz);
    float closeFactor = smoothstep(5.8, 1.35, camDist);

    // Subtle soft depth-of-field around dynamic focus distance
    float dofDelta = abs(camDist - uFocusDistance);
    float dofBlur = smoothstep(2.4, 7.8, dofDelta) * (1.0 - closeFactor * 0.85);

    float isMatch = uHasHighlight > 0.5 ? (abs(aLangId - uHighlightLang) < 0.35 ? 1.0 : 0.0) : 0.0;
    vec3 toCam = normalize(uCameraPosition - centerWorld.xyz);
    // Keep normal text glued tangent to curved petal surfaces (only gently lift highlighted phrase)
    float faceBlend = isMatch * 0.55;

    vec3 camRight = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
    vec3 camUp = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));

    vec3 finalRight = normalize(mix(tanDir, camRight, faceBlend));
    vec3 finalUp = normalize(mix(bitanDir, camUp, faceBlend));
    vec3 finalNorm = normalize(mix(normDir, toCam, faceBlend));

    float totalRot = aRot + (1.0 - localAssembly) * (phase * 4.2 + uTime * 0.55);
    float cRot = cos(totalRot);
    float sRot = sin(totalRot);
    vec3 rotRight = finalRight * cRot + finalUp * sRot;
    vec3 rotUp = -finalRight * sRot + finalUp * cRot;

    if (dot(finalNorm, toCam) < 0.0) {
      rotRight = -rotRight;
      finalNorm = -finalNorm;
    }

    // Individual scaling (larger floating phrases shrink gracefully into exact flower height)
    float assemblyScale = mix(1.85, 1.0, localAssembly);
    float baseH = aScale * assemblyScale * (1.0 + closeFactor * 0.32);
    float h = isMatch > 0.5
      ? clamp(baseH * 2.15, 0.052, 0.118) * (0.95 + 0.05 * sin(uTime * 3.2 + phase * 6.28))
      : baseH;
    float w = h * aAspect;

    // Subdivided vertex-level curve deformation along petal curvature
    float bendAmt = aCurvature * (position.x * position.x) * w * 0.42 * (1.0 - faceBlend * 0.72);
    vec3 worldPos =
      centerWorld.xyz +
      rotRight * (position.x * w) +
      rotUp * (position.y * h) -
      finalNorm * bendAmt;

    vUv = aUvRect.xy + uv * aUvRect.zw;
    vLocalUv = uv;
    vPartType = partType;
    vTier = tier;
    vVCoord = vCoord;
    vRim = aRim;
    vDepthFade = clamp(smoothstep(22.0, 6.0, camDist), 0.28, 1.0);
    vDofBlur = dofBlur * mix(0.6, 1.0, clamp(uQualityLevel * 0.5, 0.0, 1.0));
    vCloseReadable = closeFactor;
    vHighlight = isMatch;
    vDim = uHasHighlight > 0.5 ? (isMatch > 0.5 ? 1.0 : 0.15) : 1.0;
    vFacing = abs(dot(finalNorm, toCam));
    vPulse = 0.5 + 0.5 * sin(uTime * 1.25 + phase * 6.28318 + vCoord * 3.2);

    // Section 18: Surface-normal 6-light directional & centre glow evaluation
    vec3 keyDir = normalize(vec3(0.55, 0.78, 0.62));
    vec3 fillDir = normalize(vec3(-0.75, 0.25, -0.45));
    vec3 botDir = vec3(0.0, -1.0, 0.0);
    vLightDiff = max(dot(finalNorm, keyDir), 0.0) * 0.68 + max(dot(finalNorm, fillDir), 0.0) * 0.32;
    vBottomLight = max(dot(finalNorm, botDir), 0.0) * smoothstep(1.2, -3.6, centerWorld.y);
    float distHeart = length(centerWorld.xyz - vec3(0.0, 1.2, 0.0));
    vCentreGlow = exp(-distHeart * 1.15);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

export const PHRASE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTextAtlas;
  uniform float uBloomProgress;
  uniform float uGlowStrength;
  uniform float uQualityLevel;
  uniform vec3 uColShadow;
  uniform vec3 uColDeep;
  uniform vec3 uColMid;
  uniform vec3 uColOuter;
  uniform vec3 uColHighlight;
  uniform vec3 uColEdge;

  varying vec2 vUv;
  varying vec2 vLocalUv;
  varying float vPartType;
  varying float vTier;
  varying float vVCoord;
  varying float vRim;
  varying float vDepthFade;
  varying float vDofBlur;
  varying float vCloseReadable;
  varying float vHighlight;
  varying float vDim;
  varying float vFacing;
  varying float vPulse;
  varying float vLightDiff;
  varying float vBottomLight;
  varying float vCentreGlow;

  void main() {
    // Discard tiny edge border to prevent visible atlas rectangle seams
    if (vLocalUv.x < 0.015 || vLocalUv.x > 0.985 || vLocalUv.y < 0.025 || vLocalUv.y > 0.975) {
      discard;
    }

    float alpha = texture2D(uTextAtlas, vUv).a;
    // Soft multi-tap DOF blur when quality permits & outside focus plane
    if (vDofBlur > 0.1 && uQualityLevel > 0.5 && vHighlight < 0.5) {
      float spread = vDofBlur * 0.0012;
      float aSoft = (
        alpha +
        texture2D(uTextAtlas, vUv + vec2(spread, 0.0)).a +
        texture2D(uTextAtlas, vUv - vec2(spread, 0.0)).a +
        texture2D(uTextAtlas, vUv + vec2(0.0, spread)).a +
        texture2D(uTextAtlas, vUv - vec2(0.0, spread)).a
      ) * 0.2;
      alpha = mix(alpha, aSoft, vDofBlur * 0.68);
    }

    // Derivative anti-aliasing keeps glyph strokes crisp without shimmering while rotating
    float aa = max(fwidth(alpha), 0.04);
    float edgeSmooth = smoothstep(0.18 - aa, 0.58 + aa, alpha);
    if (edgeSmooth < 0.02) discard;

    vec3 color;
    float intensity;

    if (vPartType < 0.5) {
      // Section 23 smoothly interpolated theme palette (zero geometry regeneration!)
      vec3 tierColor = mix(uColDeep, uColMid, smoothstep(0.08, 0.52, vTier));
      tierColor = mix(tierColor, uColOuter, smoothstep(0.48, 0.96, vTier));

      vec3 petalGrad = mix(uColShadow, tierColor, smoothstep(0.04, 0.44, vVCoord));
      petalGrad = mix(petalGrad, uColHighlight, smoothstep(0.62, 0.88, vVCoord) * (0.48 + 0.52 * vTier));
      petalGrad = mix(petalGrad, uColEdge, smoothstep(0.84, 1.0, vVCoord) * (0.45 + 0.55 * vRim));

      float heartGlow = (1.0 - smoothstep(0.0, 0.24, vTier)) * smoothstep(0.45, 0.95, vVCoord);
      color = mix(petalGrad, uColHighlight, heartGlow * 0.24);

      float rimLight = pow(1.0 - clamp(vFacing, 0.0, 1.0), 1.9) * 0.36;
      float shimmer = 0.92 + 0.14 * vPulse;
      intensity = (0.64 + vRim * 0.28 + rimLight + heartGlow * 0.18 + vCloseReadable * 0.34) * shimmer;
      intensity *= (0.88 + 0.14 * uBloomProgress) * uGlowStrength;
    } else if (vPartType < 1.5) {
      vec3 forestGreen  = vec3(0.071, 0.365, 0.259);
      vec3 emeraldGreen = vec3(0.220, 0.725, 0.510);
      vec3 mintGreen    = vec3(0.525, 1.000, 0.816);
      color = mix(forestGreen, emeraldGreen, smoothstep(0.05, 0.65, vVCoord));
      color = mix(color, mintGreen, smoothstep(0.72, 1.0, vVCoord) * 0.55);
      intensity = (0.66 + vRim * 0.22 + vCloseReadable * 0.30) * uGlowStrength;
    } else if (vPartType < 2.5) {
      vec3 forestGreen  = vec3(0.071, 0.365, 0.259);
      vec3 emeraldGreen = vec3(0.220, 0.725, 0.510);
      vec3 mintGreen    = vec3(0.525, 1.000, 0.816);
      color = mix(forestGreen, emeraldGreen, 0.35 + 0.65 * vRim);
      color = mix(color, mintGreen, smoothstep(0.78, 1.0, vRim) * 0.42);
      intensity = (0.64 + vRim * 0.24 + vCloseReadable * 0.32) * uGlowStrength;
    } else if (vPartType < 3.5) {
      vec3 forestGreen  = vec3(0.071, 0.365, 0.259);
      vec3 emeraldGreen = vec3(0.220, 0.725, 0.510);
      vec3 mintGreen    = vec3(0.525, 1.000, 0.816);
      color = mix(forestGreen, emeraldGreen, smoothstep(0.04, 0.68, vVCoord));
      color = mix(color, mintGreen, smoothstep(0.58, 1.0, vRim) * 0.58);
      intensity = (0.66 + vRim * 0.28 + vPulse * 0.08 + vCloseReadable * 0.34) * uGlowStrength;
    } else {
      vec3 thornBase = vec3(0.071, 0.310, 0.215);
      vec3 thornTip  = vec3(0.431, 0.141, 0.231);
      color = mix(thornBase, thornTip, smoothstep(0.18, 0.92, vVCoord));
      intensity = (0.48 + vRim * 0.16 + vCloseReadable * 0.22) * uGlowStrength;
    }

    if (vHighlight > 0.5) {
      vec3 starWhite = vec3(1.000, 0.945, 0.980);
      color = mix(color, starWhite, 0.82);
      intensity = 1.48 + 0.22 * vPulse;
    }

    // Soft, velvety shading tuned for NormalBlending — rich deep rose shadows & crisp readable edges
    vec3 ambientTint = uColHighlight * 0.08;
    vec3 keyTint     = vec3(1.000, 0.961, 0.922) * (vLightDiff * 0.22);
    vec3 fillTint    = vec3(0.541, 0.396, 0.600) * ((1.0 - vLightDiff) * 0.14);
    vec3 rimTint     = uColEdge * (pow(1.0 - clamp(vFacing, 0.0, 1.0), 1.9) * 0.28);
    vec3 botTint     = vec3(0.525, 1.000, 0.816) * (vBottomLight * 0.26);
    vec3 heartTint   = uColDeep * (vCentreGlow * 0.18 * (vPartType < 0.5 ? 1.0 : 0.20));

    float ao = vPartType < 0.5 ? mix(0.46, 1.04, smoothstep(0.0, 0.58, vVCoord)) : 0.92;
    vec3 litColor = color * (intensity * 0.86 * ao + 0.08) + color * (ambientTint + keyTint + fillTint) + rimTint * 0.22 + botTint * 0.24 + heartTint * 0.20;

    float dofFade = 1.0 - vDofBlur * 0.18;
    float baseOpacity = vHighlight > 0.5
      ? 1.0
      : mix(0.76, 0.96, clamp(vRim * 0.45 + vCloseReadable * 0.55, 0.0, 1.0));
    float finalAlpha = edgeSmooth * baseOpacity * vDepthFade * dofFade * vDim;

    gl_FragColor = vec4(litColor, clamp(finalAlpha, 0.0, 1.0));
  }
`;
