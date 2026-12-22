/**
 * Section 24 procedural Web Audio API soundscape.
 * Combines soft ambient strings, gentle felt-piano arpeggios, and subtle atmospheric
 * texture that swell dynamically with the rose blooming stage.
 * Zero external audio files required; strictly starts after user interaction.
 */
class AmbientAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.stringsFilter = null;
    this.pianoTimer = null;
    this.nodes = [];
    this.running = false;
    this.volume = 0.65;
    this.track = 'pad';
    this.bloomLevel = 0.35;
    this.noteIdx = 0;

    // Auto-suspend cleanly when page is hidden
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx || !this.running) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain && this.running) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.14, this.ctx.currentTime, 0.12);
    }
  }

  /** Synchronize filter warmth & subtle pad swell with blooming stage (0..1) */
  setBloomIntensity(bloom) {
    this.bloomLevel = Math.max(0, Math.min(1, bloom));
    if (this.ctx && this.stringsFilter && this.running) {
      const targetHz = 360 + this.bloomLevel * 620;
      this.stringsFilter.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.45);
    }
  }

  _playPianoNote(freq, gainLevel = 0.12) {
    if (!this.ctx || !this.masterGain || !this.running || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(freq * 2, now);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.14, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100 + this.bloomLevel * 650, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainLevel * (0.6 + 0.4 * this.bloomLevel), now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    osc.connect(filter);
    harm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 3.6);
    harm.stop(now + 3.6);
  }

  start(track = 'pad') {
    if (this.running) {
      this.setBloomIntensity(this.bloomLevel);
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.track = track === 'off' ? 'pad' : track;
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.masterGain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, this.volume * 0.14),
      this.ctx.currentTime + 2.4
    );
    this.masterGain.connect(this.ctx.destination);

    // 1. Soft ambient strings pad
    this.stringsFilter = this.ctx.createBiquadFilter();
    this.stringsFilter.type = 'lowpass';
    this.stringsFilter.frequency.setValueAtTime(360 + this.bloomLevel * 620, this.ctx.currentTime);
    this.stringsFilter.Q.setValueAtTime(0.9, this.ctx.currentTime);
    this.stringsFilter.connect(this.masterGain);

    const freqs =
      this.track === 'celestial'
        ? [261.63, 329.63, 392.0, 493.88, 587.33] // Cmaj9
        : [174.61, 220.0, 261.63, 329.63, 392.0]; // Fmaj9

    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const oscGain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      osc.detune.setValueAtTime((idx - 2) * 3.8, this.ctx.currentTime);
      oscGain.gain.setValueAtTime(idx === 0 ? 0.28 : 0.13, this.ctx.currentTime);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.08 + idx * 0.025, this.ctx.currentTime);
      lfoGain.gain.setValueAtTime(0.04, this.ctx.currentTime);

      lfo.connect(lfoGain);
      lfoGain.connect(oscGain.gain);
      osc.connect(oscGain);
      oscGain.connect(this.stringsFilter);

      osc.start();
      lfo.start();
      this.nodes.push(osc, lfo, lfoGain, oscGain);
    });

    // 2. Subtle atmospheric shimmer noise bed
    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.02 * white) / 1.02;
      last = data[i];
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.035, this.ctx.currentTime);
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(640, this.ctx.currentTime);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noiseSrc.start();
    this.nodes.push(noiseSrc, noiseFilter, noiseGain);

    // 3. Gentle felt-piano arpeggio every ~2.6s
    const scaleNotes =
      this.track === 'celestial'
        ? [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 493.88]
        : [349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 392.0, 329.63];
    this.running = true;
    this.noteIdx = 0;
    this._playPianoNote(scaleNotes[0], 0.14);
    this.pianoTimer = setInterval(() => {
      if (!this.running) return;
      this.noteIdx = (this.noteIdx + 1) % scaleNotes.length;
      const n = scaleNotes[this.noteIdx];
      this._playPianoNote(n, 0.11 + (this.noteIdx % 3 === 0 ? 0.04 : 0));
    }, 2600);

    this.nodes.push(this.stringsFilter);
    return true;
  }

  stop() {
    if (!this.running || !this.ctx || !this.masterGain) return;
    if (this.pianoTimer) {
      clearInterval(this.pianoTimer);
      this.pianoTimer = null;
    }
    const ctx = this.ctx;
    const gain = this.masterGain;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.35);

    const oldNodes = this.nodes;
    this.nodes = [];
    this.running = false;
    this.ctx = null;
    this.masterGain = null;
    this.stringsFilter = null;

    setTimeout(() => {
      oldNodes.forEach((node) => {
        try {
          if (typeof node.stop === 'function') node.stop();
          node.disconnect();
        } catch {
          // already disconnected
        }
      });
      ctx.close().catch(() => {});
    }, 1250);
  }

  toggle(track = 'pad') {
    if (this.running) {
      this.stop();
      return false;
    }
    return this.start(track);
  }
}

export const ambientAudio = new AmbientAudioEngine();
