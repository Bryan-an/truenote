import { describe, expect, it } from "vitest";
import { STRING_ID } from "../core/standard-tuning";
import { createReading } from "./testing/fake-tuner-engine";
import { getTone, TONE } from "./tone";

describe("getTone", () => {
  it("is idle with no reading", () => {
    expect(getTone(null)).toBe(TONE.IDLE);
  });

  it("is in tune for a reading that is in tune", () => {
    expect(getTone(createReading(STRING_ID.A, 2, true))).toBe(TONE.IN_TUNE);
  });

  it("is out of tune for any other reading", () => {
    expect(getTone(createReading(STRING_ID.A, -12))).toBe(TONE.OUT_OF_TUNE);
    expect(getTone(createReading(STRING_ID.HIGH_E, 73))).toBe(TONE.OUT_OF_TUNE);
  });

  it("goes by the engine's verdict, not by the offset", () => {
    // Inside the tolerance, but not held for long enough yet.
    expect(getTone(createReading(STRING_ID.A, 0))).toBe(TONE.OUT_OF_TUNE);
    // Still in tune at the edge, because leaving takes a wider offset than entering.
    expect(getTone(createReading(STRING_ID.A, 7, true))).toBe(TONE.IN_TUNE);
  });

  it("names the tones as the screen exposes them in data-tone", () => {
    expect(TONE).toEqual({
      IDLE: "idle",
      OUT_OF_TUNE: "out-of-tune",
      IN_TUNE: "in-tune",
    });
  });
});
