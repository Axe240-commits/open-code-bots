import { describe, expect, it } from "vitest";
import { AVATARS, AVATAR_MAP, AVATAR_MOTION_MODE, avatarDef, avatarName, avatarSvg } from "../src/avatars.js";

describe("particle avatar catalog", () => {
  it("defines 18 unique animated avatars with SVG fallback and particle artwork", () => {
    expect(AVATARS).toHaveLength(18);
    expect(new Set(AVATARS.map((avatar) => avatar.id)).size).toBe(AVATARS.length);
    for (const avatar of AVATARS) {
      expect(avatar.name.length).toBeGreaterThan(0);
      expect(avatar.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(avatar.svg).toContain("<svg");
      expect(avatar.particles).toContain("<svg");
      expect(AVATAR_MOTION_MODE[avatar.motion]).toBeTypeOf("number");
    }
    expect(Object.keys(AVATAR_MAP)).toHaveLength(18);
  });

  it("returns undefined for unknown or empty avatar ids", () => {
    expect(avatarDef(undefined)).toBeUndefined();
    expect(avatarDef(null)).toBeUndefined();
    expect(avatarDef("unknown")).toBeUndefined();
    expect(avatarSvg("unknown")).toBeUndefined();
    expect(avatarName("unknown")).toBeUndefined();
  });

  it("resolves known ids including the reviewer", () => {
    expect(avatarDef("reviewer")?.name).toBe("Review");
    expect(avatarSvg("spark")).toContain("<svg");
    expect(avatarName("spark")).toBe("Spark");
  });
});
