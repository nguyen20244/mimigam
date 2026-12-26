import { LiveStore } from "./storage.js";
import { connectTikFinity } from "./tikfinity.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import cors from "@fastify/cors";
import { WebSocketServer, WebSocket } from "ws";
import type {
  AdapterStatus,
  CommandsConfig,
  GameConfig,
  GiftsConfig,
  LayoutConfig,
  WorldSnapshot,
} from "@dragonverse/shared";
import { DragonWorld } from "@dragonverse/game-logic";
import { ManualAdapter, SimulationAdapter } from "@dragonverse/event-adapters";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../../..");

function loadJson<T>(relPath: string): T {
  const full = path.join(rootDir, relPath);
  return JSON.parse(fs.readFileSync(full, "utf-8")) as T;
}

const gameConfig = loadJson<GameConfig>("config/game.json");
const layoutConfig = loadJson<LayoutConfig>("config/layout.json");
const commandsConfig = loadJson<CommandsConfig>("config/commands.json");
const giftsConfig = loadJson<GiftsConfig>("config/gifts.json");

const world = new DragonWorld(gameConfig, layoutConfig, commandsConfig, undefined, giftsConfig);
const liveMode = process.env.DRAGONVERSE_LIVE === "1";
world.setTestMode(!liveMode);
if (!liveMode) world.seedDemoDragons(20);
const store = liveMode ? new LiveStore(world, process.env.DRAGONVERSE_DATA_DIR || path.join(rootDir, "data")) : null;
const tikfinity = store ? connectTikFinity(giftsConfig, evt => store.receive(evt)) : null;
if (store) {
  setInterval(() => store.save(), 5000);
  setInterval(() => store.snapshot().catch(err => console.error("Backup failed", err)), 300000);
  const shutdown = () => { store.close(); process.exit(0); };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

const simAdapter = new SimulationAdapter(2500);
const manualAdapter = new ManualAdapter();

let simStatus: AdapterStatus = {
  id: "simulation",
  connected: false,
  mode: "simulation",
  message: "Chưa bật",
};
let clientFps = 60;
let overlayEnabled = false;
let overlayMockUi = true;

simAdapter.onEvent((evt) => world.handleEvent(evt));
simAdapter.onStatus((s) => {
  simStatus = s;
});
manualAdapter.onEvent((evt) => world.handleEvent(evt));

if (!liveMode) {
  await manualAdapter.start();
  await simAdapter.start();
}

const fastify = Fastify({ logger: false });
await fastify.register(cors, {
  origin: [/^http:\/\/127\.0\.0\.1(:\d+)?$/, /^http:\/\/localhost(:\d+)?$/],
});

fastify.addHook("onRequest", async (req, reply) => {
  const route = req.routeOptions.url;
  if (liveMode && (route?.startsWith("/api/manual/") || route === "/api/simulation/toggle" || route === "/api/control/seed")) {
    return reply.code(403).send({ error: "Đã khóa mô phỏng khi LIVE" });
  }
});

function frame() {
  const snap = world.getSnapshot(true);
  // Combo membership is private bookkeeping, not part of the renderer payload.
  if (snap.activeSpotlight) {
    snap.activeSpotlight = { ...snap.activeSpotlight, request: { ...snap.activeSpotlight.request, sourceIds: undefined } };
  }
  snap.personalGifts = snap.personalGifts.map(g => ({ ...g, request: {...g.request, sourceIds: undefined}, also: g.also?.map(r => ({...r, sourceIds: undefined})) }));
  const waitingNames = snap.personalQueue.map(r => r.senderDisplayName);
  snap.personalQueue = [];
  snap.spotlightQueue = snap.spotlightQueue.map(r => ({ ...r, sourceIds: undefined }));
  snap.feedbacks = snap.feedbacks.slice(-12);
  snap.unknownGiftLog = [];
  return { type: "snapshot", payload: snap, waitingNames, volume: world.volume };
}

const wss = new WebSocketServer({ noServer: true });
const clients = new Set<WebSocket>();

wss.on("connection", (ws) => {
  clients.add(ws);
  ws.send(JSON.stringify(frame()));
  ws.send(
    JSON.stringify({
      type: "overlay",
      enabled: overlayEnabled,
      mockUi: overlayMockUi,
    })
  );

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === "video-error" && world.failVideo(msg.eventId)) store?.save();
      if (msg.type === "telemetry" && typeof msg.fps === "number") {
        clientFps = msg.fps;
      }
    } catch {
      // ignore
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
  });
});

function broadcast(data: unknown): void {
  const payload = JSON.stringify(data);
  for (const c of clients) {
    if (c.readyState === WebSocket.OPEN && c.bufferedAmount < 256 * 1024) {
      c.send(payload);
    }
  }
}

// Fixed 20 Hz logic loop
const fixedMs = Math.round(1000 / gameConfig.logicTickHz);
let ticks = 0;
setInterval(() => {
  world.step(fixedMs);
  if (clients.size && ++ticks % 2 === 0) broadcast(frame());
}, fixedMs);

// API Routes
fastify.get<{Querystring:{offset?:string}}>("/api/status", async req => {
  const snap = world.getSnapshot(true);
  const offset = Math.max(0, Math.floor(Number(req.query.offset) || 0));
  const summary = (r: (typeof world.history)[number]) => ({
    id: r.eventId, sentAt: r.sentAt, playback: r.playback, name: r.senderDisplayName,
    gift: r.giftDisplayName, count: r.giftCount,
  });
  const mem = process.memoryUsage();
  return {
    fps: clientFps,
    volume: world.volume,
    enabled: world.enabled,
    pending: world.waiting,
    overflow: world.overflow,
    limited: world.limited,
    history: world.history.map(summary),
    outstanding: world.ledger.outstanding,
    missed: world.ledger.page(offset, 20).map(summary),
    memoryMb: Math.round(mem.rss / 1024 / 1024),
    simStatus,
    tikfinity,
    overlayEnabled,
    overlayMockUi,
    snapshotStats: snap.stats,
    phase: snap.phase,
    phaseRemainingSec: Math.ceil(snap.phaseRemainingSec),
    cycleNumber: snap.cycleNumber,
    isPaused: snap.isPaused,
    weather: snap.weather,
    isTestMode: snap.isTestMode,
    activeSpotlight: snap.activeSpotlight && { ...snap.activeSpotlight, request: { ...snap.activeSpotlight.request, sourceIds: undefined } },
    personalPlaying: snap.personalGifts.length,
    personalWaiting: snap.personalQueue.length,
    flowers: snap.garden.flowers,
    spotlightQueueLength: snap.spotlightQueue.length,
    unknownGiftCount: snap.unknownGiftLog.length,
  };
});

fastify.post<{ Body: { enabled: boolean } }>("/api/simulation/toggle", async (req) => {
  if (req.body?.enabled) {
    await simAdapter.start();
  } else {
    await simAdapter.stop();
  }
  return { ok: true, simStatus };
});

fastify.post<{ Body: { userId?: string; displayName: string; text: string } }>(
  "/api/manual/comment",
  async (req) => {
    const ts = Date.now();
    const name = (req.body?.displayName || "Người xem").trim();
    const userId = req.body?.userId || `manual_${name.toLowerCase().replace(/\s+/g, "_")}`;
    manualAdapter.emit({
      type: "comment",
      eventId: `man_${ts}_${Math.random().toString(36).slice(2, 7)}`,
      userId,
      displayName: name,
      text: req.body?.text || "rồng",
      ts,
      source: "manual",
    });
    return { ok: true };
  }
);

fastify.post<{
  Body: {
    userId?: string;
    displayName: string;
    giftName: string;
    coins: number;
    repeat?: number;
  };
}>("/api/manual/gift", async (req) => {
  const ts = Date.now();
  const name = (req.body?.displayName || "Người xem").trim();
  const userId = req.body?.userId || `manual_${name.toLowerCase().replace(/\s+/g, "_")}`;
  const giftName = (req.body?.giftName || "Hoa Hồng").trim();
  const coins = Math.max(1, Number(req.body?.coins ?? 1));
  const repeat = Math.max(1, Number(req.body?.repeat ?? 1));
  manualAdapter.emit({
    type: "gift",
    eventId: `gift_${ts}_${Math.random().toString(36).slice(2, 7)}`,
    userId,
    displayName: name,
    giftId: giftName.toLowerCase().replace(/\s+/g, "_"),
    giftName,
    coins,
    repeat,
    streakEnd: true,
    ts,
    source: "manual",
  });
  return { ok: true };
});

fastify.post("/api/control/backup", async () => ({ok: await store?.snapshot() ?? false}));
fastify.post<{Body:{id:string}}>("/api/control/replay", async req => {
  const ok = world.replay(req.body?.id);
  if (ok) store?.save();
  return { ok };
});
fastify.post<{Body:{volume:number}}>("/api/control/volume", async req => {
  if (!Number.isFinite(req.body?.volume)) return {ok:false};
  world.volume = Math.min(1, Math.max(0, req.body.volume));
  store?.save();
  return {ok:true};
});

fastify.post("/api/control/spotlight/skip", async () => {
  world.skipActiveSpotlight();
  store?.save();
  return { ok: true };
});

fastify.post<{ Body: { enabled: boolean } }>("/api/control/spotlight/toggle", async (req) => {
  world.setSpotlightEnabled(Boolean(req.body?.enabled));
  store?.save();
  return { ok: true };
});

fastify.post<{ Body: { paused: boolean } }>("/api/control/pause", async (req) => {
  world.setPaused(Boolean(req.body?.paused));
  store?.save();
  return { ok: true, isPaused: Boolean(req.body?.paused) };
});

fastify.post<{ Body: { weather: WorldSnapshot["weather"] } }>(
  "/api/control/weather",
  async (req) => {
    const w = req.body?.weather || "clear";
    world.setWeather(w);
    return { ok: true, weather: w };
  }
);

fastify.post<{ Body: { enabled: boolean; mockUi?: boolean } }>(
  "/api/control/overlay",
  async (req) => {
    overlayEnabled = Boolean(req.body?.enabled);
    overlayMockUi = req.body?.mockUi ?? true;
    broadcast({
      type: "overlay",
      enabled: overlayEnabled,
      mockUi: overlayMockUi,
    });
    return { ok: true, overlayEnabled, overlayMockUi };
  }
);

fastify.post<{ Body: { count?: number } }>("/api/control/seed", async (req) => {
  const count = Math.min(100, Math.max(1, Number(req.body?.count ?? 20)));
  world.seedDemoDragons(count);
  return { ok: true, count };
});

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";

await fastify.listen({ port, host });
fastify.server.on("upgrade", (request, socket, head) => {
  if (request.url === "/ws") {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  } else {
    socket.destroy();
  }
});

console.log(`[DRAGONVERSE SERVER] Listening at http://${host}:${port}`);
