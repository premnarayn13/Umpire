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
    else if (tokens.includes('lbw')) suggested = 'LBW';
    else if (tokens.includes('stumped')) suggested = 'STUMPED';
    else if (cleaned.includes('hit wicket')) suggested = 'HIT_WICKET';
    return { kind: 'WICKET', suggestedType: suggested, needsConfirm: true, label: `Wicket (${suggested.replaceAll('_', ' ')})` };
  }

  // Extras ALWAYS require confirmation
  if (tokens.includes('wide')) {
    const rest = tokens.filter((t) => t !== 'wide' && t !== 'ball' && t !== 'plus');
    const extraRuns = rest.length > 0 ? parseNum(rest, 0) : 0;
    return { kind: 'WIDE', extraRuns, needsConfirm: true, label: extraRuns === 0 ? 'Wide (1)' : `Wide + ${extraRuns} (${extraRuns + 1})` };
  }

  if (cleaned.includes('no ball') || cleaned.includes('noball')) {
    const rest = tokens.filter((t) => !['no', 'ball', 'noball', 'plus'].includes(t));
    const batRuns = rest.length > 0 ? parseNum(rest, 0) : 0;
    return { kind: 'NO_BALL', batRuns, needsConfirm: true, label: batRuns === 0 ? 'No-ball (1)' : `No-ball + ${batRuns} bat` };
  }

  if (cleaned.includes('leg bye') || cleaned.includes('legbye')) {
    const rest = tokens.filter((t) => !['leg', 'bye', 'legbye', 'byes'].includes(t));
    const runs = Math.max(1, parseNum(rest, 1));
    return { kind: 'LEG_BYE', runs, needsConfirm: true, label: `${runs} Leg Bye${runs === 1 ? '' : 's'}` };
  }

  if (tokens.includes('bye') || tokens.includes('byes')) {
    const rest = tokens.filter((t) => t !== 'bye' && t !== 'byes');
    const runs = Math.max(1, parseNum(rest, 1));
    return { kind: 'BYE', runs, needsConfirm: true, label: `${runs} Bye${runs === 1 ? '' : 's'}` };
  }

  // Simple run utterances
  if (cleaned.includes('dot') || cleaned.includes('no run') || tokens[0] === 'zero' || tokens[0] === '0') {
    return { kind: 'RUN', runs: 0, allRun: false, needsConfirm: false, label: '0 (Dot ball)' };
  }
  const matched = parseNum(tokens, -1);
  if (matched >= 0 && matched <= 6) {
    return {
      kind: 'RUN',
      runs: matched,
      allRun: false,
      needsConfirm: false,
      label: matched === 4 ? '4 (Boundary)' : matched === 6 ? '6 (Maximum)' : `${matched} run${matched === 1 ? '' : 's'}`,
    };
  }

  return { kind: 'UNKNOWN', raw: rawInput, needsConfirm: true, label: `Unrecognized: "${rawInput}"` };
}

