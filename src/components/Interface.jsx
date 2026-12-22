import { useEffect, useMemo, useState } from 'react';
import languages from '../data/languages.json';
import { FLOWER_THEMES } from '../config/themes';
import { ambientAudio } from '../audio/ambientAudio';
import { animationState, useRoseStore } from '../store/useRoseStore';

const PRESET_ITEMS = [
  { id: 'hero', label: 'Hero' },
  { id: 'heart', label: 'Heart' },
  { id: 'flight', label: 'Flight' },
  { id: 'canopy', label: 'Canopy' },
  { id: 'botanical', label: 'Botanical' },
];

export default function Interface() {
  const [search, setSearch] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const phraseCount = useRoseStore((s) => s.phraseCount);
  const quality = useRoseStore((s) => s.quality);
  const setQuality = useRoseStore((s) => s.setQuality);

  const bloomPlaying = useRoseStore((s) => s.bloomPlaying);
  const toggleBloomPlaying = useRoseStore((s) => s.toggleBloomPlaying);
  const setBloomPlaying = useRoseStore((s) => s.setBloomPlaying);
  const bloomUI = useRoseStore((s) => s.bloomUI);
  const setBloomUI = useRoseStore((s) => s.setBloomUI);
  const assemblyUI = useRoseStore((s) => s.assemblyUI);
  const triggerReplay = useRoseStore((s) => s.triggerReplay);

  const activePreset = useRoseStore((s) => s.activePreset);
  const setActivePreset = useRoseStore((s) => s.setActivePreset);
  const viewMode = useRoseStore((s) => s.viewMode);
  const setViewMode = useRoseStore((s) => s.setViewMode);
  const autoOrbit = useRoseStore((s) => s.autoOrbit);
  const toggleAutoOrbit = useRoseStore((s) => s.toggleAutoOrbit);

  const inspectedLangId = useRoseStore((s) => s.inspectedLangId);
  const setInspectedLang = useRoseStore((s) => s.setInspectedLang);
  const highlightedLangId = useRoseStore((s) => s.highlightedLangId);
  const setHighlightedLang = useRoseStore((s) => s.setHighlightedLang);
  const drawerOpen = useRoseStore((s) => s.drawerOpen);
  const setDrawerOpen = useRoseStore((s) => s.setDrawerOpen);
  const setFocusTarget = useRoseStore((s) => s.setFocusTarget);
  const infoOpen = useRoseStore((s) => s.infoOpen);
  const setInfoOpen = useRoseStore((s) => s.setInfoOpen);

  const zenMode = useRoseStore((s) => s.zenMode);
  const toggleZenMode = useRoseStore((s) => s.toggleZenMode);
  const setZenMode = useRoseStore((s) => s.setZenMode);
  const hintVisible = useRoseStore((s) => s.hintVisible);
  const hideHint = useRoseStore((s) => s.hideHint);
  const audioEnabled = useRoseStore((s) => s.audioEnabled);
  const setAudioEnabled = useRoseStore((s) => s.setAudioEnabled);
  const volume = useRoseStore((s) => s.volume);
  const setVolume = useRoseStore((s) => s.setVolume);
  const musicTrack = useRoseStore((s) => s.musicTrack);
  const themeId = useRoseStore((s) => s.themeId);
  const setThemeId = useRoseStore((s) => s.setThemeId);
  const setPersonalizeOpen = useRoseStore((s) => s.setPersonalizeOpen);
  const finalMessageVisible = useRoseStore((s) => s.finalMessageVisible);
  const setFinalMessageVisible = useRoseStore((s) => s.setFinalMessageVisible);
  const dedication = useRoseStore((s) => s.dedication);

  const inspectedLang = inspectedLangId !== null ? languages[inspectedLangId] : null;
  const isHighlightedInspected =
    inspectedLangId !== null && highlightedLangId === inspectedLangId;

  // Animated counters synced with particle assembly progression
  const assembledPhrases = Math.round(phraseCount * Math.min(1, Math.max(0, assemblyUI)));
  const assembledLangs = Math.round(languages.length * Math.min(1, Math.max(0, assemblyUI * 1.12)));

  const filteredLanguages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return languages;
    return languages.filter(
      (l) =>
        l.language.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        l.text.toLowerCase().includes(q) ||
        (l.romanized && l.romanized.toLowerCase().includes(q)) ||
        (l.group && l.group.toLowerCase().includes(q))
    );
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => hideHint(), 7500);
    return () => clearTimeout(timer);
  }, [hideHint]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        toggleBloomPlaying();
      } else if (k === 'r') {
        triggerReplay();
      } else if (k === 'f') {
        handleFullscreenToggle();
      } else if (k === 'h') {
        toggleZenMode();
      } else if (k === 'b') {
        const targetBloom = animationState.bloom > 0.5 ? 0.0 : 1.0;
        animationState.assembly = 1.0;
        animationState.cinematicActive = false;
        animationState.bloom = targetBloom;
        setBloomPlaying(false);
        setBloomUI(targetBloom);
      } else if (k === 'm') {
        handleAudioToggle();
      } else if (e.key === '1') {
        setViewMode('solid');
      } else if (e.key === '2') {
        setViewMode('wireframe');
      } else if (e.key === '3') {
        setViewMode('normals');
      } else if (e.key === '4') {
        setViewMode('typography');
      } else if (e.key === '5') {
        setActivePreset('botanical');
      } else if (e.key === 'Escape') {
        setHighlightedLang(null);
        setFocusTarget(null);
        setDrawerOpen(false);
        setInfoOpen(false);
        setInspectedLang(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    toggleBloomPlaying,
    triggerReplay,
    toggleZenMode,
    setBloomPlaying,
    setBloomUI,
    setActivePreset,
    setViewMode,
    setHighlightedLang,
    setFocusTarget,
    setDrawerOpen,
    setInfoOpen,
    setInspectedLang,
  ]);

  const handleBloomInput = (e) => {
    const val = parseFloat(e.target.value);
    setBloomPlaying(false);
    animationState.assembly = 1.0;
    animationState.cinematicActive = false;
    animationState.bloom = val;
    setBloomUI(val);
  };

  const handleAudioToggle = () => {
    ambientAudio.setVolume(volume);
    const running = ambientAudio.toggle(musicTrack === 'off' ? 'pad' : musicTrack);
    setAudioEnabled(running);
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    ambientAudio.setVolume(val);
  };

  const handleFullscreenToggle = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <>
      <div className={`ui-layer ${zenMode ? 'zen-hidden' : ''}`}>
        {/* Top-left animated technical information panel */}
        <aside className="stats-panel" aria-live="polite">
          <div className="stat-block">
            <span className="stat-value">
              {assembledPhrases.toLocaleString()} <span className="stat-denom">/ {phraseCount.toLocaleString()}</span>
            </span>
            <span className="stat-label">Expressions of love</span>
          </div>
          <div className="stat-block">
            <span className="stat-value">
              {assembledLangs} <span className="stat-denom">/ {languages.length}</span>
            </span>
            <span className="stat-label">Languages</span>
          </div>
        </aside>

        {/* Top-centre subtle editorial title */}
        <header className="center-title-wrap">
          <h1 className="center-title">LANGUAGE OF LOVE</h1>
        </header>

        {/* Top-right controls: View Modes, Personalize, Theme, Sound, Fullscreen, Quality, Information */}
        <div className="utility-bar" role="toolbar" aria-label="Experience controls">
          <div className="mode-pills" role="group" aria-label="Geometry inspection modes">
            {[
              { id: 'solid', label: 'Solid', key: '1' },
              { id: 'wireframe', label: 'Wire', key: '2' },
              { id: 'normals', label: 'Normals', key: '3' },
              { id: 'typography', label: 'Text', key: '4' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                className={`mode-pill ${viewMode === m.id ? 'active' : ''}`}
                title={`${m.label} view (${m.key})`}
                onClick={() => setViewMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            className="glass-pill-btn"
            type="button"
            title="Personalize this rose"
            onClick={() => setPersonalizeOpen(true)}
          >
            Personalize
          </button>

          <select
            className="glass-select"
            aria-label="Flower theme"
            value={themeId}
            onChange={(e) => setThemeId(e.target.value)}
          >
            {FLOWER_THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <button
            className={`glass-icon-btn ${audioEnabled ? 'active' : ''}`}
            type="button"
            title={audioEnabled ? 'Mute sound (M)' : 'Enable sound (M)'}
            aria-label={audioEnabled ? 'Mute sound' : 'Enable sound'}
            onClick={handleAudioToggle}
          >
            {audioEnabled ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M11 5L6 9H3v6h3l5 4V5Z" strokeLinejoin="round" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7" strokeLinecap="round" />
                <path d="M18.5 5.5a9 9 0 0 1 0 13" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M11 5L6 9H3v6h3l5 4V5Z" strokeLinejoin="round" />
                <path d="M21 9l-6 6M15 9l6 6" strokeLinecap="round" />
              </svg>
            )}
          </button>

          {audioEnabled && (
            <input
              className="volume-slider"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={handleVolumeChange}
              aria-label="Audio volume"
              title="Audio volume"
            />
          )}

          <button
            className={`glass-icon-btn ${isFullscreen ? 'active' : ''}`}
            type="button"
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={handleFullscreenToggle}
          >
            {isFullscreen ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>

          <select
            className="glass-select"
            aria-label="Quality settings"
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
          >
            <option value="ultra">Ultra · 22,186</option>
            <option value="high">High · 18,000</option>
            <option value="medium">Medium · 10,000</option>
            <option value="low">Low · 4,000</option>
          </select>

          <button
            className={`glass-icon-btn ${infoOpen ? 'active' : ''}`}
            type="button"
            title="About this installation"
            aria-label="About this installation"
            onClick={() => {
              setInfoOpen(!infoOpen);
              setDrawerOpen(false);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 10.5v6M12 7.5h.01" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Information card */}
        {infoOpen && (
          <aside className="inspector-card info-modal" aria-label="Installation details">
            <button
              className="inspector-close"
              type="button"
              aria-label="Close information"
              onClick={() => setInfoOpen(false)}
            >
              ×
            </button>
            <p className="inspector-lang">Digital Art Installation</p>
            <p className="inspector-phrase">Language of Love</p>
            <p className="info-copy">
              A parametric garden rose woven from <strong>22,186</strong> multilingual phrases of
              “I love you” across <strong>117</strong> distinct languages — 75 golden-angle petals,
              1 central spiral, 5 sepals, 1 curved stem, 7 detailed veined leaves, and 6 thorns,
              rendered in a single GPU-instanced WebGL 2 draw call.
            </p>
            <p className="info-keys">
              <span>Space</span> Play/Pause · <span>R</span> Replay · <span>F</span> Fullscreen · <span>H</span> Hide UI · <span>B</span> Bloom · <span>M</span> Audio · <span>Esc</span> Close
            </p>
          </aside>
        )}

        {/* Phrase Inspector Card */}
        {inspectedLang && !infoOpen && (
          <aside className="inspector-card" aria-live="polite">
            <button
              className="inspector-close"
              type="button"
              aria-label="Close inspector"
              onClick={() => setInspectedLang(null)}
            >
              ×
            </button>
            <p className="inspector-lang">
              {inspectedLang.language} · {inspectedLang.code}
            </p>
            <p className="inspector-phrase" dir={inspectedLang.direction === 'rtl' ? 'rtl' : 'ltr'}>
              {inspectedLang.text}
            </p>
            <p className="inspector-romanized">{inspectedLang.romanized}</p>
            <p className="inspector-meaning">English meaning: “I love you”</p>
            {inspectedLang.reviewNote && (
              <p className="inspector-note">{inspectedLang.reviewNote}</p>
            )}
            <div className="inspector-actions">
              <button
                className={`pill-btn small ${isHighlightedInspected ? 'active' : ''}`}
                type="button"
                onClick={() =>
                  setHighlightedLang(isHighlightedInspected ? null : inspectedLangId)
                }
              >
                {isHighlightedInspected ? 'Show all' : 'Highlight'}
              </button>
              <button
                className="pill-btn small subtle"
                type="button"
                onClick={() => {
                  setInspectedLang(null);
                  setHighlightedLang(null);
                  setFocusTarget(null);
                  setActivePreset('hero');
                }}
              >
                Return
              </button>
            </div>
          </aside>
        )}

        {/* Collapsible 117 Languages Drawer */}
        {drawerOpen && (
          <aside className="languages-drawer" aria-label="Browse all 117 languages">
            <div className="drawer-header">
              <div>
                <h2>117 Languages</h2>
                <p className="drawer-sub">Select a phrase to illuminate it across the rose</p>
              </div>
              <button
                className="inspector-close"
                type="button"
                aria-label="Close language list"
                onClick={() => setDrawerOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="drawer-search-wrap">
              <input
                id="language-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search language or phrase…"
                autoComplete="off"
                autoFocus
              />
              {highlightedLangId !== null && (
                <button
                  className="text-btn"
                  type="button"
                  onClick={() => setHighlightedLang(null)}
                >
                  Clear
                </button>
              )}
            </div>
            <ul className="language-list">
              {filteredLanguages.map((lang) => {
                const idx = lang.id - 1;
                return (
                  <li key={lang.id}>
                    <button
                      type="button"
                      className={`lang-item ${highlightedLangId === idx ? 'active' : ''}`}
                      onClick={() => {
                        if (highlightedLangId === idx) {
                          setHighlightedLang(null);
                        } else {
                          setInspectedLang(idx);
                          setHighlightedLang(idx);
                        }
                      }}
                    >
                      <span className="lang-item-meta">
                        <span className="lang-item-name">{lang.language}</span>
                        <span className="lang-item-roman">{lang.romanized}</span>
                      </span>
                      <span className="lang-item-native" dir={lang.direction === 'rtl' ? 'rtl' : 'ltr'}>
                        {lang.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}

        {/* Subtle interaction hint */}
        <p className={`interaction-hint ${hintVisible ? '' : 'faded'}`}>
          Drag to orbit · Scroll to dive inside · Click any petal to read
        </p>

        {/* Bottom-centre cinematic control dock */}
        <nav className="control-dock" aria-label="Animation and camera controls">
          <button
            className="dock-icon-btn"
            type="button"
            title="Replay cinematic animation"
            aria-label="Replay cinematic animation"
            onClick={triggerReplay}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M4 12a8 8 0 1 1 2.34 5.66" strokeLinecap="round" />
              <path d="M4 17v-5h5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <button
            className="play-btn"
            type="button"
            title="Play / pause bloom (Space)"
            aria-label="Play or pause bloom"
            onClick={toggleBloomPlaying}
          >
            {bloomPlaying ? (
              <svg viewBox="0 0 24 24" fill="currentColor">
                <rect x="6.5" y="5" width="3.8" height="14" rx="1.2" />
                <rect x="13.7" y="5" width="3.8" height="14" rx="1.2" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M7.5 5.2v13.6a1 1 0 0 0 1.52.85l10.6-6.8a1 1 0 0 0 0-1.7L9.02 4.35a1 1 0 0 0-1.52.85Z" />
              </svg>
            )}
          </button>

          <div className="slider-group">
            <div className="slider-labels">
              <span>Bloom</span>
              <span className="mono">{Math.round(bloomUI * 100)}%</span>
            </div>
            <input
              id="bloom-slider"
              type="range"
              min="0"
              max="1"
              step="0.001"
              value={bloomUI}
              onChange={handleBloomInput}
              aria-label="Bloom progression"
            />
          </div>

          <span className="dock-divider" aria-hidden="true" />

          <div className="preset-pills" role="group" aria-label="Camera views">
            {PRESET_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`pill-btn ${activePreset === item.id ? 'active' : ''}`}
                onClick={() => setActivePreset(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="dock-divider" aria-hidden="true" />

          <button
            className={`dock-icon-btn ${autoOrbit ? 'active' : ''}`}
            type="button"
            title="Toggle automatic rotation"
            aria-label="Toggle automatic rotation"
            onClick={toggleAutoOrbit}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <ellipse cx="12" cy="12" rx="9" ry="4.5" />
              <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
            </svg>
          </button>

          <button
            className="dock-icon-btn"
            type="button"
            title="Reset camera (R)"
            aria-label="Reset camera"
            onClick={() => setActivePreset('hero')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 3v3M12 18v3M3 12h3M18 12h3" strokeLinecap="round" />
            </svg>
          </button>

          <button
            className="dock-icon-btn"
            type="button"
            title="Hide interface (H)"
            aria-label="Hide interface"
            onClick={() => setZenMode(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="2.6" />
            </svg>
          </button>

          <button
            className={`pill-btn languages-trigger ${drawerOpen ? 'active' : ''}`}
            type="button"
            onClick={() => {
              setDrawerOpen(!drawerOpen);
              setInfoOpen(false);
            }}
          >
            <span>Languages</span>
            <span className="badge-count mono">{languages.length}</span>
          </button>
        </nav>
      </div>

      {/* Section 22 Final Dedication Message (appears gracefully after cinematic bloom) */}
      {finalMessageVisible && !zenMode && (
        <aside className="final-message-overlay" aria-live="polite">
          <button
            className="inspector-close"
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFinalMessageVisible(false)}
          >
            ×
          </button>
          <p className="final-lines">
            <span>22,186 ways to say it.</span>
            <span>117 languages to express it.</span>
            <span className="final-accent">And still, every word leads back to you.</span>
          </p>
          {dedication.recipient && (
            <p className="final-recipient">For {dedication.recipient}</p>
          )}
          {dedication.message && (
            <p className="final-note">“{dedication.message}”</p>
          )}
          {dedication.sender && (
            <p className="final-sender">— {dedication.sender}</p>
          )}
        </aside>
      )}

      {zenMode && (
        <button
          className="restore-ui-btn"
          type="button"
          aria-label="Show interface"
          onClick={() => setZenMode(false)}
        >
          Show UI
        </button>
      )}
    </>
  );
}
