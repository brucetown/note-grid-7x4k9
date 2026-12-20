/* 纯 Web Audio API 合成音效模块（零外部音频文件） */
(function (global) {
  'use strict';

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this._lastPlay = {};
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _canPlay(key, minGapMs) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
      const now = performance.now();
      const prev = this._lastPlay[key] || 0;
      if (now - prev < minGapMs) return false;
      this._lastPlay[key] = now;
      return true;
    }

    _tone({ type = 'triangle', freq = 220, endFreq = 110, dur = 0.08, vol = 0.08, delay = 0 }) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    swing() {
      if (!this._canPlay('swing', 120)) return;
      this._tone({ type: 'sawtooth', freq: 260, endFreq: 85, dur: 0.09, vol: 0.05 });
    }

    crossbow() {
      if (!this._canPlay('crossbow', 90)) return;
      this._tone({ type: 'square', freq: 620, endFreq: 210, dur: 0.05, vol: 0.032 });
    }

    hitBreak(isCrit = false) {
      if (!this._canPlay('break', 55)) return;
      this._tone({
        type: isCrit ? 'sawtooth' : 'triangle',
        freq: isCrit ? 420 : 190,
        endFreq: isCrit ? 120 : 65,
        dur: isCrit ? 0.11 : 0.065,
        vol: isCrit ? 0.065 : 0.042
      });
    }

    explosion() {
      if (!this._canPlay('explosion', 120)) return;
      this._tone({ type: 'sawtooth', freq: 140, endFreq: 38, dur: 0.22, vol: 0.09 });
      this._tone({ type: 'triangle', freq: 260, endFreq: 55, dur: 0.16, vol: 0.05 });
    }

    xp() {
      if (!this._canPlay('xp', 45)) return;
      this._tone({ type: 'sine', freq: 920, endFreq: 1320, dur: 0.06, vol: 0.04 });
    }

    recruit() {
      if (!this._canPlay('recruit', 150)) return;
      this._tone({ type: 'triangle', freq: 330, endFreq: 495, dur: 0.12, vol: 0.07 });
      this._tone({ type: 'sine', freq: 495, endFreq: 660, dur: 0.16, vol: 0.06, delay: 0.06 });
    }

    levelUp() {
      if (!this._canPlay('levelup', 250)) return;
      this._tone({ type: 'sine', freq: 523.25, endFreq: 523.25, dur: 0.26, vol: 0.08, delay: 0 });
      this._tone({ type: 'sine', freq: 659.25, endFreq: 659.25, dur: 0.28, vol: 0.08, delay: 0.07 });
      this._tone({ type: 'sine', freq: 783.99, endFreq: 783.99, dur: 0.34, vol: 0.09, delay: 0.14 });
      this._tone({ type: 'triangle', freq: 1046.5, endFreq: 1046.5, dur: 0.38, vol: 0.06, delay: 0.21 });
    }

    shockwave() {
      if (!this._canPlay('shock', 180)) return;
      this._tone({ type: 'sine', freq: 210, endFreq: 48, dur: 0.25, vol: 0.11 });
    }

    bossHorn() {
      if (!this._canPlay('horn', 500)) return;
      this._tone({ type: 'sawtooth', freq: 110, endFreq: 98, dur: 0.55, vol: 0.085 });
      this._tone({ type: 'triangle', freq: 165, endFreq: 147, dur: 0.55, vol: 0.06, delay: 0.05 });
    }

    swordCharge() {
      if (!this._canPlay('swordCharge', 220)) return;
      this._tone({ type: 'sine', freq: 440, endFreq: 980, dur: 0.26, vol: 0.06 });
      this._tone({ type: 'triangle', freq: 660, endFreq: 1320, dur: 0.22, vol: 0.04, delay: 0.06 });
    }

    playerHurt() {
      if (!this._canPlay('hurt', 160)) return;
      this._tone({ type: 'sawtooth', freq: 150, endFreq: 60, dur: 0.15, vol: 0.08 });
    }

    victory() {
      if (!this._canPlay('victory', 500)) return;
      [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this._tone({ type: 'triangle', freq: f, endFreq: f, dur: 0.35, vol: 0.08, delay: idx * 0.09 });
      });
    }
  }

  global.QIN_AUDIO = new SoundFX();
})(window);
