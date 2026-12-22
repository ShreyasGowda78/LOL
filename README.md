# Language of Love

An interactive 3D digital art installation that constructs a blooming garden rose entirely from **22,186 multilingual “I love you” phrases** across **117 distinct languages**. Built with React 19, Vite 6, Three.js, React Three Fiber, Drei, GSAP, custom GLSL shaders, Zustand, Postprocessing, Canvas API texture atlases, and the Web Audio API.

---

## 1. Quick Start & Installation

**Prerequisites:** Node.js 18+ (verified on Node v26.13.0) and npm.

```bash
npm install
npm run dev
```

*(On Windows PowerShell, if script execution policy blocks `npm.ps1`, use `npm.cmd install` and `npm.cmd run dev`.)*

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Useful Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server with HMR |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run automated Node test suite (`tests/*.test.js`) |

---

## 2. Folder Structure

```text
language-of-love/
├── index.html                        # Entry HTML + Google Fonts (Cormorant Garamond, Inter, JetBrains Mono, Noto scripts)
├── package.json                      # Dependencies & scripts
├── vite.config.js                    # Vite + React plugin configuration
├── README.md                         # Documentation & mathematical guide
├── .gitignore                        # Ignored build & local files
├── src/
│   ├── main.jsx                      # React root mount
│   ├── App.jsx                       # Application shell
│   ├── style.css                     # Responsive glassmorphic CSS3 design tokens & layout
│   ├── config/
│   │   ├── flowerConfig.js           # User-editable centralized configuration (Section 27)
│   │   ├── roseConfig.js             # Derived anatomy, quality tiers, stem & leaf specs
│   │   └── themes.js                 # 7 smoothly interpolated colour themes
│   ├── data/
│   │   └── languages.json            # Verified dataset of 117 distinct languages
│   ├── geometry/
│   │   ├── petalSurface.js           # Parametric petal evaluator (u, v) + debug grid sampler
│   │   └── roseMath.js               # Area-weighted blue-noise sampling, stem spline, leaves, sepals, thorns
│   ├── graphics/
│   │   └── textAtlas.js              # Font loader + dynamic shelf-packed Canvas 2D multi-atlas
│   ├── shaders/
│   │   ├── phraseShader.js           # Custom GLSL vertex & fragment shaders (6-light rig, Bézier curves, fwidth AA)
│   │   └── atmosphereShader.js       # Subtle deep-space stardust & dust shader
│   ├── audio/
│   │   └── ambientAudio.js           # Procedural Web Audio API felt-piano, strings & shimmer pad
│   ├── store/
│   │   └── useRoseStore.js           # Zustand state + shared mutable animationState ref
│   └── components/
│       ├── SceneCanvas.jsx           # R3F WebGL 2 Canvas, Postprocessing & tab-visibility pause
│       ├── RoseParticles.jsx         # Single GPU-instanced InstancedBufferGeometry draw call
│       ├── Atmosphere.jsx            # Multi-depth floating dust & stars (separate from flower phrases)
│       ├── CameraRig.jsx             # 25s GSAP cinematic timeline, OrbitControls, Petal Flight & picking
│       ├── GeometryDebug.jsx         # Optional wireframe/normal overlay (?debug=geometry or Shift+D)
│       ├── Interface.jsx             # Counters, title, controls, inspector card & 117-language drawer
│       ├── PersonalizeModal.jsx      # Local-only recipient/sender/message/theme/music modal
│       └── LoadingVeil.jsx           # Smooth loading transition
└── tests/
    ├── geometry.test.js              # Anatomy counts, stem & dimensions
    ├── particles.test.js             # Exact 22,186 allocation & quality presets
    ├── languages.test.js             # 117 unique languages, schema & Indian scripts
    └── animation.test.js             # Bloom schedule, smootherStep & 7 themes
```

---

## 3. Mathematical Algorithms (Guide for CSE Students)

### A. Golden-Angle Phyllotaxis (`src/geometry/petalSurface.js`)
Real roses arrange petals using the golden angle $\theta \approx 137.507764^\circ$ so petals never line up directly behind one another:
$$\theta = \pi (3 - \sqrt{5}), \quad \text{angle}_i = i \cdot \theta + \text{seededVariation}$$

All **75 petals** are divided across 5 layers: **Core (8)**, **Inner (13)**, **Middle (18)**, **Outer (24)**, and **Guard (12)**, plus a **1** central Fibonacci spiral.

### B. Parametric Petal Surface `evaluatePetalSurface(u, v, petalIndex, layerIndex, bloom)`
Every petal is a continuous surface parameterized by $u \in [0, 1]$ (base → tip) and $v \in [-1, 1]$ (left → right):
- **Width profile**:
  $$W(u) = W_{\max}\,[\sin(\pi u)]^{0.65}(0.65 + 0.7u)$$
  refined with rounded tip shoulders and seeded asymmetry (`±8%`).
- **Seven combined curvatures**: longitudinal bending, transverse cupping ($v^2$), edge rolling ($|v|^4$), radial wrapping around the flower centre, tip rollback ($u^4$), spiral torsion, and low-frequency micro undulations.
- **Tangent frame & normal**: computed via finite differences ($T_u = \partial P / \partial u$, $T_v = \partial P / \partial v$, $N = \text{normalize}(T_v \times T_u)$).

### C. Surface-Area-Weighted Blue-Noise Sampling (`src/geometry/roseMath.js`)
Narrow petal roots would look overcrowded under naive uniform sampling. For each cell in a `24 × 18` grid, we compute the exact Jacobian surface-area element:
$$dA = \left\| \frac{\partial P}{\partial u} \times \frac{\partial P}{\partial v} \right\|$$
We sample via a **stratified CDF weighted by $dA$** (with a subtle rim boost so silhouettes stay crisp), reject cramped candidates using a `(u, v)` **spatial hash grid** (blue-noise feel), and adapt each phrase's height proportionally to $\sqrt{dA / \overline{dA}}$.

### D. Cubic Bézier Assembly & Quadratic Bézier Blooming (`src/shaders/phraseShader.js`)
- **Assembly (`uAssemblyProgress` 0 → 1)**: each phrase begins on a random sphere ($r \in [4, 12]$) and sweeps to its flower anchor along a **cubic Bézier curve**:
  $$P(t) = (1-t)^3 P_0 + 3(1-t)^2 t P_1 + 3(1-t) t^2 P_2 + t^3 P_3$$
- **Blooming (`uBloomProgress` 0 → 1)**: each petal layer unfolds in sequence (**Guard 0.00–0.58 → Outer 0.08–0.72 → Middle 0.22–0.86 → Inner 0.38–0.95 → Core 0.55–1.00**) using quintic `smootherStep(t) = t³(t(6t - 15) + 10)` along a **quadratic Bézier** path through an intermediate `52%` curved state (`aPosClosed → aPosMid → aPosOpen`), preventing straight-line clipping through adjacent layers.

### E. Parallel Transport Stem & Detailed Leaves (`src/geometry/roseMath.js`)
- **Stem**: a `THREE.CatmullRomCurve3` through 5 control points from `[0.15, -4.3, 0.10]` to `[0.00, 1.2, 0.00]`, framed with **128 parallel transport frames** (incremental quaternion alignment) to prevent Frenet-frame twisting at inflection points.
- **Leaves**: 7 leaves across 3 branches using $W(u) = W_{\max}\sin(\pi u)^{0.8}$, fine serrations, central midrib ridge, twisting, and dedicated mint-green (`#86FFD0`) phrases placed along the central vein and 5 pairs of secondary veins.

### F. GPU Optimization (`src/components/RoseParticles.jsx`)
Rather than creating 22,186 React components or meshes, **every single phrase renders in one WebGL 2 draw call** using `THREE.InstancedBufferGeometry` with subdivided `6 × 1` curved quads and tightly packed attributes (`15` total vertex attributes including position & UV). All phrase animation runs on the GPU; React state is updated only at throttled intervals (`~15 Hz`) for the bloom slider and counters.

---

## 4. Customizing the Flower

Edit **`src/config/flowerConfig.js`** to adjust:
- `particleCount` (default `22186`)
- `flower.radius`, `flower.height`, `flower.center`, `flower.goldenAngle`
- `petals.layers`, `petals.openingAngles`, `petals.relativeSizes`, `curvature`, `cupStrength`, `edgeCurl`, `tipCurl`, `rippleStrength`, `asymmetry`, `twist`
- `stem.length`, `topRadius`, `bottomRadius`
- `leaves.maxLength`, `maxWidth`, `serration`
- `animation.windStrength`, `breathingStrength`
- `rendering.maxPixelRatio`, `antialias`, `bloomIntensity`, `exposure`

Edit **`src/config/themes.js`** to add or tune flower colour themes — colours interpolate smoothly on the GPU without rebuilding geometry.

---

## 5. Controls

| Input | Action |
| --- | --- |
| Left drag / 1-finger drag | Orbit view |
| Scroll / Pinch | Zoom |
| Right drag / 2-finger drag | Pan |
| Hover | Highlight language across the rose |
| Click / Tap | Open language inspector (native text, romanization, English meaning) |
| Double-click / Double-tap | Smoothly zoom & focus onto that phrase in 3D space |
| `Space` | Play / pause blooming |
| `R` | Replay full 25-second cinematic animation |
| `F` | Toggle fullscreen |
| `H` | Hide / show interface (clean presentation mode) |
| `B` | Toggle bud (`0%`) ↔ full bloom (`100%`) |
| `M` | Toggle ambient Web Audio |
| `1`–`5` | Camera presets (`Hero`, `Heart`, `Flight`, `Canopy`, `Botanical`) |
| `Shift + D` or `?debug=geometry` | Toggle optional wireframe & normal debug overlay |
| `Esc` | Close active panel & clear highlight |

---

## 6. Fonts & Asset Licensing

- **Web Fonts** (loaded via Google Fonts CDN, open-licensed under the **SIL Open Font License 1.1**):
  - `Cormorant Garamond`, `Inter`, `JetBrains Mono`
  - `Noto Sans`, `Noto Sans Kannada`, `Noto Sans Devanagari`, `Noto Sans Tamil`, `Noto Sans Telugu`, `Noto Sans Malayalam`, `Noto Sans Bengali`, `Noto Sans Gujarati`, `Noto Sans Gurmukhi`, `Noto Sans Oriya`
  - `Noto Naskh Arabic`, `Noto Serif Hebrew`, `Noto Serif SC`, `Noto Serif JP`, `Noto Serif KR`
- **Audio**: 100% synthesized procedurally in the browser using the Web Audio API (`src/audio/ambientAudio.js`) — zero external copyrighted audio files.
- **Language dataset**: `src/data/languages.json` contains **117 distinct languages**; `16` entries carry a `reviewNote` field flagging gender-, formality-, or honorific-dependent phrasing or recommending native-speaker review.

---

## 7. Deployment

1. Build the static bundle:
   ```bash
   npm run build
   ```
2. Deploy the generated `dist/` directory to any static host:
   - **Vercel**: import the repo, Framework Preset **Vite**, Output Directory `dist`.
   - **Netlify**: Build command `npm run build`, Publish directory `dist`.
   - **GitHub Pages**: configure `base` in `vite.config.js` to `/<repo-name>/` and publish `dist/`.

---

## 8. Verification Status & Known Limitations

### Verified Automatically in This Environment
- `npm test`: **6 / 6 passing** (`geometry`, `particles`, `languages`, `animation`).
- **7,875-sample geometry & normal audit** across all 75 petals at `bloom = 0.0, 0.5, 1.0`:
  - `badCoords: 0`, `badNorms: 0`, `badDA: 0`
  - Measured closed bud diameter: **`2.05` units**
  - Measured open flower diameter: **`6.75` units**
- `npm run build`: **production bundle built cleanly** with zero errors (`dist/assets/`).

### Known Limitations / To Verify in a Live Browser
- Google Fonts require internet access on first load (offline environments fall back to OS script fonts).
- Real GPU frame rate (FPS), draw calls, memory usage, complex Indic/Arabic conjunct shaping, and the 10 visual camera-angle screenshots should be inspected directly on target desktop and mobile browsers using `npm run dev` or `npm run preview`.
- The personalization screen stores recipient, sender, message, language, theme, and audio preferences strictly in browser `localStorage` (no backend server required).
