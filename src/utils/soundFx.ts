// Synthesized Web Audio API sound effects (zero external assets required)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainValue = 0.12,
  delaySec = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export function playCorrectSound(muted: boolean, streak = 1) {
  if (muted) return;
  const base = streak >= 4 ? 587.33 : 523.25; // D5 or C5
  playTone(base, 0.12, 'triangle', 0.14, 0);
  playTone(base * 1.25, 0.14, 'triangle', 0.14, 0.08);
  playTone(base * 1.5, 0.22, 'triangle', 0.14, 0.16);
}

export function playWrongSound(muted: boolean) {
  if (muted) return;
  playTone(220, 0.16, 'sawtooth', 0.08, 0);
  playTone(175, 0.22, 'sawtooth', 0.08, 0.12);
}

export function playTickSound(muted: boolean) {
  if (muted) return;
  playTone(880, 0.05, 'sine', 0.05, 0);
}

export function playLifelineSound(muted: boolean) {
  if (muted) return;
  playTone(440, 0.08, 'sine', 0.1, 0);
  playTone(659.25, 0.14, 'sine', 0.1, 0.07);
}

export function playVictorySound(muted: boolean) {
  if (muted) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.18, 'triangle', 0.14, idx * 0.09);
  });
}

export function playBossHitSound(muted: boolean) {
  if (muted) return;
  playTone(330, 0.09, 'square', 0.09, 0);
  playTone(660, 0.14, 'triangle', 0.12, 0.06);
}
