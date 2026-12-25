import { DismissalType } from './scoringEngine';

export type ParsedVoiceAction =
  | { kind: 'RUN'; runs: number; allRun: boolean; needsConfirm: boolean; label: string }
  | { kind: 'WIDE'; extraRuns: number; needsConfirm: true; label: string }
  | { kind: 'NO_BALL'; batRuns: number; needsConfirm: true; label: string }
  | { kind: 'BYE'; runs: number; needsConfirm: true; label: string }
  | { kind: 'LEG_BYE'; runs: number; needsConfirm: true; label: string }
  | { kind: 'WICKET'; suggestedType: DismissalType; needsConfirm: true; label: string }
  | { kind: 'UNDO'; needsConfirm: true; label: string }
  | { kind: 'UNKNOWN'; raw: string; needsConfirm: true; label: string };

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, dot: 0, no: 0,
  one: 1, single: 1, won: 1,
  two: 2, double: 2, too: 2,
  three: 3, triple: 3,
  four: 4, for: 4, boundary: 4,
  five: 5,
  six: 6, sixer: 6, maximum: 6,
};

function parseNum(tokens: string[], fallback: number): number {
  for (const t of tokens) {
    if (/^\d+$/.test(t)) return Math.min(7, Number(t));
    if (t in NUMBER_WORDS) return NUMBER_WORDS[t];
  }
  return fallback;
}

/**
 * Pure deterministic voice grammar parser for cricket scoring.
 * Mandatory safety policy: Wickets, extras, undo, and ambiguous phrases ALWAYS require manual confirmation.
 */
export function parseVoiceCommand(rawInput: string): ParsedVoiceAction {
  const cleaned = rawInput.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return { kind: 'UNKNOWN', raw: rawInput, needsConfirm: true, label: 'Empty command' };
  const tokens = cleaned.split(' ');

  if (cleaned.includes('undo')) {
    return { kind: 'UNDO', needsConfirm: true, label: 'Undo last delivery' };
  }

  // Wickets ALWAYS require confirmation
  if (tokens.includes('wicket') || tokens.includes('out') || tokens.includes('bowled') || tokens.includes('caught') || tokens.includes('lbw') || tokens.includes('stumped')) {
    let suggested: DismissalType = 'CAUGHT';
    if (cleaned.includes('run out') || cleaned.includes('runout')) suggested = 'RUN_OUT';
    else if (tokens.includes('bowled')) suggested = 'BOWLED';
