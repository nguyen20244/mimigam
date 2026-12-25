import { Container, Graphics, Text, TextStyle } from "pixi.js";
import type { LayoutConfig } from "@dragonverse/shared";

export class SafeZoneOverlay extends Container {
  private layout: LayoutConfig;
  private maskLayer = new Graphics();
  private mockTikTokLayer = new Container();
  private showMockUi = true;

  constructor(layout: LayoutConfig) {
    super();
    this.layout = layout;
    this.visible = false;
    this.addChild(this.maskLayer, this.mockTikTokLayer);
    this.redraw();
  }

  public setEnabled(enabled: boolean, withMockUi = true): void {
    this.visible = enabled;
    this.showMockUi = withMockUi;
    this.mockTikTokLayer.visible = enabled && withMockUi;
  }

  public redraw(): void {
    this.maskLayer.clear();
    this.mockTikTokLayer.removeChildren();

    // Draw occluded zones in translucent red
    for (const [, zone] of Object.entries(this.layout.occludedZones)) {
      this.maskLayer
        .rect(zone.x, zone.y, zone.width, zone.height)
        .fill({ color: 0xef4444, alpha: 0.28 })
        .stroke({ color: 0xef4444, width: 2, alpha: 0.85 });
    }

    // Draw Safe Zone A (Gold) & Zone B (Cyan)
    const a = this.layout.safeZones.zoneA;
    this.maskLayer
      .rect(a.x, a.y, a.width, a.height)
      .stroke({ color: 0xffd166, width: 4, alpha: 0.95 });

    const b = this.layout.safeZones.zoneB;
    this.maskLayer
      .rect(b.x, b.y, b.width, b.height)
      .stroke({ color: 0x22d3ee, width: 3, alpha: 0.9 });

    // Labels for zones
    const makeTag = (txt: string, x: number, y: number, color: string) => {
      const t = new Text({
        text: txt,
        style: new TextStyle({
          fontFamily: "Be Vietnam Pro, sans-serif",
          fontSize: 24,
          fontWeight: "800",
          fill: color,
          stroke: { color: "#000000", width: 4 },
        }),
      });
      t.x = x;
      t.y = y;
      this.mockTikTokLayer.addChild(t);
    };

    makeTag("VÙNG BỊ CHE TRÊN (0–240px)", 120, 185, "#FCA5A5");
    makeTag("VÙNG VÀNG A (AN TOÀN TUYỆT ĐỐI)", 115, 210, "#FFD166");
    makeTag("VÙNG PHỤ B (KHÔNG ĐẶT CHỮ MÉP PHẢI)", 115, 968, "#67E8F9");
    makeTag("VÙNG CHAT BỊ CHE DƯỚI (1250–1920px)", 120, 1265, "#FCA5A5");

    if (!this.showMockUi) return;

    // Mock TikTok Top Bar
    const mockTop = new Graphics();
    mockTop.roundRect(32, 68, 340, 88, 44).fill({ color: 0x000000, alpha: 0.65 });
    mockTop.circle(76, 112, 32).fill(0xfe2c55);
    mockTop.roundRect(790, 74, 150, 64, 32).fill({ color: 0x000000, alpha: 0.65 });
    mockTop.circle(1000, 106, 28).fill({ color: 0x000000, alpha: 0.65 });
    this.mockTikTokLayer.addChild(mockTop);
    makeTag("Kênh Live • 1.2K xem", 122, 95, "#FFFFFF");

    // Mock TikTok Right Column Buttons
    const mockRight = new Graphics();
    for (let i = 0; i < 4; i++) {
      mockRight.circle(1015, 1030 + i * 110, 34).fill({ color: 0x000000, alpha: 0.65 });
    }
    this.mockTikTokLayer.addChild(mockRight);

    // Mock TikTok Bottom Chat Stream
    const mockChat = new Graphics();
    mockChat.roundRect(28, 1340, 780, 420, 18).fill({ color: 0x000000, alpha: 0.55 });
    mockChat.roundRect(28, 1790, 640, 84, 42).fill({ color: 0x000000, alpha: 0.7 });
    this.mockTikTokLayer.addChild(mockChat);
    makeTag("Minh Khôi: rồng", 52, 1380, "#E2E8F0");
    makeTag("Bảo Ngọc: bay lên", 52, 1435, "#E2E8F0");
    makeTag("Tuấn Anh: phun lửa", 52, 1490, "#E2E8F0");
    makeTag("Thêm bình luận...", 64, 1815, "#94A3B8");
  }
}
