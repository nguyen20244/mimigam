import type { LayoutConfig, Rect } from "@dragonverse/shared";

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function isRectInside(inner: Rect, outer: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

export function clampPointToRect(
  x: number,
  y: number,
  rect: Rect,
  margin = 0
): { x: number; y: number } {
  const minX = rect.x + margin;
  const maxX = Math.max(minX, rect.x + rect.width - margin);
  const minY = rect.y + margin;
  const maxY = Math.max(minY, rect.y + rect.height - margin);
  return {
    x: Math.min(maxX, Math.max(minX, x)),
    y: Math.min(maxY, Math.max(minY, y)),
  };
}

export function getCombinedPlayableBounds(config: LayoutConfig): Rect {
  const a = config.safeZones.zoneA;
  const b = config.safeZones.zoneB;
  return {
    x: Math.max(a.x, b.x),
    y: a.y,
    width: Math.min(a.width, b.width),
    height: b.y + b.height - a.y,
  };
}

export interface UiElementCheck {
  id: string;
  rect: Rect;
  fontSizePx?: number;
  isTitle?: boolean;
  allowZoneB?: boolean;
}

export interface LayoutViolation {
  elementId: string;
  reason: string;
}

export function validateLayoutCompliance(
  elements: UiElementCheck[],
  config: LayoutConfig
): LayoutViolation[] {
  const violations: LayoutViolation[] = [];
  const occludedList = Object.entries(config.occludedZones) as Array<[string, Rect]>;

  for (const el of elements) {
    for (const [zoneName, occ] of occludedList) {
      if (rectsOverlap(el.rect, occ)) {
        violations.push({
          elementId: el.id,
          reason: `Chồng lên vùng bị che "${zoneName}" (${occ.label ?? zoneName})`,
        });
      }
    }

    const inA = isRectInside(el.rect, config.safeZones.zoneA);
    const inAB =
      el.allowZoneB === true &&
      isRectInside(el.rect, getCombinedPlayableBounds(config));

    if (!inA && !inAB) {
      violations.push({
        elementId: el.id,
        reason: el.allowZoneB
          ? "Nằm ngoài vùng an toàn A/B"
          : "Nằm ngoài vùng vàng A",
      });
    }

    if (el.fontSizePx !== undefined) {
      const minPx = el.isTitle
        ? config.typography.minTitlePx
        : config.typography.minReadablePx;
      if (el.fontSizePx < minPx) {
        violations.push({
          elementId: el.id,
          reason: `Cỡ chữ ${el.fontSizePx}px nhỏ hơn mức tối thiểu ${minPx}px`,
        });
      }
    }
  }

  return violations;
}
