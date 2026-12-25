/**
 * Isolated Rain Interruption & DLS Target Revision Module.
 * Never embeds naive run-rate math inside the core scoring engine.
 */

export interface RainRevisionInput {
  mode: 'MANUAL_OVERRIDE' | 'STANDARD_RESOURCE_ESTIMATE';
  team1Runs: number;
  team1ScheduledOvers: number;
  team2RevisedOvers: number;
  team2WicketsLostAtStoppage?: number;
  manualRevisedTarget?: number;
}

export interface RainRevisionResult {
  method: 'MANUAL_OVERRIDE' | 'STANDARD_RESOURCE_ESTIMATE';
  revisedOvers: number;
  revisedTarget: number;
  parScore: number;
  resourceTeam1Pct: number;
  resourceTeam2Pct: number;
  disclaimer: string;
}

/**
 * Compact Standard Edition reference resource grid (oversRemaining -> 0, 2, 5, 8 wickets lost).
 * Interpolation gives transparent, reproducible par estimates clearly labeled as Standard Reference.
 */
const RESOURCE_GRID: Array<{ ov: number; pct: [number, number, number, number] }> = [
  { ov: 0,  pct: [0.0,  0.0,  0.0,  0.0] },
  { ov: 2,  pct: [9.3,  8.5,  6.7,  3.5] },
  { ov: 5,  pct: [21.3, 19.2, 14.3, 6.9] },
  { ov: 10, pct: [37.9, 33.4, 24.1, 10.6] },
  { ov: 15, pct: [50.9, 44.3, 31.2, 13.0] },
  { ov: 20, pct: [61.2, 52.8, 36.7, 14.6] },
  { ov: 30, pct: [76.5, 65.3, 44.5, 16.5] },
  { ov: 40, pct: [89.3, 75.5, 50.6, 17.6] },
  { ov: 50, pct: [100.0, 83.8, 55.2, 18.4] },
];

export function lookupResourcePct(oversRemaining: number, wicketsLost: number): number {
  const ov = Math.max(0, Math.min(50, oversRemaining));
  const wCol = wicketsLost <= 1 ? 0 : wicketsLost <= 3 ? 1 : wicketsLost <= 6 ? 2 : 3;

