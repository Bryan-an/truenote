const SCREEN_WAKE_LOCK = "screen";

export type WakeLockHandle = {
  release(): void;
};

const NO_OP_HANDLE: WakeLockHandle = { release() {} };

// Keeps the screen from dimming and locking, which would cut the microphone in the middle of
// tuning. Best-effort: the tuner works the same without it, so this never rejects. It resolves to
// a handle that does nothing when the browser has no Screen Wake Lock or refuses the request.
export async function acquireWakeLock(): Promise<WakeLockHandle> {
  // Missing in older browsers and outside a secure context (HTTPS or localhost).
  if (!("wakeLock" in navigator)) {
    return NO_OP_HANDLE;
  }

  try {
    const sentinel = await navigator.wakeLock.request(SCREEN_WAKE_LOCK);

    return {
      release() {
        // The browser releases the lock by itself when the page is hidden, and then releasing it
        // again has nothing to do.
        sentinel.release().catch(ignoreRejection);
      },
    };
  } catch {
    // Refused: the battery is low, power saving is on, or the page is not visible.
    return NO_OP_HANDLE;
  }
}

function ignoreRejection(): void {}
