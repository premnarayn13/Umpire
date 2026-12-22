# 17 — Undo, Edit, Correction & Audit Trail

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [16-live-scoring-ui-and-ux-workflows.md](file:///d:/Umpier/docs/16-live-scoring-ui-and-ux-workflows.md) · Next: [18-scorecards-partnerships-fow-and-calculations.md](file:///d:/Umpier/docs/18-scorecards-partnerships-fow-and-calculations.md)

## 1. The Cardinal Rule of Undo

> **Never subtract runs from the current score.**
> Every undo, edit, or retroactive fix modifies the event log and **replays the entire innings deterministically** through `replayInnings()`.

Why? Subtracting `4` misses: striker's `4s` count, bowler's runs conceded, maiden eligibility, partnership contribution, CRR/RRR, target-reached trigger, strike rotation, over boundaries, and free-hit flags!

---

## 2. Supported Correction Operations

| Operation | UX Trigger | Engine Action |
|---|---|---|
| **Undo Last Delivery** | Tap `UNDO` button / `Ctrl+Z` / Snackbar action | Void latest active delivery (or event) → replay innings. Supports **multi-level undo** all the way back to ball `0.1`! |
| **Undo Last Wicket** | Same `UNDO` | Restores dismissed batter to crease, re-opens previous partnership, decrements wickets & bowler wickets, removes FOW entry. |
| **Undo Over Completion** | Undoing ball `X.6` | Re-opens over `X`, reverts end-of-over swap, restores bowler's maiden/over figures seamlessly. |
| **Edit Past Delivery** | Tap any chip in Ball Strip or row in Ball History | Edit runs, extras, boundary flag, wicket, fielder, bowler, or manual commentary → replace delivery revision (`is_voided=true, superseded_by_id=newId`) → replay from start of innings! |
| **Fix Bowler for an Over** | Ball History / Over Header menu → *Change Bowler* | Updates `bowler_id` across selected deliveries of that over → validates consecutive/quota rules → replays innings. |
| **Manual Strike Swap** | `Swap Strike` button | Logs explicit `SWAP_STRIKE` event in `match_events` (non-destructive, visible in audit trail). |
| **Change Active Batter** | Batter card menu → *Correct Batter* | Fixes wrongly picked incoming batter before/after delivery with full replay validation. |
| **Restore Previous State** | Audit Log → *Restore to Ball X.Y* (Match Owner / Admin) | Snapshots current events into audit, voids events after `seq_no`, replays cleanly! |

---

## 3. Retroactive Edit Safety Check (Preventing Broken Timelines)

When a scorer edits an earlier delivery (e.g., changing Ball `8.2` from `1 run` to `2 runs`):
1. Run `replayInnings(initialState, candidateEvents, rules)` **in a dry-run first**.
2. Notice: changing `1 → 2` alters **who is on strike** for `8.3`!
3. The UI presents a clear confirmation preview diff before saving:
   - *Before*: `142/4 (17.3)`
   - *After*: `143/4 (17.3)`
   - *Warning*: *"Strike swaps on 8.3–8.6 will be recalculated automatically — review striker assignments."*
4. Option A (default for simple corrections): **Keep recorded `striker_id` per subsequent ball** (preserving real-world human observation) and update totals/figures.
5. Option B: **Strict replay strike recalculation** (recompute `striker_id` downstream automatically).
   *(Supporting both modes explicitly is a major pro-grade improvement over naive apps!)*

---

## 4. Immutable Audit Log (`correction_audit`)

Every correction writes an immutable record in PostgreSQL:
```json
{
  "auditId": "0193d5c0-...",
  "matchId": "0193d59f-...",
  "inningsId": "0193d59f-...",
  "action": "EDIT_DELIVERY",
  "targetDeliveryId": "0193d5a0-...",
  "beforeJson": { "seqNo": 50, "batRuns": 4, "isBoundaryFour": true },
  "afterJson":  { "seqNo": 50, "batRuns": 2, "isBoundaryFour": false },
  "reason": "Ball stopped inside rope — umpire signalled 2 runs",
  "actorUserId": "U123",
  "createdAt": "2026-12-19T06:04:12Z"
}
```
- Voided deliveries remain in `deliveries` with `is_voided = true` and `superseded_by_id = newDeliveryId`.
- Tournament Admins can inspect the **Correction Audit Tab** to verify match integrity (and spot suspicious post-match score edits!).

---

## 5. Undo Over Offline Queue
- If the delivery being undone **has NOT synced yet**: simply mark both locally voided or remove before sync — wait: **keep a `VOID_EVENT` / undo marker** in the local log until server ACK so even mid-flight retries can never resurrect an undone ball!
- Once synced, client pushes `{ type: "UNDO_LAST", targetClientEventId: "..." }` with its own `clientEventId` (100% idempotent!).
- Server broadcasts the new canonical snapshot over WebSocket so all spectator phones immediately update from `146/4` back to `142/4` with a subtle `"Score corrected"` pill.

---

## 6. Implementation Checklist
- [ ] Implement `undoLastEvent()` and `editDeliveryAndReplay()` pure functions in TS & Java.
- [ ] Build Delivery Inspector / Edit Modal triggered by clicking any ball chip or log row.
- [ ] Display before/after diff preview before confirming retroactive mid-history edits.
- [ ] Write immutable `correction_audit` rows for every correction action.
- [ ] Broadcast live correction notice cleanly to spectators.

