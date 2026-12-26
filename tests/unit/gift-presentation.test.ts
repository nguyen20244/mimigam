import { describe, expect, it, vi } from "vitest";
import gifts from "../../config/gifts.json";
import commands from "../../config/commands.json";
import game from "../../config/game.json";
import layout from "../../config/layout.json";
import type { CommandsConfig, GameConfig, GiftMappingEntry, GiftsConfig, LayoutConfig } from "@dragonverse/shared";
import { clipText, giftStyle } from "../../apps/game/src/ui/giftPresentation.js";
import { DragonWorld, PERSONAL_GIFT_KEYS } from "../../packages/game-logic/src/world.js";
import { parseTikFinity } from "../../apps/server/src/tikfinity.js";
import { SimulatedClock } from "../../packages/shared/src/index.js";

const mappings = gifts.giftMappings as GiftMappingEntry[];

describe("gift presentation", () => {
  it("gives every configured key a name, a colour and a renderer path", () => {
    for (const m of mappings) {
      expect(m.presentation?.name, m.giftKey).toBeTruthy();
      expect(m.presentation?.color, m.giftKey).toMatch(/^#[0-9a-f]{6}$/);
      expect(PERSONAL_GIFT_KEYS.has(m.giftKey) || Boolean(m.videoUrl), m.giftKey).toBe(true);
    }
    for (const key of PERSONAL_GIFT_KEYS) expect(mappings.some(m => m.giftKey === key), key).toBe(true);
  });
  it("falls back for unknown or empty keys", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(giftStyle("unknown_x", "X").name).toBe("X");
    expect(giftStyle("").name).toBeTruthy();
    warn.mockRestore();
  });
  it("does not split combined emoji", () => {
    const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
    expect(clipText(family + "abcdef", 3)).toBe(family + "a\u2026");
  });
  it("logs an unmapped gift once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const world = new DragonWorld(game as GameConfig, layout as LayoutConfig, commands as CommandsConfig, new SimulatedClock(), gifts as GiftsConfig);
    for (const id of ["1", "2"]) world.handleEvent(parseTikFinity(JSON.stringify({ event: "gift",
      data: { userId: id, nickname: "Mai", giftId: 999999, giftName: "Mystery", repeatCount: 1, msgId: id } }), gifts as GiftsConfig)!);
    expect(warn.mock.calls.filter(c => String(c[0]).includes("Mystery"))).toHaveLength(1);
    expect(world.getSnapshot().spotlightQueue).toHaveLength(2);
    warn.mockRestore();
  });
});
