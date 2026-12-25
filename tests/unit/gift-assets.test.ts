import { statSync } from "node:fs";
import { expect, it } from "vitest";
import gifts from "../../config/gifts.json" with { type: "json" };

it.each(gifts.giftMappings)("has matching media for $giftKey", gift => {
  const root = "apps/game/public";
  expect(statSync(root + "/sounds/" + gift.giftKey + ".mp3").size).toBeGreaterThan(0);
  expect(gift.presentation.label).toBeTruthy();
  expect(Boolean(gift.videoUrl)).toBe(["C", "D"].includes(gift.tier));
  if (gift.videoUrl) {
    expect(statSync(root + gift.videoUrl).size).toBeGreaterThan(0);
    expect(gift.spotlightSeconds).toBeGreaterThanOrEqual(7);
  }
});

it("maps the five large gifts to separate clips", () => {
  const clips = gifts.giftMappings.map(g => g.videoUrl).filter(Boolean);
  expect(new Set(clips).size).toBe(5);
});

it.each(["chirp","crunch","sneeze","flap"])("ships a short character sound for %s", action=>{
  const size=statSync("apps/game/public/sounds/dragon-"+action+".wav").size;
  // Mono 24 kHz PCM, 16 bits, between 0.3 and 0.8 seconds.
  expect(size-44).toBeGreaterThan(14400);
  expect(size-44).toBeLessThan(38400);
});
