import { Container, Graphics } from "pixi.js";
import type { WorldSnapshot } from "@dragonverse/shared";
import { giftStyle } from "./giftPresentation.js";

const TIERS = { A: { radius: 100, count: 6 }, B: { radius: 130, count: 10 }, C: { radius: 165, count: 16 }, D: { radius: 220, count: 24 } };

/** Soft halo and a capped set of reused particles around the gifter's dragon only. */
export class FullscreenGiftEffect extends Container {
  private halo = new Graphics();
  private particles: Graphics[] = [];
  private time = 0;
  private activeId: string | null = null;

  constructor(private reduced = false) {
    super();
    this.visible = false;
    this.addChild(this.halo);
    for (let i = 0; i < 24; i++) {
      const dot = new Graphics().circle(0, 0, 4 + (i % 3) * 2).fill(0xffffff);
      this.particles.push(dot);
      this.addChild(dot);
    }
  }

  public sync(snapshot: WorldSnapshot, dtSec: number): void {
    const sp = snapshot.activeSpotlight;
    const dragon = sp && snapshot.dragons.find(d => d.playerId === sp.request.playerId);
    this.visible = Boolean(sp && dragon);
    if (!sp || !dragon) {
      this.activeId = null;
      return;
    }
    if (this.activeId !== sp.request.eventId) {
      this.activeId = sp.request.eventId;
      this.time = 0;
    }
    this.time += dtSec;
    const { radius, count } = TIERS[sp.request.tier];
    const { tint } = giftStyle(sp.request.giftKey, sp.request.giftDisplayName);
    this.alpha = Math.max(0, Math.min(1, (snapshot.now - sp.startedAt) / 400, (sp.endsAt - snapshot.now) / 600));
    this.position.set(dragon.x, dragon.y - 30);
    this.halo.clear()
      .circle(0, 0, radius).fill({ color: tint, alpha: 0.12 })
      .circle(0, 0, radius * 0.62).fill({ color: tint, alpha: 0.14 })
      .ellipse(0, 55, radius * 0.8, radius * 0.2).stroke({ color: tint, width: 5, alpha: 0.75 });
    this.particles.forEach((dot, i) => {
      dot.visible = !this.reduced && i < count;
      if (!dot.visible) return;
      const angle = i * 2.4 + this.time * 0.7;
      const reach = radius * (0.65 + (i % 4) * 0.12);
      dot.position.set(Math.cos(angle) * reach, Math.sin(angle) * reach * 0.65);
      dot.tint = tint;
      dot.alpha = 0.7;
    });
  }
}
