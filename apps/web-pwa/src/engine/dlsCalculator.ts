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

  for (let i = 1; i < RESOURCE_GRID.length; i++) {
    const lo = RESOURCE_GRID[i - 1];
    const hi = RESOURCE_GRID[i];
    if (ov <= hi.ov) {
      const t = (ov - lo.ov) / Math.max(0.001, hi.ov - lo.ov);
      return Number((lo.pct[wCol] + t * (hi.pct[wCol] - lo.pct[wCol])).toFixed(1));
    }
  }
  return RESOURCE_GRID[RESOURCE_GRID.length - 1].pct[wCol];
}

export function calculateRainRevision(input: RainRevisionInput): RainRevisionResult {
  if (input.mode === 'MANUAL_OVERRIDE') {
    const target = Math.max(1, Math.floor(input.manualRevisedTarget ?? input.team1Runs + 1));
    return {
      method: 'MANUAL_OVERRIDE',
      revisedOvers: Math.max(1, input.team2RevisedOvers),
      revisedTarget: target,
      parScore: target - 1,
      resourceTeam1Pct: 100,
      resourceTeam2Pct: 100,
      disclaimer: 'Official manual revision entered by match referee/organizer.',
    };
  }

  const r1 = lookupResourcePct(input.team1ScheduledOvers, 0);
  const r2 = lookupResourcePct(input.team2RevisedOvers, input.team2WicketsLostAtStoppage ?? 0);
  const g50 = 245;
  const par = r2 <= r1
    ? Math.floor(input.team1Runs * (r2 / Math.max(1, r1)))
    : Math.floor(input.team1Runs + (g50 * (r2 - r1)) / 100);

  return {
    method: 'STANDARD_RESOURCE_ESTIMATE',
    revisedOvers: Math.max(1, input.team2RevisedOvers),
    revisedTarget: Math.max(1, par + 1),
    parScore: Math.max(0, par),
    resourceTeam1Pct: r1,
    resourceTeam2Pct: r2,
    disclaimer: 'Simplified Standard-Edition resource estimate. For official ICC matches use licensed DLS Pro sheets.',
  };
}

