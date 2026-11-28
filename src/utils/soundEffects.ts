let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSoundEffect(
  type: 'success' | 'error' | 'flip' | 'celebrate' | 'click',
  enabled: boolean
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number, gainVal = 0.08, wave: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (type === 'success') {
      playTone(523.25, 0, 0.14, 0.07); // C5
      playTone(659.25, 0.09, 0.22, 0.08); // E5
    } else if (type === 'celebrate') {
      playTone(523.25, 0, 0.12, 0.07);
      playTone(659.25, 0.09, 0.12, 0.07);
      playTone(783.99, 0.18, 0.16, 0.08);
      playTone(1046.5, 0.28, 0.32, 0.09);
    } else if (type === 'error') {
      playTone(260, 0, 0.16, 0.06, 'triangle');
      playTone(210, 0.12, 0.2, 0.06, 'triangle');
    } else if (type === 'flip') {
      playTone(440, 0, 0.07, 0.04);
    } else {
      playTone(580, 0, 0.05, 0.03);
    }
  } catch {
    // Ignore audio context errors on restricted devices
  }
}

export function triggerConfetti(reducedMotion: boolean): void {
  if (reducedMotion) return;
  import('canvas-confetti')
    .then((mod) => {
      const confetti = mod.default;
      confetti({
        particleCount: 65,
        spread: 65,
        origin: { y: 0.65 },
        colors: ['#58CC02', '#1CB0F6', '#FFB020', '#A855F7', '#EC4899'],
      });
    })
    .catch(() => {});
}
