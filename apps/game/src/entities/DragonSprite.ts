import { bloom, butterfly, heart } from "./GiftArt.js";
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
  private eyeMood = "";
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

  private petals = new Graphics();
  private prop = new Graphics();

  public wearFlower(on: boolean) {
    this.petals.visible = on;
  }

  // Only called on the presentation copy. Its pose never changes the simulation.
  public perform(key: string, p: number, variant: number) {
    const g = this.prop.clear();
    const wave = Math.sin(Math.PI * p);
    this.bodyGroup.scale.set(1);
    this.drawEyes(p < .29 || (variant === 7 && p < .58) ? "normal" : "happy");
    this.bodyGroup.y = -4 * Math.abs(Math.sin(p * Math.PI * (3 + variant%3)));
    this.shadow.visible = false;
    this.auraGfx.visible = false;
    if (key === "rose") {
      const approach = Math.max(0, 1 - p * 3);
      const bow = Math.sin(Math.PI * Math.min(1, Math.max(0, (p-.34)*2)));
      const sneeze = Math.max(0,1-Math.abs(p-.61)*10);
      this.head.rotation = .43*bow;
      this.petals.visible = p > .8;
      let x = 28 + 24*approach, y = -6 - 17*approach;
      let size = 8;
      switch (variant) {
        case 1: // Sniff, then sneeze a small flame
          this.head.rotation = -.32*bow+.48*sneeze;
          if (sneeze) {
            g.moveTo(31,-10).lineTo(33+30*sneeze,-15).lineTo(40,-6).fill(0xff6431);
            g.ellipse(36,-10,7*sneeze,3).fill(0xffec87);
          }
          break;
        case 2: // Flower crown and blush
          this.petals.visible = p>.3;
          this.head.rotation = .23*Math.sin(p*14);
          g.ellipse(12,-6,6,3).fill({color:0xff6d9a,alpha:wave});
          break;
        case 3: // Offer the flower to the viewer
          size += 9*bow;
          this.head.rotation = -.12*bow;
          if (bow>0) heart(g,41,-28,8*bow);
          break;
        case 4: // Cuddle
          x -= 29*bow;
          y += 12*bow;
          this.wingFront.rotation = -.9*bow;
          this.bodyGroup.rotation = -.38*bow;
          break;
        case 5: // Plant a seedling
          this.head.rotation = 0;
          y += 21*bow;
          x -= 9*bow;
          if (bow>0) {
            g.moveTo(31,17).lineTo(31,17-23*bow).stroke({width:2,color:0x32b374});
            bloom(g,31,17-23*bow,7*bow);
          }
          break;
        case 6: // Chase a windblown rose
          this.head.rotation = -.25*wave;
          x += 9*Math.sin(16*p);
          y -= 13*Math.abs(Math.sin(12*p));
          this.bodyGroup.x = 10*Math.sin(14*p);
          break;
        case 7: // A butterfly lands on the nose
          this.head.rotation = -.25*bow+.4*sneeze;
          butterfly(g,30+18*(1-bow),-21-12*(1-bow),p*4);
          break;
      }
      if (!this.petals.visible) {
        g.moveTo(x,y).lineTo(x+16,y-7).stroke({width:2,color:0x69fbb0});
        bloom(g,x+16,y-7,size);
      }
    } else if (key === "finger_heart") {
      g.ellipse(12,-6,5,2.6).fill({color:0xff5785,alpha:wave});
      this.head.rotation = -.16*wave;
      for (let i=0;i<=variant;i++) {
        const t = p*1.45-i*.2;
        if (t>0 && t<1) heart(g,33+21*t,-6-25*t,12*Math.sin(t*Math.PI));
      }
    } else if (key === "perfume") {
      this.wingFront.rotation = .7*Math.sin(27*p);
      this.bodyGroup.y -= 12*wave;
      for (let i=0;i<6;i++) bloom(g,-34+i*14,14+10*wave,4*wave,i%2?0xff88cb:0xa88aff);
      butterfly(g,41+7*Math.sin(p*12),-9+5*Math.cos(p*9),p*5);
    } else if (key === "doughnut") {
      const bite = Math.min(1,p*2.6);
      const r = Math.min(11,45*(1-bite));
      if (r>0) {
        const x = 30+29*(1-bite), y = -7-18*Math.abs(Math.sin(Math.PI*bite*2));
        g.circle(x,y,r).fill(0xf8b151).circle(x,y,r*.8).fill(0xff89af)
          .circle(x,y,r*.32).fill(0x392044);
        for(let i=0;i<6;i++) g.circle(x+.59*r*Math.sin(i+p*18),y+.59*r*Math.cos(i+p*18),1).fill(0xfff6b1);
      }
      this.torso.scale.set(1+.36*bite*wave);
      const roll = Math.min(1,Math.max(0,(p-.48)*2.4));
      this.bodyGroup.rotation = Math.PI*2*roll;
      this.bodyGroup.y -= 10*Math.sin(Math.PI*roll);
    }
  }

  constructor(entity: DragonEntity) {
    super();
    bloom(this.petals, 6, -33, 8);
    this.petals.visible = false;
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

    const outline = { color: 0x17152f, width: 1.6 };
    this.compactGfx.clear()
      .poly([-7, -5, -17, -16, -22, -6, -14, -7, -13, 1]).fill(cfg.secondaryColor)
      .ellipse(-2, 3, 12, 8).fill(cfg.primaryColor).stroke(outline)
      .circle(6, -3, 9).fill(cfg.primaryColor)
      .poly([0, -8, -2, -18, 7, -10, 10, -17, 12, -7]).fill(cfg.accentColor)
      .circle(9, -4, 3).fill(0xffffff)
      .circle(10, -4, 1.8).fill(0x14152c);

    this.tail.clear().moveTo(-12, 0)
      .bezierCurveTo(-30, 15, -41, 3, -39, -10)
      .bezierCurveTo(-46, 7, -33, 23, -11, 14)
      .closePath().fill(cfg.primaryColor).stroke(outline);
    for (let i = 0; i < 3; i++) {
      const x = -21 - i * 6;
      this.tail.poly([x, 7, x - 5, -2 - i, x - 6, 7]).fill(cfg.secondaryColor);
    }
    this.tail.poly([-39, -5, -47, -12, -40, -23, -34, -13])
      .fill(cfg.secondaryColor).stroke(outline);
    this.tail.poly([-40, -8, -43, -12, -40, -19]).fill(0xfffada);

    const rank = ["egg","hatchling","young","teen","ancient","celestial","emperor"].indexOf(this.stage);
    const wingScale = [0.7, 0.74, 0.95, 1.17, 1.25, 1.32, 1.42][rank];
    for (const wing of [this.wingBack, this.wingFront]) {
      wing.scale.set(wingScale);
      wing.clear().moveTo(-2, 1)
        .quadraticCurveTo(-8, -35, -23, -33)
        .quadraticCurveTo(-41, -30, -49, -12)
        .quadraticCurveTo(-34, -21, -32, -5)
        .quadraticCurveTo(-22, -16, -19, 0)
        .quadraticCurveTo(-10, -8, -2, 1)
        .fill(cfg.secondaryColor).stroke(outline);
      for (const [x, y] of [[-32, -6], [-19, -1]]) {
        wing.moveTo(-23, -31).quadraticCurveTo(x + 5, -22, x, y)
          .stroke({ color: cfg.primaryColor, width: 2.4 });
      }
      wing.moveTo(-3, -2).quadraticCurveTo(-11, -34, -23, -32)
        .quadraticCurveTo(-37, -29, -46, -16).stroke({ color: cfg.accentColor, width: 3 });
      wing.moveTo(-38,-19).quadraticCurveTo(-31,-29,-24,-28)
        .lineTo(-32,-13).closePath().fill({color:0xffffff,alpha:.22});
      for (const [x,y,r] of [[-27,-19,1.6],[-24,-15,1],[-15,-10,1.3]]) {
        wing.circle(x,y,r).fill({color:0xfff9d9,alpha:.85});
      }
      wing.poly([-25, -31, -21, -39, -19, -30]).fill(0xfff1be);
    }
    this.wingBack.position.set(8, -6);
    this.wingBack.alpha = 0.75;

    this.torso.clear();
    this.torso.ellipse(0, 4, 20, 16).fill(cfg.primaryColor).stroke(outline);
    this.torso.ellipse(4, 7, 13, 10).fill(cfg.bellyColor);
    for (const y of [5,9,13]) {
      this.torso.moveTo(-5,y).quadraticCurveTo(3,y+4,14,y-1)
        .stroke({color:cfg.secondaryColor,alpha:.38,width:1.15});
    }
    this.torso.roundRect(-12, 14, 8, 12, 4).fill(cfg.primaryColor);
    this.torso.roundRect(4, 14, 8, 12, 4).fill(cfg.primaryColor);

    for (const x of [-12, 4]) {
      this.torso.ellipse(x + 5, 24, 6, 3).fill(cfg.secondaryColor);
      this.torso.poly([x + 7, 23, x + 13, 26, x + 7, 26]).fill(0xfffada);
    }
    for (const child of this.head.removeChildren()) if (child !== this.eyes && child !== this.petals && child !== this.prop) child.destroy();
    const headBase = new Graphics();
    headBase.poly([10, -24, -13, -30, -6, -19, -16, -20, 0, -4, -8, -6, 8, 2])
      .fill(cfg.secondaryColor).stroke(outline);
    headBase.circle(14, -12, 15).fill(cfg.primaryColor).stroke(outline);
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
    headBase.moveTo(1,-15).quadraticCurveTo(3,-26,15,-25)
      .quadraticCurveTo(7,-22,6,-15).closePath().fill({color:0xffffff,alpha:.32});
    headBase.moveTo(1,-11).quadraticCurveTo(9,2,26,-7)
      .quadraticCurveTo(9,6,1,-11).fill({color:0x492756,alpha:.27});
    headBase.ellipse(11,-7,4,2.1).fill({color:0xff869d,alpha:.78});
    headBase.ellipse(24, -6, 9, 4.5).fill(cfg.bellyColor);
    headBase.circle(29, -12, 1.3).fill(0x17152f);
    headBase.moveTo(21, -7).quadraticCurveTo(26, -4, 32, -8).stroke(outline);
    headBase.poly([26, -6, 29, -6, 27, -2]).fill(0xffffff);
    headBase.poly([7, -23, 11, -29, 15, -23, 11, -17]).fill(cfg.accentColor);
    headBase.poly([8, -23, 11, -28, 11, -20]).fill(0xfff6c4);
    headBase.moveTo(3, -10).lineTo(10, -6).lineTo(6, -5).stroke({ color: cfg.secondaryColor, width: 2 });
    if (rank >= 3) {
      for (let x = -17; x < 0; x += 6) {
        this.torso.poly([x, 5, x + 6, 7, x + 3, 15, x - 2, 10])
          .fill(cfg.accentColor).stroke(outline);
      }
    }
    if (rank >= 4) {
      headBase.moveTo(26, -8).bezierCurveTo(40, -17, 46, 11, 51, -6)
        .stroke({ color: 0xffe389, width: 1.8 });
      headBase.poly([4,-20,-21,-36,-12,-20,-25,-26,-12,-11,3,-8]).fill(cfg.accentColor).stroke(outline);
    }
    if (rank >= 5) {
      this.wingFront.poly([-4,-7,-20,-29,-45,-37,-27,-31,-38,-42,-16,-34])
        .fill(0xfff2bc).stroke(outline);
    }
    if (rank === 6) {
      headBase.poly([0,-29,-8,-49,6,-40,12,-55,18,-40,28,-47,23,-28])
        .fill(0xffc445).stroke(outline);
      headBase.poly([7,-36,12,-45,17,-36,12,-30]).fill(0x22edff).stroke(outline);
    }
    this.head.addChild(headBase, this.eyes, this.prop, this.petals);
    this.drawEyes(this.animPhase % 3.4 < .12 ? "happy" : "normal");
  }

  private drawEyes(mood: "normal" | "happy"): void {
    if (this.eyeMood === mood) return;
    this.eyeMood = mood;
    this.eyes.clear();
    if (mood === "happy") {
      this.eyes.moveTo(16, -11).lineTo(19, -15).lineTo(23, -11).stroke({ color: 0x10142d, width: 2.5 });
    } else {
      this.eyes.ellipse(19, -14, 5, 5.8).fill(0xffffff).stroke({ color: 0x17152f, width: 1.3 });
      this.eyes.ellipse(20, -14, 3.9, 5).fill(SPECIES_CONFIG[this.species].accentColor);
      this.eyes.ellipse(20, -14, 2.5, 4).fill(0x10142d);
      this.eyes.circle(21, -16, 1.6).fill(0xffffff);
      this.eyes.circle(19,-12,.85).fill(0xd5faff);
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

    const pace = entity.personality === "lazy" ? .72 : entity.personality === "agile" ? 1.24 : 1;
    this.animPhase += dtSec * pace;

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
      this.compactGfx.scale.x = entity.facing;
      this.crownGfx.visible = false;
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
      this.stage === "hatchling" ? 0.9 : this.stage === "young" ? 1.04 : this.stage === "teen" ? 1.18 : 1.28;
    const targetScale = entity.state === "spotlight" ? baseStageScale * 1.4 : baseStageScale;
    this.smoothScale += (targetScale - this.smoothScale) * Math.min(1, dtSec * 8);
    this.bodyGroup.scale.set(this.smoothScale * entity.facing, this.smoothScale);
    this.shadow.scale.set(this.smoothScale);

    // Personal Skin / Aura & Crown
    this.crownGfx.visible = Boolean(entity.hasCrown) && this.stage !== "emperor";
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

    } else {
      this.auraGfx.visible = false;
    }

    const t = this.animPhase;
    this.breathGfx.clear();
    this.breathGfx.visible = false;
    this.bodyGroup.rotation = 0;
    this.head.rotation = entity.state === "idle" ? .07*Math.sin(t*2.5) : 0;
    this.torso.scale.y = entity.state === "idle" ? 1+.035*Math.sin(t*2.5) : 1;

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
      this.drawEyes(this.animPhase % 3.4 < .12 ? "happy" : "normal");
    } else if (entity.state === "walk") {
      this.bodyGroup.y = Math.abs(Math.sin(t * 8)) * -5;
      this.wingFront.rotation = Math.sin(t * 4) * 0.1;
      this.wingBack.rotation = 0;
      this.tail.rotation = Math.sin(t * 8) * 0.2;
      this.drawEyes(this.animPhase % 3.4 < .12 ? "happy" : "normal");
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
      this.drawEyes(this.animPhase % 3.4 < .12 ? "happy" : "normal");
    } else {
      this.bodyGroup.y = Math.sin(t * 2.5) * 2;
      this.wingFront.rotation = Math.sin(t * 2.5) * 0.08;
      this.wingBack.rotation = 0;
      this.tail.rotation = Math.sin(t * 2) * 0.12;
      this.drawEyes(this.animPhase % 3.4 < .12 ? "happy" : "normal");
    }
  }
}
