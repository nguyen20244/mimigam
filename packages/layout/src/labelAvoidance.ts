import type { Rect } from "@dragonverse/shared";
import { clampPointToRect, rectsOverlap } from "./safeZone.js";

export interface LabelBox {
  id: string;
  x: number; // center x
  y: number; // center y
  width: number;
  height: number;
  priority: number; // higher priority moves less
}

export interface PlacedLabel extends LabelBox {
  rect: Rect;
}

export function resolveLabelCollisions(
  labels: LabelBox[],
  bounds: Rect,
  iterations = 10,
  padding = 6
): PlacedLabel[] {
  // Sort descending by priority so high-priority labels claim their spots first
  const sorted = [...labels].sort((a, b) => b.priority - a.priority);

  const placed: PlacedLabel[] = sorted.map((l) => {
    const clamped = clampPointToRect(
      l.x,
      l.y,
      {
        x: bounds.x + l.width / 2 + padding,
        y: bounds.y + l.height / 2 + padding,
        width: Math.max(0, bounds.width - l.width - padding * 2),
        height: Math.max(0, bounds.height - l.height - padding * 2),
      }
    );
    return {
      ...l,
      x: clamped.x,
      y: clamped.y,
      rect: {
        x: clamped.x - l.width / 2,
        y: clamped.y - l.height / 2,
        width: l.width,
        height: l.height,
      },
    };
  });

  for (let iter = 0; iter < iterations; iter++) {
    let anyMoved = false;

    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];

        const paddedA: Rect = {
          x: a.rect.x - padding / 2,
          y: a.rect.y - padding / 2,
          width: a.rect.width + padding,
          height: a.rect.height + padding,
        };
        const paddedB: Rect = {
          x: b.rect.x - padding / 2,
          y: b.rect.y - padding / 2,
          width: b.rect.width + padding,
          height: b.rect.height + padding,
        };

        if (!rectsOverlap(paddedA, paddedB)) continue;

        anyMoved = true;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
          // Deterministic radial nudge when centers coincide
          const angle = ((i * 137.5 + j * 47) % 360) * (Math.PI / 180);
          dx = Math.cos(angle) * 4;
          dy = Math.sin(angle) * 4;
        }
        const overlapX = (a.width + b.width) / 2 + padding - Math.abs(dx);
        const overlapY = (a.height + b.height) / 2 + padding - Math.abs(dy);

        // Push lower-priority label (b) away gently; prefer vertical stacking over sideways jumps
        if (overlapY <= overlapX || overlapY <= 44) {
          const dirY = Math.abs(dy) >= 0.5 ? (dy >= 0 ? 1 : -1) : (i % 2 === 0 ? -1 : 1);
          b.y += dirY * (overlapY * 0.85);
          a.y -= dirY * (overlapY * 0.15);
        } else {
          const dirX = Math.abs(dx) >= 0.5 ? (dx >= 0 ? 1 : -1) : (i % 2 === 0 ? -1 : 1);
          b.x += dirX * (overlapX * 0.85);
          a.x -= dirX * (overlapX * 0.15);
        }

        for (const item of [a, b]) {
          const c = clampPointToRect(item.x, item.y, {
            x: bounds.x + item.width / 2 + padding,
            y: bounds.y + item.height / 2 + padding,
            width: Math.max(0, bounds.width - item.width - padding * 2),
            height: Math.max(0, bounds.height - item.height - padding * 2),
          });
          item.x = c.x;
          item.y = c.y;
          item.rect.x = item.x - item.width / 2;
          item.rect.y = item.y - item.height / 2;
        }
      }
    }

    if (!anyMoved) break;
  }

  // Deterministic spiral fallback for any remaining overlapping lower-priority labels
  for (let i = 1; i < placed.length; i++) {
    const item = placed[i];
    const hasOverlap = (cx: number, cy: number): boolean => {
      const candidate: Rect = {
        x: cx - item.width / 2 - padding / 2,
        y: cy - item.height / 2 - padding / 2,
        width: item.width + padding,
        height: item.height + padding,
      };
      for (let k = 0; k < i; k++) {
        const other = placed[k].rect;
        const paddedOther: Rect = {
          x: other.x - padding / 2,
          y: other.y - padding / 2,
          width: other.width + padding,
          height: other.height + padding,
        };
        if (rectsOverlap(candidate, paddedOther)) return true;
      }
      return false;
    };

    if (hasOverlap(item.x, item.y)) {
      const validRegion: Rect = {
        x: bounds.x + item.width / 2 + padding,
        y: bounds.y + item.height / 2 + padding,
        width: Math.max(0, bounds.width - item.width - padding * 2),
        height: Math.max(0, bounds.height - item.height - padding * 2),
      };
      let found = false;
      for (let radius = 24; radius <= 600 && !found; radius += 22) {
        for (let a = 0; a < 16; a++) {
          const angle = (a / 16) * Math.PI * 2;
          const c = clampPointToRect(
            item.x + Math.cos(angle) * radius,
            item.y + Math.sin(angle) * radius,
            validRegion
          );
          if (!hasOverlap(c.x, c.y)) {
            item.x = c.x;
            item.y = c.y;
            item.rect.x = c.x - item.width / 2;
            item.rect.y = c.y - item.height / 2;
            found = true;
            break;
          }
        }
      }
    }
  }

  return placed;
}
