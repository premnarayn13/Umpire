# 19 — Offline-First Sync & Conflict Resolution

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [18-scorecards-partnerships-fow-and-calculations.md](file:///d:/Umpier/docs/18-scorecards-partnerships-fow-and-calculations.md) · Next: [20-realtime-live-sharing-and-spectator-mode.md](file:///d:/Umpier/docs/20-realtime-live-sharing-and-spectator-mode.md)

## 1. Offline-First Guarantee

A cricket scorer on a rural pitch, stadium basement, or college ground with spotty 4G **must** be able to:
1. Open the installed PWA or React Native app with Airplane Mode **ON**.
2. Create teams, players, and a match.
3. Score every single ball, extra, wicket, undo, and over change seamlessly.
4. Close the app / refresh browser / lose battery mid-innings and reopen at the **exact last ball**.
5. Walk back into network range and watch everything sync automatically to PostgreSQL with **zero duplicate balls and zero data loss**.

---

## 2. Local Persistence & Atomic Outbox Architecture

```mermaid
flowchart LR
    UI["Scorer Taps '4'"] --> Engine["Pure TS Engine\n(< 2 ms)"]
    Engine --> TX["ATOMIC LOCAL TX\n(IndexedDB / SQLite)"]
    TX --> Ev["deliveries_local\n(source of truth)"]
    TX --> Out["sync_outbox\n(PENDING queue)"]
    TX --> Snap["match_snapshot_local\n(instant reload)"]
    TX --> UIUpdate["UI updates instantly\nBadge: 'Offline · 1 queued'"]
    Out --> Worker["SyncWorker\n(Online listener + backoff)"]
    Worker -->|"POST /api/v1/matches/{id}/events/batch"| API["Spring Boot Sync Service"]
    API -->|"200 OK (ACK + serverSeq)"| Mark["Mark SYNCED\nBadge: '● Synced'"]
```

### Outbox Mutation Record
```ts
export interface OutboxMutation {
  clientEventId: string;        // UUIDv7 — idempotency key!
  matchId: string;
  entityType: 'TEAM' | 'PLAYER' | 'MATCH' | 'MATCH_EVENT' | 'DELIVERY' | 'CORRECTION';
  dependsOnId: string | null;   // ensures CREATE_TEAM syncs before CREATE_MATCH
  payloadJson: string;
  status: 'PENDING' | 'IN_FLIGHT' | 'SYNCED' | 'CONFLICT' | 'FAILED';
  attempts: number;
  nextRetryAt: number;
  lastError: string | null;
  createdAt: number;
}
```

---

## 3. Idempotency & Duplicate Prevention

What happens if a flaky network drops the HTTP response *after* PostgreSQL committed the delivery?
1. Client retries the exact same batch with the **exact same `clientEventId`** (UUIDv7) and `Idempotency-Key` header.
2. Spring Boot checks `deliveries.client_event_id` (`UNIQUE` constraint!).
3. Existing row found → Spring Boot **does NOT insert a duplicate**; it returns the existing `serverSeq` inside `acceptedIds[]`!
4. Client marks the mutation `SYNCED` cleanly.

---

## 4. Flush Triggers & Exponential Backoff
The `SyncWorker` runs whenever:
- A new mutation is enqueued and `navigator.onLine` / NetInfo reports connected.
- Browser/OS fires the `online` event or app returns to foreground (`visibilitychange` / `AppState`).
- Background retry timer fires with jittered exponential backoff: `2s → 5s → 15s → 30s → 60s (cap)`.
- User taps the **Sync Pill** manually ("Sync Now").
- **Batching**: Sends up to `50` queued events per POST request in strict chronological order (respecting `dependsOnId`).

---

## 5. Multi-Device Co-Scorer Conflict Strategy: Single Active Scorer Lease

Concurrent ball-by-ball scoring from two devices creates logical chaos (two devices recording *different* ball `12.3`!). Rather than silently merging conflicting cricket realities, Umpier uses a **clean Lease Lock** inside PostgreSQL:

- `matches.active_scorer_id` + `matches.scorer_lease_until` (`now() + 90 seconds`).
- Active scoring device sends a lightweight heartbeat every `30 s` while scoring online (free when already syncing balls!).
- **Scenario A — Second device opens live match**: Sees read-only banner: *"Scored by Arjun (active 12s ago)"* + **`Take Over Scoring`** button (for Owner/Admin/Co-Scorer).
- **Scenario B — Handoff**: Pressing *Take Over* transfers the lease in Postgres, increments `state_version`, notifies Device A over WebSocket (*"Scoring handed to Priya"*), and pulls the latest synced state to Device B.
- **Scenario C — Offline Conflict**: If Device A stayed offline and recorded 5 balls *after* Device B took over online and recorded 3 balls:
  - Server returns `409 CONFLICT` with `errorCode: "SYNC_LEASE_CONFLICT"` and `serverEvents[]` vs `clientEvents[]`.
  - **Never silently overwrite!** Show a clear Conflict Resolution Modal:
    - *Keep Server Version* (export local draft as backup JSON)
    - *Replace with My Offline Version* (Owner/Admin only — logged in `correction_audit`)
    - *Append Pending Balls* (when no overlapping `seq_no` exists).

---

## 6. Sync Status Pill UX (Always Visible in Header)
| State | Color | Text | Tap Action |
|---|---|---|---|
| Synced | Emerald dot | `Synced` | Opens Sync details & last ACK time |
| Syncing | Blue spinner | `Syncing 4…` | Shows progress |
| Offline (clean) | Slate | `Offline` | Reassures: *"All balls saved locally"* |
| Offline (queued) | Amber | `Offline · 12 queued` | Shows queued list + manual retry |
| Conflict / Error | Crimson | `Sync Issue` | Opens conflict resolution / retry modal |

---

## 7. Storage Eviction & Backup Safety
- On Web/PWA startup, call `navigator.storage?.persist()` to request non-evictable IndexedDB quota.
- Provide a **"Download Match Backup (.json)"** button in Settings / Sync sheet so even in total hardware failure scenarios, a tournament organizer can move an offline match via USB/WhatsApp to another laptop and import it!

---

## 8. Implementation Checklist
- [ ] Implement Dexie.js schema + `DexieStorageAdapter` for `apps/web-pwa`.
- [ ] Implement `expo-sqlite` WAL schema + `SqliteStorageAdapter` for `apps/mobile-rn`.
- [ ] Build `SyncWorker` inside `packages/api-client` with topological dependency ordering & jittered backoff.
- [ ] Build Spring Boot `POST /api/v1/matches/{id}/events/batch` + `ScorerLockService` (lease + takeover).
- [ ] Add Playwright offline chaos tests (airplane mode full over, dropped response retry, tab kill recovery).

