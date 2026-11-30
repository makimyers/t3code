import { describe, expect, it } from "vite-plus/test";

import {
  computeMessageOutputTokensPerSecond,
  computeTurnOutputTokensPerSecond,
  mergeDurationSpansMs,
} from "./tokenSpeed.ts";

describe("tokenSpeed", () => {
  describe("computeMessageOutputTokensPerSecond", () => {
    it("computes decode speed excluding the first streamed token", () => {
      expect(computeMessageOutputTokensPerSecond(101, 1000)).toBe(100);
      expect(computeMessageOutputTokensPerSecond(228, 1000)).toBe(227);
    });

    it("skips noisy short replies or durations", () => {
      expect(computeMessageOutputTokensPerSecond(7, 1000)).toBeUndefined();
      expect(computeMessageOutputTokensPerSecond(50, 249)).toBeUndefined();
      expect(computeMessageOutputTokensPerSecond(undefined, 1000)).toBeUndefined();
    });
  });

  describe("mergeDurationSpansMs", () => {
    it("sums disjoint generation spans and merges overlapping ones", () => {
      expect(
        mergeDurationSpansMs([
          { startMs: 1000, endMs: 2000 },
          { startMs: 1500, endMs: 2500 },
          { startMs: 5000, endMs: 6500 },
        ]),
      ).toBe(3000);
    });

    it("ignores invalid or zero-length spans", () => {
      expect(
        mergeDurationSpansMs([
          { startMs: 1000, endMs: 1000 },
          { startMs: 2000, endMs: 1500 },
        ]),
      ).toBe(0);
    });
  });

  describe("computeTurnOutputTokensPerSecond", () => {
    it("computes turn speed across non-contiguous generation windows excluding tool waits", () => {
      // 1508 tokens across 6.851s of active generation (matching real multi-tool turns)
      expect(
        computeTurnOutputTokensPerSecond(1508, [
          { startMs: 0, endMs: 1112 },
          { startMs: 8000, endMs: 10025 },
          { startMs: 16000, endMs: 17442 },
          { startMs: 24000, endMs: 25242 },
          { startMs: 25242, endMs: 26272 },
        ]),
      ).toBe(220.1);
    });

    it("returns undefined below thresholds", () => {
      expect(computeTurnOutputTokensPerSecond(5, [{ startMs: 0, endMs: 1000 }])).toBeUndefined();
      expect(computeTurnOutputTokensPerSecond(50, [{ startMs: 0, endMs: 100 }])).toBeUndefined();
    });
  });
});
