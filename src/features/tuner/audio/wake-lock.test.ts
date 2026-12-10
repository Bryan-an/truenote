import { afterEach, describe, expect, it, vi } from "vitest";
import { installFakeAudio } from "./testing/fake-audio";
import { acquireWakeLock } from "./wake-lock";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("acquireWakeLock", () => {
  it("asks the browser to keep the screen awake", async () => {
    const audio = installFakeAudio();

    await acquireWakeLock();

    expect(audio.requestWakeLock).toHaveBeenCalledTimes(1);
    expect(audio.requestWakeLock).toHaveBeenCalledWith("screen");
    expect(audio.wakeLockSentinels).toHaveLength(1);
    expect(audio.wakeLockSentinels[0].released).toBe(false);
  });

  it("returns a handle that releases the lock", async () => {
    const audio = installFakeAudio();
    const handle = await acquireWakeLock();

    handle.release();

    expect(audio.wakeLockSentinels[0].release).toHaveBeenCalledTimes(1);
    expect(audio.wakeLockSentinels[0].released).toBe(true);
  });

  it("resolves to a handle that does nothing without navigator.wakeLock", async () => {
    const audio = installFakeAudio({ hasWakeLock: false });
    const handle = await acquireWakeLock();

    expect(() => {
      handle.release();
    }).not.toThrow();

    expect(audio.requestWakeLock).not.toHaveBeenCalled();
  });

  it("resolves to a handle that does nothing when the request is refused", async () => {
    const audio = installFakeAudio({
      wakeLockError: new DOMException("Battery saver", "NotAllowedError"),
    });
    const handle = await acquireWakeLock();

    expect(() => {
      handle.release();
    }).not.toThrow();

    expect(audio.requestWakeLock).toHaveBeenCalledTimes(1);
    expect(audio.wakeLockSentinels).toHaveLength(0);
  });

  it("tolerates a lock that fails to release", async () => {
    const audio = installFakeAudio();
    const handle = await acquireWakeLock();

    // A plain function, because a `vi.fn` handles the rejections of what it returns.
    Object.defineProperty(audio.wakeLockSentinels[0], "release", {
      value: () =>
        Promise.reject(new DOMException("Released", "InvalidStateError")),
    });
    handle.release();

    // Vitest fails the run on an unhandled rejection, so there is nothing more to assert.
    await Promise.resolve();
  });
});
