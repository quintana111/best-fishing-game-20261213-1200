// All sound is synthesised with WebAudio: no audio files, no network. Short blips for
// the interface, a splash and a bite alarm, reel clicks while the line is under tension,
// a little fanfare for a catch, and a quiet ambient bed of water and birds that follows
// the weather. Sound starts only after the first gesture, as browsers require.

export function createAudio() {
  let context = null;
  let master = null;
  let ambient = null;
  let muted = false;
  let lastReelTick = 0;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      startAmbient();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!context || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, lowFreq) {
    if (!context || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  /** A slow loop of lapping water (filtered noise) with an occasional bird chirp. */
  function startAmbient() {
    const gain = context.createGain();
    gain.gain.value = 0.05;
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
      data[i] = last * 3;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
    ambient = { gain, filter };
  }

  return {
    ensure,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    /** Rain makes the water bed louder and lower; clear weather lets it breathe. */
    setWeather(weather) {
      if (!ambient) return;
      ambient.gain.gain.value = weather === 'rain' ? 0.11 : 0.05;
      ambient.filter.frequency.value = weather === 'rain' ? 900 : 420;
    },
    click() {
      tone(660, 0.06, 'sine', 0.12);
    },
    plip() {
      tone(520, 0.12, 'sine', 0.2, 240);
      noise(0.08, 0.1, 1200);
    },
    splash() {
      noise(0.35, 0.3, 900);
      tone(220, 0.18, 'sine', 0.12, 90);
    },
    bite() {
      tone(880, 0.1, 'square', 0.14);
      setTimeout(() => tone(880, 0.1, 'square', 0.14), 110);
      setTimeout(() => tone(1174, 0.16, 'square', 0.14), 220);
    },
    reelTick(now) {
      if (now - lastReelTick < 90) return;
      lastReelTick = now;
      tone(300 + Math.random() * 120, 0.03, 'square', 0.05);
    },
    snap() {
      noise(0.12, 0.35, 2400);
      tone(180, 0.25, 'sawtooth', 0.18, 60);
    },
    escape() {
      tone(392, 0.2, 'sine', 0.14, 196);
    },
    coin() {
      tone(988, 0.09, 'sine', 0.16);
      setTimeout(() => tone(1319, 0.18, 'sine', 0.16), 90);
    },
    catchFanfare(rare) {
      const notes = rare ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
      notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.22, 'triangle', 0.2), i * 110));
    },
    buy() {
      tone(784, 0.1, 'triangle', 0.16);
      setTimeout(() => tone(1047, 0.16, 'triangle', 0.16), 100);
    },
  };
}
