/** Club colours, made readable on a dark page.
 *
 *  The analysis page identifies the two sides by their own colours, so a bar
 *  that leans left in Hamburg blue needs no legend. Raw club colours are often
 *  too dark to see (Udinese is #19161d) or too close to each other (Hamburg
 *  and Schalke are both blue), so they pass through two steps: the kit clash
 *  rule the pitch already uses, then a lift into a band of lightness that
 *  reads against near-black. */

import type { Team } from '@/lib/types';
import { kitsFor } from '@/lib/pitch';

const HOME_FALLBACK = '#5B8DEF';
const AWAY_FALLBACK = '#D6DAD8';

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** A club colour lifted into the readable band. Greys stay grey, but light. */
export function displayTone(hex: string | undefined, fallback: string): string {
  const rgb = hex ? hexToRgb(hex) : null;
  if (!rgb) return fallback;
  const [h, s, l] = rgbToHsl(rgb);
  if (s < 0.12) return hslToHex(h, s, Math.max(0.74, Math.min(0.86, l)));
  // Blues and violets read darker than their lightness says, so they get a
  // higher floor than reds and yellows do.
  const floor = h >= 200 && h <= 290 ? 0.64 : 0.56;
  // Neon green means "the model's call" on this page. A club in green is
  // moved towards emerald and softened so the two never read as one.
  if (h >= 80 && h <= 150) {
    return hslToHex(158, Math.min(0.55, Math.max(0.4, s)), Math.max(0.5, Math.min(0.62, l)));
  }
  return hslToHex(h, Math.max(0.55, Math.min(0.9, s)), Math.max(floor, Math.min(0.72, l)));
}

/** Relative luminance, 0..1. */
export function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.5;
  const c = (v: number) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(rgb[0]) + 0.7152 * c(rgb[1]) + 0.0722 * c(rgb[2]);
}

/** Text colour for a label sitting on a solid fill of this tone. */
export function inkOn(hex: string): string {
  return luminance(hex) > 0.36 ? '#06100a' : '#ffffff';
}

/** The draw, everywhere on the page: neutral, and hatched, so it can never be
 *  mistaken for a side that happens to play in white. */
export function drawFill(strength: number): string {
  const a = Math.max(0.05, Math.min(0.9, strength));
  return `repeating-linear-gradient(135deg, rgba(255,255,255,${a.toFixed(3)}) 0 5px, rgba(255,255,255,${(a * 0.55).toFixed(3)}) 5px 10px)`;
}

function distance(a: string, b: string): number {
  const x = hexToRgb(a)!;
  const y = hexToRgb(b)!;
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

export interface Tones {
  home: string;
  away: string;
}

export function teamTones(home: Team, away: Team): Tones {
  const kits = kitsFor(home, away);
  const h = displayTone(kits.home.fill, HOME_FALLBACK);
  let a = displayTone(kits.away.fill, AWAY_FALLBACK);
  if (distance(h, a) < 95) {
    a = distance(h, AWAY_FALLBACK) >= 95 ? AWAY_FALLBACK : HOME_FALLBACK;
  }
  return { home: h, away: a };
}

/** `#rrggbb` at an alpha, for glows and fills. */
export function alpha(hex: string, value: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${value})`;
}
