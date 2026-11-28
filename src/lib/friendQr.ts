import { FriendProfile, StudentProfile } from '../types';
import { getISOWeekKey } from './mathData';

const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FRIEND_CODE_REGEX = /^[A-Z2-9]{6}$/;

/**
 * Generates a 6-character kid-friendly friend code (uppercase, no confusing 0/O/1/I).
 * If a seed (such as profileId) is provided, produces a deterministic code for existing profiles.
 */
export function generateFriendCode(seed?: string): string {
  if (seed && seed.length > 0) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    let out = '';
    let value = hash >>> 0;
    for (let i = 0; i < 6; i++) {
      value = Math.imul(value ^ (value >>> 13), 1597334677) >>> 0;
      out += FRIEND_CODE_ALPHABET[value % FRIEND_CODE_ALPHABET.length];
    }
    return out;
  }

  let out = '';
  for (let i = 0; i < 6; i++) {
    out += FRIEND_CODE_ALPHABET[Math.floor(Math.random() * FRIEND_CODE_ALPHABET.length)];
  }
  return out;
}

export function sanitizeFriendCode(raw: string | undefined, fallbackSeed?: string): string {
  if (raw) {
    const cleaned = raw
      .toUpperCase()
      .replace(/0/g, 'O')
      .replace(/1/g, 'I')
      .replace(/[^A-Z2-9]/g, '')
      .slice(0, 6);
    if (FRIEND_CODE_REGEX.test(cleaned)) {
      return cleaned;
    }
  }
  return generateFriendCode(fallbackSeed);
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

interface CompactFriendPayload {
  v: 1;
  id: string;
  c: string;
  n: string;
  a: string;
  wp: number;
  tp: number;
  m: number;
  s: number;
  w: string;
}

/**
 * Builds a compact, zero-PII QR payload URL so scanning works both inside TimesPop's
 * camera scanner and with the phone's native camera app.
 */
export function encodeFriendQrPayload(profile: StudentProfile): string {
  const friendCode = sanitizeFriendCode(profile.friendCode, profile.profileId);
  const compact: CompactFriendPayload = {
    v: 1,
    id: profile.profileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    c: friendCode,
    n: profile.displayName.trim().slice(0, 24) || 'Player',
    a: profile.avatarId.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32) || 'fox',
    wp: Math.max(0, Math.min(1000000, Math.round(profile.weeklyPoints || 0))),
    tp: Math.max(0, Math.min(10000000, Math.round(profile.totalPoints || 0))),
    m: Math.max(0, Math.min(72, Math.round(profile.masteredCount || 0))),
    s: Math.max(0, Math.min(10000, Math.round(profile.bestStreak || 0))),
    w: profile.currentWeekKey || getISOWeekKey(),
  };

  const token = toBase64Url(JSON.stringify(compact));
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://timespop.app';
  return `${origin}/?tp_friend=${token}`;
}

function clampSafe(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Parses and strictly validates a scanned QR code string (URL, token, or JSON)
 * into a sanitized FriendProfile object.
 */
export function parseFriendQrPayload(raw: string): FriendProfile | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  let token: string | null = null;

  // 1. Check full URL with ?tp_friend=...
  try {
    const parsedUrl = new URL(trimmed);
    const param = parsedUrl.searchParams.get('tp_friend');
    if (param) token = param;
  } catch {
    // Not a full URL; check query fragment or raw token
  }

  if (!token) {
    const match = trimmed.match(/tp_friend=([A-Za-z0-9_-]+)/);
    if (match?.[1]) {
      token = match[1];
    } else if (/^[A-Za-z0-9_-]{20,}$/.test(trimmed)) {
      token = trimmed;
    }
  }

  if (!token) return null;

  const jsonStr = fromBase64Url(token);
  if (!jsonStr) return null;

  try {
    const obj = JSON.parse(jsonStr) as Partial<CompactFriendPayload>;
    if (!obj || obj.v !== 1 || typeof obj.id !== 'string' || typeof obj.n !== 'string') {
      return null;
    }

    const profileId = obj.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const displayName = obj.n.trim().replace(/\s+/g, ' ').slice(0, 24);
    if (!profileId || !displayName) return null;

    const avatarId =
      typeof obj.a === 'string'
        ? obj.a.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32) || 'fox'
        : 'fox';
    const friendCode = sanitizeFriendCode(typeof obj.c === 'string' ? obj.c : undefined, profileId);
    const weekKey =
      typeof obj.w === 'string' && /^[0-9]{4}-W[0-9]{2}$/.test(obj.w)
        ? obj.w
        : getISOWeekKey();

    return {
      profileId,
      friendCode,
      displayName,
      avatarId,
      weeklyPoints: clampSafe(obj.wp, 0, 1000000),
      totalPoints: clampSafe(obj.tp, 0, 10000000),
      masteredCount: clampSafe(obj.m, 0, 72),
      bestStreak: clampSafe(obj.s, 0, 10000),
      weekKey,
      addedAtMs: Date.now(),
    };
  } catch {
    return null;
  }
}

/**
 * Extracts a clean 6-character Friend Code if the user typed or scanned a plain code.
 */
export function extractPlainFriendCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (FRIEND_CODE_REGEX.test(cleaned)) {
    return cleaned;
  }
  return null;
}
