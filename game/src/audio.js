// Synthesised sound: no audio files, just the Web Audio API. The context is created
// on the first user gesture (browsers block sound before one), and every call before
// that is a no-op, so the screenshot scenes stay silent.

export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, duration, type, gainValue, when = 0) {
    const audio = ensure();
    if (audio === null) return;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const start = audio.currentTime + when;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  return {
    /** Call from a user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    /** A soft ping while the scanner sweeps. */
    scanTick() {
      tone(1180, 0.09, 'sine', 0.05);
    },
    /** The two-note chime of a finished survey. */
    discovery() {
      tone(660, 0.16, 'triangle', 0.09);
      tone(990, 0.28, 'triangle', 0.09, 0.12);
    },
    /** A salvage pod's blip. */
    pickup() {
      tone(520, 0.1, 'square', 0.04);
      tone(780, 0.14, 'square', 0.04, 0.08);
    },
    /** A low thud for an asteroid hit. */
    hit() {
      tone(140, 0.22, 'sawtooth', 0.1);
    },
    /** Docking clunk. */
    dock() {
      tone(330, 0.12, 'triangle', 0.07);
      tone(440, 0.18, 'triangle', 0.07, 0.1);
    },
    /** The mission-complete fanfare. */
    complete() {
      tone(523, 0.18, 'triangle', 0.09);
      tone(659, 0.18, 'triangle', 0.09, 0.16);
      tone(784, 0.34, 'triangle', 0.1, 0.32);
    },
  };
}
