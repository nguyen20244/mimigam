import { Container, Graphics, Text, TextStyle } from "pixi.js";
import type {
  CommandsConfig,
  LayoutConfig,
  WorldSnapshot,
} from "@dragonverse/shared";
import { SPECIES_CONFIG } from "@dragonverse/shared";
import {
  clampPointToRect,
  getCombinedPlayableBounds,
} from "@dragonverse/layout";

interface NameplateEntry {
  container: Container;
  bg: Graphics;
  label: Text;
  initialized: boolean;
}

export class HudLayer extends Container {
  private layout: LayoutConfig;
  private commands: CommandsConfig;

  private bossFace = new Graphics();
  private spotlightDimmer = new Graphics();

  private headerText: Text;
  private testBadge: Container;
  private phaseBg = new Graphics();
  private phaseFill = new Graphics();
  private phaseText: Text;
  private instructionBg = new Graphics();
  private instructionText: Text;

  private spotlightCard = new Container();
  private spotlightCardBg = new Graphics();
  private spotlightCardFill = new Graphics();
  private spotlightSenderText: Text;
  private spotlightGiftText: Text;
  private spotlightRewardText: Text;
  private queuePill = new Container();
  private queuePillBg = new Graphics();
  private queuePillText: Text;

  private labelLayer = new Container();
  private feedbackLayer = new Container();
  private nameplates = new Map<string, NameplateEntry>();
  private feedbackTexts = new Map<string, { text: Text; bg: Graphics }>();

  constructor(layout: LayoutConfig, commands: CommandsConfig) {
    super();
    this.layout = layout;
    this.commands = commands;

    for (const side of [-1, 1]) {
      const shape = (points: number[], color: number) => this.bossFace
        .poly(points.map((n,i) => i % 2 ? n : n * side))
        .fill(color).stroke({width: 4, color: 0x100d26});
      shape([0,-30,44,-70,104,-98,72,-41,130,-56,91,12,59,47,0,70],0x592b88);
      shape([24,-43,68,-96,59,-58,96,-82,67,-27],0xf5ae60);
      shape([5,-24,88,-39,70,14,0,55],0x291c4f);
      shape([11,7,64,-16,44,14,21,17],0xff466f);
      shape([0,10,42,26,0,69],0x913ea5);
      shape([14,43,31,37,25,66],0xfff3cd);
    }
    this.bossFace.position.set(540, 570);

    // 1. Header inside Zone A
    this.headerText = new Text({
      text: "DRAGONVERSE LIVE – CHU KỲ 1",
      style: new TextStyle({
        fontFamily: "Baloo 2, Be Vietnam Pro, sans-serif",
        fontSize: 34,
        fontWeight: "800",
        fill: "#FFD166",
        stroke: { color: "#10142D", width: 6 },
      }),
    });
    this.headerText.x = 120;
    this.headerText.y = layout.anchors.headerY;

    this.testBadge = new Container();
    const tbBg = new Graphics();
    tbBg.roundRect(0, 0, 110, 38, 10).fill({ color: 0xef4444, alpha: 0.9 });
    const tbText = new Text({
      text: "TEST",
      style: new TextStyle({
        fontFamily: "Be Vietnam Pro, sans-serif",
        fontSize: 24,
        fontWeight: "800",
        fill: "#FFFFFF",
      }),
    });
    tbText.x = 22;
    tbText.y = 4;
    this.testBadge.addChild(tbBg, tbText);
    this.testBadge.x = 850;
    this.testBadge.y = layout.anchors.headerY + 2;

    // 2. Phase bar
    const barX = 120;
    const barY = layout.anchors.phaseBarY;
    this.phaseBg.roundRect(barX, barY, 840, 44, 14).fill({ color: 0x10142d, alpha: 0.78 });
    this.phaseBg.roundRect(barX, barY, 840, 44, 14).stroke({ color: 0xa855f7, width: 2.5, alpha: 0.85 });

    this.phaseText = new Text({
      text: "TẬP HỢP • 01:00",
      style: new TextStyle({
        fontFamily: "Be Vietnam Pro, sans-serif",
        fontSize: 28,
        fontWeight: "700",
        fill: "#FFFFFF",
        stroke: { color: "#10142D", width: 4 },
      }),
    });
    this.phaseText.x = barX + 18;
    this.phaseText.y = barY + 5;

    // 3. Rotating instruction banner
    const instY = layout.anchors.instructionY - 12;
    this.instructionBg
      .roundRect(120, instY, 840, 74, 20)
      .fill({ color: 0x1e1b4b, alpha: 0.82 })
      .stroke({ color: 0x22d3ee, width: 3, alpha: 0.9 });

    this.instructionText = new Text({
      text: 'GÕ "RỒNG" ĐỂ NHẬN TRỨNG',
      style: new TextStyle({
        fontFamily: "Baloo 2, Be Vietnam Pro, sans-serif",
        fontSize: 44,
        fontWeight: "800",
        fill: "#FFFFFF",
        stroke: { color: "#10142D", width: 7 },
      }),
    });
    this.instructionText.anchor.set(0.5, 0.5);
    this.instructionText.x = 540;
    this.instructionText.y = instY + 37;

    // 4. Spotlight Card (Zone A)
    this.spotlightSenderText = new Text({
      text: "",
      style: new TextStyle({
        fontFamily: "Baloo 2, Be Vietnam Pro, sans-serif",
        fontSize: 34,
        fontWeight: "800",
        fill: "#FFD166",
        stroke: { color: "#000000", width: 5 },
      }),
    });
    this.spotlightSenderText.x = 20;
    this.spotlightSenderText.y = 8;

    this.spotlightGiftText = new Text({
      text: "",
      style: new TextStyle({
        fontFamily: "Be Vietnam Pro, sans-serif",
        fontSize: 28,
        fontWeight: "700",
        fill: "#FFFFFF",
        stroke: { color: "#000000", width: 3 },
      }),
    });
    this.spotlightGiftText.x = 20;
    this.spotlightGiftText.y = 48;

    this.spotlightRewardText = new Text({
      text: "",
      style: new TextStyle({
        fontFamily: "Be Vietnam Pro, sans-serif",
        fontSize: 28,
        fontWeight: "700",
        fill: "#67E8F9",
        stroke: { color: "#000000", width: 3 },
      }),
    });
    this.spotlightRewardText.x = 20;
    this.spotlightRewardText.y = 82;

    this.spotlightCard.addChild(
      this.spotlightCardBg,
      this.spotlightCardFill,
      this.spotlightSenderText,
      this.spotlightGiftText,
      this.spotlightRewardText
    );
    this.spotlightCard.x = 120;
    this.spotlightCard.y = 456;
    this.spotlightCard.visible = false;

    // 5. Queue pill ("Sắp lên sân khấu")
    this.queuePillText = new Text({
      text: "",
      style: new TextStyle({
        fontFamily: "Be Vietnam Pro, sans-serif",
        fontSize: 28,
        fontWeight: "700",
        fill: "#E2E8F0",
      }),
    });
    this.queuePillText.x = 16;
    this.queuePillText.y = 6;
    this.queuePill.addChild(this.queuePillBg, this.queuePillText);
    this.queuePill.x = 120;
    this.queuePill.y = 588;
    this.queuePill.visible = false;

    this.addChild(
      this.bossFace,
      this.spotlightDimmer,
      this.labelLayer,
      this.feedbackLayer,
      this.headerText,
      this.testBadge,
      this.phaseBg,
      this.phaseFill,
      this.phaseText,
      this.instructionBg,
      this.instructionText,
      this.spotlightCard,
      this.queuePill
    );
  }

  public sync(snapshot: WorldSnapshot, dtSec = 1 / 60, playing = false): void {
    this.headerText.text = `DRAGONVERSE LIVE – CHU KỲ ${snapshot.cycleNumber}`;
    this.testBadge.visible = snapshot.isTestMode;

    const rem = Math.ceil(snapshot.phaseRemainingSec);
    const mm = String(Math.floor(rem / 60)).padStart(2, "0");
    const ss = String(rem % 60).padStart(2, "0");
    this.phaseText.text = `${snapshot.phase.name.toUpperCase()} • ${mm}:${ss}  (${snapshot.stats.activeDragons} rồng)`;

    const ratio = Math.min(
      1,
      Math.max(0.02, snapshot.phaseElapsedSec / Math.max(1, snapshot.phase.durationSec))
    );
    const fillW = Math.max(16, Math.floor(832 * ratio));
    this.phaseFill.clear();
    this.phaseFill.roundRect(124, this.layout.anchors.phaseBarY + 4, fillW, 36, 10).fill({
      color: snapshot.phase.id === "boss" ? 0xef4444 : 0x22d3ee,
      alpha: 0.48,
    });

    const cmd = this.commands.commands[snapshot.instructionIndex % this.commands.commands.length];
    if (cmd) {
      this.instructionText.text = cmd.hint;
    }

    const boss = snapshot.boss;
    this.bossFace.visible = Boolean(boss?.hp && snapshot.phase.id === "boss" && !snapshot.activeSpotlight);
    if (boss) {
      this.bossFace.y = 570 + Math.sin(snapshot.now / 320) * 9;
      if (snapshot.phase.id === "boss" && boss.hp > 0) {
        this.phaseText.text = `HẮC LONG · ${boss.hp}/${boss.maxHp} HP · ${mm}:${ss}`;
        this.phaseFill.clear().roundRect(124, this.layout.anchors.phaseBarY+4, Math.max(16,832*boss.hp/boss.maxHp),36,10).fill(0xac234a);
        this.instructionText.text = "GÕ ĐÁNH −12 HP  •  LỬA −20 HP";
      } else {
        const leader = boss.leaders[Math.floor(snapshot.now/3000) % boss.leaders.length];
        this.phaseText.text = boss.hp ? "HẮC LONG ĐÃ RÚT LUI" : "CHIẾN THẮNG · +50 XP CHO MỖI CHIẾN BINH";
        if (leader) this.instructionText.text = `TOP ${boss.leaders.indexOf(leader)+1} · ${leader.name} · ${leader.damage} HP`;
      }
    }
    this.syncSpotlightStage(snapshot);
    this.labelLayer.visible = this.feedbackLayer.visible = !playing && !snapshot.personalGifts.length;
    this.syncNameplates(snapshot, dtSec);
    this.syncFeedbacks(snapshot);
  }

  private syncSpotlightStage(snapshot: WorldSnapshot): void {
    const sp = snapshot.activeSpotlight;
    this.spotlightDimmer.clear();

    if (!sp) {
      this.spotlightCard.visible = false;
      this.queuePill.visible = false;
      return;
    }

    const req = sp.request;
    const total = Math.max(1, sp.endsAt - sp.startedAt);
    const remaining = Math.max(0, sp.endsAt - snapshot.now);
    const remainRatio = remaining / total;

    // Gentle non-flashing vignette over background
    this.spotlightDimmer.rect(0, 0, 1080, 1920).fill({ color: 0x090d24, alpha: 0.28 });

    const tierColor =
      req.tier === "D"
        ? 0xffd166
        : req.tier === "C"
        ? 0xa855f7
        : req.tier === "B"
        ? 0x22d3ee
        : 0xf472b6;
    // Spotlight Card
    this.spotlightCard.visible = true;
    const cardW = 840;
    const cardH = 124;
    this.spotlightCardBg.clear();
    this.spotlightCardBg
      .roundRect(0, 0, cardW, cardH, 18)
      .fill({ color: 0x10142d, alpha: 0.92 })
      .stroke({ color: tierColor, width: 3.5 });

    this.spotlightCardFill.clear();
    this.spotlightCardFill
      .roundRect(12, cardH - 12, Math.max(12, (cardW - 24) * remainRatio), 6, 3)
      .fill(tierColor);

    const safeSender =
      req.senderDisplayName.length > 18
        ? `${req.senderDisplayName.slice(0, 17)}…`
        : req.senderDisplayName;
    this.spotlightSenderText.text = `🌟 ${safeSender}  [BẬC ${req.tier}]`;

    const coinNote = req.coinValue ? ` (${req.coinValue} Xu)` : "";
    this.spotlightGiftText.text = `Tặng ${req.giftDisplayName} x${req.giftCount}${coinNote} • +${req.personalXp} XP`;

    if (req.replay) {
      this.spotlightGiftText.text = req.giftDisplayName + " × " + req.giftCount;
      this.spotlightRewardText.text = "Chiếu lại hiệu ứng · Đã ghi nhận quà trước đó";
    } else if (req.unlockLabel) {
      if (req.alreadyOwnedUnlock) {
        this.spotlightRewardText.text = `✅ Đã sở hữu: ${req.unlockLabel} • Còn ${Math.ceil(remaining / 1000)}s`;
      } else {
        const durLabel = req.unlockPermanent
          ? "Vĩnh viễn"
          : `Thời hạn ${req.unlockDurationSec ?? 120}s`;
        this.spotlightRewardText.text = `✨ Mở khóa: ${req.unlockLabel} (${durLabel})`;
      }
    } else if (req.isUnknownGift) {
      this.spotlightRewardText.text = `💝 Cảm ơn quà tặng! (Chưa map • ${Math.ceil(remaining / 1000)}s)`;
    } else {
      this.spotlightRewardText.text = `🎭 Trình diễn sân khấu riêng • Còn ${Math.ceil(remaining / 1000)}s`;
    }

    // Up Next Queue Pill
    if (snapshot.spotlightQueue.length > 0) {
      this.queuePill.visible = true;
      const previewNames = snapshot.spotlightQueue
        .slice(0, 3)
        .map((q) => q.senderDisplayName)
        .join(", ");
      this.queuePillText.text = `⏳ Sắp lên (${snapshot.spotlightQueue.length}): ${previewNames}`;
      this.queuePillBg.clear();
      this.queuePillBg
        .roundRect(0, 0, Math.min(840, this.queuePillText.width + 32), 44, 12)
        .fill({ color: 0x0f172a, alpha: 0.85 })
        .stroke({ color: 0x475569, width: 1.5 });
    } else {
      this.queuePill.visible = false;
    }
  }

  private syncNameplates(snapshot: WorldSnapshot, dtSec: number): void {
    const activeIds = new Set<string>();
    const combined = getCombinedPlayableBounds(this.layout);
    const labelBounds = {
      x: combined.x + 8,
      y: this.layout.anchors.instructionY + 72,
      width: Math.min(combined.width, 840) - 16,
      height: combined.y + combined.height - (this.layout.anchors.instructionY + 80),
    };

    for (const d of snapshot.dragons) {
      if (snapshot.personalGifts.some(g => g.request.playerId === d.playerId)) continue;
      if (d.lodTier !== "highlighted" && d.state !== "spotlight") continue;
      activeIds.add(d.id);

      let entry = this.nameplates.get(d.id);
      if (!entry) {
        const container = new Container();
        const bg = new Graphics();
        const label = new Text({
          text: "",
          style: new TextStyle({
            fontFamily: "Be Vietnam Pro, sans-serif",
            fontSize: 28,
            fontWeight: "700",
            fill: "#FFFFFF",
            stroke: { color: "#10142D", width: 4 },
          }),
        });
        label.anchor.set(0.5, 0.5);
        container.addChild(bg, label);
        this.labelLayer.addChild(container);
        entry = { container, bg, label, initialized: false };
        this.nameplates.set(d.id, entry);
      }

      const crownPrefix = d.hasCrown ? "👑 " : "";
      const textStr =
        d.state === "egg"
          ? `🥚 ${d.displayName}`
          : `${crownPrefix}${d.displayName} Lv.${d.level}`;
      if (entry.label.text !== textStr) {
        entry.label.text = textStr;
      }

      const padW = Math.max(100, entry.label.width + 20);
      const padH = 36;
      const cfg = SPECIES_CONFIG[d.species];
      const isSpotlight = d.state === "spotlight";
      entry.bg.clear();
      entry.bg
        .roundRect(-padW / 2, -padH / 2, padW, padH, 12)
        .fill({
          color: isSpotlight ? 0x3b0764 : 0x10142d,
          alpha: isSpotlight || d.lodTier === "highlighted" ? 0.88 : 0.65,
        })
        .stroke({
          color: isSpotlight
            ? 0xffd166
            : d.lodTier === "highlighted"
            ? cfg.secondaryColor
            : cfg.primaryColor,
          width: isSpotlight || d.lodTier === "highlighted" ? 2.5 : 1.5,
          alpha: 0.9,
        });

      const target = clampPointToRect(d.x, d.y - (isSpotlight ? 74 : 46), {
        x: labelBounds.x + padW / 2,
        y: labelBounds.y + padH / 2,
        width: Math.max(0, labelBounds.width - padW),
        height: Math.max(0, labelBounds.height - padH),
      });

      if (!entry.initialized) {
        entry.container.x = target.x;
        entry.container.y = target.y;
        entry.initialized = true;
      } else {
        const lerp = Math.min(1, dtSec * 14);
        entry.container.x += (target.x - entry.container.x) * lerp;
        entry.container.y += (target.y - entry.container.y) * lerp;
      }
      entry.container.alpha = isSpotlight || d.lodTier === "highlighted" ? 1 : 0.88;
    }

    for (const [id, entry] of this.nameplates.entries()) {
      if (!activeIds.has(id)) {
        this.labelLayer.removeChild(entry.container);
        entry.container.destroy({ children: true });
        this.nameplates.delete(id);
      }
    }

    this.labelLayer.children.sort((a, b) => a.y - b.y);
  }

  private syncFeedbacks(snapshot: WorldSnapshot): void {
    const activeIds = new Set(snapshot.feedbacks.map((f) => f.id));
    for (const [id, item] of this.feedbackTexts.entries()) {
      if (!activeIds.has(id)) {
        this.feedbackLayer.removeChild(item.bg);
        this.feedbackLayer.removeChild(item.text);
        item.bg.destroy();
        item.text.destroy();
        this.feedbackTexts.delete(id);
      }
    }

    for (const fb of snapshot.feedbacks) {
      let item = this.feedbackTexts.get(fb.id);
      if (!item) {
        const bg = new Graphics();
        const text = new Text({
          text: fb.text,
          style: new TextStyle({
            fontFamily: "Be Vietnam Pro, sans-serif",
            fontSize: 30,
            fontWeight: "800",
            fill: fb.type === "cooldown" ? "#CBD5E1" : "#FFD166",
            stroke: { color: "#10142D", width: 5 },
          }),
        });
        text.anchor.set(0.5, 0.5);
        this.feedbackLayer.addChild(bg, text);
        item = { bg, text };
        this.feedbackTexts.set(fb.id, item);
      }

      const age = snapshot.now - fb.createdAt;
      const progress = Math.min(1, Math.max(0, age / fb.durationMs));
      const floatY = fb.y - progress * 48;
      const clampedX = Math.min(820, Math.max(240, fb.x));
      const clampedY = Math.min(1200, Math.max(460, floatY));

      item.text.x = clampedX;
      item.text.y = clampedY;
      item.text.alpha = 1 - Math.pow(progress, 2);

      const w = item.text.width + 26;
      item.bg.clear();
      item.bg
        .roundRect(clampedX - w / 2, clampedY - 21, w, 42, 12)
        .fill({ color: 0x10142d, alpha: 0.78 * item.text.alpha });
    }
  }
}
