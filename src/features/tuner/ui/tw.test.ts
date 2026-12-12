import { describe, expect, it } from "vitest";
import { tw } from "./tw";

describe("tw", () => {
  it("returns the class string unchanged", () => {
    expect(tw`bg-surface text-ink`).toBe("bg-surface text-ink");
  });

  it("returns an empty string for no classes", () => {
    expect(tw``).toBe("");
  });
});
