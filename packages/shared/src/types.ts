export type DragonSpecies = "fire" | "ice" | "forest";

export type DragonStage = "egg" | "hatchling" | "young" | "teen" | "ancient" | "celestial" | "emperor";

export type DragonState =
  | "egg"
  | "idle"
  | "walk"
  | "fly"
  | "dance"
  | "happy"
  | "attack"
  | "evolve"
  | "recalled"
  | "spotlight";

export type DragonPersonality = "agile" | "lazy" | "curious";

export type DragonLodTier = "highlighted" | "detailed" | "compact";

export type CyclePhaseId = "gather" | "explore" | "warning" | "boss" | "reward" | "rest";

export type QualityPreset = "low" | "medium" | "high";

export type SpotlightTier = "A" | "B" | "C" | "D";

export type SpotlightPhase =
  | "queued"
  | "entering"
  | "performing"
  | "reward_reveal"
  | "exiting"
  | "completed";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
}

export interface LayoutConfig {
  canvasWidth: number;
  canvasHeight: number;
  lowSpecWidth: number;
  lowSpecHeight: number;
  occludedZones: {
    top: Rect;
    bottom: Rect;
    rightColumn: Rect;
    leftEdge: Rect;
    rightEdge: Rect;
  };
  safeZones: {
    zoneA: Rect;
    zoneB: Rect;
    zoneC: Rect;
  };
  anchors: {
    headerY: number;
    phaseBarY: number;
    instructionY: number;
    bossBarY: number;
    bossCenter: { x: number; y: number };
    hatchPoint: { x: number; y: number };
    giftAlertArea: Rect;
  };
  typography: {
    minReadablePx: number;
    minTitlePx: number;
  };
}

export interface CyclePhaseConfig {
  id: CyclePhaseId;
  name: string;
  durationSec: number;
  description: string;
}

export interface GameConfig {
  version: string;
  targetFps: number;
  maxFps: number;
  logicTickHz: number;
  qualityPreset: QualityPreset;
  autoDowngradeFpsThreshold: number;
  autoDowngradeDurationSec: number;
  maxDetailedDragons: number;
  maxHighlightedDragons: number;
  highlightDurationSec: number;
  eggHatchDurationSec: number;
  instructionRotateSec: number;
  expFormula: {
    base: number;
    exponent: number;
  };
  cyclePhases: CyclePhaseConfig[];
}

export interface CommandDefinition {
  id: string;
  label: string;
  keywords: string[];
  action: string;
  cooldownSec: number;
  hint: string;
}

export interface CommandsConfig {
  cooldownPerCommand: boolean;
  maxCommandsPerUserPerMinute: number;
  maxGlobalCommandsPerSecond: number;
  commands: CommandDefinition[];
}

export interface UnlockDefinition {
  key: string;
  label: string;
  permanent: boolean;
  durationSec?: number;
}

export interface GiftMappingEntry {
  tiktokIds?: string[];
  presentation?: { label: string; icon: string; hue: number; name?: string; color?: string };
  giftKey: string;
  aliases: string[];
  expectedCoins: number;
  tier: SpotlightTier;
  effect: string;
  videoUrl?: string;
  personalXp: number;
  spotlightSeconds: number;
  unlock: UnlockDefinition | null;
}

export interface GiftsConfig {
  maxSpotlightSeconds: number;
  maxTierDSeconds: number;
  giftMappings: GiftMappingEntry[];
  fallback: {
    tier: SpotlightTier;
    effect: string;
    personalXp: number;
    spotlightSeconds: number;
  };
}

export interface GiftSpotlightRequest {
  sentAt?: number;
  ackOnly?: boolean;
  replay?: boolean;
  sourceIds?: string[];
  eventId: string;
  playerId: string;
  dragonId: string;
  senderDisplayName: string;
  giftKey: string;
  giftDisplayName: string;
  giftCount: number;
  coinValue?: number;
  tier: SpotlightTier;
  effectKey: string;
  videoUrl?: string;
  unlockKey?: string;
  unlockLabel?: string;
  unlockPermanent?: boolean;
  unlockDurationSec?: number;
  alreadyOwnedUnlock?: boolean;
  personalXp: number;
  spotlightSeconds: number;
  receivedAt: number;
  comboGroupId?: string;
  isTestEvent: boolean;
  isUnknownGift?: boolean;
}

export interface ActiveSpotlight {
  request: GiftSpotlightRequest;
  phase: SpotlightPhase;
  startedAt: number;
  phaseStartedAt: number;
  endsAt: number;
  returnX: number;
  returnY: number;
}

export interface PersonalGift {
  /** Other senders thanked in the same scene during a backlog. */
  also?: GiftSpotlightRequest[];
  request: GiftSpotlightRequest;
  startedAt: number;
  endsAt: number;
  variant: number;
}

export interface DragonEntity {
  rosePose?: number;
  rosesPlanted?: number;
  flowerUntil?: number;
  celebrations?: number;
  id: string;
  playerId: string;
  displayName: string;
  species: DragonSpecies;
  stage: DragonStage;
  level: number;
  exp: number;
  personality: DragonPersonality;
  state: DragonState;
  stateStartedAt: number;
  stateDurationMs: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  facing: 1 | -1;
  highlightedUntil: number;
  unlockedItems: string[];
  activeAuraKey?: string;
  activeAuraUntil?: number;
  hasCrown?: boolean;
  lastCommandAt: number;
  eggHatchProgress: number;
  lodTier: DragonLodTier;
  isTest: boolean;
}

export interface VisualFeedback {
  id: string;
  type: "command_ack" | "hatch" | "level_up" | "skill" | "recall" | "cooldown" | "gift_ack";
  x: number;
  y: number;
  text: string;
  species?: DragonSpecies;
  createdAt: number;
  durationMs: number;
}

export interface WorldSnapshot {
  boss?: { hp: number; maxHp: number; leaders: { name: string; damage: number }[] };
  tick: number;
  now: number;
  cycleNumber: number;
  phase: CyclePhaseConfig;
  phaseElapsedSec: number;
  phaseRemainingSec: number;
  instructionIndex: number;
  isTestMode: boolean;
  isPaused: boolean;
  effectsEnabled: boolean;
  weather: "clear" | "aurora" | "meteor" | "storm";
  dragons: DragonEntity[];
  feedbacks: VisualFeedback[];
  activeSpotlight: ActiveSpotlight | null;
  spotlightQueue: GiftSpotlightRequest[];
  personalGifts: PersonalGift[];
  personalQueue: GiftSpotlightRequest[];
  garden: { flowers: number; butterfliesUntil: number };
  unknownGiftLog: Array<{ giftName: string; coins: number; ts: number }>;
  stats: {
    totalProfiles: number;
    activeDragons: number;
    highlightedCount: number;
    detailedCount: number;
    compactCount: number;
    commandsProcessed: number;
    giftsProcessed: number;
  };
}

export type LiveEvent =
  | { type: "comment"; eventId: string; userId: string; displayName: string; text: string; ts: number; source: string }
  | { type: "gift"; eventId: string; userId: string; displayName: string; giftId: string; giftName: string; coins: number; repeat: number; streakEnd: boolean; ts: number; source: string }
  | { type: "like"; eventId: string; userId: string; count: number; ts: number; source: string }
  | { type: "follow"; eventId: string; userId: string; displayName: string; ts: number; source: string }
  | { type: "join"; eventId: string; userId: string; displayName: string; ts: number; source: string };

export interface AdapterStatus {
  id: string;
  connected: boolean;
  mode: "simulation" | "manual" | "tiktok";
  message: string;
  lastEventAt?: number;
}

export interface EventAdapter {
  id: string;
  start(): Promise<void>;
  stop(): Promise<void>;
  onEvent(handler: (e: LiveEvent) => void): void;
  onStatus(handler: (s: AdapterStatus) => void): void;
}
