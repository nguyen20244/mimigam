export interface GameClock {
  now(): number;
}

export class SystemClock implements GameClock {
  now(): number {
    return Date.now();
  }
}

export class SimulatedClock implements GameClock {
  private currentMs: number;

  constructor(initialMs = 1_700_000_000_000) {
    this.currentMs = initialMs;
  }

  now(): number {
    return this.currentMs;
  }

  advance(deltaMs: number): void {
    this.currentMs += deltaMs;
  }

  set(timeMs: number): void {
    this.currentMs = timeMs;
  }
}
