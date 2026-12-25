import type { GiftSpotlightRequest } from "@dragonverse/shared";

export type Playback = "queued" | "playing" | "completed" | "missed" | "failed";
export type GiftRecord = GiftSpotlightRequest & { playback: Playback };

// Keep unresolved gifts independently of the rolling dashboard history.
// Rows are indexed by original event ID, even for merged combos and replays.
export class GiftLedger {
  private rows = new Map<string, GiftRecord>();
  private recent: GiftRecord[] = [];
  private missed = new Map<string, GiftRecord>();
  private changes = new Map<string, GiftRecord>();
  private tracking = false;

  get history() { return this.recent; }
  get outstanding() { return this.missed.size; }
  get(id: string) { return this.rows.get(id); }
  all() { return Array.from(this.rows.values()); }
  trackChanges() { this.tracking = true; }
  dirty() { return this.changes.values(); }
  committed() { this.changes.clear(); }

  page(offset: number, limit: number) {
    const page: GiftRecord[] = [];
    for (const row of this.missed.values()) {
      if (offset-- > 0) continue;
      page.push(row);
      if (page.length >= limit) break;
    }
    return page;
  }

  add(req: GiftSpotlightRequest, playback: Playback = "queued") {
    const record = { ...req, playback };
    this.rows.set(record.eventId, record);
    this.recent.unshift(record);
    if (this.recent.length > 100) {
      const old = this.recent.pop()!;
      if (old.playback === "completed") this.rows.delete(old.eventId);
    }
    this.update(record, playback);
  }

  private update(row: GiftRecord, state: Playback) {
    row.playback = state;
    row.ackOnly = state === "missed" || state === "failed";
    if (row.ackOnly) this.missed.set(row.eventId, row);
    else this.missed.delete(row.eventId);
    if (this.tracking) this.changes.set(row.eventId, row);
    if (state === "completed" && !this.recent.includes(row)) this.rows.delete(row.eventId);
  }

  transition(request: GiftSpotlightRequest, state: Playback) {
    for (const id of request.sourceIds ?? [request.eventId]) {
      const row = this.rows.get(id);
      if (row) this.update(row, state);
    }
  }
}
