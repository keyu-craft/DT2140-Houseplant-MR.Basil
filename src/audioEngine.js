/**
 * Audio Engine for Houseplant Lab:
 * 1. Shared Non-Speech Sonification (identical across Spoken & Written conditions)
 *    generated procedurally via Web Audio API (zero external asset fragility).
 * 2. Mr. Basil Spoken Prompts (checks /audio/<promptId>.mp3 first for studio parity,
 *    seamlessly falls back to tuned Web Speech API speechSynthesis).
 */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.preferredVoice = null;
    this.currentAudio = null;
    this.currentBufferSource = null;
    this.bufferCache = new Map();
    this.speakSeq = 0;
    this.speaking = false;
    this.onSpeakingChange = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        // Prefer friendly natural English voice
        this.preferredVoice =
          voices.find((v) => /Samantha|Karen|Daniel|Google US English|Moira/i.test(v.name)) ||
          voices.find((v) => /^en[-_]/i.test(v.lang)) ||
          voices[0] ||
          null;
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    return this.ctx;
  }

  async unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Play a 1-sample silent buffer to permanently unlock Web Audio on iOS Safari
    if (ctx) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore
      }
    }
    this.unlocked = true;
    // Play a tiny gentle confirmation pluck
    this.playTone(523.25, 0.08, 'sine', 0.06);
  }

  setSpeaking(flag) {
    this.speaking = flag;
    if (this.onSpeakingChange) this.onSpeakingChange(flag);
  }

  stopSpeech() {
    this.speakSeq += 1;
    if (this.currentBufferSource) {
      try {
        this.currentBufferSource.onended = null;
        this.currentBufferSource.stop();
        this.currentBufferSource.disconnect();
      } catch {
        // ignore
      }
      this.currentBufferSource = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.setSpeaking(false);
  }

  async loadDecodedBuffer(promptId) {
    if (this.bufferCache.has(promptId)) {
      return this.bufferCache.get(promptId);
    }
    const ctx = this.ensureContext();
    if (!ctx) return null;

    for (const ext of ['m4a', 'mp3', 'wav']) {
      try {
        const url = `/audio/${promptId}.${ext}`;
        const res = await fetch(url);
        if (!res.ok) continue;
        const arrBuf = await res.arrayBuffer();
        const audioBuf = await new Promise((resolve, reject) => {
          const p = ctx.decodeAudioData(arrBuf.slice(0), resolve, reject);
          if (p && typeof p.then === 'function') p.then(resolve, reject);
        });
        this.bufferCache.set(promptId, audioBuf);
        return audioBuf;
      } catch {
        // Try next extension
      }
    }
    return null;
  }

  /**
   * Play Mr. Basil's spoken prompt.
   * Uses unlocked Web Audio API (AudioBufferSourceNode) so iOS Safari NEVER blocks
   * subsequent prompts triggered asynchronously over WebSocket!
   * Calls onStart() at true audio onset and onEnd() when finished.
   */
  async speakPrompt({ promptId, text, onStart, onEnd }) {
    this.stopSpeech();
    if (!text) return;
    const seq = this.speakSeq;

    // 1) Primary (iOS Safari safe!): Web Audio decode + AudioBufferSourceNode
    if (promptId) {
      try {
        const ctx = this.ensureContext();
        if (ctx) {
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {});
          }
          const audioBuf = await this.loadDecodedBuffer(promptId);
          if (seq !== this.speakSeq) return; // Superseded by a newer prompt
          if (audioBuf) {
            const src = ctx.createBufferSource();
            src.buffer = audioBuf;
            src.connect(ctx.destination);
            this.currentBufferSource = src;

            src.onended = () => {
              if (this.currentBufferSource === src) {
                this.currentBufferSource = null;
              }
              if (seq !== this.speakSeq) return;
              this.setSpeaking(false);
              if (onEnd) onEnd();
            };

            this.setSpeaking(true);
            src.start(0);
            if (onStart) onStart();
            return;
          }
        }
      } catch {
        // Fall through to HTMLAudioElement / SpeechSynthesis
      }
    }

    if (seq !== this.speakSeq) return;

    // 2) Fallback: HTMLAudioElement
    if (promptId) {
      for (const ext of ['m4a', 'mp3', 'wav']) {
        try {
          const url = `/audio/${promptId}.${ext}`;
          const head = await fetch(url, { method: 'HEAD' });
          if (seq !== this.speakSeq) return;
          if (head.ok) {
            const audio = new Audio(url);
            this.currentAudio = audio;
            audio.onplay = () => {
              this.setSpeaking(true);
              if (onStart) onStart();
            };
            audio.onended = () => {
              this.setSpeaking(false);
              this.currentAudio = null;
              if (onEnd) onEnd();
            };
            audio.onerror = () => {
              this.setSpeaking(false);
              this.speakWithSynthesis(text, onStart, onEnd);
            };
            await audio.play();
            return;
          }
        } catch {
          // Try next extension
        }
      }
    }

    if (seq !== this.speakSeq) return;

    // 3) Final fallback: tuned Web Speech API
    this.speakWithSynthesis(text, onStart, onEnd);
  }

  speakWithSynthesis(text, onStart, onEnd) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onStart) onStart();
      if (onEnd) setTimeout(onEnd, 2200);
      return;
    }

    const utter = new SpeechSynthesisUtterance(text);
    if (this.preferredVoice) utter.voice = this.preferredVoice;
    utter.lang = 'en-US';
    utter.rate = 0.96; // Warm, clear museum cadence
    utter.pitch = 1.08; // Friendly animated plant character

    let started = false;
    utter.onstart = () => {
      started = true;
      this.setSpeaking(true);
      if (onStart) onStart();
    };
    utter.onend = () => {
      this.setSpeaking(false);
      if (onEnd) onEnd();
    };
    utter.onerror = () => {
      this.setSpeaking(false);
      if (!started && onStart) onStart();
      if (onEnd) onEnd();
    };

    window.speechSynthesis.speak(utter);
  }

  // ---------------- Shared Non-Speech Sonification ----------------

  playTone(freq, duration = 0.25, type = 'sine', volume = 0.14, delay = 0, slideToFreq = null) {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSonification(kind) {
    switch (kind) {
      case 'water_success': {
        // Bubbling crystalline water-droplet arpeggio
        const drops = [
          [520, 780, 0.0],
          [640, 960, 0.11],
          [780, 1180, 0.22],
          [920, 1340, 0.34]
        ];
        drops.forEach(([f1, f2, d]) => this.playTone(f1, 0.16, 'sine', 0.12, d, f2));
        break;
      }
      case 'sun_success': {
        // Warm Mediterranean major-7th glowing chord
        const chord = [392.0, 493.88, 587.33, 739.99, 783.99];
        chord.forEach((f, idx) => this.playTone(f, 0.85, 'triangle', 0.075, idx * 0.06));
        break;
      }
      case 'fert_success': {
        // Earthy marimba / soil nourishment cascade
        const notes = [329.63, 392.0, 440.0, 523.25, 659.25];
        notes.forEach((f, idx) => this.playTone(f, 0.22, 'sine', 0.11, idx * 0.07));
        break;
      }
      case 'level_up': {
        // Joyful ascending botanical chime
        const scale = [523.25, 659.25, 783.99, 1046.5];
        scale.forEach((f, idx) => this.playTone(f, 0.42, 'triangle', 0.11, idx * 0.09));
        break;
      }
      case 'overnight_chime': {
        // Soft dreamy lullaby fifths
        this.playTone(440, 0.7, 'sine', 0.08, 0.0);
        this.playTone(329.63, 0.85, 'sine', 0.07, 0.28);
        this.playTone(587.33, 0.9, 'sine', 0.06, 0.6);
        break;
      }
      case 'wrong_gentle': {
        // Friendly, non-punitive low wooden double tap
        this.playTone(230, 0.14, 'triangle', 0.13, 0.0, 185);
        this.playTone(190, 0.18, 'triangle', 0.11, 0.16, 155);
        break;
      }
      default:
        break;
    }
  }
}
