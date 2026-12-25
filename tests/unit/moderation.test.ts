import { describe, expect, it } from "vitest";
import commandsJson from "../../config/commands.json" with { type: "json" };
import type { CommandsConfig } from "@dragonverse/shared";
import {
  escapeHtml,
  matchCommand,
  normalizeCommandText,
  sanitizeDisplayName,
} from "../../packages/moderation/src/index.js";

const commands = commandsJson as CommandsConfig;

describe("Vietnamese Command Matching & Moderation", () => {
  it("normalizes Vietnamese diacritics and repeated letters", () => {
    expect(normalizeCommandText("Rồnggg")).toBe("rong");
    expect(normalizeCommandText("BAYYYY LÊN")).toBe("bay len");
    expect(normalizeCommandText("  phun   lửaaaa  ")).toBe("phun lua");
  });

  it("matches V1 commands accurately and ignores unrelated chat", () => {
    expect(matchCommand("rồng", commands)?.id).toBe("dragon");
    expect(matchCommand("rong oi", commands)?.id).toBe("dragon");
    expect(matchCommand("bayyyy", commands)?.id).toBe("fly");
    expect(matchCommand("ăn", commands)?.id).toBe("eat");
    expect(matchCommand("lửa", commands)?.id).toBe("fire");
    expect(matchCommand("đánh", commands)?.id).toBe("attack");
    expect(matchCommand("hôm nay trời đẹp quá", commands)).toBeNull();
  });

  it("sanitizes malicious, URL, phone, and profane display names", () => {
    expect(sanitizeDisplayName("<script>alert(1)</script>Minh", "u1").rejected).toBe(true);
    expect(sanitizeDisplayName("https://spam.vn", "u2").rejected).toBe(true);
    expect(sanitizeDisplayName("0912345678", "u3").rejected).toBe(true);
    expect(sanitizeDisplayName("Tên Rất Dài Vượt Quá Hai Mươi Ký Tự", "u4").displayName.length).toBeLessThanOrEqual(20);
    expect(escapeHtml("<b>Hi</b>")).toBe("&lt;b&gt;Hi&lt;/b&gt;");
  });
});
