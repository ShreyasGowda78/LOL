import { create } from 'zustand';
import { ROSE_CONFIG } from '../config/roseConfig';

const STORAGE_KEY = 'language_of_love_personalization_v1';

function loadPersonalization() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function savePersonalization(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // private browsing / quota safe
  }
}

const saved = loadPersonalization();

export const QUALITY_COUNTS = {
  low: ROSE_CONFIG.qualityPresets.low.phrases,
  medium: ROSE_CONFIG.qualityPresets.medium.phrases,
  high: ROSE_CONFIG.qualityPresets.high.phrases,
  ultra: ROSE_CONFIG.qualityPresets.ultra.phrases,
};

function detectInitialQuality() {
  if (typeof window === 'undefined') return 'ultra';
  const isTouch = window.matchMedia?.('(pointer: coarse)').matches || false;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 600;

  if (smallScreen && (mem <= 3 || cores <= 4)) return 'low';
  if (isTouch && smallScreen) return 'medium';
  if (mem <= 4 || cores <= 4) return 'high';
  return 'ultra';
}

const initialQuality = detectInitialQuality();

/**
 * Shared mutable ref for high-frequency animation values (bloomProgress, etc.)
 * so GSAP & R3F useFrame never trigger unnecessary React re-renders.
 */
export const animationState = {
  assembly: 1.0,
  bloom: 0.78,
  cinematicActive: false,
  cameraTransitioning: false,
  flightActive: false,
  roseData: null,
};

export const useRoseStore = create((set) => ({
  // Scene readiness & loading veil
  ready: false,
  loadingProgress: 12,
  loadingMessage: 'Preparing 117 languages…',
  setLoading: (loadingMessage, loadingProgress) => set({ loadingMessage, loadingProgress }),
  setReady: () => set({ ready: true, loadingProgress: 100, loadingMessage: 'Igniting the bloom…' }),

  // Rendering quality (auto-detected from device capabilities; Ultra = exact 22,186 phrases)
  quality: initialQuality,
  phraseCount: QUALITY_COUNTS[initialQuality],
  setQuality: (quality) =>
    set({
      quality,
      phraseCount: QUALITY_COUNTS[quality] ?? QUALITY_COUNTS.ultra,
    }),

  // Bloom & assembly timeline state (synced to UI at throttled intervals)
  bloomPlaying: false,
  bloomUI: 0.78,
  assemblyUI: 1.0,
  replayTrigger: 0,
  setBloomPlaying: (bloomPlaying) => set({ bloomPlaying }),
  toggleBloomPlaying: () => set((s) => ({ bloomPlaying: !s.bloomPlaying })),
  setBloomUI: (bloomUI) => set({ bloomUI }),
  setAssemblyUI: (assemblyUI) => set({ assemblyUI }),
  triggerReplay: () =>
    set((s) => ({
      replayTrigger: s.replayTrigger + 1,
      activePreset: 'hero',
      bloomPlaying: true,
      bloomUI: 0,
      assemblyUI: 0,
    })),

  // Info panel & drawer
  infoOpen: false,
  setInfoOpen: (infoOpen) => set({ infoOpen }),

  // Section 14 mandatory geometry debug & view mode ('solid' | 'wireframe' | 'normals' | 'typography')
  viewMode: 'typography',
  setViewMode: (viewMode) => set({ viewMode }),

  // Camera presets & orbit
  activePreset: 'hero',
  presetTrigger: 0,
  autoOrbit: true,
  setActivePreset: (activePreset) =>
    set((s) => ({ activePreset, presetTrigger: s.presetTrigger + 1 })),
  clearActivePreset: () => set({ activePreset: null }),
  toggleAutoOrbit: () => set((s) => ({ autoOrbit: !s.autoOrbit })),

  // Language inspector, phrase focus & drawer
  inspectedLangId: null,
  highlightedLangId: null,
  hoveredLangId: null,
  focusTarget: null, // { pos: [x,y,z], norm: [x,y,z] } when zooming to a phrase
  drawerOpen: false,
  setInspectedLang: (inspectedLangId) => set({ inspectedLangId }),
  setHighlightedLang: (highlightedLangId) => set({ highlightedLangId }),
  setHoveredLang: (hoveredLangId) => set({ hoveredLangId }),
  setFocusTarget: (focusTarget) => set({ focusTarget }),
  setDrawerOpen: (drawerOpen) =>
    set((s) => ({
      drawerOpen,
      inspectedLangId: drawerOpen ? null : s.inspectedLangId,
    })),

  // Interface modes
  zenMode: false,
  hintVisible: true,
  audioEnabled: false,
  volume: typeof saved?.volume === 'number' ? saved.volume : 0.65,
  musicTrack: saved?.musicTrack || 'pad',
  themeId: saved?.themeId || 'romantic-pink',
  personalizeOpen: false,
  finalMessageVisible: false,
  dedication: {
    recipient: saved?.recipient || '',
    sender: saved?.sender || '',
    message: saved?.message || '',
    preferredLangId: saved?.preferredLangId ?? null,
  },
  setZenMode: (zenMode) => set({ zenMode }),
  toggleZenMode: () => set((s) => ({ zenMode: !s.zenMode })),
  hideHint: () => set({ hintVisible: false }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
  setVolume: (volume) =>
    set((s) => {
      savePersonalization({ ...s.dedication, themeId: s.themeId, musicTrack: s.musicTrack, volume });
      return { volume };
    }),
  setMusicTrack: (musicTrack) => set({ musicTrack }),
  setThemeId: (themeId) =>
    set((s) => {
      savePersonalization({ ...s.dedication, themeId, musicTrack: s.musicTrack });
      return { themeId };
    }),
  setPersonalizeOpen: (personalizeOpen) => set({ personalizeOpen }),
  setFinalMessageVisible: (finalMessageVisible) => set({ finalMessageVisible }),
  applyPersonalization: ({ recipient, sender, message, preferredLangId, themeId, musicTrack }) =>
    set((s) => {
      const next = { recipient, sender, message, preferredLangId, themeId, musicTrack };
      savePersonalization(next);
      return {
        dedication: { recipient, sender, message, preferredLangId },
        themeId,
        musicTrack,
        highlightedLangId: preferredLangId ?? null,
        personalizeOpen: false,
        finalMessageVisible: false,
        activePreset: 'hero',
        bloomPlaying: true,
        bloomUI: 0,
        assemblyUI: 0,
        replayTrigger: s.replayTrigger + 1,
      };
    }),
}));
