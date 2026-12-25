import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import type { GiftsConfig, LiveEvent } from "@dragonverse/shared";

function field(value: unknown): string {
  if (typeof value === "string") return value.trim().slice(0, 128);
  return Number.isSafeInteger(value) ? String(value) : "";
}

export function parseTikFinity(raw: string, config: GiftsConfig): LiveEvent | null {
  let frame;
  try {
    // Numeric TikTok IDs may exceed the safe integer range. Preserve the original digits.
    frame = JSON.parse(raw, (key: string, value: unknown, context?: {source?: string}) => {
      if (["userId", "msgId", "groupId"].includes(key) && typeof value === "number" &&
          !Number.isSafeInteger(value) && context?.source && /^\d+$/.test(context.source)) return context.source;
      return value;
    });
  } catch {
    return null;
  }
  const data = frame?.data;
  if (!data || data.isTest || data.isTestEvent) return null;
  const user = field(data.userId) || field(data.uniqueId);
  if (!user) return null;
  const base = {
    userId: "tiktok:" + user,
    displayName: field(data.nickname) || field(data.uniqueId) || "Người xem",
    source: "tikfinity",
    ts: Date.now(),
    eventId: "tikfinity:" + frame.event + ":" + (field(data.msgId) || randomUUID()),
  };
  if (frame.event === "chat") {
    const text = field(data.comment);
    return text ? { ...base, type: "comment", text } : null;
  }
  if (frame.event !== "gift") return null;
  // Streak updates carry cumulative counts. Only grant the final total.
  if (Number(data.giftType) === 1 && ![true, 1, "1", "true"].includes(data.repeatEnd)) return null;
  const giftId = field(data.giftId);
  const name = field(data.giftName);
  if (!giftId && !name) return null;
  const mapping = config.giftMappings.find(g => g.tiktokIds?.includes(giftId))
    ?? config.giftMappings.find(g => g.aliases.some(a => a.toLowerCase() === name.toLowerCase()));
  const repeat = Number(data.repeatCount ?? 1);
  if (!Number.isSafeInteger(repeat) || repeat < 1 || repeat > 99999) return null;
  const coins = Number(data.diamondCount);
  const id = field(data.msgId) || field(data.groupId);
  const time = field(data.createTime) || field(data.timestamp);
  const eventId = id ? "tikfinity:gift:" + id
    : time ? JSON.stringify(["gift", user, giftId || name, repeat, time])
    : "untracked:" + base.eventId;
  return {
    ...base, eventId, type: "gift", giftId, repeat, streakEnd: true,
    giftName: mapping?.aliases[0] || name || "Quà #" + giftId,
    coins: Number.isSafeInteger(coins) && coins > 0 ? coins : mapping?.expectedCoins ?? 0,
  };
}

export function connectTikFinity(config: GiftsConfig, emit: (event: LiveEvent) => boolean) {
  const status = { connected: false, comments: 0, gifts: 0, lastGiftId: "" };
  function connect() {
    const socket = new WebSocket("ws://127.0.0.1:21213/", {
      handshakeTimeout: 5000, maxPayload: 1024 * 1024,
    });
    socket.on("open", () => { status.connected = true; });
    socket.on("message", raw => {
      const event = parseTikFinity(raw.toString(), config);
      if (!event || !emit(event)) return;
      if (event.type === "comment") status.comments++;
      if (event.type === "gift") {
        status.gifts++;
        status.lastGiftId = event.giftId;
      }
    });
    socket.on("error", () => socket.terminate());
    socket.on("close", () => {
      status.connected = false;
      setTimeout(connect, 3000);
    });
  }
  connect();
  return status;
}
