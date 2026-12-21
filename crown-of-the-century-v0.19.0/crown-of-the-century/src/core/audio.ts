// Subtle Web Audio API synthesizer for tactile strategy feedback
let audioCtx: AudioContext | null = null;
let soundEnabled = true;

function getCtx(): AudioContext | null {
  if (!soundEnabled) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

function tone(freq: number, dur: number, type: OscillatorType = 'triangle', gainVal = 0.06, delay = 0): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.01);
}

export const sfx = {
  click: () => tone(520, 0.045, 'sine', 0.04),
  move: () => {
    tone(190, 0.06, 'triangle', 0.05);
    tone(150, 0.07, 'triangle', 0.04, 0.05);
  },
  attack: () => {
    tone(110, 0.16, 'sawtooth', 0.08);
    tone(72, 0.22, 'square', 0.06, 0.04);
  },
  build: () => {
    tone(330, 0.07, 'triangle', 0.05);
    tone(440, 0.11, 'triangle', 0.05, 0.06);
  },
  coin: () => {
    tone(880, 0.06, 'sine', 0.045);
    tone(1174, 0.09, 'sine', 0.045, 0.05);
  },
  tech: () => {
    tone(392, 0.11, 'triangle', 0.055);
    tone(494, 0.11, 'triangle', 0.055, 0.08);
    tone(587, 0.18, 'triangle', 0.06, 0.16);
  },
  diplomacy: () => {
    tone(330, 0.12, 'sine', 0.05);
    tone(494, 0.16, 'sine', 0.05, 0.07);
  },
  turn: () => {
    tone(262, 0.1, 'triangle', 0.05);
    tone(330, 0.1, 'triangle', 0.05, 0.07);
    tone(392, 0.18, 'triangle', 0.055, 0.14);
  },
  capture: () => {
    tone(220, 0.12, 'triangle', 0.07);
    tone(330, 0.12, 'triangle', 0.07, 0.08);
    tone(440, 0.24, 'triangle', 0.08, 0.16);
  },
};
