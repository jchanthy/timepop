export type SoundTheme = 'marimba' | 'arcade' | 'bell';

const MUTE_KEY = 'timespop_muted_v1';
const VOLUME_KEY = 'timespop_volume_v1';
const THEME_KEY = 'timespop_sound_theme_v1';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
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
  if (typeof window === 'undefined') return 0.8;
  const raw = Number(window.localStorage.getItem(VOLUME_KEY));
  if (!Number.isFinite(raw) || raw < 0 || raw > 1) return 0.8;
  return raw;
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

  const ctx = getAudioContext();
  if (!ctx) return;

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

  // Keep Arcade warm and pleasant for children's ears, Marimba bouncy, Bell crystal-clear
  const themeScale = wave === 'square' ? 0.36 : theme === 'bell' ? 0.9 : 1;
  const peak = Math.max(0.002, (spec.gain ?? 0.16) * vol * themeScale);
  const attack = theme === 'marimba' ? 0.007 : 0.012;

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(peak, now + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration);

  // Sparkly harmonic overtone for joyful kid-friendly clarity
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
      peak * (spec.shimmer ? 0.35 : theme === 'bell' ? 0.28 : 0.16),
      now + 0.006
    );
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration * 0.65);
    overtone.connect(overtoneGain);
    overtoneGain.connect(ctx.destination);
    overtone.start(now);
    overtone.stop(now + spec.duration * 0.7 + 0.02);
  }

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + spec.duration + 0.03);
}

// Bright major pentatonic roots (C5 -> A5) so streak rewards climb joyfully
const STREAK_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export function playCardFlip() {
  scheduleNote({ freq: 380, slideTo: 580, duration: 0.075, gain: 0.1, type: 'sine' });
  scheduleNote({ freq: 620, duration: 0.06, delay: 0.03, gain: 0.07, type: 'triangle' });
}

// Joyful sparkly "Ding-Ding-Ding!" rising major triad — unmistakable & exciting for kids
export function playCorrectSound(streak = 1) {
  const root = STREAK_SCALE[Math.min(Math.max(0, streak - 1), STREAK_SCALE.length - 1)];
  scheduleNote({ freq: root, duration: 0.13, delay: 0, gain: 0.16, shimmer: true });
  scheduleNote({ freq: root * 1.25, duration: 0.15, delay: 0.065, gain: 0.17, shimmer: true });
  scheduleNote({ freq: root * 1.5, duration: 0.26, delay: 0.13, gain: 0.19, shimmer: true });
}

// Big celebratory rainbow arpeggio on 5-in-a-row streaks
export function playComboMilestone() {
  scheduleNote({ freq: 523.25, duration: 0.13, delay: 0, gain: 0.15, shimmer: true });
  scheduleNote({ freq: 659.25, duration: 0.13, delay: 0.065, gain: 0.16, shimmer: true });
  scheduleNote({ freq: 783.99, duration: 0.15, delay: 0.13, gain: 0.17, shimmer: true });
  scheduleNote({ freq: 1046.5, duration: 0.3, delay: 0.195, gain: 0.2, shimmer: true });
}

// Playful, unmistakable gentle cartoon "uh-oh / boing-bonk" descending two-tone (never scary)
export function playWrongSound() {
  scheduleNote({ freq: 330, slideTo: 255, duration: 0.14, delay: 0, gain: 0.16, type: 'triangle' });
  scheduleNote({ freq: 245, slideTo: 165, duration: 0.24, delay: 0.12, gain: 0.17, type: 'triangle' });
  scheduleNote({ freq: 165, slideTo: 140, duration: 0.18, delay: 0.12, gain: 0.08, type: 'sine' });
}

export function playHeartLost() {
  scheduleNote({ freq: 350, slideTo: 250, duration: 0.15, delay: 0, gain: 0.15, type: 'triangle' });
  scheduleNote({ freq: 240, slideTo: 150, duration: 0.26, delay: 0.13, gain: 0.16, type: 'triangle' });
}

export function playMemoryMatch(streak = 1) {
  const root = STREAK_SCALE[Math.min(Math.max(0, streak - 1), STREAK_SCALE.length - 1)];
  scheduleNote({ freq: root, duration: 0.12, delay: 0, gain: 0.15, shimmer: true });
  scheduleNote({ freq: root * 1.5, duration: 0.24, delay: 0.07, gain: 0.18, shimmer: true });
}

export function playMemoryMismatch() {
  scheduleNote({ freq: 290, slideTo: 235, duration: 0.11, delay: 0, gain: 0.12, type: 'triangle' });
  scheduleNote({ freq: 220, slideTo: 175, duration: 0.16, delay: 0.09, gain: 0.11, type: 'triangle' });
}

export function playCountdownTick(secondsLeft: number) {
  const freq = secondsLeft <= 2 ? 880 : 660;
  scheduleNote({ freq, duration: 0.065, delay: 0, gain: 0.09, type: 'sine' });
}

export function playGameStart() {
  scheduleNote({ freq: 440, duration: 0.1, delay: 0, gain: 0.13, shimmer: true });
  scheduleNote({ freq: 554.37, duration: 0.1, delay: 0.075, gain: 0.14, shimmer: true });
  scheduleNote({ freq: 659.25, duration: 0.2, delay: 0.15, gain: 0.16, shimmer: true });
}

export function playFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((freq, idx) => {
    scheduleNote({
      freq,
      duration: idx === notes.length - 1 ? 0.38 : 0.17,
      delay: idx * 0.075,
      gain: 0.16,
      shimmer: true,
    });
  });
}
