// Synthesized sound effects with WebAudio — no audio files. The context is
// created on the first user gesture so browsers allow it to start.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freqFrom, freqTo, seconds, type, volume) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  noise(seconds, filterFreq, volume) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
  }

  play(eventType) {
    if (!this.ctx) return;
    if (eventType === 'hit') {
      this.tone(190, 60, 0.12, 'sine', 0.7);
      this.noise(0.08, 900, 0.35);
    } else if (eventType === 'heavyHit') {
      this.tone(150, 40, 0.2, 'sine', 0.95);
      this.noise(0.14, 600, 0.5);
    } else if (eventType === 'block') {
      this.tone(320, 240, 0.06, 'square', 0.22);
    } else if (eventType === 'bolt') {
      this.tone(880, 240, 0.22, 'sawtooth', 0.3);
    } else if (eventType === 'ko') {
      this.tone(520, 55, 0.7, 'square', 0.5);
      this.noise(0.5, 400, 0.5);
    } else if (eventType === 'fight') {
      this.tone(440, 660, 0.12, 'square', 0.3);
    } else if (eventType === 'timeup') {
      this.tone(330, 330, 0.25, 'square', 0.3);
    } else if (eventType === 'ui') {
      this.tone(660, 660, 0.05, 'square', 0.18);
    }
  }
}
