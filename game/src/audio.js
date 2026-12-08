// Sound, synthesized live with WebAudio: no audio files, no network. A
// kick is a low thump, a whistle is two piercing tones, a goal is a horn
// under a crowd roar made of filtered noise. Nothing plays until the
// player has pressed a key or clicked, so the browser allows it.
export function createAudio() {
  const audio = {
    context: null,
    master: null,
    muted: false,
    unlocked: false,
  };

  function ensureContext() {
    if (audio.context) return audio.context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.context = new Ctor();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.context.destination);
    return audio.context;
  }

  /** Call from any key or click handler: the browser only allows sound after a gesture. */
  function unlock() {
    const context = ensureContext();
    if (!context) return;
    if (context.state === 'suspended') context.resume();
    audio.unlocked = true;
  }

  function tone(freq, dur, type, volume, when) {
    if (!audio.unlocked || audio.muted) return;
    const context = ensureContext();
    if (!context) return;
    const start = context.currentTime + (when || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function noise(dur, volume, filterFreq, when) {
    if (!audio.unlocked || audio.muted) return;
    const context = ensureContext();
    if (!context) return;
    const start = context.currentTime + (when || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 800;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start(start);
    source.stop(start + dur + 0.05);
  }

  return {
    unlock,
    toggleMute() {
      audio.muted = !audio.muted;
      return audio.muted;
    },
    get muted() {
      return audio.muted;
    },
    /** A short low thump for a kick or a pass. */
    kick(power) {
      tone(140, 0.09, 'triangle', 0.35 * (power || 1));
      noise(0.06, 0.18, 300);
    },
    /** The referee's whistle: one blast, or three for full time. */
    whistle(blasts) {
      const count = blasts || 1;
      for (let i = 0; i < count; i += 1) {
        tone(2350, 0.28, 'square', 0.12, i * 0.34);
        tone(2480, 0.28, 'square', 0.08, i * 0.34);
      }
    },
    /** A goal: horn, then the crowd roaring for two seconds. */
    goalCheer() {
      tone(392, 0.7, 'sawtooth', 0.16);
      tone(523, 0.7, 'sawtooth', 0.12, 0.02);
      noise(2.2, 0.5, 700);
      noise(1.4, 0.3, 1400, 0.15);
    },
    /** A soft click for menus and kick-off. */
    click() {
      tone(660, 0.06, 'sine', 0.15);
    },
    /** A save: glove thud plus a short crowd "ooh". */
    save() {
      noise(0.25, 0.3, 500);
      tone(180, 0.15, 'triangle', 0.2);
    },
  };
}
