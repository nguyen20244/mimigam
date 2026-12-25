import { Container, Graphics } from "pixi.js";
import type { WorldSnapshot } from "@dragonverse/shared";

interface FullscreenParticle {
  gfx: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  phase: number;
}

/**
 * Hiệu ứng trình diễn toàn màn hình 1080×1920 khi có quà tặng Spotlight.
 * Tự động chạy mượt trên WebGL (không cần file video ngoài), đồng thời hỗ trợ lớp <video> nếu có file .mp4/.webm.
 */
export class FullscreenGiftEffect extends Container {
  private bgWash = new Graphics();
  private beamsGfx = new Graphics();
  private ringsGfx = new Graphics();
  private particleLayer = new Container();
  private particles: FullscreenParticle[] = [];
  private animTime = 0;
  private activeId: string | null = null;

  constructor() {
    super();
    this.visible = false;
    this.addChild(this.bgWash, this.beamsGfx, this.ringsGfx, this.particleLayer);

    // Pre-allocate 36 reusable particles (zero GC churn)
    for (let i = 0; i < 36; i++) {
      const gfx = new Graphics();
      gfx.circle(0, 0, 5 + (i % 4) * 2).fill(0xffffff);
      this.particleLayer.addChild(gfx);
      this.particles.push({
        gfx,
        x: ((i * 173) % 1080),
        y: ((i * 251) % 1920),
        vx: ((i % 5) - 2) * 18,
        vy: -90 - (i % 6) * 35,
        scale: 0.6 + (i % 4) * 0.25,
        phase: i * 0.5,
      });
    }
  }

  public sync(snapshot: WorldSnapshot, dtSec: number): void {
    const sp = snapshot.activeSpotlight;
    if (!sp) {
      this.visible = false;
      this.activeId = null;
      return;
    }

    this.visible = true;
    this.animTime += dtSec;

    const req = sp.request;
    if (this.activeId !== req.eventId) {
      this.activeId = req.eventId;
      this.animTime = 0;
    }

    const total = Math.max(1, sp.endsAt - sp.startedAt);
    const elapsed = Math.max(0, snapshot.now - sp.startedAt);
    const remaining = Math.max(0, sp.endsAt - snapshot.now);

    // Smooth fade-in (400ms) and fade-out (600ms)
    const fadeIn = Math.min(1, elapsed / 400);
    const fadeOut = Math.min(1, remaining / 600);
    const intensity = Math.min(fadeIn, fadeOut);

    const primaryColor =
      req.tier === "D"
        ? 0xffd166
        : req.tier === "C"
        ? 0xa855f7
        : req.tier === "B"
        ? 0x22d3ee
        : 0xf472b6;
    const secondaryColor =
      req.tier === "D"
        ? 0xff5a36
        : req.tier === "C"
        ? 0x22d3ee
        : req.tier === "B"
        ? 0x34d399
        : 0xffd166;

    // 1. Fullscreen ambient wash (1080×1920)
    this.bgWash.clear();
    const washAlpha = req.tier === "D" ? 0.26 : req.tier === "C" ? 0.2 : 0.12;
    this.bgWash
      .rect(0, 0, 1080, 1920)
      .fill({ color: primaryColor, alpha: washAlpha * intensity });

    // 2. Fullscreen sweeping light beams / pillars
    this.beamsGfx.clear();
    const beamCount = req.tier === "D" ? 6 : req.tier === "C" ? 4 : 2;
    for (let i = 0; i < beamCount; i++) {
      const sway = Math.sin(this.animTime * 1.6 + i * 1.3) * 140;
      const topX = 180 + (i * 720) / Math.max(1, beamCount - 1) + sway;
      const botX = topX - sway * 1.4;
      const beamW = req.tier === "D" ? 130 : 90;
      this.beamsGfx
        .moveTo(topX - beamW * 0.4, 0)
        .lineTo(topX + beamW * 0.4, 0)
        .lineTo(botX + beamW, 1920)
        .lineTo(botX - beamW, 1920)
        .closePath()
        .fill({
          color: i % 2 === 0 ? primaryColor : secondaryColor,
          alpha: (req.tier === "D" ? 0.16 : 0.11) * intensity,
        });
    }

    // 3. Expanding fullscreen cosmic / celebration rings from stage center
    this.ringsGfx.clear();
    const cx = 540;
    const cy = 690;
    const ringCount = req.tier === "D" ? 3 : req.tier === "C" ? 2 : 1;
    for (let r = 0; r < ringCount; r++) {
      const cycle = ((this.animTime * 0.55 + r / ringCount) % 1);
      const radius = 80 + cycle * 950;
      const ringAlpha = (1 - cycle) * 0.55 * intensity;
      this.ringsGfx
        .circle(cx, cy, radius)
        .stroke({ color: r % 2 === 0 ? primaryColor : secondaryColor, width: 6 * (1 - cycle) + 2, alpha: ringAlpha });
    }

    // 4. Fullscreen rising glowing particles
    const activeParticles = req.tier === "D" ? 36 : req.tier === "C" ? 26 : req.tier === "B" ? 16 : 10;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (i >= activeParticles) {
        p.gfx.visible = false;
        continue;
      }
      p.gfx.visible = true;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      if (p.y < -20) p.y = 1940;
      if (p.x < -20) p.x = 1100;
      if (p.x > 1100) p.x = -20;

      p.gfx.x = p.x;
      p.gfx.y = p.y;
      p.gfx.scale.set(p.scale * (0.85 + 0.25 * Math.sin(this.animTime * 5 + p.phase)));
      p.gfx.tint = i % 2 === 0 ? primaryColor : secondaryColor;
      p.gfx.alpha = 0.75 * intensity;
    }
  }
}
