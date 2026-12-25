import { Container, Graphics } from "pixi.js";
import type { DragonEntity } from "@dragonverse/shared";
import { SPECIES_CONFIG } from "@dragonverse/shared";

export class DragonSprite extends Container {
  private shadow = new Graphics();
  private auraGfx = new Graphics();
  private bodyGroup = new Container();
  private tail = new Graphics();
  private wingBack = new Graphics();
  private torso = new Graphics();
  private wingFront = new Graphics();
  private head = new Container();
  private eyes = new Graphics();
  private crownGfx = new Graphics();
  private eggGfx = new Graphics();
  private compactGfx = new Graphics();
  private breathGfx = new Graphics();

  private species: DragonEntity["species"];
  private stage: DragonEntity["stage"];
  private animPhase = Math.random() * Math.PI * 2;
  private smoothX = 0;
  private smoothY = 0;
  private smoothScale = 1;
  private initialized = false;

  constructor(entity: DragonEntity) {
    super();
    this.species = entity.species;
    this.stage = entity.stage;

    this.addChild(
      this.shadow,
      this.auraGfx,
      this.compactGfx,
      this.eggGfx,
      this.bodyGroup,
      this.breathGfx
    );
    this.bodyGroup.addChild(
      this.tail,
      this.wingBack,
      this.torso,
      this.wingFront,
      this.head,
      this.crownGfx
    );

    this.drawCrown();
    this.redrawParts();
    this.smoothX = entity.x;
    this.smoothY = entity.y;
    this.x = entity.x;
    this.y = entity.y;
    this.initialized = true;
  }

  private drawCrown(): void {
    this.crownGfx.clear();
    this.crownGfx
      .moveTo(4, -36)
      .lineTo(7, -48)
      .lineTo(13, -40)
      .lineTo(16, -50)
      .lineTo(20, -40)
      .lineTo(25, -48)
      .lineTo(27, -36)
      .closePath()
      .fill(0xffd166)
      .stroke({ color: 0xb45309, width: 1.8 });
    this.crownGfx.circle(16, -42, 2.2).fill(0xef4444);
    this.crownGfx.visible = false;
  }

  private redrawParts(): void {
    const cfg = SPECIES_CONFIG[this.species];

    this.shadow.clear();
    this.shadow.ellipse(0, 26, 26, 9).fill({ color: 0x000000, alpha: 0.32 });

    this.compactGfx.clear();
    this.compactGfx.circle(0, 0, 14).fill({ color: cfg.primaryColor, alpha: 0.55 });
    this.compactGfx.circle(0, 0, 8).fill({ color: cfg.secondaryColor, alpha: 0.7 });

    this.tail.clear();
    this.tail.moveTo(-14, 6)
      .quadraticCurveTo(-34, 2, -40, -10)
      .lineTo(-30, -4)
      .quadraticCurveTo(-22, 10, -12, 12)
      .closePath()
      .fill(cfg.primaryColor);
    this.tail.circle(-40, -10, 5).fill(cfg.secondaryColor);

    const wingScale = this.stage === "teen" ? 1.25 : this.stage === "young" ? 0.95 : 0.7;
    this.wingBack.clear();
    this.wingBack.moveTo(-4, -4)
      .lineTo(-22 * wingScale, -32 * wingScale)
      .lineTo(-6 * wingScale, -18 * wingScale)
      .closePath()
      .fill({ color: cfg.accentColor, alpha: 0.85 });

    this.wingFront.clear();
    this.wingFront.moveTo(0, -2)
      .lineTo(-18 * wingScale, -30 * wingScale)
      .lineTo(4 * wingScale, -16 * wingScale)
      .closePath()
      .fill(cfg.secondaryColor);

    this.torso.clear();
    this.torso.ellipse(0, 4, 20, 16).fill(cfg.primaryColor);
    this.torso.ellipse(4, 7, 13, 10).fill(cfg.bellyColor);
    this.torso.roundRect(-12, 14, 8, 12, 4).fill(cfg.primaryColor);
    this.torso.roundRect(4, 14, 8, 12, 4).fill(cfg.primaryColor);

    this.head.removeChildren();
    const headBase = new Graphics();
    headBase.circle(14, -12, 15).fill(cfg.primaryColor);
    headBase.ellipse(25, -10, 8, 6).fill(cfg.primaryColor);
    if (this.species === "fire") {
      headBase.moveTo(8, -24).lineTo(2, -38).lineTo(14, -26).closePath().fill(cfg.secondaryColor);
      headBase.moveTo(16, -24).lineTo(13, -36).lineTo(21, -24).closePath().fill(cfg.secondaryColor);
    } else if (this.species === "ice") {
      headBase.moveTo(10, -24).lineTo(6, -40).lineTo(16, -24).closePath().fill(0xe0f2fe);
      headBase.moveTo(18, -22).lineTo(20, -34).lineTo(23, -21).closePath().fill(0x22d3ee);
    } else {
      headBase.ellipse(10, -30, 5, 10).fill(0xa7f3d0);
      headBase.ellipse(18, -28, 4, 8).fill(0x34d399);
    }
    this.head.addChild(headBase, this.eyes);
    this.drawEyes("normal");
  }

  private drawEyes(mood: "normal" | "happy"): void {
    this.eyes.clear();
    if (mood === "happy") {
      this.eyes.moveTo(16, -11).lineTo(19, -15).lineTo(23, -11).stroke({ color: 0x10142d, width: 2.5 });
    } else {
      this.eyes.circle(19, -13, 4.2).fill(0xffffff);
      this.eyes.circle(20, -13, 2.3).fill(0x10142d);
      this.eyes.circle(21, -14, 1.0).fill(0xffffff);
    }
  }

  private drawEgg(progress: number, dtPhase: number): void {
    const cfg = SPECIES_CONFIG[this.species];
    this.eggGfx.clear();
    this.eggGfx.ellipse(0, 0, 22, 28).fill(cfg.bellyColor);
    this.eggGfx.ellipse(0, 0, 22, 28).stroke({ color: cfg.primaryColor, width: 3 });
    this.eggGfx.circle(-7, -8, 5).fill(cfg.primaryColor);
    this.eggGfx.circle(8, 4, 6).fill(cfg.secondaryColor);
    this.eggGfx.circle(-4, 14, 4).fill(cfg.accentColor);

    if (progress > 0.35) {
      this.eggGfx
        .moveTo(-6, -10)
        .lineTo(2, -3)
        .lineTo(-4, 5)
        .lineTo(6, 12)
        .stroke({ color: 0x10142d, width: 2.5 });
    }
    if (progress > 0.7) {
      this.eggGfx
        .moveTo(8, -14)
        .lineTo(1, -6)
        .lineTo(10, 2)
        .stroke({ color: 0x10142d, width: 2.5 });
    }

    const wobbleAmp = progress > 0.75 ? 0.16 : 0.06;
    this.eggGfx.rotation = Math.sin(dtPhase * (progress > 0.75 ? 14 : 5)) * wobbleAmp;
  }

  public sync(entity: DragonEntity, dtSec: number): void {
    if (entity.species !== this.species || entity.stage !== this.stage) {
      this.species = entity.species;
      this.stage = entity.stage;
      this.redrawParts();
    }

    this.animPhase += dtSec;

    if (!this.initialized) {
      this.smoothX = entity.x;
      this.smoothY = entity.y;
      this.initialized = true;
    } else {
      const lerp = Math.min(1, dtSec * 14);
      this.smoothX += (entity.x - this.smoothX) * lerp;
      this.smoothY += (entity.y - this.smoothY) * lerp;
    }

    this.x = this.smoothX;
    this.y = this.smoothY;

    if (entity.lodTier === "compact" && entity.state !== "spotlight") {
      this.compactGfx.visible = true;
      this.eggGfx.visible = false;
      this.bodyGroup.visible = false;
      this.breathGfx.visible = false;
      this.shadow.visible = false;
      this.auraGfx.visible = false;
      this.compactGfx.y = Math.sin(this.animPhase * 3) * 4;
      return;
    }

    this.compactGfx.visible = false;
    this.shadow.visible = true;

    if (entity.state === "egg") {
      this.eggGfx.visible = true;
      this.bodyGroup.visible = false;
      this.breathGfx.visible = false;
      this.auraGfx.visible = false;
      this.drawEgg(entity.eggHatchProgress, this.animPhase);
      return;
    }

    this.eggGfx.visible = false;
    this.bodyGroup.visible = true;

    const baseStageScale =
      this.stage === "teen" ? 1.18 : this.stage === "young" ? 1.04 : 0.9;
    const targetScale = entity.state === "spotlight" ? baseStageScale * 1.4 : baseStageScale;
    this.smoothScale += (targetScale - this.smoothScale) * Math.min(1, dtSec * 8);
    this.bodyGroup.scale.set(this.smoothScale * entity.facing, this.smoothScale);
    this.shadow.scale.set(this.smoothScale);

    // Personal Skin / Aura & Crown
    this.crownGfx.visible = Boolean(entity.hasCrown);
    const auraKey = entity.activeAuraKey;
    if (auraKey || entity.state === "spotlight") {
      this.auraGfx.visible = true;
      this.auraGfx.clear();
      const auraColor =
        auraKey === "aura_galaxy" || auraKey === "skin_universe"
          ? 0xa855f7
          : auraKey === "aura_ocean"
          ? 0x22d3ee
          : 0xffd166;
      const pulseR = (34 + Math.sin(this.animPhase * 5) * 4) * (entity.state === "spotlight" ? 1.45 : 1);
      this.auraGfx.circle(0, 0, pulseR).fill({ color: auraColor, alpha: 0.2 });
      this.auraGfx.circle(0, 0, pulseR * 1.16).stroke({ color: auraColor, width: 2.5, alpha: 0.65 });
    } else {
      this.auraGfx.visible = false;
    }

    const t = this.animPhase;
    this.breathGfx.clear();
    this.breathGfx.visible = false;
    this.bodyGroup.rotation = 0;

    if (entity.state === "spotlight") {
      this.bodyGroup.y = -18 + Math.sin(t * 5) * 7;
      this.wingFront.rotation = Math.sin(t * 10) * 0.45;
      this.wingBack.rotation = -Math.sin(t * 10) * 0.4;
      this.tail.rotation = Math.sin(t * 6) * 0.22;
      this.drawEyes("happy");
    } else if (entity.state === "fly") {
      this.bodyGroup.y = -28 + Math.sin(t * 7) * 8;
      this.wingFront.rotation = Math.sin(t * 14) * 0.65;
      this.wingBack.rotation = -Math.sin(t * 14) * 0.55;
      this.tail.rotation = Math.sin(t * 6) * 0.15;
      this.shadow.scale.set(0.65);
      this.drawEyes("normal");
    } else if (entity.state === "walk") {
      this.bodyGroup.y = Math.abs(Math.sin(t * 8)) * -5;
      this.wingFront.rotation = Math.sin(t * 4) * 0.1;
      this.wingBack.rotation = 0;
      this.tail.rotation = Math.sin(t * 8) * 0.2;
      this.drawEyes("normal");
    } else if (entity.state === "happy" || entity.state === "evolve") {
      this.bodyGroup.y = Math.abs(Math.sin(t * 9)) * -10;
      this.wingFront.rotation = Math.sin(t * 10) * 0.35;
      this.tail.rotation = Math.sin(t * 10) * 0.3;
      this.drawEyes("happy");
    } else if (entity.state === "attack") {
      this.bodyGroup.y = -4;
      this.wingFront.rotation = -0.35;
      this.breathGfx.visible = true;
      const cfg = SPECIES_CONFIG[this.species];
      const len = 45 + Math.sin(t * 20) * 15;
      this.breathGfx
        .moveTo(entity.facing * 28, -10)
        .lineTo(entity.facing * (28 + len), -24)
        .lineTo(entity.facing * (28 + len), 6)
        .closePath()
        .fill({ color: cfg.primaryColor, alpha: 0.75 });
      this.drawEyes("normal");
    } else {
      this.bodyGroup.y = Math.sin(t * 2.5) * 2;
      this.wingFront.rotation = Math.sin(t * 2.5) * 0.08;
      this.wingBack.rotation = 0;
      this.tail.rotation = Math.sin(t * 2) * 0.12;
      this.drawEyes("normal");
    }
  }
}
