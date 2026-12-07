// Synthesized sound: every effect is built with WebAudio oscillators and filtered
// noise, so the game ships no audio files and makes no network request.
export function createAudio() {
  let context = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(gainValue, ctx.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(ctx.currentTime + when);
    oscillator.stop(ctx.currentTime + when + seconds + 0.05);
  }

  function noise(seconds, filterFrequency, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + when);
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
      if (muted && cheerNodes) {
        try { cheerNodes.stop(); } catch { /* already stopped */ }
        cheerNodes = null;
      }
    },
    isMuted() {
      return muted;
    },
    kick(power) {
      noise(0.09, 180, 0.5 + power * 0.3);
      tone(90 - power * 20, 0.12, 'sine', 0.5);
    },
    pass() {
      noise(0.06, 500, 0.25);
    },
    post() {
      tone(620, 0.18, 'triangle', 0.3);
      tone(930, 0.12, 'triangle', 0.15, 0.02);
    },
    tackle() {
      noise(0.08, 300, 0.3);
    },
    whistle(blasts) {
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.32, 'square', 0.08, i * 0.42);
        tone(2480, 0.32, 'square', 0.05, i * 0.42);
      }
    },
    cheer() {
      const ctx = ensure();
      if (!ctx || muted) return;
      const length = Math.floor(ctx.sampleRate * 1.6);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        const swell = Math.min(1, i / (ctx.sampleRate * 0.15));
        data[i] = (Math.random() * 2 - 1) * swell * (1 - i / length) * 0.5;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.value = 0.55;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      cheerNodes = source;
      tone(523, 0.5, 'sine', 0.06, 0.1);
      tone(659, 0.5, 'sine', 0.06, 0.18);
    },
    click() {
      tone(880, 0.06, 'sine', 0.12);
    },
  };
}
