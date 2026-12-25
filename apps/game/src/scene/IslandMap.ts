import { Container, Graphics } from "pixi.js";
import type { QualityPreset, WorldSnapshot } from "@dragonverse/shared";

interface Cloud {
  gfx: Graphics;
  speed: number;
  baseY: number;
  amp: number;
  phase: number;
}

interface MagicParticle {
  gfx: Graphics;
  x: number;
  y: number;
  vy: number;
  vx: number;
  life: number;
  maxLife: number;
}

export class IslandMap extends Container {
  private skyLayer = new Container();
  private farLayer = new Container();
  private cloudBackLayer = new Container();
  private islandLayer = new Container();
  private waterfallLayer = new Container();
  private particleLayer = new Container();
  private cloudFrontLayer = new Container();

  private stars: Array<{ gfx: Graphics; phase: number; speed: number }> = [];
  private clouds: Cloud[] = [];
  private waterfallDrops: Array<{ gfx: Graphics; speed: number; baseX: number }> = [];
  private particles: MagicParticle[] = [];
  private altarGlow = new Graphics();
  private crystalGlow = new Graphics();
  private volcanoSmoke: Array<{ gfx: Graphics; age: number; maxAge: number }> = [];
  private weatherTint = new Graphics();

  private daylight = new Graphics();
  private sun = new Graphics();
  private timeSec = 0;
  private quality: QualityPreset = "medium";

  constructor() {
    super();
    this.addChild(
      this.skyLayer,
      this.farLayer,
      this.cloudBackLayer,
      this.islandLayer,
      this.waterfallLayer,
      this.particleLayer,
      this.cloudFrontLayer,
      this.weatherTint
    );

    this.buildSky();
    this.buildFarIslands();
    this.buildClouds();
    this.buildMainIsland();
    this.buildWaterfall();
    this.buildParticles();
    this.buildWeatherTint();
  }

  public setQuality(q: QualityPreset): void {
    this.quality = q;
    this.particleLayer.visible = q !== "low";
  }

  private buildSky(): void {
    const bg = new Graphics();
    // Vertical gradient bands for rich night-mystic sky (#10142D -> #312E81 -> #1E1B4B)
    const bands = [
      { y: 0, h: 420, color: 0x10142d },
      { y: 420, h: 420, color: 0x1a1c4b },
      { y: 840, h: 520, color: 0x312e81 },
      { y: 1360, h: 560, color: 0x1e1b4b },
    ];
    for (const b of bands) {
      bg.rect(0, b.y, 1080, b.h).fill(b.color);
    }

    // Soft nebula glows
    bg.circle(260, 440, 260).fill({ color: 0xa855f7, alpha: 0.12 });
    bg.circle(840, 620, 300).fill({ color: 0x22d3ee, alpha: 0.10 });
    bg.circle(540, 1100, 380).fill({ color: 0x6366f1, alpha: 0.12 });
    // Overlapping translucent strips soften the horizon throughout the day.
    for (let i=0; i<48; i++) {
      this.daylight.rect(0, i*30, 1080, 31).fill({
        color: i < 22 ? 0x60d7ff : 0xffba78,
        alpha: i < 22 ? 0.82-i*0.009 : Math.max(0, 0.63-(i-22)*0.025),
      });
    }
    for (let i=6; i>0; i--) {
      this.sun.circle(0,0,70+i*22).fill({color:0xffdb88,alpha:0.065});
    }
    this.sun.circle(0,0,68).fill(0xffefbe);
    this.skyLayer.addChild(bg, this.daylight, this.sun);

    // Twinkling stars
    for (let i = 0; i < 48; i++) {
      const s = new Graphics();
      const r = 1.5 + (i % 3) * 1.1;
      s.circle(0, 0, r).fill(i % 4 === 0 ? 0xffd166 : 0xffffff);
      s.x = ((i * 197) % 1040) + 20;
      s.y = ((i * 131) % 950) + 20;
      this.skyLayer.addChild(s);
      this.stars.push({ gfx: s, phase: i * 0.7, speed: 1.2 + (i % 4) * 0.4 });
    }
  }

  private buildFarIslands(): void {
    const drawMiniIsland = (x: number, y: number, scale: number, tint: number) => {
      const g = new Graphics();
      g.moveTo(-90 * scale, 0)
        .lineTo(90 * scale, 0)
        .lineTo(50 * scale, 75 * scale)
        .lineTo(0, 110 * scale)
        .lineTo(-45 * scale, 70 * scale)
        .closePath()
        .fill(0x28255e);
      g.ellipse(0, 0, 95 * scale, 22 * scale).fill(tint);
      g.x = x;
      g.y = y;
      this.farLayer.addChild(g);
    };

    drawMiniIsland(145, 510, 0.75, 0x2dd4bf);
    drawMiniIsland(940, 460, 0.65, 0x818cf8);
    drawMiniIsland(880, 1140, 0.55, 0x34d399);
  }

  private buildClouds(): void {
    const makeCloud = (layer: Container, x: number, y: number, scale: number, alpha: number, speed: number) => {
      const g = new Graphics();
      g.circle(-45 * scale, 10 * scale, 34 * scale).fill({ color: 0xe0e7ff, alpha });
      g.circle(0, 0, 46 * scale).fill({ color: 0xffffff, alpha });
      g.circle(48 * scale, 12 * scale, 32 * scale).fill({ color: 0xe0e7ff, alpha });
      g.roundRect(-65 * scale, 10 * scale, 130 * scale, 28 * scale, 14 * scale).fill({ color: 0xc7d2fe, alpha });
      g.x = x;
      g.y = y;
      layer.addChild(g);
      this.clouds.push({ gfx: g, speed, baseY: y, amp: 6, phase: x * 0.01 });
    };

    makeCloud(this.cloudBackLayer, 180, 340, 1.1, 0.18, 10);
    makeCloud(this.cloudBackLayer, 760, 420, 1.3, 0.16, 8);
    makeCloud(this.cloudBackLayer, 460, 1480, 1.7, 0.22, 12);
    makeCloud(this.cloudFrontLayer, 140, 1660, 1.9, 0.28, 18);
    makeCloud(this.cloudFrontLayer, 850, 1740, 1.6, 0.25, 15);
  }

  private buildMainIsland(): void {
    const g = new Graphics();

    // Rocky floating island underside (spans Zone B & C)
    g.moveTo(95, 760)
      .lineTo(985, 760)
      .lineTo(940, 1040)
      .lineTo(830, 1280)
      .lineTo(680, 1520)
      .lineTo(540, 1660)
      .lineTo(390, 1500)
      .lineTo(220, 1240)
      .lineTo(130, 990)
      .closePath()
      .fill(0x2b244d);

    // Rock facets for 2.5D depth
    g.moveTo(540, 960)
      .lineTo(940, 1040)
      .lineTo(830, 1280)
      .lineTo(680, 1520)
      .lineTo(540, 1660)
      .closePath()
      .fill(0x1f193b);

    // Glowing magic veins in the rock
    g.moveTo(310, 1050).lineTo(370, 1210).lineTo(340, 1340).stroke({ color: 0xa855f7, width: 4, alpha: 0.55 });
    g.moveTo(740, 1080).lineTo(690, 1260).lineTo(720, 1380).stroke({ color: 0x22d3ee, width: 4, alpha: 0.55 });

    // Lush island top grass plateau (Zone A lower + Zone B)
    g.ellipse(540, 810, 465, 220).fill(0x065f46);
    g.ellipse(540, 790, 455, 205).fill(0x10b981);
    g.ellipse(540, 780, 415, 175).fill(0x34d399);

    // Decorative path & stone clearing around Hatch Point (540, 710)
    g.ellipse(540, 725, 135, 62).fill({ color: 0xfef3c7, alpha: 0.25 });

    // Small Volcano on left edge (around x=190, y=690)
    g.moveTo(115, 755)
      .lineTo(175, 615)
      .lineTo(225, 615)
      .lineTo(285, 755)
      .closePath()
      .fill(0x4c1d95);
    g.ellipse(200, 615, 26, 9).fill(0xff5a36);

    // Energy Crystal Spire on right (around x=875, y=675)
    g.moveTo(855, 735).lineTo(878, 595).lineTo(902, 735).closePath().fill(0x22d3ee);
    g.moveTo(835, 742).lineTo(852, 645).lineTo(868, 742).closePath().fill(0xa855f7);

    // Stylized trees in background
    const drawTree = (tx: number, ty: number, s: number) => {
      g.rect(tx - 6 * s, ty - 24 * s, 12 * s, 28 * s).fill(0x78350f);
      g.circle(tx, ty - 38 * s, 26 * s).fill(0x059669);
      g.circle(tx - 16 * s, ty - 26 * s, 18 * s).fill(0x10b981);
      g.circle(tx + 16 * s, ty - 26 * s, 18 * s).fill(0x34d399);
    };
    drawTree(310, 645, 1.0);
    drawTree(760, 640, 1.1);
    drawTree(220, 880, 0.9);
    drawTree(845, 895, 0.95);

    this.islandLayer.addChild(g);

    // Glowing crystal aura
    this.crystalGlow.circle(878, 665, 55).fill({ color: 0x22d3ee, alpha: 0.22 });
    this.islandLayer.addChild(this.crystalGlow);

    // Center Hatching Altar at (540, 710)
    this.altarGlow.x = 540;
    this.altarGlow.y = 710;
    this.altarGlow.ellipse(0, 12, 84, 34).stroke({ color: 0xffd166, width: 3, alpha: 0.8 });
    this.altarGlow.ellipse(0, 12, 60, 22).fill({ color: 0xffd166, alpha: 0.18 });
    this.islandLayer.addChild(this.altarGlow);

    // Volcano smoke puffs
    for (let i = 0; i < 6; i++) {
      const puff = new Graphics();
      puff.circle(0, 0, 14).fill({ color: 0xfca5a5, alpha: 0.35 });
      puff.x = 200;
      puff.y = 605;
      this.islandLayer.addChild(puff);
      this.volcanoSmoke.push({ gfx: puff, age: i * 0.6, maxAge: 3.6 });
    }
  }

  private buildWaterfall(): void {
    // Waterfall cascading from island pond (x=540..610, y=975) down into Zone C (y=1920)
    const stream = new Graphics();
    stream.roundRect(510, 965, 76, 955, 24).fill({ color: 0x0ea5e9, alpha: 0.55 });
    stream.roundRect(525, 965, 46, 955, 16).fill({ color: 0x67e8f9, alpha: 0.55 });
    this.waterfallLayer.addChild(stream);

    // Pond pool at top of waterfall
    const pond = new Graphics();
    pond.ellipse(548, 965, 72, 24).fill({ color: 0x38bdf8, alpha: 0.8 });
    this.waterfallLayer.addChild(pond);

    for (let i = 0; i < 18; i++) {
      const drop = new Graphics();
      drop.roundRect(-4, -18, 8, 36, 4).fill({ color: 0xe0f2fe, alpha: 0.7 });
      const bx = 522 + ((i * 19) % 52);
      drop.x = bx;
      drop.y = 980 + ((i * 73) % 900);
      this.waterfallLayer.addChild(drop);
      this.waterfallDrops.push({ gfx: drop, speed: 240 + (i % 4) * 45, baseX: bx });
    }
  }

  private buildParticles(): void {
    for (let i = 0; i < 28; i++) {
      const gfx = new Graphics();
      gfx.circle(0, 0, 3 + (i % 3)).fill({
        color: i % 2 === 0 ? 0xffd166 : 0x22d3ee,
        alpha: 0.75,
      });
      const x = 140 + ((i * 97) % 800);
      const y = 450 + ((i * 149) % 800);
      gfx.x = x;
      gfx.y = y;
      this.particleLayer.addChild(gfx);
      this.particles.push({
        gfx,
        x,
        y,
        vy: -18 - (i % 5) * 6,
        vx: ((i % 3) - 1) * 8,
        life: (i * 0.4) % 4,
        maxLife: 4,
      });
    }
  }

  private buildWeatherTint(): void {
    this.weatherTint.rect(0, 0, 1080, 1920).fill({ color: 0x0f172a, alpha: 0 });
  }

  public update(dtSec: number, weather: WorldSnapshot["weather"]): void {
    this.timeSec += dtSec;

    const angle = this.timeSec * Math.PI / 300;
    const light = Math.max(0, Math.sin(angle));
    this.daylight.alpha = light;
    this.sun.alpha = Math.min(1, light * 4);
    this.sun.position.set(540 - Math.cos(angle)*420, 680-525*light);
    // Twinkle stars
    for (const s of this.stars) {
      s.gfx.alpha = (1-light) * (0.35 + 0.65 * Math.abs(Math.sin(this.timeSec * s.speed + s.phase)));
    }

    // Drift clouds
    for (const c of this.clouds) {
      c.gfx.x += c.speed * dtSec;
      c.gfx.y = c.baseY + Math.sin(this.timeSec * 0.7 + c.phase) * c.amp;
      if (c.gfx.x > 1220) c.gfx.x = -140;
    }

    // Waterfall animation
    for (const d of this.waterfallDrops) {
      d.gfx.y += d.speed * dtSec;
      if (d.gfx.y > 1940) {
        d.gfx.y = 975;
        d.gfx.x = d.baseX;
      }
    }

    // Altar & crystal pulse
    const pulse = 0.85 + 0.15 * Math.sin(this.timeSec * 2.5);
    this.altarGlow.scale.set(pulse);
    this.crystalGlow.alpha = 0.6 + 0.4 * Math.sin(this.timeSec * 3.1);

    // Volcano smoke
    for (const puff of this.volcanoSmoke) {
      puff.age += dtSec;
      if (puff.age >= puff.maxAge) puff.age = 0;
      const t = puff.age / puff.maxAge;
      puff.gfx.x = 200 + Math.sin(t * 4) * 14;
      puff.gfx.y = 605 - t * 85;
      puff.gfx.scale.set(0.7 + t * 1.4);
      puff.gfx.alpha = (1 - t) * 0.45;
    }

    // Magic particles
    if (this.quality !== "low") {
      for (const p of this.particles) {
        p.life += dtSec;
        if (p.life >= p.maxLife) {
          p.life = 0;
          p.y = 980 + (p.x % 220);
        }
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.gfx.x = p.x;
        p.gfx.y = p.y;
        const lt = p.life / p.maxLife;
        p.gfx.alpha = Math.sin(lt * Math.PI) * 0.75;
      }
    }

    // Weather tint
    this.weatherTint.clear();
    if (weather === "storm") {
      this.weatherTint.rect(0, 0, 1080, 1920).fill({ color: 0x090d24, alpha: 0.28 });
    } else if (weather === "aurora") {
      this.weatherTint.rect(0, 0, 1080, 700).fill({ color: 0x22d3ee, alpha: 0.08 });
    }
  }
}
