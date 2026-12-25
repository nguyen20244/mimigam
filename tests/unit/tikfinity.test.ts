import { expect, it } from "vitest";
import { parseTikFinity } from "../../apps/server/src/tikfinity.js";
import gifts from "../../config/gifts.json" with { type: "json" };
import type { GiftsConfig } from "@dragonverse/shared";

function parse(event: string, data: object) {
  return parseTikFinity(JSON.stringify({
    event, data: { userId: "42", nickname: "Minh", msgId: "100", ...data },
  }), gifts as GiftsConfig);
}

it("passes TikFinity commands to the existing command matcher", () => {
  expect(parse("chat", { comment: " RỒNG " })).toMatchObject({
    type: "comment", text: "RỒNG", userId: "tiktok:42", source: "tikfinity",
  });
});

it("uses the ID before the display name and ignores partial combos", () => {
  const gift = { giftId: 11046, giftName: "Rose", giftType: 1, repeatCount: 3 };
  expect(parse("gift", { ...gift, repeatEnd: false })).toBeNull();
  expect(parse("gift", { ...gift, repeatEnd: true })).toMatchObject({
    giftId: "11046", giftName: "Galaxy", repeat: 3, coins: 1000,
  });
});

it("keeps unknown gifts and rejects malformed, test and unrelated messages", () => {
  expect(parse("gift", { giftId: 999999 })).toMatchObject({ giftName: "Quà #999999" });
  expect(parse("gift", { giftId: 5655, isTest: true })).toBeNull();
  expect(parse("like", {})).toBeNull();
  expect(parseTikFinity("{", gifts as GiftsConfig)).toBeNull();
});

it("preserves numeric message IDs beyond the JS safe integer range", () => {
  const raw = '{"event":"gift","data":{"userId":7900000000000000123,"msgId":7900000000000000456,"giftId":5655}}';
  expect(parseTikFinity(raw, gifts as GiftsConfig)).toMatchObject({
    userId: "tiktok:7900000000000000123", eventId: "tikfinity:gift:7900000000000000456",
  });
});
