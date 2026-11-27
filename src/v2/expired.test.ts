import { describe, expect, it } from "vitest";
import { FINISHED_TTL_MS, isExpired, type V2Session } from "./reconcile.js";

const NOW = 2_000_000_000_000;

function session(overrides: Partial<V2Session>): V2Session {
  return { id: "s", parentID: "p", ...overrides };
}

describe("isExpired", () => {
  it("drops finished rows outside the window", () => {
    const old = { updated: NOW - FINISHED_TTL_MS - 1 };
    expect(isExpired(session({ outcome: "succeeded", time: old }), NOW)).toBe(true);
    expect(isExpired(session({ outcome: "failed", time: old }), NOW)).toBe(true);
    // outcome-less idle runs count as terminal `unknown`.
    expect(isExpired(session({ time: { ...old, idle: old.updated } }), NOW)).toBe(true);
  });

  it("keeps rows inside the window", () => {
    const recent = { updated: NOW - 60_000 };
    expect(isExpired(session({ outcome: "succeeded", time: recent }), NOW)).toBe(false);
    expect(isExpired(session({ outcome: "failed", time: recent }), NOW)).toBe(false);
  });

  it("never expires active or guessed-stale work", () => {
    const ancient = { updated: NOW - 10 * FINISHED_TTL_MS };
    expect(isExpired(session({ live: "running", time: ancient }), NOW)).toBe(false);
    expect(isExpired(session({ time: ancient }), NOW)).toBe(false);
  });

  it("falls back to created time", () => {
    expect(
      isExpired(session({ outcome: "succeeded", time: { created: NOW - FINISHED_TTL_MS - 1 } }), NOW),
    ).toBe(true);
  });
});
