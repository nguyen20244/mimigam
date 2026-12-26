import { GiftLedger } from "./giftLedger.js";
import type {
  ActiveSpotlight,
  PersonalGift,
  CommandsConfig,
  DragonEntity,
  DragonPersonality,
  DragonSpecies,
  DragonStage,
  DragonState,
  GameClock,
  GameConfig,
  GiftMappingEntry,
  GiftsConfig,
  GiftSpotlightRequest,
  LayoutConfig,
  LiveEvent,
  SpotlightTier,
  VisualFeedback,
  WorldSnapshot,
} from "@dragonverse/shared";
import { SystemClock } from "@dragonverse/shared";
import { clampPointToRect, getCombinedPlayableBounds } from "@dragonverse/layout";
import { matchCommand, sanitizeDisplayName } from "@dragonverse/moderation";

export const PERSONAL_GIFT_KEYS: ReadonlySet<string> = new Set(["rose", "finger_heart", "perfume", "doughnut", "hand_heart"]);
const isPersonal = (r: GiftSpotlightRequest) => PERSONAL_GIFT_KEYS.has(r.giftKey);
const PERSONAL_LIMIT = 100;

const SPECIES_LIST: DragonSpecies[] = ["fire", "ice", "forest"];
const PERSONALITIES: DragonPersonality[] = ["agile", "lazy", "curious"];

const TIER_RANK: Record<SpotlightTier, number> = {
  D: 4,
  C: 3,
  B: 2,
  A: 1,
};

const DEFAULT_GIFTS_CONFIG: GiftsConfig = {
  maxSpotlightSeconds: 45,
  maxTierDSeconds: 12,
  giftMappings: [
    {
      giftKey: "rose",
      aliases: ["Rose", "Hoa hồng", "Hoa hong"],
      expectedCoins: 1,
      tier: "A",
      effect: "dragon_greeting",
      personalXp: 2,
      spotlightSeconds: 4,
      unlock: null,
    },
  ],
  fallback: {
    tier: "A",
    effect: "personal_thanks",
    personalXp: 1,
    spotlightSeconds: 5,
  },
};

export class DragonWorld {
  private clock: GameClock;
  private gameConfig: GameConfig;
  private layoutConfig: LayoutConfig;
  private commandsConfig: CommandsConfig;
  private giftsConfig: GiftsConfig;

  private tickCount = 0;
  private cycleNumber = 1;
  private phaseIndex = 0;
  private phaseElapsedSec = 0;
  private isPaused = false;
  private pausedAt = 0;
  private pausedDuration = 0;
  private pending: Extract<LiveEvent, {type:"gift"}>[] = [];
  private recentAnonymous = new Map<string, number>();
  private commandTimes: number[] = [];
  private userTimes = new Map<string, number[]>();
  private bossHp = 0;
  private bossMax = 0;
  private damage = new Map<string, number>();
  public ledger = new GiftLedger();
  public get history() { return this.ledger.history; }
  private replayNumber = 0;
  private readonly queueBudget = 45;
  public overflow = 0;
  public limited = 0;
  public volume = 0.55;
  public get enabled() { return this.spotlightEnabled; }
  public get waiting() { return this.pending.length; }
  private isTestMode = true;
  private spotlightEnabled = true;
  private weather: WorldSnapshot["weather"] = "clear";

  private dragons = new Map<string, DragonEntity>();
  private visible: DragonEntity[] = [];
  private lodDirty = true;
  private changed = new Set<string>();

  public *profileChanges() {
    for (const id of this.changed) {
      const dragon = this.dragons.get(id);
      if (dragon) yield dragon;
    }
  }

  public profilesSaved() { this.changed.clear(); }
  private feedbacks: VisualFeedback[] = [];
  private activeSpotlight: ActiveSpotlight | null = null;
  private personalQueue: GiftSpotlightRequest[] = [];
  private personalGifts: PersonalGift[] = [];
  private owedPersonal = false;
  private warnedGifts = new Set<string>();
  private garden = { flowers: 0, butterfliesUntil: 0 };
  private spotlightQueue: GiftSpotlightRequest[] = [];
  private unknownGiftLog: Array<{ giftName: string; coins: number; ts: number }> = [];

  private cooldowns = new Map<string, number>();
  private processedEventIds = new Set<string>();
  private commandsProcessed = 0;
  private giftsProcessed = 0;
  private rngState = 133742;

  constructor(
    gameConfig: GameConfig,
    layoutConfig: LayoutConfig,
    commandsConfig: CommandsConfig,
    clock: GameClock = new SystemClock(),
    giftsConfig: GiftsConfig = DEFAULT_GIFTS_CONFIG
  ) {
    this.gameConfig = gameConfig;
    this.layoutConfig = layoutConfig;
    this.commandsConfig = commandsConfig;
    this.clock = clock;
    this.giftsConfig = giftsConfig;
  }

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private randRange(min: number, max: number): number {
    return min + this.rand() * (max - min);
  }

  private pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.rand() * arr.length)];
  }

  public setTestMode(enabled: boolean): void {
    this.isTestMode = enabled;
  }

  public setPaused(paused: boolean): void {
    if (paused === this.isPaused) return;
    this.isPaused = paused;
    if (paused) {
      this.pausedAt = this.clock.now();
    } else {
      this.pausedDuration += this.clock.now() - this.pausedAt;
      for (const gift of this.pending.splice(0)) this.handleGift(gift);
    }
  }

  private now() {
    return (this.isPaused ? this.pausedAt : this.clock.now()) - this.pausedDuration;
  }

  private queueSeconds() {
    return this.spotlightQueue.reduce((seconds, item) => seconds + item.spotlightSeconds, 0);
  }

  public replay(eventId: string) {
    const original = this.ledger.get(eventId);
    if (!original || this.isPaused || !this.enabled ||
        original.playback === "queued" || original.playback === "playing" ||
        (isPersonal(original) ? this.personalQueue.length >= PERSONAL_LIMIT : this.queueSeconds() + original.spotlightSeconds > this.queueBudget)) return false;

    const replay = {
      ...original,
      replay: true,
      sourceIds: [eventId],
      eventId: "replay-" + (++this.replayNumber),
      receivedAt: this.now(),
      personalXp: 0,
      giftDisplayName: "Phát lại · " + original.giftDisplayName,
    };
    this.ledger.transition(replay, "queued");
    (isPersonal(replay) ? this.personalQueue : this.spotlightQueue).push(replay);
    return true;
  }

  // Prefer a live video to recent short animations. Never evict an active
  // presentation, an explicit replay or a gift that already waited 15s.
  private reserveTime(request: GiftSpotlightRequest) {
    let deficit = this.queueSeconds() + request.spotlightSeconds - this.queueBudget;
    if (deficit <= 0) return true;
    if (!request.videoUrl) return false;
    const victims = new Set<GiftSpotlightRequest>();
    for (const item of [...this.spotlightQueue].reverse()) {
      if (item.videoUrl || item.replay || request.receivedAt - item.receivedAt >= 15000) continue;
      victims.add(item);
      deficit -= item.spotlightSeconds;
      if (deficit <= 0) break;
    }
    if (deficit > 0) return false;
    for (const item of victims) {
      this.ledger.transition(item, "missed");
      this.overflow += item.sourceIds?.length ?? 1;
    }
    this.spotlightQueue = this.spotlightQueue.filter(item => !victims.has(item));
    return true;
  }

  public failVideo(eventId: string) {
    const request = this.activeSpotlight?.request;
    if (!request?.videoUrl || request.eventId !== eventId || this.isPaused) return false;
    this.skipActiveSpotlight();
    this.ledger.transition(request, "failed");
    return true;
  }

  public saveState(includeRecords = true) {
    return {
      recentAnonymous: [...this.recentAnonymous.entries()],
      cooldowns: [...this.cooldowns.entries()], userTimes: [...this.userTimes.entries()],
      commandTimes: this.commandTimes, limited: this.limited, replayNumber: this.replayNumber,
      dragons: includeRecords ? [...this.dragons.values()] : [], history: includeRecords ? this.ledger.all() : [],
      pending: this.pending,
      personalQueue: this.personalQueue, personalGifts: this.personalGifts, garden: this.garden,
      queue: this.spotlightQueue, active: this.activeSpotlight, volume: this.volume,
      paused: this.isPaused, enabled: this.enabled, now: this.now(), overflow: this.overflow,
      phaseIndex: this.phaseIndex, phaseElapsedSec: this.phaseElapsedSec, cycleNumber: this.cycleNumber,
      bossHp: this.bossHp, bossMax: this.bossMax, damage: [...this.damage.entries()],
      commandsProcessed: this.commandsProcessed, giftsProcessed: this.giftsProcessed,
    };
  }

  public restoreState(data: ReturnType<DragonWorld["saveState"]>) {
    this.lodDirty = true;
    this.dragons = new Map(data.dragons.map(d => [d.playerId, d]));
    this.recentAnonymous = new Map(data.recentAnonymous);
    this.cooldowns = new Map(data.cooldowns ?? []);
    this.userTimes = new Map(data.userTimes ?? []);
    this.commandTimes = data.commandTimes ?? [];
    this.limited = data.limited ?? 0;
    this.replayNumber = data.replayNumber ?? 0;
    this.ledger = new GiftLedger();
    // Legacy snapshots stored the most recent item first and no playback field.
    const records = data.history ?? [];
    for (const row of records[0]?.playback ? records : [...records].reverse()) {
      this.ledger.add(row, row.playback ?? (row.ackOnly ? "missed" : "completed"));
    }
    for (const req of data.queue) this.ledger.transition(req, "queued");
    for (const req of data.personalQueue ?? []) this.ledger.transition(req, "queued");
    // Older saves could hold several scenes at once: keep at most one and requeue the rest.
    const scenes = data.personalGifts ?? [];
    const keep = data.active ? [] : scenes.slice(0, 1);
    const requeued = scenes.slice(keep.length).flatMap(g => [g.request, ...(g.also ?? [])]);
    for (const req of requeued) this.ledger.transition(req, "queued");
    for (const g of keep) for (const req of [g.request, ...(g.also ?? [])]) this.ledger.transition(req, "playing");
    if (data.active) this.ledger.transition(data.active.request, "playing");
    this.pending = data.pending;
    this.spotlightQueue = data.queue.filter(r => !isPersonal(r));
    this.personalQueue = [...requeued, ...(data.personalQueue ?? data.queue.filter(isPersonal))];
    this.personalGifts = keep;
    this.garden = data.garden ?? { flowers: 0, butterfliesUntil: 0 };
    this.activeSpotlight = data.active;
    this.spotlightEnabled = data.enabled;
    this.volume = data.volume;
    this.overflow = data.overflow;
    this.phaseIndex = data.phaseIndex;
    this.phaseElapsedSec = data.phaseElapsedSec;
    this.cycleNumber = data.cycleNumber;
    this.bossHp = data.bossHp;
    this.bossMax = data.bossMax;
    this.damage = new Map(data.damage);
    this.commandsProcessed = data.commandsProcessed;
    this.giftsProcessed = data.giftsProcessed;
    this.pausedDuration = this.clock.now() - data.now;
    this.setPaused(data.paused);
  }

  public setWeather(weather: WorldSnapshot["weather"]): void {
    this.weather = weather;
  }

  public setSpotlightEnabled(enabled: boolean): void {
    this.spotlightEnabled = enabled;
    if (!enabled) {
      for (const g of this.personalGifts) for (const req of [g.request, ...(g.also ?? [])]) this.ledger.transition(req, "missed");
      this.personalGifts = [];
      for (const item of this.personalQueue) this.ledger.transition(item, "missed");
      this.personalQueue = [];
      for (const item of this.spotlightQueue) this.ledger.transition(item, "missed");
      this.spotlightQueue = [];
    }
    if (!enabled && this.activeSpotlight) {
      this.skipActiveSpotlight();
    }
  }

  public skipActiveSpotlight(): void {
    if (!this.activeSpotlight) return;
    this.changed.add(this.activeSpotlight.request.playerId);
    this.ledger.transition(this.activeSpotlight.request, "missed");
    const dragon = this.dragons.get(this.activeSpotlight.request.playerId);
    if (dragon && dragon.state === "spotlight") {
      dragon.x = this.activeSpotlight.returnX;
      dragon.y = this.activeSpotlight.returnY;
      dragon.state = "idle";
      dragon.stateStartedAt = this.now();
      dragon.stateDurationMs = 2500;
    }
    this.activeSpotlight = null;
  }

  public seedDemoDragons(count = 20): void {
    const sampleNames = [
      "Minh Khôi", "Bảo Ngọc", "Tuấn Anh", "Thảo Vy", "Hoàng Nam",
      "Khánh Linh", "Gia Huy", "Phương Anh", "Đức Thịnh", "Ngọc Hân",
      "Quốc Bảo", "Yến Nhi", "Hải Đăng", "Mai Chi", "Thanh Tùng",
      "Lan Phương", "Trung Kiên", "Hà My", "Anh Khoa", "Tường Vy",
    ];
    const now = this.now();
    const bounds = this.getPlayableWalkBounds();

    for (let i = 0; i < count; i++) {
      const playerId = `demo_${i + 1}`;
      if (this.dragons.has(playerId)) continue;
      const species = SPECIES_LIST[i % SPECIES_LIST.length];
      const stage: DragonStage = i < 6 ? "hatchling" : i < 14 ? "young" : i < 17 ? "teen" : i === 17 ? "ancient" : i === 18 ? "celestial" : "emperor";
      const level = stage === "hatchling" ? 2 : stage === "young" ? 7 : stage === "teen" ? 10 : stage === "ancient" ? 13 : stage === "celestial" ? 16 : 19;
      const initialStates: DragonState[] = ["idle", "walk", "fly", "happy"];
      const state = initialStates[i % initialStates.length];
      const x = this.randRange(bounds.x + 40, bounds.x + bounds.width - 40);
      const y = this.randRange(bounds.y + 60, bounds.y + bounds.height - 40);

      this.changed.add(playerId);
      this.dragons.set(playerId, {
        id: `dragon_${playerId}`,
        playerId,
        displayName: sampleNames[i % sampleNames.length],
        species,
        stage,
        level,
        exp: 0,
        personality: PERSONALITIES[i % PERSONALITIES.length],
        state,
        stateStartedAt: now - Math.floor(this.randRange(0, 3000)),
        stateDurationMs: Math.floor(this.randRange(3000, 7000)),
        x,
        y,
        vx: 0,
        vy: 0,
        targetX: x,
        targetY: y,
        facing: this.rand() > 0.5 ? 1 : -1,
        highlightedUntil: i < 6 ? now + 20_000 : 0,
        unlockedItems: [],
        lastCommandAt: now - i * 1000,
        eggHatchProgress: 1,
        lodTier: i < 8 ? "highlighted" : i < 25 ? "detailed" : "compact",
        isTest: true,
      });
    }
    this.lodDirty = true;
  }

  private getPlayableWalkBounds() {
    const combined = getCombinedPlayableBounds(this.layoutConfig);
    return {
      x: combined.x + 40,
      y: this.layoutConfig.anchors.instructionY + 120,
      width: combined.width - 80,
      height: combined.y + combined.height - (this.layoutConfig.anchors.instructionY + 160),
    };
  }

  public handleEvent(event: LiveEvent): boolean {
    if (this.processedEventIds.has(event.eventId)) return false;
    if (this.isPaused && event.type !== "gift") return false;
    if (event.type === "gift" && event.eventId.startsWith("untracked:")) {
      // No stable ID from the upstream source. Suppress immediate retransmissions only.
      const key = JSON.stringify([event.userId, event.giftId || event.giftName, event.repeat]);
      const until = this.recentAnonymous.get(key) ?? 0;
      if (until > this.clock.now()) return false;
      this.recentAnonymous.set(key, this.clock.now() + 1500);
    }
    this.processedEventIds.add(event.eventId);
    if (this.processedEventIds.size > 5000) {
      const first = this.processedEventIds.values().next().value;
      if (first) this.processedEventIds.delete(first);
    }

    if (event.type === "comment") {
      this.handleComment(event);
    } else if (event.type === "gift") {
      if (this.isPaused) this.pending.push(event);
      else this.handleGift(event);
    }
    return true;
  }

  private findGiftMapping(giftName: string, giftId: string): GiftMappingEntry | null {
    const nameLower = giftName.trim().toLowerCase();
    const idLower = giftId.trim().toLowerCase();
    const byId = this.giftsConfig.giftMappings.find(entry => entry.tiktokIds?.includes(idLower));
    if (byId) return byId;
    for (const entry of this.giftsConfig.giftMappings) {
      if (entry.giftKey.toLowerCase() === idLower) return entry;
      if (entry.aliases.some((a) => a.toLowerCase() === nameLower)) return entry;
    }
    return null;
  }

  private handleGift(event: Extract<LiveEvent, { type: "gift" }>): void {
    const now = this.now();
    const sanitized = sanitizeDisplayName(event.displayName, event.userId);
    const repeat = Math.max(1, event.repeat);
    const mapping = this.findGiftMapping(event.giftName, event.giftId);
    const isUnknown = mapping === null;

    if (isUnknown) {
      if (!this.warnedGifts.has(event.giftName) && this.warnedGifts.size < 200) {
        this.warnedGifts.add(event.giftName);
        console.warn(`[gift] chưa có mapping "${event.giftName}" (coins=${event.coins}, event=${event.eventId}); dùng fallback`);
      }
      this.unknownGiftLog.unshift({
        giftName: event.giftName,
        coins: event.coins,
        ts: now,
      });
      if (this.unknownGiftLog.length > 50) this.unknownGiftLog.pop();
    }

    const tier: SpotlightTier = mapping ? mapping.tier : this.giftsConfig.fallback.tier;
    const effectKey = mapping ? mapping.effect : this.giftsConfig.fallback.effect;
    const personalXp = (mapping ? mapping.personalXp : this.giftsConfig.fallback.personalXp) * repeat;
    const rawSeconds = mapping ? mapping.spotlightSeconds : this.giftsConfig.fallback.spotlightSeconds;
    const maxSec = tier === "D" ? this.giftsConfig.maxTierDSeconds : this.giftsConfig.maxSpotlightSeconds;
    const spotlightSeconds = Math.min(maxSec, Math.max(3, rawSeconds));

    // Ensure gifter has a dragon
    let dragon = this.dragons.get(event.userId);
    if (!dragon) {
      const hatch = this.layoutConfig.anchors.hatchPoint;
      dragon = {
        id: `dragon_${event.userId}`,
        playerId: event.userId,
        displayName: sanitized.displayName,
        species: this.pick(SPECIES_LIST),
        stage: "hatchling",
        level: 1,
        exp: 0,
        personality: this.pick(PERSONALITIES),
        state: "happy",
        stateStartedAt: now,
        stateDurationMs: 2500,
        x: hatch.x + this.randRange(-60, 60),
        y: hatch.y + this.randRange(40, 120),
        vx: 0,
        vy: 0,
        targetX: hatch.x,
        targetY: hatch.y + 80,
        facing: 1,
        highlightedUntil: now + 30_000,
        unlockedItems: [],
        lastCommandAt: now,
        eggHatchProgress: 1,
        lodTier: "highlighted",
        isTest: event.source === "simulation" || event.source === "manual",
      };
      this.dragons.set(event.userId, dragon);
    }

    dragon.displayName = sanitized.displayName;
    dragon.highlightedUntil = now + Math.max(20_000, spotlightSeconds * 1000);
    dragon.lastCommandAt = now;
    this.grantExp(dragon, personalXp, now);
    this.lodDirty = true;
    this.giftsProcessed++;

    // Handle explicit unlock (no hidden RNG!)
    let alreadyOwnedUnlock = false;
    const unlock = mapping?.unlock ?? null;
    if (unlock) {
      if (dragon.unlockedItems.includes(unlock.key)) {
        alreadyOwnedUnlock = true;
      } else if (unlock.permanent) {
        dragon.unlockedItems.push(unlock.key);
      }
      dragon.activeAuraKey = unlock.key;
      dragon.activeAuraUntil = unlock.permanent
        ? undefined
        : now + (unlock.durationSec ?? 120) * 1000;
      if (unlock.key === "crown_legend" || tier === "D") {
        dragon.hasCrown = true;
      }
    }

    // Immediate non-intrusive acknowledgement
    this.addFeedback({
      type: "gift_ack",
      x: dragon.x,
      y: dragon.y - 60,
      text: `🎁 ${sanitized.displayName} gửi ${event.giftName} x${repeat}`,
      species: dragon.species,
      createdAt: now,
      durationMs: 2200,
    });



    const request: GiftSpotlightRequest = {
      eventId: event.eventId,
      sentAt: event.ts,
      playerId: event.userId,
      dragonId: dragon.id,
      senderDisplayName: sanitized.displayName,
      giftKey: mapping ? mapping.giftKey : `unknown_${event.giftName.toLowerCase()}`,
      giftDisplayName: event.giftName,
      giftCount: repeat,
      coinValue: event.coins > 0 ? event.coins * repeat : undefined,
      tier,
      effectKey,
      videoUrl: mapping?.videoUrl,
      unlockKey: unlock?.key,
      unlockLabel: unlock?.label,
      unlockPermanent: unlock?.permanent,
      unlockDurationSec: unlock?.durationSec,
      alreadyOwnedUnlock,
      personalXp,
      spotlightSeconds,
      receivedAt: now,
      isTestEvent: event.source === "simulation" || event.source === "manual",
      isUnknownGift: isUnknown,
    };

    this.ledger.add(request);
    if (request.giftKey === "rose") {
      dragon.rosesPlanted = (dragon.rosesPlanted ?? 0) + repeat;
      this.garden.flowers += repeat;
    }
    if (!this.spotlightEnabled) {
      this.ledger.transition(request, "missed");
      return;
    }

    // Combo grouping: merge with existing queued item from same sender + same giftKey
    const personal = isPersonal(request);
    const queue = personal ? this.personalQueue : this.spotlightQueue;
    const existingQueued = queue.find(
      (q) => !q.replay && q.playerId === request.playerId && q.giftKey === request.giftKey
    );
    if (existingQueued) {
      existingQueued.sourceIds ??= [existingQueued.eventId];
      existingQueued.sourceIds.push(request.eventId);
      existingQueued.giftCount += request.giftCount;
      existingQueued.personalXp += request.personalXp;
      if (request.coinValue && existingQueued.coinValue) {
        existingQueued.coinValue += request.coinValue;
      }
    } else {
      if (personal ? queue.length >= PERSONAL_LIMIT : !this.reserveTime(request)) {
        // XP, unlock and acknowledgement already granted. Host can replay from history.
        this.overflow++;
        this.ledger.transition(request, "missed");
        return;
      }
      queue.push(request);
      if (!personal) queue.sort(
        (a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier] || a.receivedAt - b.receivedAt
      );
    }

    this.lodDirty = true;
  }

  private handleComment(event: Extract<LiveEvent, { type: "comment" }>): void {
    const now = this.now();
    const cmd = matchCommand(event.text, this.commandsConfig);
    if (!cmd) return;
    this.commandTimes = this.commandTimes.filter(t => now - t < 1000);
    const times = (this.userTimes.get(event.userId) ?? []).filter(t => now - t < 60000);
    if (this.commandTimes.length >= this.commandsConfig.maxGlobalCommandsPerSecond ||
        times.length >= this.commandsConfig.maxCommandsPerUserPerMinute) {
      this.limited++;
      return;
    }
    times.push(now);
    this.userTimes.set(event.userId, times);

    const sanitized = sanitizeDisplayName(event.displayName, event.userId);
    let dragon = this.dragons.get(event.userId);

    if (cmd.action === "garden") {
      const key = event.userId + ":garden";
      if ((this.cooldowns.get(key) ?? 0) > now) return;
      this.cooldowns.set(key, now + cmd.cooldownSec * 1000);
      this.commandTimes.push(now);
      this.commandsProcessed++;
      if (cmd.id === "plant") {
        this.garden.flowers++;
        if (dragon) {
          dragon.rosesPlanted = (dragon.rosesPlanted ?? 0) + 1;
          this.changed.add(dragon.playerId);
        }
      }
      this.garden.butterfliesUntil = now + 5000;
      this.addFeedback({ type: "command_ack", x: 520, y: 1080,
        text: sanitized.displayName + (cmd.id === "plant" ? " trồng thêm hoa!" : " gọi bướm về!"),
        createdAt: now, durationMs: 1800 });
      return;
    }
    if (!dragon && cmd.id !== "dragon") {
      this.addFeedback({
        type: "command_ack",
        x: this.layoutConfig.anchors.hatchPoint.x,
        y: this.layoutConfig.anchors.hatchPoint.y - 60,
        text: `${sanitized.displayName}: Gõ "RỒNG" để nhận trứng!`,
        createdAt: now,
        durationMs: 2200,
      });
      return;
    }

    const cdKey = `${event.userId}:${cmd.id}`;
    const cdExpires = this.cooldowns.get(cdKey) ?? 0;
    if (cdExpires > now && dragon) {
      this.addFeedback({
        type: "cooldown",
        x: dragon.x,
        y: dragon.y - 60,
        text: `⏳ ${Math.ceil((cdExpires - now) / 1000)}s`,
        species: dragon.species,
        createdAt: now,
        durationMs: 900,
      });
      return;
    }

    if (dragon?.state === "egg" || dragon?.state === "spotlight") return;
    this.commandTimes.push(now);
    this.cooldowns.set(cdKey, now + cmd.cooldownSec * 1000);
    this.changed.add(event.userId);
    this.commandsProcessed++;

    if (cmd.id === "dragon") {
      if (!dragon) {
        const species = this.pick(SPECIES_LIST);
        const hatch = this.layoutConfig.anchors.hatchPoint;
        dragon = {
          id: `dragon_${event.userId}`,
          playerId: event.userId,
          displayName: sanitized.displayName,
          species,
          stage: "egg",
          level: 0,
          exp: 0,
          personality: this.pick(PERSONALITIES),
          state: "egg",
          stateStartedAt: now,
          stateDurationMs: this.gameConfig.eggHatchDurationSec * 1000,
          x: hatch.x + this.randRange(-40, 40),
          y: hatch.y + this.randRange(-20, 20),
          vx: 0,
          vy: 0,
          targetX: hatch.x,
          targetY: hatch.y,
          facing: 1,
          highlightedUntil: now + this.gameConfig.highlightDurationSec * 1000,
          unlockedItems: [],
          lastCommandAt: now,
          eggHatchProgress: 0,
          lodTier: "highlighted",
          isTest: event.source === "simulation" || event.source === "manual",
        };
        this.dragons.set(event.userId, dragon);
        this.addFeedback({
          type: "command_ack",
          x: dragon.x,
          y: dragon.y - 70,
          text: `🥚 ${dragon.displayName} nhận trứng!`,
          species: dragon.species,
          createdAt: now,
          durationMs: 2200,
        });
      } else {
        const hatch = this.layoutConfig.anchors.hatchPoint;
        dragon.displayName = sanitized.displayName;
        dragon.x = hatch.x + this.randRange(-80, 80);
        dragon.y = hatch.y + this.randRange(20, 90);
        dragon.state = "recalled";
        dragon.stateStartedAt = now;
        dragon.stateDurationMs = 1500;
        dragon.highlightedUntil = now + this.gameConfig.highlightDurationSec * 1000;
        dragon.lastCommandAt = now;
        this.addFeedback({
          type: "recall",
          x: dragon.x,
          y: dragon.y - 70,
          text: dragon.rosesPlanted
            ? `Chào ${dragon.displayName}! Bạn đã trồng ${dragon.rosesPlanted} hoa`
            : `✨ ${dragon.displayName} trở về!`,
          species: dragon.species,
          createdAt: now,
          durationMs: 1800,
        });
      }
      this.lodDirty = true;
      return;
    }

    if (!dragon) return;

    dragon.displayName = sanitized.displayName;
    dragon.highlightedUntil = now + this.gameConfig.highlightDurationSec * 1000;
    dragon.lastCommandAt = now;

    const bounds = this.getPlayableWalkBounds();
    if (this.bossHp > 0 && this.gameConfig.cyclePhases[this.phaseIndex].id === "boss" &&
        (cmd.id === "attack" || cmd.id === "fire")) {
      const hit = Math.min(this.bossHp, cmd.id === "fire" ? 20 : 12);
      this.bossHp -= hit;
      this.damage.set(event.userId, (this.damage.get(event.userId) ?? 0) + hit);
      this.addFeedback({type:"skill", x:540, y:550, createdAt:now, durationMs:1400,
        text: dragon.displayName + " −" + hit + " HP"});
      if (this.bossHp === 0) {
        for (const id of this.damage.keys()) this.grantExp(this.dragons.get(id)!, 50, now);
      }
    }
    if (cmd.id === "fly") {
      dragon.state = "fly";
      dragon.stateStartedAt = now;
      dragon.stateDurationMs = 4500;
      dragon.targetX = this.randRange(bounds.x + 40, bounds.x + bounds.width - 40);
      dragon.targetY = this.randRange(bounds.y + 10, bounds.y + 160);
      this.addFeedback({
        type: "command_ack",
        x: dragon.x,
        y: dragon.y - 60,
        text: `🪽 ${dragon.displayName} bay lên!`,
        species: dragon.species,
        createdAt: now,
        durationMs: 1500,
      });
    } else if (cmd.id === "fire" || cmd.id === "attack") {
      dragon.state = "attack";
      dragon.stateStartedAt = now;
      dragon.stateDurationMs = 2200;
      const skillName =
        dragon.species === "fire"
          ? "🔥 Phun lửa!"
          : dragon.species === "ice"
          ? "❄️ Hơi băng!"
          : "🌿 Bão lá!";
      this.addFeedback({
        type: "skill",
        x: dragon.x + dragon.facing * 50,
        y: dragon.y - 30,
        text: skillName,
        species: dragon.species,
        createdAt: now,
        durationMs: 1600,
      });
    } else {
      dragon.state = "happy";
      dragon.stateStartedAt = now;
      dragon.stateDurationMs = 2200;
      this.addFeedback({
        type: "command_ack",
        x: dragon.x,
        y: dragon.y - 60,
        text: `✨ ${dragon.displayName}!`,
        species: dragon.species,
        createdAt: now,
        durationMs: 1400,
      });
    }

    this.grantExp(dragon, 5, now);
    this.lodDirty = true;
  }

  private grantExp(dragon: DragonEntity, amount: number, now: number): void {
    this.changed.add(dragon.playerId);
    dragon.exp += amount;
    if (dragon.state === "egg") return;
    while (dragon.level < 19) {
      const needed = Math.floor(
        this.gameConfig.expFormula.base * Math.pow(Math.max(1, dragon.level), this.gameConfig.expFormula.exponent)
      );
      if (dragon.exp < needed) break;
      dragon.exp -= needed;
      dragon.level += 1;
      const prevStage = dragon.stage;
      if (dragon.level >= 19) dragon.stage = "emperor";
      else if (dragon.level >= 16) dragon.stage = "celestial";
      else if (dragon.level >= 13) dragon.stage = "ancient";
      else if (dragon.level >= 10) dragon.stage = "teen";
      else if (dragon.level >= 5) dragon.stage = "young";
      else if (dragon.level >= 1) dragon.stage = "hatchling";

      if (dragon.stage !== prevStage) {
        this.addFeedback({
          type: "level_up",
          x: dragon.x,
          y: dragon.y - 75,
          text: `🌟 ${dragon.displayName} tiến hóa cấp ${dragon.level}!`,
          species: dragon.species,
          createdAt: now,
          durationMs: 2500,
        });
      }
    }
  }

  private addFeedback(fb: Omit<VisualFeedback, "id">): void {
    this.feedbacks.push({
      ...fb,
      id: `fb_${this.tickCount}_${this.feedbacks.length}_${Math.floor(this.rand() * 1000)}`,
    });
    if (this.feedbacks.length > 40) {
      this.feedbacks.shift();
    }
  }

  public step(dtMs: number): void {
    if (this.isPaused) return;
    this.tickCount++;
    const now = this.now();
    const dtSec = dtMs / 1000;

    // 1. Update 10-minute cycle
    this.phaseElapsedSec += dtSec;
    const currentPhase = this.gameConfig.cyclePhases[this.phaseIndex];
    if (this.phaseElapsedSec >= currentPhase.durationSec) {
      this.phaseElapsedSec -= currentPhase.durationSec;
      this.phaseIndex = (this.phaseIndex + 1) % this.gameConfig.cyclePhases.length;
      if (this.gameConfig.cyclePhases[this.phaseIndex].id === "boss") {
        this.damage.clear();
        const active = [...this.dragons.values()].filter(d => now - d.lastCommandAt < 90000).length;
        this.bossHp = this.bossMax = Math.max(120, Math.min(6000, active * 85));
      }
      if (this.phaseIndex === 0) {
        this.cycleNumber++;
      }
    }

    // 2. Spotlight state machine
    this.updatePersonal(now);
    this.updateSpotlight(now);

    // 3. Keep visible dragons moving even after their owners stop typing.
    if (this.lodDirty) this.recomputeLodTiers(now);
    const visible = new Set(this.visible);
    const bounds = this.getPlayableWalkBounds();
    for (const dragon of this.dragons.values()) {
      if (visible.has(dragon) || dragon.state === "egg" || dragon.state === "spotlight") {
        this.updateDragon(dragon, dtSec, now, bounds);
        this.changed.add(dragon.playerId);
      }
    }

    // 4. Expire feedbacks
    this.feedbacks = this.feedbacks.filter((f) => now - f.createdAt < f.durationMs);

    if (this.tickCount % 200 === 0) {
      for (const [k, t] of this.cooldowns) if (t <= now) this.cooldowns.delete(k);
      for (const [k, times] of this.userTimes) if (now - times[times.length-1] >= 60000) this.userTimes.delete(k);
      for (const [k, t] of this.recentAnonymous) if (t <= this.clock.now()) this.recentAnonymous.delete(k);
    }
    // 5. Periodic LOD refresh
    if (this.tickCount % 10 === 0) {
      this.lodDirty = true;
    }
  }

  private updatePersonal(now: number) {
    for (const item of this.personalGifts) {
      if (now >= item.endsAt) {
        for (const req of [item.request, ...(item.also ?? [])]) this.ledger.transition(req, "completed");
        this.lodDirty = true;
      }
    }
    this.personalGifts = this.personalGifts.filter(item => now < item.endsAt);
    // One presentation at a time. Stage gifts go first, then one personal scene gets a turn.
    if (!this.spotlightEnabled || this.personalGifts.length || this.activeSpotlight ||
        (this.spotlightQueue.length && !this.owedPersonal) || !this.personalQueue.length) return;
    // A backlog shares one short thank-you scene instead of adding more scenes.
    const rush = this.personalQueue.length >= 5;
    const batch = [this.personalQueue.shift()!];
    while (rush && batch.length < 5) {
      const index = this.personalQueue.findIndex(r => !batch.some(b => b.playerId === r.playerId));
      if (index < 0) break;
      batch.push(this.personalQueue.splice(index, 1)[0]);
    }
    let leadVariant = 0;
    for (const [i, request] of batch.entries()) {
      const d = this.dragons.get(request.playerId);
      const rose = request.giftKey === "rose";
      const variant = rose ? (d?.rosePose ?? 0) % 8 : (d?.celebrations ?? 0) % 3;
      if (i === 0) leadVariant = variant;
      if (d && !request.replay) {
        d.celebrations = ((d.celebrations ?? 0) + 1) % 3;
        if (rose) d.rosePose = (variant + 1) % 8;
        if (rose) d.flowerUntil = now + 60000;
        this.changed.add(d.playerId);
      }
      this.ledger.transition(request, "playing");
    }
    const [request, ...also] = batch;
    this.personalGifts = [{ request, variant: leadVariant, startedAt: now,
      endsAt: now + (rush ? 2400 : request.spotlightSeconds * 1000), ...(also.length ? { also } : {}) }];
    this.owedPersonal = false;
    this.lodDirty = true;
  }

  private updateSpotlight(now: number): void {
    if (!this.activeSpotlight && (this.personalGifts.length || (this.owedPersonal && this.personalQueue.length))) return;
    if (!this.activeSpotlight && this.spotlightQueue.length > 0 && this.spotlightEnabled) {
      // Age out of tier priority so a stream of high-tier gifts cannot starve older entries.
      let index = 0;
      for (const [i, item] of this.spotlightQueue.entries()) {
        if (now - item.receivedAt >= 15000 && item.receivedAt < this.spotlightQueue[index].receivedAt) index = i;
      }
      const next = this.spotlightQueue.splice(index, 1)[0];
      this.lodDirty = true;
      this.changed.add(next.playerId);
      this.ledger.transition(next, "playing");
      const dragon = this.dragons.get(next.playerId);
      const returnX = dragon ? dragon.x : this.layoutConfig.anchors.hatchPoint.x;
      const returnY = dragon ? dragon.y : this.layoutConfig.anchors.hatchPoint.y + 80;
      const totalMs = next.spotlightSeconds * 1000;

      this.owedPersonal = true;
      this.activeSpotlight = {
        request: next,
        phase: "entering",
        startedAt: now,
        phaseStartedAt: now,
        endsAt: now + totalMs,
        returnX,
        returnY,
      };

      if (dragon && dragon.state !== "egg") {
        dragon.state = "spotlight";
        dragon.stateStartedAt = now;
        dragon.stateDurationMs = totalMs;
        dragon.targetX = this.layoutConfig.anchors.hatchPoint.x;
        dragon.targetY = this.layoutConfig.anchors.hatchPoint.y - 20;
      }
      return;
    }

    if (!this.activeSpotlight) return;

    const sp = this.activeSpotlight;
    const elapsed = now - sp.startedAt;
    const total = sp.endsAt - sp.startedAt;
    const dragon = this.dragons.get(sp.request.playerId);

    const enterMs = Math.min(700, total * 0.18);
    const exitMs = Math.min(700, total * 0.18);
    const revealMs = sp.request.unlockKey ? Math.min(2400, total * 0.3) : 0;

    if (elapsed >= total) {
      this.changed.add(sp.request.playerId);
      this.ledger.transition(sp.request, "completed");
      if (dragon?.state === "spotlight") {
        dragon.state = "idle";
        dragon.stateStartedAt = now;
        dragon.stateDurationMs = 2500;
      }
      this.activeSpotlight = null;
      return;
    }

    if (elapsed < enterMs) {
      sp.phase = "entering";
    } else if (elapsed >= total - exitMs) {
      sp.phase = "exiting";
      if (dragon) {
        dragon.targetX = sp.returnX;
        dragon.targetY = sp.returnY;
      }
    } else if (revealMs > 0 && elapsed >= total - exitMs - revealMs) {
      sp.phase = "reward_reveal";
    } else {
      sp.phase = "performing";
    }
  }

  private updateDragon(
    d: DragonEntity,
    dtSec: number,
    now: number,
    bounds: { x: number; y: number; width: number; height: number }
  ): void {
    // Expire temporary aura
    if (d.activeAuraUntil && now >= d.activeAuraUntil) {
      d.activeAuraKey = undefined;
      d.activeAuraUntil = undefined;
    }

    if (d.state === "egg") {
      const elapsed = now - d.stateStartedAt;
      d.eggHatchProgress = Math.min(1, elapsed / Math.max(1000, d.stateDurationMs));
      if (d.eggHatchProgress >= 1) {
        d.stage = "hatchling";
        d.level = 1;
        d.state = "happy";
        this.grantExp(d, 0, now);
        d.stateStartedAt = now;
        d.stateDurationMs = 2500;
        this.addFeedback({
          type: "hatch",
          x: d.x,
          y: d.y - 75,
          text: `🐣 Chào mừng ${d.displayName}!`,
          species: d.species,
          createdAt: now,
          durationMs: 2600,
        });
      }
      return;
    }

    if (d.state === "spotlight") {
      // Glide smoothly to target stage spot or back
      const dx = d.targetX - d.x;
      const dy = d.targetY - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const speed = 380;
        const stepDist = Math.min(dist, speed * dtSec);
        d.x += (dx / dist) * stepDist;
        d.y += (dy / dist) * stepDist;
        if (Math.abs(dx) > 2) d.facing = dx >= 0 ? 1 : -1;
      } else {
        d.facing = 1;
      }
      return;
    }

    if (now - d.stateStartedAt >= d.stateDurationMs) {
      this.pickNextAutonomousState(d, now, bounds);
    }

    const speedFactor =
      d.personality === "agile" ? 1.2 : d.personality === "lazy" ? 0.75 : 1.0;

    if (d.state === "walk" || d.state === "fly") {
      const baseSpeed = d.state === "fly" ? 120 : 70;
      const speed = baseSpeed * speedFactor;
      const dx = d.targetX - d.x;
      const dy = d.targetY - d.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 6) {
        d.vx = (dx / dist) * speed;
        d.vy = (dy / dist) * speed;
        d.x += d.vx * dtSec;
        d.y += d.vy * dtSec;
        if (Math.abs(dx) > 2) d.facing = dx >= 0 ? 1 : -1;
      } else {
        d.vx = 0;
        d.vy = 0;
      }
    } else {
      d.vx = 0;
      d.vy = 0;
    }

    const clamped = clampPointToRect(d.x, d.y, bounds, 16);
    d.x = clamped.x;
    d.y = clamped.y;
  }

  private pickNextAutonomousState(
    d: DragonEntity,
    now: number,
    bounds: { x: number; y: number; width: number; height: number }
  ): void {
    const r = this.rand();
    d.stateStartedAt = now;

    if (r < 0.35) {
      d.state = "idle";
      d.stateDurationMs = Math.floor(this.randRange(2500, 5000));
    } else if (r < 0.72) {
      d.state = "walk";
      d.stateDurationMs = Math.floor(this.randRange(3000, 6000));
      d.targetX = this.randRange(bounds.x + 20, bounds.x + bounds.width - 20);
      d.targetY = this.randRange(bounds.y + 40, bounds.y + bounds.height - 20);
    } else if (r < 0.90) {
      d.state = "fly";
      d.stateDurationMs = Math.floor(this.randRange(3000, 5000));
      d.targetX = this.randRange(bounds.x + 20, bounds.x + bounds.width - 20);
      d.targetY = this.randRange(bounds.y, bounds.y + 180);
    } else {
      d.state = "happy";
      d.stateDurationMs = 2200;
    }
  }

  private recomputeLodTiers(now: number): void {
    const spotlightPlayerId = this.activeSpotlight?.request.playerId;
    const performers = new Set(this.personalGifts.map(g => g.request.playerId));
    const list = Array.from(this.dragons.values());
    list.sort((a, b) => {
      if (a.playerId === spotlightPlayerId) return -1;
      if (b.playerId === spotlightPlayerId) return 1;
      if (performers.has(a.playerId) !== performers.has(b.playerId)) return performers.has(a.playerId) ? -1 : 1;
      const aHot = a.highlightedUntil > now || a.state === "egg" ? 1 : 0;
      const bHot = b.highlightedUntil > now || b.state === "egg" ? 1 : 0;
      if (aHot !== bHot) return bHot - aHot;
      return b.lastCommandAt - a.lastCommandAt;
    });

    this.visible = list.slice(0, 40);
    this.lodDirty = false;
    for (let i = 0; i < list.length; i++) {
      if (i < this.gameConfig.maxHighlightedDragons) {
        list[i].lodTier = "highlighted";
      } else if (i < this.gameConfig.maxDetailedDragons) {
        list[i].lodTier = "detailed";
      } else {
        list[i].lodTier = "compact";
      }
    }
  }

  public getSnapshot(displayOnly = false): WorldSnapshot {
    const now = this.now();
    const phase = this.gameConfig.cyclePhases[this.phaseIndex];
    if (this.lodDirty) this.recomputeLodTiers(now);
    const dragons = displayOnly ? this.visible : Array.from(this.dragons.values());
    const instructionIndex =
      Math.floor(now / 1000 / this.gameConfig.instructionRotateSec) %
      Math.max(1, this.commandsConfig.commands.length);

    return {
      boss: phase.id === "boss" || phase.id === "reward" ? {
        hp: this.bossHp, maxHp: this.bossMax,
        leaders: [...this.damage].sort((a,b) => b[1]-a[1]).slice(0,3)
          .map(([id, damage]) => ({name:this.dragons.get(id)!.displayName, damage})),
      } : undefined,
      tick: this.tickCount,
      now,
      cycleNumber: this.cycleNumber,
      phase,
      phaseElapsedSec: this.phaseElapsedSec,
      phaseRemainingSec: Math.max(0, phase.durationSec - this.phaseElapsedSec),
      instructionIndex,
      isTestMode: this.isTestMode,
      isPaused: this.isPaused,
      effectsEnabled: this.spotlightEnabled,
      weather: this.weather,
      dragons,
      feedbacks: this.feedbacks,
      activeSpotlight: this.activeSpotlight,
      spotlightQueue: [...this.spotlightQueue],
      personalGifts: [...this.personalGifts],
      personalQueue: [...this.personalQueue],
      garden: {...this.garden},
      unknownGiftLog: [...this.unknownGiftLog],
      stats: {
        totalProfiles: this.dragons.size,
        activeDragons: dragons.length,
        highlightedCount: dragons.filter((d) => d.lodTier === "highlighted").length,
        detailedCount: dragons.filter((d) => d.lodTier !== "compact").length,
        compactCount: dragons.filter((d) => d.lodTier === "compact").length,
        commandsProcessed: this.commandsProcessed,
        giftsProcessed: this.giftsProcessed,
      },
    };
  }
}
