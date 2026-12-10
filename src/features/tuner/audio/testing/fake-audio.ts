// Test-only stand-ins for the microphone, Web Audio and the screen wake lock, which jsdom does not
// implement.

import { vi, type Mock } from "vitest";

const DEFAULT_SAMPLE_RATE = 48_000;
const DEFAULT_FFT_SIZE = 2048;

// An `EventTarget`, so a test can dispatch `ended` and `mute` on it as a browser would.
export class FakeMediaStreamTrack extends EventTarget {
  readonly kind = "audio";
  readyState: MediaStreamTrackState = "live";

  readonly stop = vi.fn(() => {
    this.readyState = "ended";
  });

  // What a browser reports when it honours `MICROPHONE_CONSTRAINTS`.
  readonly getSettings = vi.fn((): MediaTrackSettings => ({
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  }));
}

export class FakeMediaStream {
  private readonly tracks: FakeMediaStreamTrack[];

  constructor(tracks: FakeMediaStreamTrack[]) {
    this.tracks = tracks;
  }

  getTracks(): FakeMediaStreamTrack[] {
    return [...this.tracks];
  }

  getAudioTracks(): FakeMediaStreamTrack[] {
    return [...this.tracks];
  }
}

export class FakeMediaStreamSourceNode {
  readonly stream: FakeMediaStream;
  readonly connect = vi.fn();
  readonly disconnect = vi.fn();

  constructor(stream: FakeMediaStream) {
    this.stream = stream;
  }
}

export class FakeAnalyserNode {
  fftSize = DEFAULT_FFT_SIZE;
  readonly connect = vi.fn();
  readonly disconnect = vi.fn();

  // Copies the current input into the buffer it is given, as a real analyser does with the latest
  // samples. Input shorter than the buffer leaves the rest silent.
  readonly getFloatTimeDomainData: Mock<(buffer: Float32Array) => void>;

  constructor(readInput: () => Float32Array) {
    this.getFloatTimeDomainData = vi.fn((buffer: Float32Array) => {
      buffer.fill(0);
      buffer.set(readInput().subarray(0, buffer.length));
    });
  }
}

// Records what was scheduled on it. Nothing is played, so a test asserts the calls.
export class FakeAudioParam {
  value: number;
  readonly setValueAtTime = vi.fn();
  readonly linearRampToValueAtTime = vi.fn();
  readonly exponentialRampToValueAtTime = vi.fn();

  constructor(defaultValue: number) {
    this.value = defaultValue;
  }
}

export class FakeOscillatorNode {
  // The defaults of a real oscillator.
  type: OscillatorType = "sine";
  readonly frequency = new FakeAudioParam(440);
  readonly connect = vi.fn();
  readonly disconnect = vi.fn();
  readonly start = vi.fn();
  readonly stop = vi.fn();
}

export class FakeGainNode {
  readonly gain = new FakeAudioParam(1);
  readonly connect = vi.fn();
  readonly disconnect = vi.fn();
}

export class FakeAudioContext extends EventTarget {
  state: AudioContextState = "suspended";
  // The context's own clock, in seconds. A test sets it to choose when a sound is scheduled.
  currentTime = 0;
  readonly sampleRate: number;
  readonly destination = {};
  readonly sources: FakeMediaStreamSourceNode[] = [];
  readonly analysers: FakeAnalyserNode[] = [];
  // One oscillator and one gain node for every sound the code under test played, in order.
  readonly oscillators: FakeOscillatorNode[] = [];
  readonly gains: FakeGainNode[] = [];

  readonly resume = vi.fn(async () => {
    await this.waitForResume();

    // As in a browser, a context that was closed in the meantime rejects instead of running.
    if (this.state === "closed") {
      throw new DOMException("The context is closed", "InvalidStateError");
    }

    this.changeState("running");
  });

  readonly close = vi.fn(async () => {
    this.changeState("closed");
  });

  readonly createMediaStreamSource = vi.fn((stream: FakeMediaStream) => {
    const source = new FakeMediaStreamSourceNode(stream);

    this.sources.push(source);

    return source;
  });

  readonly createAnalyser = vi.fn(() => {
    const analyser = new FakeAnalyserNode(this.readInput);

    this.analysers.push(analyser);

    return analyser;
  });

  readonly createOscillator = vi.fn(() => {
    const oscillator = new FakeOscillatorNode();

    this.oscillators.push(oscillator);

    return oscillator;
  });

  readonly createGain = vi.fn(() => {
    const gain = new FakeGainNode();

    this.gains.push(gain);

    return gain;
  });

  private readonly readInput: () => Float32Array;
  private readonly waitForResume: () => Promise<void>;

  constructor(
    sampleRate: number,
    readInput: () => Float32Array,
    waitForResume: () => Promise<void> = () => Promise.resolve(),
  ) {
    super();
    this.sampleRate = sampleRate;
    this.readInput = readInput;
    this.waitForResume = waitForResume;
  }

  // Moves to a state and announces it, as a browser does. A test calls it for the changes the
  // system makes by itself, such as "interrupted" on iOS.
  changeState(state: AudioContextState): void {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

export class FakeWakeLockSentinel {
  readonly type = "screen";
  released = false;

  readonly release = vi.fn(async () => {
    this.released = true;
  });
}

export type FakeAudio = {
  getUserMedia: Mock<() => Promise<FakeMediaStream>>;
  // Every context the code under test created, in order.
  contexts: FakeAudioContext[];
  // The track of every stream the microphone handed out, in order.
  tracks: FakeMediaStreamTrack[];
  // What the microphone "hears" from now on. It starts as silence.
  setInput(samples: Float32Array): void;
  // With `deferMicrophone`, answers every request that is still waiting, like the user answering
  // the permission prompt.
  resolveMicrophone(): void;
  // With `deferResume`, settles every `resume()` that is still waiting.
  resolveResume(): void;
  // `navigator.wakeLock.request`. It exists even with `hasWakeLock: false`, to assert no call.
  requestWakeLock: Mock<(type: WakeLockType) => Promise<FakeWakeLockSentinel>>;
  // Every wake lock the browser granted, in order.
  wakeLockSentinels: FakeWakeLockSentinel[];
  // With `deferWakeLock`, answers every wake lock request that is still waiting.
  resolveWakeLock(): void;
};

export type FakeAudioOptions = {
  sampleRate?: number;
  // Makes every microphone request fail with this value.
  microphoneError?: unknown;
  // Leaves each microphone request pending until `resolveMicrophone()`.
  deferMicrophone?: boolean;
  // Makes every context fail to resume, as when the audio hardware cannot start.
  resumeError?: unknown;
  // Leaves each `resume()` pending until `resolveResume()`.
  deferResume?: boolean;
  // `false` removes `navigator.wakeLock`, as in a browser without the Screen Wake Lock API.
  hasWakeLock?: boolean;
  // Makes every wake lock request fail with this value.
  wakeLockError?: unknown;
  // Leaves each wake lock request pending until `resolveWakeLock()`.
  deferWakeLock?: boolean;
};

// Replaces `navigator` and `AudioContext` through `vi.stubGlobal`. The test file restores them
// with `vi.unstubAllGlobals()` in `afterEach`.
export function installFakeAudio({
  sampleRate = DEFAULT_SAMPLE_RATE,
  microphoneError,
  deferMicrophone = false,
  resumeError,
  deferResume = false,
  hasWakeLock = true,
  wakeLockError,
  deferWakeLock = false,
}: FakeAudioOptions = {}): FakeAudio {
  const contexts: FakeAudioContext[] = [];
  const tracks: FakeMediaStreamTrack[] = [];
  const wakeLockSentinels: FakeWakeLockSentinel[] = [];
  const pendingRequests: (() => void)[] = [];
  const pendingResumes: (() => void)[] = [];
  const pendingWakeLocks: (() => void)[] = [];
  const hasMicrophoneError = microphoneError !== undefined;
  let input: Float32Array = new Float32Array(DEFAULT_FFT_SIZE);

  function waitForResume(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const settle = (): void => {
        if (resumeError === undefined) {
          resolve();
        } else {
          reject(resumeError);
        }
      };

      if (deferResume) {
        pendingResumes.push(settle);
      } else {
        settle();
      }
    });
  }

  class InstalledAudioContext extends FakeAudioContext {
    constructor() {
      super(sampleRate, () => input, waitForResume);
      contexts.push(this);
    }
  }

  // The stream and its track only exist once the request is answered, as in a browser.
  function answerRequest(
    resolve: (stream: FakeMediaStream) => void,
    reject: (reason: unknown) => void,
  ): void {
    if (hasMicrophoneError) {
      reject(microphoneError);

      return;
    }

    const track = new FakeMediaStreamTrack();

    tracks.push(track);
    resolve(new FakeMediaStream([track]));
  }

  const getUserMedia = vi.fn(
    () =>
      new Promise<FakeMediaStream>((resolve, reject) => {
        if (deferMicrophone) {
          pendingRequests.push(() => {
            answerRequest(resolve, reject);
          });
        } else {
          answerRequest(resolve, reject);
        }
      }),
  );

  const requestWakeLock = vi.fn(
    (_type: WakeLockType) =>
      new Promise<FakeWakeLockSentinel>((resolve, reject) => {
        const answer = (): void => {
          if (wakeLockError !== undefined) {
            reject(wakeLockError);

            return;
          }

          const sentinel = new FakeWakeLockSentinel();

          wakeLockSentinels.push(sentinel);
          resolve(sentinel);
        };

        if (deferWakeLock) {
          pendingWakeLocks.push(answer);
        } else {
          answer();
        }
      }),
  );

  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia },
    ...(hasWakeLock ? { wakeLock: { request: requestWakeLock } } : {}),
  });
  vi.stubGlobal("AudioContext", InstalledAudioContext);

  return {
    getUserMedia,
    contexts,
    tracks,
    requestWakeLock,
    wakeLockSentinels,

    setInput(samples) {
      input = samples;
    },

    resolveMicrophone() {
      for (const answer of pendingRequests.splice(0)) {
        answer();
      }
    },

    resolveResume() {
      for (const settle of pendingResumes.splice(0)) {
        settle();
      }
    },

    resolveWakeLock() {
      for (const answer of pendingWakeLocks.splice(0)) {
        answer();
      }
    },
  };
}
