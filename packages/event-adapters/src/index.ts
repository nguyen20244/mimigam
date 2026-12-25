import type { AdapterStatus, EventAdapter, LiveEvent } from "@dragonverse/shared";

const DEMO_USERS = [
  { id: "sim_u1", name: "Minh Khôi" },
  { id: "sim_u2", name: "Bảo Ngọc" },
  { id: "sim_u3", name: "Tuấn Anh" },
  { id: "sim_u4", name: "Thảo Vy" },
  { id: "sim_u5", name: "Hoàng Nam" },
  { id: "sim_u6", name: "Khánh Linh" },
  { id: "sim_u7", name: "Gia Huy" },
  { id: "sim_u8", name: "Phương Anh" },
  { id: "sim_u9", name: "Đức Thịnh" },
  { id: "sim_u10", name: "Ngọc Hân" },
];

const DEMO_COMMANDS = ["rồng", "bay", "ăn", "lửa", "đánh", "bay lên", "phun lửa"];

export class SimulationAdapter implements EventAdapter {
  public readonly id = "simulation";
  private eventHandlers: Array<(e: LiveEvent) => void> = [];
  private statusHandlers: Array<(s: AdapterStatus) => void> = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private intervalMs: number;
  private seq = 0;

  constructor(intervalMs = 2200) {
    this.intervalMs = intervalMs;
  }

  public onEvent(handler: (e: LiveEvent) => void): void {
    this.eventHandlers.push(handler);
  }

  public onStatus(handler: (s: AdapterStatus) => void): void {
    this.statusHandlers.push(handler);
  }

  public async start(): Promise<void> {
    if (this.timer) return;
    this.emitStatus({
      id: this.id,
      connected: true,
      mode: "simulation",
      message: "Đang chạy chế độ mô phỏng",
    });

    this.timer = setInterval(() => {
      const user = DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)];
      const text = DEMO_COMMANDS[Math.floor(Math.random() * DEMO_COMMANDS.length)];
      const ts = Date.now();
      const evt: LiveEvent = {
        type: "comment",
        eventId: `sim_${ts}_${++this.seq}`,
        userId: user.id,
        displayName: user.name,
        text,
        ts,
        source: "simulation",
      };
      for (const h of this.eventHandlers) h(evt);
    }, this.intervalMs);
  }

  public async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.emitStatus({
      id: this.id,
      connected: false,
      mode: "simulation",
      message: "Đã dừng mô phỏng",
    });
  }

  private emitStatus(s: AdapterStatus): void {
    for (const h of this.statusHandlers) h(s);
  }
}

export class ManualAdapter implements EventAdapter {
  public readonly id = "manual";
  private eventHandlers: Array<(e: LiveEvent) => void> = [];
  private statusHandlers: Array<(s: AdapterStatus) => void> = [];
  private active = false;

  public onEvent(handler: (e: LiveEvent) => void): void {
    this.eventHandlers.push(handler);
  }

  public onStatus(handler: (s: AdapterStatus) => void): void {
    this.statusHandlers.push(handler);
  }

  public async start(): Promise<void> {
    this.active = true;
    for (const h of this.statusHandlers) {
      h({
        id: this.id,
        connected: true,
        mode: "manual",
        message: "Sẵn sàng nhận lệnh thủ công từ Dashboard",
      });
    }
  }

  public async stop(): Promise<void> {
    this.active = false;
    for (const h of this.statusHandlers) {
      h({
        id: this.id,
        connected: false,
        mode: "manual",
        message: "Đã tắt nhập tay",
      });
    }
  }

  public emit(event: LiveEvent): void {
    if (!this.active) return;
    for (const h of this.eventHandlers) h(event);
  }
}
