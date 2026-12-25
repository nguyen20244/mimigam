import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync, renameSync, existsSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import type { DragonWorld } from "@dragonverse/game-logic";
import type { LiveEvent } from "@dragonverse/shared";

type State = ReturnType<DragonWorld["saveState"]>;

// Keep gift receipts, changed profiles and presentation state in one transaction.
export class LiveStore {
  private db: DatabaseSync;
  private busy = false;
  constructor(private world: DragonWorld, private dir: string) {
    mkdirSync(dir, { recursive: true });
    this.db = new DatabaseSync(join(dir, "live.db"));
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY, received INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS gift_events(
        seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, playback TEXT NOT NULL, value TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS gift_pending ON gift_events(seq) WHERE playback != 'completed';
    `);
    const saved = this.db.prepare("SELECT value FROM state WHERE id=1").get();
    if (saved) {
      const state = JSON.parse(String(saved.value)) as State & { version?: number };
      if (state.version === 2) {
        state.dragons = this.db.prepare("SELECT value FROM profiles").all().map(r => JSON.parse(String(r.value)));
        state.history = this.db.prepare(`
          SELECT seq,value FROM gift_events WHERE playback != 'completed'
          UNION SELECT seq,value FROM (SELECT seq,value FROM gift_events ORDER BY seq DESC LIMIT 100)
          ORDER BY seq
        `).all().map(r => JSON.parse(String(r.value)));
      }
      world.restoreState(state);
    }
    world.ledger.trackChanges();
    // A pre-upgrade snapshot still contains embedded profiles and history.
    this.commit(undefined, true);
  }

  private commit(event?: LiveEvent, initial = false) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (event) {
        const row = this.db.prepare("INSERT OR IGNORE INTO receipts VALUES(?, ?)").run(event.eventId, Date.now());
        if (!row.changes || !this.world.handleEvent(event)) {
          this.db.exec("ROLLBACK");
          return false;
        }
      }
      const profile = this.db.prepare("INSERT OR REPLACE INTO profiles VALUES(?, ?)");
      const gift = this.db.prepare(`
        INSERT INTO gift_events(id, playback, value) VALUES(?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET playback=excluded.playback, value=excluded.value
      `);
      const state = this.world.saveState(initial);
      for (const dragon of initial ? state.dragons : this.world.profileChanges()) {
        profile.run(dragon.playerId, JSON.stringify(dragon));
      }
      for (const record of initial ? state.history : this.world.ledger.dirty()) {
        gift.run(record.eventId, record.playback, JSON.stringify(record));
      }
      const value = JSON.stringify({ ...state, version: 2, dragons: [], history: [] });
      this.db.prepare("INSERT OR REPLACE INTO state VALUES(1, ?)").run(value);
      this.db.exec("COMMIT");
      this.world.profilesSaved();
      this.world.ledger.committed();
      return true;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  save() { this.commit(); }

  receive(event: LiveEvent) {
    return event.type === "gift" ? this.commit(event) : this.world.handleEvent(event);
  }

  async snapshot() {
    if (this.busy) return false;
    this.busy = true;
    try {
      this.save();
      const tmp = join(this.dir, "backup.tmp.db");
      const current = join(this.dir, "backup.db");
      await backup(this.db, tmp);
      if (existsSync(current)) copyFileSync(current, join(this.dir, "backup.previous.db"));
      renameSync(tmp, current);
      return true;
    } finally {
      this.busy = false;
    }
  }

  close() {
    this.save();
    this.db.close();
  }
}
