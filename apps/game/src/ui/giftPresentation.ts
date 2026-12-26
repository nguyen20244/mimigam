import type { GiftMappingEntry } from "@dragonverse/shared";
import config from "../../../../config/gifts.json";

const FALLBACK = { name: "Quà tặng", tint: 0xffefad };
const warned = new Set<string>();

/** Display name and colour come from config/gifts.json; unknown keys never throw. */
export function giftStyle(giftKey: string, displayName = "") {
  const p = (config.giftMappings as GiftMappingEntry[]).find(m => m.giftKey === giftKey)?.presentation;
  const valid = /^#[0-9a-f]{6}$/i.test(p?.color ?? "");
  if ((!p?.name || !valid) && !warned.has(giftKey)) {
    warned.add(giftKey);
    console.warn(`[gift] thiếu presentation cho "${giftKey}"; dùng mặc định`);
  }
  return { name: p?.name || displayName || FALLBACK.name, tint: valid ? parseInt(p!.color!.slice(1), 16) : FALLBACK.tint };
}

/** Truncate by grapheme so combined emoji stay whole. */
export function clipText(text: string, max: number) {
  const parts = Array.from(new Intl.Segmenter("vi", { granularity: "grapheme" }).segment(text), s => s.segment);
  return parts.length > max ? parts.slice(0, max - 1).join("") + "…" : text;
}
