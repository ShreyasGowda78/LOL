import { useState } from 'react';
import languages from '../data/languages.json';
import { FLOWER_THEMES } from '../config/themes';
import { ambientAudio } from '../audio/ambientAudio';
import { useRoseStore } from '../store/useRoseStore';

export default function PersonalizeModal() {
  const personalizeOpen = useRoseStore((s) => s.personalizeOpen);
  const setPersonalizeOpen = useRoseStore((s) => s.setPersonalizeOpen);
  const dedication = useRoseStore((s) => s.dedication);
  const themeId = useRoseStore((s) => s.themeId);
  const musicTrack = useRoseStore((s) => s.musicTrack);
  const setThemeId = useRoseStore((s) => s.setThemeId);
  const setAudioEnabled = useRoseStore((s) => s.setAudioEnabled);
  const applyPersonalization = useRoseStore((s) => s.applyPersonalization);

  const [recipient, setRecipient] = useState(dedication.recipient || '');
  const [sender, setSender] = useState(dedication.sender || '');
  const [message, setMessage] = useState(dedication.message || '');
  const [preferredLangId, setPreferredLangId] = useState(
    dedication.preferredLangId !== null ? String(dedication.preferredLangId) : ''
  );
  const [localTheme, setLocalTheme] = useState(themeId);
  const [localMusic, setLocalMusic] = useState(musicTrack || 'pad');

  if (!personalizeOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const langVal = preferredLangId === '' ? null : Number(preferredLangId);

    // Handle Web Audio mood preference smoothly
    ambientAudio.stop();
    if (localMusic !== 'off') {
      const started = ambientAudio.start(localMusic);
      setAudioEnabled(started);
    } else {
      setAudioEnabled(false);
    }

    applyPersonalization({
      recipient: recipient.trim(),
      sender: sender.trim(),
      message: message.trim(),
      preferredLangId: langVal,
      themeId: localTheme,
      musicTrack: localMusic,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Personalize your rose">
      <form className="personalize-card" onSubmit={handleSubmit}>
        <button
          className="inspector-close"
          type="button"
          aria-label="Close personalization"
          onClick={() => setPersonalizeOpen(false)}
        >
          ×
        </button>

        <p className="personalize-eyebrow">Personalized Dedication</p>
        <blockquote className="personalize-quote">
          If love could bloom in every language, what would it look like?
        </blockquote>

        <div className="form-grid">
          <label className="field">
            <span>Recipient&apos;s name</span>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="e.g. Aanya"
              maxLength={48}
            />
          </label>
          <label className="field">
            <span>Sender&apos;s name</span>
            <input
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              placeholder="Your name"
              maxLength={48}
            />
          </label>
        </div>

        <label className="field">
          <span>Personal message</span>
          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write a short note to appear after the bloom…"
            maxLength={180}
          />
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Preferred language</span>
            <select
              value={preferredLangId}
              onChange={(e) => setPreferredLangId(e.target.value)}
            >
              <option value="">All 117 equally</option>
              {languages.map((lang, idx) => (
                <option key={lang.id} value={idx}>
                  {lang.language} — {lang.text}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Background music</span>
            <select value={localMusic} onChange={(e) => setLocalMusic(e.target.value)}>
              <option value="pad">Velvet Chord Pad</option>
              <option value="celestial">Celestial Shimmer</option>
              <option value="off">Silent</option>
            </select>
          </label>
        </div>

        <div className="field">
          <span>Flower colour</span>
          <div className="swatch-row" role="radiogroup" aria-label="Flower colour theme">
            {FLOWER_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`theme-swatch ${localTheme === t.id ? 'active' : ''}`}
                title={t.name}
                aria-label={t.name}
                aria-checked={localTheme === t.id}
                role="radio"
                style={{
                  background: `linear-gradient(135deg, ${t.primary}, ${t.highlight})`,
                }}
                onClick={() => {
                  setLocalTheme(t.id);
                  setThemeId(t.id); // Live shader preview immediately!
                }}
              />
            ))}
          </div>
        </div>

        <button className="bloom-cta-btn" type="submit">
          Let Love Bloom
        </button>

        <p className="privacy-note">Stored locally in your browser only.</p>
      </form>
    </div>
  );
}
