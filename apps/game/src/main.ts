import { IslandPlay } from "./ui/IslandPlay.js";
import { PersonalStage } from "./ui/PersonalStage.js";
import { presentGift, setVolume, syncPersonalSound } from "./ui/GiftSound.js";
import { Application, Container } from "pixi.js";
import type {
  CommandsConfig,
  GameConfig,
  LayoutConfig,
  QualityPreset,
  WorldSnapshot,
} from "@dragonverse/shared";
import { DragonWorld } from "@dragonverse/game-logic";
import { IslandMap } from "./scene/IslandMap.js";
import { DragonSprite } from "./entities/DragonSprite.js";
import { FullscreenGiftEffect } from "./ui/FullscreenGiftEffect.js";
import { HudLayer } from "./ui/HudLayer.js";
import { SafeZoneOverlay } from "./ui/SafeZoneOverlay.js";

// Load default configs bundled by Vite
import gameConfigJson from "../../../config/game.json";
import layoutConfigJson from "../../../config/layout.json";
import commandsConfigJson from "../../../config/commands.json";

const gameConfig = gameConfigJson as GameConfig;
const layoutConfig = layoutConfigJson as LayoutConfig;
const commandsConfig = commandsConfigJson as CommandsConfig;

async function bootstrap(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const isObsMode = params.get("obs") === "1";
  const isPreviewMode = params.get("preview") === "1";
  const urlOverlayOverride = !isObsMode && params.get("overlay") === "1";
  const initialOverlay = urlOverlayOverride;
  const qualityParam = (params.get("quality") as QualityPreset) || gameConfig.qualityPreset;

  const reducedMotion = params.get("fx") === "low" || qualityParam === "low" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const root = document.getElementById("game-root")!;

  const app = new Application();
  await app.init({
    width: layoutConfig.canvasWidth,
    height: layoutConfig.canvasHeight,
    backgroundColor: 0x10142d,
    antialias: qualityParam !== "low",
    resolution: qualityParam === "low" ? 0.67 : 1,
    powerPreference: "high-performance",
  });
  root.appendChild(app.canvas);

  const islandMap = new IslandMap();
  islandMap.setQuality(qualityParam);

  const dragonLayer = new Container();
  const fullscreenEffect = new FullscreenGiftEffect(reducedMotion);
  const hudLayer = new HudLayer(layoutConfig, commandsConfig);
  const safeOverlay = new SafeZoneOverlay(layoutConfig);
  safeOverlay.setEnabled(initialOverlay, isPreviewMode || initialOverlay);

  const islandPlay = new IslandPlay();
  const personalStage = new PersonalStage(reducedMotion);
  app.stage.addChild(islandMap, fullscreenEffect, dragonLayer, islandPlay, hudLayer, personalStage, safeOverlay);

  let pageStarted = 0;
  let pageIndex = 0;
  const waiting = document.getElementById("waiting")!;
  const tribute = document.getElementById("tribute")!;
  const videoEl = document.getElementById("gift-video-layer") as HTMLVideoElement;
  const sender = document.getElementById("tribute-name")!;
  const gift = document.getElementById("tribute-gift")!;
  let activeVideoEventId: string | null = null;

  function hideTribute() {
    tribute.hidden = true;
    videoEl.style.display = "none";
  }
  videoEl.onended = hideTribute;
  function reportVideoError(eventId: string) {
    if (activeVideoEventId !== eventId) return;
    hideTribute();
    if (isObsMode && ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "video-error", eventId }));
    }
  }
  videoEl.ontimeupdate = () => {
    if (videoEl.duration - videoEl.currentTime < 0.45) tribute.style.opacity = "0";
  };

  const bossUp = () => latestSnapshot.phase.id === "boss" && Boolean(latestSnapshot.boss?.hp);

  function syncVideo(sp: WorldSnapshot["activeSpotlight"]) {
    // A full-frame video would cover the boss.
    if (bossUp()) { videoEl.pause(); hideTribute(); }
    const eventId = sp?.request.eventId ?? null;
    if (eventId === activeVideoEventId) return;
    activeVideoEventId = eventId;
    const elapsed = sp ? Math.max(0, (latestSnapshot.now - sp.startedAt) / 1000) : 0;
    const hue = presentGift(sp?.request, elapsed);
    videoEl.style.filter = hue ? "hue-rotate(" + hue + "deg)" : "none";
    videoEl.onerror = null;
    videoEl.pause();
    hideTribute();
    if (!sp?.request.videoUrl || elapsed >= 7 || bossUp() || reducedMotion) return;

    const req = sp.request;
    sender.textContent = req.senderDisplayName;
    sender.style.fontSize = req.senderDisplayName.length > 12 ? "5.5cqw" : "8cqw";
    gift.textContent = req.giftDisplayName + " × " + req.giftCount;
    videoEl.onerror = () => reportVideoError(req.eventId);
    videoEl.src = sp.request.videoUrl;
    videoEl.currentTime = elapsed;
    tribute.style.opacity = "1";
    videoEl.play().then(() => {
      if (latestSnapshot.personalGifts.length || bossUp()) { videoEl.pause(); return; }
      if (activeVideoEventId !== eventId) return;
      videoEl.style.display = "block";
      tribute.hidden = false;
      tribute.animate([{ opacity: 0 }, { opacity: 1 }], 380);
      sender.animate([{ transform: "translateY(25%)", opacity: 0 },
        { transform: "translateY(0)", opacity: 1 }], 650);
    }).catch(error => {
      if (error.name !== "AbortError") reportVideoError(req.eventId);
    });
  }

  // Local fallback world (used when standalone or before WS connects)
  const localWorld = new DragonWorld(gameConfig, layoutConfig, commandsConfig);
  if (!isObsMode) localWorld.seedDemoDragons(20);

  let latestSnapshot: WorldSnapshot = localWorld.getSnapshot();
  let wsConnected = false;

  // Connect to local server WebSocket if available
  const wsUrl = `ws://${window.location.hostname || "127.0.0.1"}:3000/ws`;
  let ws: WebSocket | null = null;
  const connectWs = () => {
    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        wsConnected = true;
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string);
          if (msg.type === "snapshot") {
            latestSnapshot = msg.payload as WorldSnapshot;
            if (typeof msg.volume === "number") setVolume(msg.volume);
            syncVideo(latestSnapshot.isPaused ? null : latestSnapshot.activeSpotlight);
            if (latestSnapshot.isPaused || latestSnapshot.personalGifts.length || latestSnapshot.activeSpotlight || !latestSnapshot.effectsEnabled) islandPlay.cancel();
            syncPersonalSound(latestSnapshot);
            const names: string[] = msg.waitingNames ?? latestSnapshot.personalQueue.map(r => r.senderDisplayName);
            waiting.hidden = !names.length || latestSnapshot.isPaused;
            if (!names.length) pageStarted = 0;
            else if (!pageStarted || latestSnapshot.now - pageStarted >= 1800) {
              pageIndex = pageStarted ? (pageIndex + 2) % names.length : 0;
              pageStarted = latestSnapshot.now;
            }
            if (pageIndex >= names.length) pageIndex = 0;
            waiting.textContent = "Cảm ơn " + names.slice(pageIndex,pageIndex+2).join(", ") + " · Đang chờ " + names.length;
            if (latestSnapshot.personalGifts.length && !tribute.hidden) { videoEl.pause(); hideTribute(); }
          } else if (msg.type === "overlay" && !isObsMode) {
            if (!urlOverlayOverride || msg.enabled) {
              safeOverlay.setEnabled(Boolean(msg.enabled), Boolean(msg.mockUi ?? true));
            }
          } else if (msg.type === "quality") {
            islandMap.setQuality(msg.preset as QualityPreset);
          }
        } catch {
          // ignore malformed message
        }
      };
      ws.onclose = () => {
        wsConnected = false;
        syncVideo(null);
        islandPlay.cancel();
        syncPersonalSound();
        waiting.hidden = true;
        setTimeout(connectWs, 3000);
      };
    } catch {
      wsConnected = false;
    }
  };
  connectWs();

  // Listen to postMessage from Dashboard iframe if embedded
  window.addEventListener("message", (ev) => {
    if (isObsMode) return;
    if (ev.data?.type === "TOGGLE_OVERLAY") {
      safeOverlay.setEnabled(Boolean(ev.data.enabled), Boolean(ev.data.mockUi ?? true));
    }
  });

  // Sprite pools
  const dragonSprites = new Map<string, DragonSprite>();

  // Fixed 20 Hz fallback tick + render loop
  let accumulatorMs = 0;
  const fixedDtMs = 1000 / gameConfig.logicTickHz;
  let fpsFrames = 0;
  let fpsTimer = 0;
  let currentFps = 60;
  let lowQuality = qualityParam === "low";
  let slowMs = 0;
  app.ticker.maxFPS = gameConfig.maxFps;

  app.ticker.add((ticker) => {
    const dtMs = Math.min(100, ticker.deltaMS);
    const dtSec = dtMs / 1000;

    if (!wsConnected) {
      accumulatorMs += dtMs;
      while (accumulatorMs >= fixedDtMs) {
        localWorld.step(fixedDtMs);
        accumulatorMs -= fixedDtMs;
      }
      latestSnapshot = localWorld.getSnapshot();
    }

    if (latestSnapshot.isPaused) return;
    const rendered = lowQuality ? latestSnapshot.dragons.slice(0, gameConfig.maxDetailedDragons) : latestSnapshot.dragons;
    // Update map
    islandMap.update(dtSec, latestSnapshot.weather);

    // Sync dragons
    const activeDragonIds = new Set(rendered.map((d) => d.id));
    for (const [id, sprite] of dragonSprites.entries()) {
      if (!activeDragonIds.has(id)) {
        dragonLayer.removeChild(sprite);
        sprite.destroy({ children: true });
        dragonSprites.delete(id);
      }
    }
    for (const d of rendered) {
      let sprite = dragonSprites.get(d.id);
      if (!sprite) {
        sprite = new DragonSprite(d);
        dragonLayer.addChild(sprite);
        dragonSprites.set(d.id, sprite);
      }
      sprite.scale.set(1);
      sprite.rotation = sprite.zIndex = 0;
      sprite.sync(d, dtSec);
      sprite.alpha = latestSnapshot.personalGifts.length ? .32 : 1;
      sprite.wearFlower((d.flowerUntil ?? 0) > latestSnapshot.now);
      sprite.visible = !latestSnapshot.personalGifts.some(g => g.request.playerId === d.playerId);
    }

    const playing = islandPlay.sync(latestSnapshot, dragonSprites);
    // Depth sort dragons by Y for 2.5D layering
    dragonLayer.children.sort((a, b) => a.zIndex - b.zIndex || a.y - b.y);

    // Sync Fullscreen Gift Effect
    fullscreenEffect.sync(latestSnapshot, dtSec);

    // Sync HUD
    hudLayer.sync(latestSnapshot, dtSec, playing);
    personalStage.sync(latestSnapshot, dtSec);

    // FPS telemetry
    fpsFrames++;
    fpsTimer += ticker.elapsedMS;
    if (fpsTimer >= 1000) {
      currentFps = Math.round((fpsFrames * 1000) / fpsTimer);
      slowMs = currentFps < gameConfig.autoDowngradeFpsThreshold && !document.hidden ? slowMs + fpsTimer : 0;
      if (!lowQuality && slowMs >= gameConfig.autoDowngradeDurationSec * 1000) {
        lowQuality = true;
        islandMap.setQuality("low");
        app.renderer.resolution = 0.67;
        app.ticker.maxFPS = gameConfig.targetFps;
      }
      fpsFrames = 0;
      fpsTimer = 0;
      if (wsConnected && ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "telemetry", fps: currentFps }));
      }
    }
  });

  // Expose debug handle for automated Playwright verification
  (window as unknown as Record<string, unknown>).__DRAGONVERSE__ = {
    getFps: () => currentFps,
    getSnapshot: () => latestSnapshot,
    setOverlay: (enabled: boolean, mockUi = true) => {
      if (!isObsMode) safeOverlay.setEnabled(enabled, mockUi);
    },
  };
}

bootstrap().catch((err) => {
  console.error("Failed to start DRAGONVERSE LIVE game:", err);
});
