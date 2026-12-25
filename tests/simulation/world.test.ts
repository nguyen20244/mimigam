import { describe, expect, it } from "vitest";
import gameJson from "../../config/game.json" with { type: "json" };
import layoutJson from "../../config/layout.json" with { type: "json" };
import commandsJson from "../../config/commands.json" with { type: "json" };
import giftsJson from "../../config/gifts.json" with { type: "json" };
import type { CommandsConfig, GameConfig, GiftsConfig, LayoutConfig } from "@dragonverse/shared";
import { SimulatedClock } from "../../packages/shared/src/index.js";
import { DragonWorld } from "../../packages/game-logic/src/index.js";

const gameConfig = gameJson as GameConfig;
const layoutConfig = layoutJson as LayoutConfig;
const commandsConfig = commandsJson as CommandsConfig;
const giftsConfig = giftsJson as GiftsConfig;

describe("DragonWorld Spotlight & Presentation", () => {
  it("spawns egg on 'rồng' command, shows <1s feedback, and hatches in 10s", () => {
    const clock = new SimulatedClock(1_700_000_000_000);
    const world = new DragonWorld(gameConfig, layoutConfig, commandsConfig, clock, giftsConfig);

    world.handleEvent({
      type: "comment",
      eventId: "e1",
      userId: "viewer_1",
      displayName: "Minh Khôi",
      text: "rồng",
      ts: clock.now(),
      source: "simulation",
    });

    let snap = world.getSnapshot();
    expect(snap.dragons).toHaveLength(1);
    expect(snap.dragons[0].state).toBe("egg");
    expect(snap.feedbacks.length).toBeGreaterThan(0);

    for (let i = 0; i < 200; i++) {
      clock.advance(50);
      world.step(50);
    }

    snap = world.getSnapshot();
    expect(snap.dragons[0].stage).toBe("hatchling");
    expect(snap.dragons[0].level).toBe(1);
    expect(snap.dragons[0].state).toBe("happy");
  });

  it("enforces LOD tiers for 30+ dragons (max 8 highlighted, max 25 detailed)", () => {
    const clock = new SimulatedClock();
    const world = new DragonWorld(gameConfig, layoutConfig, commandsConfig, clock, giftsConfig);
    world.seedDemoDragons(35);

    const snap = world.getSnapshot();
    expect(snap.stats.activeDragons).toBe(35);
    expect(snap.stats.highlightedCount).toBe(8);
    expect(snap.stats.detailedCount).toBe(25);
    expect(snap.stats.compactCount).toBe(10);
  });

  it("queues spotlights one-at-a-time, prioritizes higher tier, groups combos, and tracks unlocks honestly", () => {
    const clock = new SimulatedClock(1_700_000_000_000);
    const world = new DragonWorld(gameConfig, layoutConfig, commandsConfig, clock, giftsConfig);

    // 1. Rose (Tier A) starts spotlight
    world.handleEvent({
      type: "gift",
      eventId: "g1",
      userId: "u1",
      displayName: "Minh Khôi",
      giftId: "rose",
      giftName: "Rose",
      coins: 1,
      repeat: 1,
      streakEnd: true,
      ts: clock.now(),
      source: "manual",
    });
    clock.advance(50);
    world.step(50);

    let snap = world.getSnapshot();
    expect(snap.personalGifts[0]?.request.giftKey).toBe("rose");

    // 2. While Rose is running, send Galaxy (Tier C) twice from u2 (combo) + unknown gift from u3
    world.handleEvent({
      type: "gift",
      eventId: "g2",
      userId: "u2",
      displayName: "Bảo Ngọc",
      giftId: "galaxy",
      giftName: "Galaxy",
      coins: 1000,
      repeat: 1,
      streakEnd: false,
      ts: clock.now(),
      source: "manual",
    });
    world.handleEvent({
      type: "gift",
      eventId: "g3",
      userId: "u2",
      displayName: "Bảo Ngọc",
      giftId: "galaxy",
      giftName: "Galaxy",
      coins: 1000,
      repeat: 1,
      streakEnd: true,
      ts: clock.now(),
      source: "manual",
    });
    world.handleEvent({
      type: "gift",
      eventId: "g4",
      userId: "u3",
      displayName: "Tuấn Anh",
      giftId: "mystery_box",
      giftName: "Quà Lạ",
      coins: 0,
      repeat: 1,
      streakEnd: true,
      ts: clock.now(),
      source: "manual",
    });

    snap = world.getSnapshot();
    // Queue has 2 items (u2 combo merged into 1, u3 fallback) with Tier C prioritized first
    expect(snap.spotlightQueue).toHaveLength(2);
    expect(snap.spotlightQueue[0].giftKey).toBe("galaxy");
    expect(snap.spotlightQueue[0].giftCount).toBe(2);
    expect(snap.spotlightQueue[0].alreadyOwnedUnlock).toBe(false); // first-time unlock in this combo
    expect(snap.unknownGiftLog).toHaveLength(1);
    expect(snap.unknownGiftLog[0].giftName).toBe("Quà Lạ");

    // Advance so Rose finishes & Galaxy starts, then u2 sends another Galaxy -> alreadyOwnedUnlock must be true
    for (let i = 0; i < 100; i++) {
      clock.advance(50);
      world.step(50);
    }
    world.handleEvent({
      type: "gift",
      eventId: "g5",
      userId: "u2",
      displayName: "Bảo Ngọc",
      giftId: "galaxy",
      giftName: "Galaxy",
      coins: 1000,
      repeat: 1,
      streakEnd: true,
      ts: clock.now(),
      source: "manual",
    });
    snap = world.getSnapshot();
    const g5Item = snap.spotlightQueue.find((q) => q.eventId === "g5");
    expect(g5Item?.alreadyOwnedUnlock).toBe(true);
  });
});
