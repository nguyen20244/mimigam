import { describe, expect, it } from "vitest";
import layoutJson from "../../config/layout.json" with { type: "json" };
import type { LayoutConfig } from "@dragonverse/shared";
import {
  getCombinedPlayableBounds,
  rectsOverlap,
  resolveLabelCollisions,
  validateLayoutCompliance,
} from "../../packages/layout/src/index.js";

const layout = layoutJson as LayoutConfig;

describe("Safe Zone Layout Compliance", () => {
  it("validates all HUD elements sit inside Zone A and meet min font sizes", () => {
    const hudElements = [
      {
        id: "header",
        rect: { x: 120, y: layout.anchors.headerY, width: 620, height: 42 },
        fontSizePx: 34,
      },
      {
        id: "phaseBar",
        rect: { x: 120, y: layout.anchors.phaseBarY, width: 840, height: 44 },
        fontSizePx: 28,
      },
      {
        id: "instructionBanner",
        rect: { x: 120, y: layout.anchors.instructionY - 12, width: 840, height: 74 },
        fontSizePx: 44,
        isTitle: true,
      },
      {
        id: "hatchPoint",
        rect: {
          x: layout.anchors.hatchPoint.x - 40,
          y: layout.anchors.hatchPoint.y - 40,
          width: 80,
          height: 80,
        },
      },
    ];

    const violations = validateLayoutCompliance(hudElements, layout);
    expect(violations).toEqual([]);
  });

  it("resolves 25 dragon nameplate collisions without overlap or leaving safe bounds", () => {
    const bounds = getCombinedPlayableBounds(layout);
    const labelBounds = {
      x: bounds.x + 8,
      y: layout.anchors.instructionY + 72,
      width: Math.min(bounds.width, 840) - 16,
      height: bounds.y + bounds.height - (layout.anchors.instructionY + 80),
    };

    // Place 25 labels clustered near the center to stress-test collision avoidance
    const labels = Array.from({ length: 25 }, (_, i) => ({
      id: `d_${i}`,
      x: 540 + (i % 3) * 10,
      y: 700 + Math.floor(i / 3) * 10,
      width: 180,
      height: 38,
      priority: 25 - i,
    }));

    const placed = resolveLabelCollisions(labels, labelBounds, 25, 6);
    expect(placed).toHaveLength(25);

    // Every label must be inside labelBounds and not overlap any occluded zone
    for (const p of placed) {
      expect(p.rect.x).toBeGreaterThanOrEqual(labelBounds.x - 1);
      expect(p.rect.x + p.rect.width).toBeLessThanOrEqual(labelBounds.x + labelBounds.width + 1);
      expect(p.rect.y).toBeGreaterThanOrEqual(labelBounds.y - 1);
      expect(p.rect.y + p.rect.height).toBeLessThanOrEqual(labelBounds.y + labelBounds.height + 1);

      for (const occ of Object.values(layout.occludedZones)) {
        expect(rectsOverlap(p.rect, occ)).toBe(false);
      }
    }

    // No two labels should overlap significantly
    let overlapCount = 0;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        if (rectsOverlap(placed[i].rect, placed[j].rect)) {
          overlapCount++;
        }
      }
    }
    expect(overlapCount).toBe(0);
  });
});
