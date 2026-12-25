import type {
  ActiveSpotlight,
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
  private isTestMode = true;
  private spotlightEnabled = true;
  private weather: WorldSnapshot["weather"] = "clear";

  private dragons = new Map<string, DragonEntity>();
  private feedbacks: VisualFeedback[] = [];
  private activeSpotlight: ActiveSpotlight | null = null;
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
    this.isPaused = paused;
  }

  public setWeather(weather: WorldSnapshot["weather"]): void {
    this.weather = weather;
  }

  public setSpotlightEnabled(enabled: boolean): void {
    this.spotlightEnabled = enabled;
    if (!enabled && this.activeSpotlight) {
      this.skipActiveSpotlight();
    }
  }

  public skipActiveSpotlight(): void {
    if (!this.activeSpotlight) return;
    const dragon = this.dragons.get(this.activeSpotlight.request.playerId);
    if (dragon && dragon.state === "spotlight") {
      dragon.x = this.activeSpotlight.returnX;
      dragon.y = this.activeSpotlight.returnY;
      dragon.state = "idle";
      dragon.stateStartedAt = this.clock.now();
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
    const now = this.clock.now();
    const bounds = this.getPlayableWalkBounds();

    for (let i = 0; i < count; i++) {
      const playerId = `demo_${i + 1}`;
      if (this.dragons.has(playerId)) continue;
      const species = SPECIES_LIST[i % SPECIES_LIST.length];
      const stage: DragonStage = i < 6 ? "hatchling" : i < 14 ? "young" : "teen";
      const level = stage === "hatchling" ? 2 : stage === "young" ? 7 : 14;
      const initialStates: DragonState[] = ["idle", "walk", "fly", "happy"];
      const state = initialStates[i % initialStates.length];
      const x = this.randRange(bounds.x + 40, bounds.x + bounds.width - 40);
      const y = this.randRange(bounds.y + 60, bounds.y + bounds.height - 40);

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
    this.recomputeLodTiers(now);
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
    this.processedEventIds.add(event.eventId);
    if (this.processedEventIds.size > 5000) {
      const first = this.processedEventIds.values().next().value;
      if (first) this.processedEventIds.delete(first);
    }

    if (event.type === "comment") {
      this.handleComment(event);
    } else if (event.type === "gift") {
      this.handleGift(event);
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
    const now = this.clock.now();
    const sanitized = sanitizeDisplayName(event.displayName, event.userId);
    const repeat = Math.max(1, event.repeat);
    const mapping = this.findGiftMapping(event.giftName, event.giftId);
    const isUnknown = mapping === null;

    if (isUnknown) {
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

    if (!this.spotlightEnabled) {
      this.recomputeLodTiers(now);
      return;
    }

    const request: GiftSpotlightRequest = {
      eventId: event.eventId,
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

    // Combo grouping: merge with existing queued item from same sender + same giftKey
    const existingQueued = this.spotlightQueue.find(
      (q) => q.playerId === request.playerId && q.giftKey === request.giftKey
    );
    if (existingQueued) {
      existingQueued.giftCount += request.giftCount;
      existingQueued.personalXp += request.personalXp;
      if (request.coinValue && existingQueued.coinValue) {
        existingQueued.coinValue += request.coinValue;
      }
    } else {
      this.spotlightQueue.push(request);
      this.spotlightQueue.sort(
        (a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier] || a.receivedAt - b.receivedAt
      );
    }

    this.recomputeLodTiers(now);
  }

  private handleComment(event: Extract<LiveEvent, { type: "comment" }>): void {
    const now = this.clock.now();
    const cmd = matchCommand(event.text, this.commandsConfig);
    if (!cmd) return;

    const sanitized = sanitizeDisplayName(event.displayName, event.userId);
    let dragon = this.dragons.get(event.userId);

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

    this.cooldowns.set(cdKey, now + cmd.cooldownSec * 1000);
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
      } else if (dragon.state !== "spotlight") {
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
          text: `✨ ${dragon.displayName} trở về!`,
          species: dragon.species,
          createdAt: now,
          durationMs: 1800,
        });
      }
      this.recomputeLodTiers(now);
      return;
    }

    if (!dragon || dragon.state === "egg" || dragon.state === "spotlight") return;

    dragon.displayName = sanitized.displayName;
    dragon.highlightedUntil = now + this.gameConfig.highlightDurationSec * 1000;
    dragon.lastCommandAt = now;

    const bounds = this.getPlayableWalkBounds();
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
    } else if (cmd.id === "fire") {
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
    this.recomputeLodTiers(now);
  }

  private grantExp(dragon: DragonEntity, amount: number, now: number): void {
    dragon.exp += amount;
    const needed = Math.floor(
      this.gameConfig.expFormula.base *
        Math.pow(Math.max(1, dragon.level), this.gameConfig.expFormula.exponent)
    );
    if (dragon.exp >= needed && dragon.level < 19) {
      dragon.exp -= needed;
      dragon.level += 1;
      const prevStage = dragon.stage;
      if (dragon.level >= 10) dragon.stage = "teen";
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
    const now = this.clock.now();
    const dtSec = dtMs / 1000;

    // 1. Update 10-minute cycle
    this.phaseElapsedSec += dtSec;
    const currentPhase = this.gameConfig.cyclePhases[this.phaseIndex];
    if (this.phaseElapsedSec >= currentPhase.durationSec) {
      this.phaseElapsedSec -= currentPhase.durationSec;
      this.phaseIndex = (this.phaseIndex + 1) % this.gameConfig.cyclePhases.length;
      if (this.phaseIndex === 0) {
        this.cycleNumber++;
      }
    }

    // 2. Spotlight state machine
    this.updateSpotlight(now);

    // 3. Update dragons
    const bounds = this.getPlayableWalkBounds();
    for (const dragon of this.dragons.values()) {
      this.updateDragon(dragon, dtSec, now, bounds);
    }

    // 4. Expire feedbacks
    this.feedbacks = this.feedbacks.filter((f) => now - f.createdAt < f.durationMs);

    // 5. Periodic LOD refresh
    if (this.tickCount % 10 === 0) {
      this.recomputeLodTiers(now);
    }
  }

  private updateSpotlight(now: number): void {
    if (!this.activeSpotlight && this.spotlightQueue.length > 0 && this.spotlightEnabled) {
      const next = this.spotlightQueue.shift()!;
      const dragon = this.dragons.get(next.playerId);
      const returnX = dragon ? dragon.x : this.layoutConfig.anchors.hatchPoint.x;
      const returnY = dragon ? dragon.y : this.layoutConfig.anchors.hatchPoint.y + 80;
      const totalMs = next.spotlightSeconds * 1000;

      this.activeSpotlight = {
        request: next,
        phase: "entering",
        startedAt: now,
        phaseStartedAt: now,
        endsAt: now + totalMs,
        returnX,
        returnY,
      };

      if (dragon) {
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
      if (dragon) {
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
    const list = Array.from(this.dragons.values());
    list.sort((a, b) => {
      if (a.playerId === spotlightPlayerId) return -1;
      if (b.playerId === spotlightPlayerId) return 1;
      const aHot = a.highlightedUntil > now || a.state === "egg" ? 1 : 0;
      const bHot = b.highlightedUntil > now || b.state === "egg" ? 1 : 0;
      if (aHot !== bHot) return bHot - aHot;
      return b.lastCommandAt - a.lastCommandAt;
    });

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

  public getSnapshot(): WorldSnapshot {
    const now = this.clock.now();
    const phase = this.gameConfig.cyclePhases[this.phaseIndex];
    const dragons = Array.from(this.dragons.values());
    const instructionIndex =
      Math.floor(now / 1000 / this.gameConfig.instructionRotateSec) %
      Math.max(1, this.commandsConfig.commands.length);

    return {
      tick: this.tickCount,
      now,
      cycleNumber: this.cycleNumber,
      phase,
      phaseElapsedSec: this.phaseElapsedSec,
      phaseRemainingSec: Math.max(0, phase.durationSec - this.phaseElapsedSec),
      instructionIndex,
      isTestMode: this.isTestMode,
      isPaused: this.isPaused,
      weather: this.weather,
      dragons,
      feedbacks: this.feedbacks,
      activeSpotlight: this.activeSpotlight,
      spotlightQueue: [...this.spotlightQueue],
      unknownGiftLog: [...this.unknownGiftLog],
      stats: {
        totalProfiles: dragons.length,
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
