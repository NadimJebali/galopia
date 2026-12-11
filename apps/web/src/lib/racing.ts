import type { Runner } from '@/lib/api/client';

/**
 * The colours silks are made from, by name: the race card names them for screen readers, so
 * organisers choose from this list rather than any colour.
 */
export const SILK_COLOURS = {
  red: '#B8302A',
  maroon: '#6B1F2A',
  pink: '#D96C9A',
  orange: '#D9782D',
  gold: '#E2A72E',
  yellow: '#F2D04B',
  green: '#2D6B3B',
  lightBlue: '#6FA8DC',
  royalBlue: '#1D5F8C',
  purple: '#6B3F8F',
  grey: '#8A8D91',
  black: '#0D0E18',
  white: '#FFFFFF',
  cream: '#F0E6D3',
} as const;
export type SilkColour = keyof typeof SILK_COLOURS;

/** A colour's name, if it is one of the list. */
export const silkColourName = (hex: string | null) =>
  (Object.entries(SILK_COLOURS).find(([, v]) => v.toLowerCase() === hex?.toLowerCase())?.[0] ??
    null) as SilkColour | null;

/** 134.6 seconds as "2:14.6": minutes, then seconds with the hundredths that aren't zero. */
export function formatRaceTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const secs = seconds - m * 60;
  const s = secs.toFixed(2).replace(/\.?0+$/, '');
  return `${m}:${secs < 10 ? '0' : ''}${s}`;
}

/** "2:14.6" or "134.6" as seconds; null if it is neither. */
export function parseRaceTime(text: string) {
  const match = /^(?:(\d+):)?(\d+(?:[.,]\d{1,2})?)$/.exec(text.trim());
  if (!match) return null;
  const seconds = Number(match[1] ?? 0) * 60 + Number(match[2]!.replace(',', '.'));
  return seconds > 0 ? seconds : null;
}

/** 1.5 as "1½": whole lengths and the quarter. */
export function formatLengths(lengths: number) {
  const whole = Math.floor(lengths);
  const part = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }[lengths - whole] ?? '';
  return whole ? `${whole}${part}` : part;
}

export type RaceResult = NonNullable<Runner['result']>;
