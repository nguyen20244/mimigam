import type { CommandDefinition, CommandsConfig } from "@dragonverse/shared";

const DEFAULT_BANNED_WORDS = [
  "địt", "đụ", "lồn", "cặc", "buồi", "đéo", "vãi", "fuck", "shit", "bitch",
  "http://", "https://", "www.", ".com", ".vn", ".net", "zalo", "telegram",
];

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g;
const HTML_TAG_RE = /<[^>]*>/g;
const PHONE_RE = /(?:\+?84|0)[0-9\s.-]{8,12}/g;
const URL_RE = /(?:https?:\/\/|www\.)\S+/gi;

export interface SanitizeResult {
  displayName: string;
  rejected: boolean;
  reason?: string;
}

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function sanitizeDisplayName(
  rawName: string,
  userIdSeed: string,
  extraBannedWords: string[] = []
): SanitizeResult {
  const raw = rawName ?? "";
  if (HTML_TAG_RE.test(raw)) {
    return {
      displayName: fallbackName(userIdSeed),
      rejected: true,
      reason: "Chứa thẻ HTML",
    };
  }

  let cleaned = raw
    .replace(CONTROL_CHARS_RE, "")
    .trim();

  if (!cleaned) {
    return {
      displayName: fallbackName(userIdSeed),
      rejected: true,
      reason: "Tên trống",
    };
  }

  if (URL_RE.test(cleaned) || PHONE_RE.test(cleaned)) {
    return {
      displayName: fallbackName(userIdSeed),
      rejected: true,
      reason: "Chứa liên kết hoặc số điện thoại",
    };
  }

  const lower = cleaned.toLowerCase();
  const lowerNoTone = stripVietnameseDiacritics(lower);
  const allBanned = [...DEFAULT_BANNED_WORDS, ...extraBannedWords];

  for (const word of allBanned) {
    const w = word.toLowerCase().trim();
    if (!w) continue;
    if (lower.includes(w) || lowerNoTone.includes(stripVietnameseDiacritics(w))) {
      return {
        displayName: fallbackName(userIdSeed),
        rejected: true,
        reason: `Chứa từ bị chặn: ${w}`,
      };
    }
  }

  if (cleaned.length > 20) {
    cleaned = cleaned.slice(0, 20).trim();
  }

  return { displayName: cleaned, rejected: false };
}

function fallbackName(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const suffix = String((hash % 9000) + 1000);
  return `Rồng bí ẩn ${suffix}`;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Chuẩn hóa bình luận: bỏ dấu, hạ chữ thường, bỏ ký tự lặp liên tiếp ("bayyyy" -> "bay").
 */
export function normalizeCommandText(raw: string): string {
  const noControl = (raw ?? "").replace(CONTROL_CHARS_RE, "").trim().toLowerCase();
  const noTone = stripVietnameseDiacritics(noControl);
  // Collapse 2+ repeated letters (e.g. "bayyyy" -> "bay", "roooong" -> "rong")
  const collapsed = noTone.replace(/([a-z0-9])\1+/g, "$1");
  return collapsed.replace(/\s+/g, " ").trim();
}

export function matchCommand(
  rawText: string,
  config: CommandsConfig
): CommandDefinition | null {
  const normalized = normalizeCommandText(rawText);
  if (!normalized) return null;

  for (const cmd of config.commands) {
    for (const kw of cmd.keywords) {
      const normKw = normalizeCommandText(kw);
      if (!normKw) continue;
      if (
        normalized === normKw ||
        normalized.startsWith(`${normKw} `)
      ) {
        return cmd;
      }
    }
  }
  return null;
}
