export type SoundTheme = 'marimba' | 'arcade' | 'bell';

const MUTE_KEY = 'timespop_muted_v1';
const VOLUME_KEY = 'timespop_volume_v1';
const THEME_KEY = 'timespop_sound_theme_v1';

let audioCtx: AudioContext | null = null;
let masterOutput: GainNode | null = null;
let noiseBufferCache: AudioBuffer | null = null;

function getAudioEngine(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
      // Master output bus with soft dynamics limiter so sounds are loud & punchy on phones without clipping
      const master = audioCtx.createGain();
      master.gain.setValueAtTime(1.85, audioCtx.currentTime);

      const limiter = audioCtx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-6, audioCtx.currentTime);
      limiter.knee.setValueAtTime(12, audioCtx.currentTime);
      limiter.ratio.setValueAtTime(8, audioCtx.currentTime);
      limiter.attack.setValueAtTime(0.003, audioCtx.currentTime);
      limiter.release.setValueAtTime(0.12, audioCtx.currentTime);

      master.connect(limiter);
      limiter.connect(audioCtx.destination);
      masterOutput = master;
    }
  }
  if (!audioCtx || !masterOutput) return null;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return { ctx: audioCtx, out: masterOutput };
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 0.45);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(MUTE_KEY) === 'true';
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
}

export function getSoundVolume(): number {
  if (typeof window === 'undefined') return 0.95;
  const raw = window.localStorage.getItem(VOLUME_KEY);
  if (raw === null) return 0.95;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) return 0.95;
  return parsed;
}

export function setSoundVolume(volume: number): void {
  if (typeof window === 'undefined') return;
  const clamped = Math.max(0, Math.min(1, Number(volume)));
  window.localStorage.setItem(VOLUME_KEY, String(clamped));
}

export function getSoundTheme(): SoundTheme {
  if (typeof window === 'undefined') return 'marimba';
  const raw = window.localStorage.getItem(THEME_KEY);
  if (raw === 'arcade' || raw === 'bell' || raw === 'marimba') return raw;
  return 'marimba';
}

export function setSoundTheme(theme: SoundTheme): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(THEME_KEY, theme);
}

interface NoteSpec {
  freq: number;
  duration: number;
  delay?: number;
  gain?: number;
  type?: OscillatorType;
  slideTo?: number;
  shimmer?: boolean;
}

function getThemeWave(theme: SoundTheme, fallback: OscillatorType = 'triangle'): OscillatorType {
  if (theme === 'arcade') return 'square';
  if (theme === 'bell') return 'sine';
  return fallback;
}

function scheduleNote(spec: NoteSpec) {
  if (isSoundMuted()) return;
  const vol = getSoundVolume();
  if (vol <= 0.001) return;

  const engine = getAudioEngine();
  if (!engine) return;
  const { ctx, out } = engine;

  const theme = getSoundTheme();
  const now = ctx.currentTime + (spec.delay ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  const wave = spec.type ?? getThemeWave(theme, 'triangle');
  osc.type = wave;
  osc.frequency.setValueAtTime(spec.freq, now);
  if (spec.slideTo) {
    osc.frequency.exponentialRampToValueAtTime(spec.slideTo, now + spec.duration);
  }

  // Loud, warm, crystal-clear kid-friendly levels across all 3 sound themes
  const themeScale = wave === 'square' ? 0.52 : theme === 'bell' ? 1.05 : 1.15;
  const peak = Math.max(0.003, (spec.gain ?? 0.34) * vol * themeScale);
  const attack = theme === 'marimba' ? 0.006 : 0.01;

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(peak, now + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration);

  // Sparkly harmonic overtone so melodies ring brightly on phone speakers
  if (theme !== 'arcade' || spec.shimmer) {
    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtone.type = 'sine';
    const mult = spec.shimmer ? 2.0 : theme === 'bell' ? 2.0 : 3.0;
    overtone.frequency.setValueAtTime(spec.freq * mult, now);
    if (spec.slideTo) {
      overtone.frequency.exponentialRampToValueAtTime(spec.slideTo * mult, now + spec.duration);
    }
    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(
      peak * (spec.shimmer ? 0.42 : theme === 'bell' ? 0.34 : 0.22),
      now + 0.005
    );
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration * 0.7);
    overtone.connect(overtoneGain);
    overtoneGain.connect(out);
    overtone.start(now);
    overtone.stop(now + spec.duration * 0.75 + 0.02);
  }

  osc.connect(gainNode);
  gainNode.connect(out);

  osc.start(now);
  osc.stop(now + spec.duration + 0.03);
}

/**
 * Playful firework pop + crispy star sparkle crackle for kids!
 */
export function playFireworkSound(big = false, delayOffset = 0) {
  if (isSoundMuted()) return;
  const vol = getSoundVolume();
  if (vol <= 0.001) return;

  const engine = getAudioEngine();
  if (!engine) return;
  const { ctx, out } = engine;

  const start = ctx.currentTime + delayOffset;

  // 1. Soft cheerful rocket "pop!" thump
  const popOsc = ctx.createOscillator();
  const popGain = ctx.createGain();
  popOsc.type = 'sine';
  popOsc.frequency.setValueAtTime(big ? 420 : 360, start);
  popOsc.frequency.exponentialRampToValueAtTime(95, start + 0.11);
  popGain.gain.setValueAtTime(0.0001, start);
  popGain.gain.linearRampToValueAtTime((big ? 0.42 : 0.3) * vol, start + 0.005);
  popGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
  popOsc.connect(popGain);
  popGain.connect(out);
  popOsc.start(start);
  popOsc.stop(start + 0.14);

  // 2. Crisp festive firework sparkle burst (band-passed noise shimmer)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(big ? 3400 : 2900, start);
  filter.Q.setValueAtTime(1.4, start);

  const noiseGain = ctx.createGain();
  const crackleDur = big ? 0.36 : 0.24;
  noiseGain.gain.setValueAtTime(0.0001, start + 0.01);
  noiseGain.gain.linearRampToValueAtTime((big ? 0.28 : 0.18) * vol, start + 0.025);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + crackleDur);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(out);
  noise.start(start + 0.01);
  noise.stop(start + crackleDur + 0.03);

  // 3. Twinkling high fairy-star chimes
  const sparkles = big ? [1318.5, 1567.98, 2093.0, 2637.0] : [1318.5, 1760.0, 2093.0];
  sparkles.forEach((freq, idx) => {
    scheduleNote({
      freq,
      duration: 0.14,
      delay: delayOffset + 0.05 + idx * 0.045,
      gain: big ? 0.22 : 0.16,
      type: 'sine',
      shimmer: true,
    });
  });
}

// Bright major pentatonic roots (C5 -> C6) so streak rewards climb joyfully
const STREAK_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export function playCardFlip() {
  // Bouncy bubble "bloop-pop!" tap sound kids love
  scheduleNote({ freq: 390, slideTo: 690, duration: 0.08, gain: 0.26, type: 'sine' });
  scheduleNote({ freq: 720, duration: 0.065, delay: 0.025, gain: 0.18, type: 'triangle' });
}

// Loud, joyful sparkly "Ding-Ding-DING!" + firework pop — super rewarding for kids!
export function playCorrectSound(streak = 1) {
  const root = STREAK_SCALE[Math.min(Math.max(0, streak - 1), STREAK_SCALE.length - 1)];
  scheduleNote({ freq: root, duration: 0.15, delay: 0, gain: 0.34, shimmer: true });
  scheduleNote({ freq: root * 1.25, duration: 0.17, delay: 0.06, gain: 0.36, shimmer: true });
  scheduleNote({ freq: root * 1.5, duration: 0.28, delay: 0.12, gain: 0.4, shimmer: true });
  // Celebrate every correct answer with a cheerful firework sparkle!
  playFireworkSound(streak >= 4, 0.11);
}

// Big celebratory rainbow arpeggio + double firework burst on streaks!
export function playComboMilestone() {
  scheduleNote({ freq: 523.25, duration: 0.14, delay: 0, gain: 0.34, shimmer: true });
  scheduleNote({ freq: 659.25, duration: 0.14, delay: 0.06, gain: 0.36, shimmer: true });
  scheduleNote({ freq: 783.99, duration: 0.16, delay: 0.12, gain: 0.38, shimmer: true });
  scheduleNote({ freq: 1046.5, duration: 0.34, delay: 0.18, gain: 0.44, shimmer: true });
  scheduleNote({ freq: 1318.5, duration: 0.32, delay: 0.24, gain: 0.32, type: 'sine', shimmer: true });
  playFireworkSound(true, 0.14);
  playFireworkSound(true, 0.32);
}

// Loud, playful cartoon "boing-bonk!" (funny & unmistakable, never harsh or scary)
export function playWrongSound() {
  scheduleNote({ freq: 340, slideTo: 240, duration: 0.15, delay: 0, gain: 0.36, type: 'triangle' });
  scheduleNote({ freq: 245, slideTo: 155, duration: 0.26, delay: 0.12, gain: 0.38, type: 'triangle' });
  scheduleNote({ freq: 175, slideTo: 135, duration: 0.22, delay: 0.13, gain: 0.22, type: 'sine' });
}

export function playHeartLost() {
  scheduleNote({ freq: 370, slideTo: 250, duration: 0.15, delay: 0, gain: 0.36, type: 'triangle' });
  scheduleNote({ freq: 250, slideTo: 145, duration: 0.28, delay: 0.13, gain: 0.38, type: 'triangle' });
}

export function playMemoryMatch(streak = 1) {
  const root = STREAK_SCALE[Math.min(Math.max(0, streak - 1), STREAK_SCALE.length - 1)];
  scheduleNote({ freq: root, duration: 0.14, delay: 0, gain: 0.34, shimmer: true });
  scheduleNote({ freq: root * 1.25, duration: 0.15, delay: 0.055, gain: 0.35, shimmer: true });
  scheduleNote({ freq: root * 1.5, duration: 0.26, delay: 0.11, gain: 0.4, shimmer: true });
  playFireworkSound(streak >= 3, 0.1);
}

export function playMemoryMismatch() {
  scheduleNote({ freq: 300, slideTo: 225, duration: 0.12, delay: 0, gain: 0.28, type: 'triangle' });
  scheduleNote({ freq: 225, slideTo: 165, duration: 0.18, delay: 0.09, gain: 0.26, type: 'triangle' });
}

export function playCountdownTick(secondsLeft: number) {
  const freq = secondsLeft <= 2 ? 960 : 700;
  scheduleNote({ freq, duration: 0.075, delay: 0, gain: 0.24, type: 'sine' });
}

export function playGameStart() {
  scheduleNote({ freq: 440, duration: 0.11, delay: 0, gain: 0.3, shimmer: true });
  scheduleNote({ freq: 554.37, duration: 0.11, delay: 0.07, gain: 0.32, shimmer: true });
  scheduleNote({ freq: 659.25, duration: 0.14, delay: 0.14, gain: 0.34, shimmer: true });
  scheduleNote({ freq: 880.0, duration: 0.24, delay: 0.21, gain: 0.38, shimmer: true });
}

export function playFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((freq, idx) => {
    scheduleNote({
      freq,
      duration: idx === notes.length - 1 ? 0.44 : 0.18,
      delay: idx * 0.075,
      gain: 0.36,
      shimmer: true,
    });
  });
  playFireworkSound(true, 0.16);
  playFireworkSound(true, 0.42);
}
