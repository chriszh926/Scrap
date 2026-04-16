export type WeaponId =
  | "pistol"
  | "smg"
  | "shotgun"
  | "dmr"
  | "sniper"
  | "lmg"
  | "carbine"
  | "rail"
  | "burst"
  | "flak"
  | "revolver"
  | "needle"
  | "magnum"
  | "storm"
  | "vortex"
  | "tempest"
  | "pulsar"
  | "zenith"
  | "comet"
  | "nova"
  | "ion"
  | "glacier"
  | "inferno"
  | "typhoon"
  | "singularity";

/** Cosmetic body colors for human players (chosen at join). */
export const SKIN_ORDER = [
  "default",
  "ember",
  "jade",
  "violet",
  "sunset",
  "ice",
  "gold",
] as const;

export type SkinId = (typeof SKIN_ORDER)[number];

export const SKIN_ID_SET = new Set<string>(SKIN_ORDER);

export function coerceSkinId(raw: unknown): SkinId {
  if (typeof raw === "string" && SKIN_ID_SET.has(raw)) return raw as SkinId;
  return "default";
}

/** Optional body overlay — client draws inside the disc clip. */
export type SkinPattern = "dots" | "stripes" | "hex" | "scales";

export const SKIN_LABEL: Record<SkinId, string> = {
  default: "Classic",
  ember: "Ember",
  jade: "Jade",
  violet: "Violet",
  sunset: "Sunset",
  ice: "Ice",
  gold: "Gold",
};

/** World / minimap body tint; `pattern` adds texture on the client for some skins. */
export const SKIN_STYLE: Record<
  SkinId,
  { fill: string; stroke: string; pattern?: SkinPattern }
> = {
  default: { fill: "#7ae7ff", stroke: "#b8f0ff", pattern: "dots" },
  ember: { fill: "#ff7b52", stroke: "#ffb89a", pattern: "scales" },
  jade: { fill: "#3dff9a", stroke: "#9dffc4", pattern: "hex" },
  violet: { fill: "#b8a9ff", stroke: "#e0d8ff", pattern: "stripes" },
  sunset: { fill: "#ffb347", stroke: "#ffe0b3" },
  ice: { fill: "#a8e6ff", stroke: "#e8f8ff", pattern: "hex" },
  gold: { fill: "#ffd24d", stroke: "#fff3b0", pattern: "stripes" },
};

/** Movement trail cosmetic (client samples smoothed positions; server echoes id for others). */
export const TRAIL_ORDER = [
  "none",
  "ribbon",
  "ember",
  "ion",
  "aurora",
  "comet",
  "prism",
  "void",
] as const;

export type TrailId = (typeof TRAIL_ORDER)[number];

export const TRAIL_ID_SET = new Set<string>(TRAIL_ORDER);

export function coerceTrailId(raw: unknown): TrailId {
  if (typeof raw === "string" && TRAIL_ID_SET.has(raw)) return raw as TrailId;
  return "none";
}

export const TRAIL_LABEL: Record<TrailId, string> = {
  none: "Off",
  ribbon: "Ribbon",
  ember: "Ember wake",
  ion: "Ion arc",
  aurora: "Aurora",
  comet: "Comet",
  prism: "Prism",
  void: "Void",
};

/** How the client draws each movement trail (world space, behind the body). */
export const TRAIL_DRAW: Record<
  TrailId,
  { maxPoints: number; minDist: number; width: number; tail: string; head: string }
> = {
  none: { maxPoints: 0, minDist: 999, width: 0, tail: "#00000000", head: "#00000000" },
  ribbon: {
    maxPoints: 54,
    minDist: 2.55,
    width: 8,
    tail: "rgba(122,231,255,0.08)",
    head: "rgba(220,248,255,0.55)",
  },
  ember: {
    maxPoints: 60,
    minDist: 2.2,
    width: 9.5,
    tail: "rgba(255,80,40,0.06)",
    head: "rgba(255,200,120,0.65)",
  },
  ion: {
    maxPoints: 44,
    minDist: 3.2,
    width: 6.5,
    tail: "rgba(56,189,248,0.05)",
    head: "rgba(186,230,253,0.7)",
  },
  aurora: {
    maxPoints: 64,
    minDist: 2.35,
    width: 11,
    tail: "rgba(167,139,250,0.07)",
    head: "rgba(52,211,153,0.5)",
  },
  comet: {
    maxPoints: 42,
    minDist: 3.6,
    width: 8,
    tail: "rgba(251,191,36,0.1)",
    head: "rgba(255,251,235,0.75)",
  },
  prism: {
    maxPoints: 50,
    minDist: 2.75,
    width: 8,
    tail: "rgba(244,114,182,0.08)",
    head: "rgba(147,197,253,0.55)",
  },
  void: {
    maxPoints: 66,
    minDist: 2.2,
    width: 12,
    tail: "rgba(15,23,42,0.2)",
    head: "rgba(148,163,184,0.45)",
  },
};

export interface WeaponDef {
  id: WeaponId;
  label: string;
  damage: number;
  cooldownMs: number;
  projectileSpeed: number;
  spread: number;
  pellets: number;
  projectileRadius: number;
  knockback: number;
  color: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    id: "pistol",
    label: "Pistol",
    damage: 14,
    cooldownMs: 280,
    projectileSpeed: 720,
    spread: 0.04,
    pellets: 1,
    projectileRadius: 4,
    knockback: 2,
    color: "#c8d0dc",
  },
  smg: {
    id: "smg",
    label: "SMG",
    damage: 7,
    cooldownMs: 85,
    projectileSpeed: 680,
    spread: 0.18,
    pellets: 1,
    projectileRadius: 3,
    knockback: 1,
    color: "#7ae7ff",
  },
  shotgun: {
    id: "shotgun",
    label: "Shotgun",
    damage: 9,
    cooldownMs: 720,
    projectileSpeed: 620,
    spread: 0.55,
    pellets: 6,
    projectileRadius: 3,
    knockback: 6,
    color: "#ffb347",
  },
  dmr: {
    id: "dmr",
    label: "DMR",
    damage: 22,
    cooldownMs: 420,
    projectileSpeed: 920,
    spread: 0.02,
    pellets: 1,
    projectileRadius: 4,
    knockback: 3,
    color: "#b8a9ff",
  },
  sniper: {
    id: "sniper",
    label: "Sniper",
    damage: 55,
    cooldownMs: 1100,
    projectileSpeed: 1200,
    spread: 0.01,
    pellets: 1,
    projectileRadius: 5,
    knockback: 10,
    color: "#ff6b9d",
  },
  lmg: {
    id: "lmg",
    label: "LMG",
    damage: 9,
    cooldownMs: 110,
    projectileSpeed: 750,
    spread: 0.12,
    pellets: 1,
    projectileRadius: 4,
    knockback: 2,
    color: "#9dff7a",
  },
  carbine: {
    id: "carbine",
    label: "Carbine",
    damage: 16,
    cooldownMs: 240,
    projectileSpeed: 800,
    spread: 0.035,
    pellets: 1,
    projectileRadius: 4,
    knockback: 2,
    color: "#8ec5ff",
  },
  rail: {
    id: "rail",
    label: "Rail",
    damage: 62,
    cooldownMs: 1250,
    projectileSpeed: 1400,
    spread: 0.008,
    pellets: 1,
    projectileRadius: 5,
    knockback: 12,
    color: "#66ffe8",
  },
  burst: {
    id: "burst",
    label: "Burst",
    damage: 11,
    cooldownMs: 195,
    projectileSpeed: 780,
    spread: 0.06,
    pellets: 1,
    projectileRadius: 3,
    knockback: 1,
    color: "#ff9ecd",
  },
  flak: {
    id: "flak",
    label: "Flak",
    damage: 11,
    cooldownMs: 620,
    projectileSpeed: 580,
    spread: 0.42,
    pellets: 5,
    projectileRadius: 4,
    knockback: 5,
    color: "#ffd966",
  },
  revolver: {
    id: "revolver",
    label: "Revolver",
    damage: 29,
    cooldownMs: 460,
    projectileSpeed: 710,
    spread: 0.028,
    pellets: 1,
    projectileRadius: 4,
    knockback: 4,
    color: "#d4a574",
  },
  needle: {
    id: "needle",
    label: "Needle",
    damage: 4,
    cooldownMs: 52,
    projectileSpeed: 840,
    spread: 0.24,
    pellets: 1,
    projectileRadius: 2,
    knockback: 0,
    color: "#ff6eb4",
  },
  magnum: {
    id: "magnum",
    label: "Magnum",
    damage: 40,
    cooldownMs: 640,
    projectileSpeed: 650,
    spread: 0.022,
    pellets: 1,
    projectileRadius: 5,
    knockback: 9,
    color: "#cd7f32",
  },
  storm: {
    id: "storm",
    label: "Storm",
    damage: 8,
    cooldownMs: 320,
    projectileSpeed: 610,
    spread: 0.36,
    pellets: 3,
    projectileRadius: 3,
    knockback: 3,
    color: "#7ec8e3",
  },
  vortex: {
    id: "vortex",
    label: "Vortex",
    damage: 10,
    cooldownMs: 500,
    projectileSpeed: 555,
    spread: 0.36,
    pellets: 4,
    projectileRadius: 4,
    knockback: 5,
    color: "#c77dff",
  },
  tempest: {
    id: "tempest",
    label: "Tempest",
    damage: 8,
    cooldownMs: 82,
    projectileSpeed: 785,
    spread: 0.13,
    pellets: 1,
    projectileRadius: 4,
    knockback: 2,
    color: "#48dbfb",
  },
  pulsar: {
    id: "pulsar",
    label: "Pulsar",
    damage: 13,
    cooldownMs: 190,
    projectileSpeed: 910,
    spread: 0.042,
    pellets: 1,
    projectileRadius: 4,
    knockback: 2,
    color: "#e056fd",
  },
  zenith: {
    id: "zenith",
    label: "Zenith",
    damage: 27,
    cooldownMs: 360,
    projectileSpeed: 990,
    spread: 0.016,
    pellets: 1,
    projectileRadius: 4,
    knockback: 4,
    color: "#feca57",
  },
  comet: {
    id: "comet",
    label: "Comet",
    damage: 9,
    cooldownMs: 145,
    projectileSpeed: 1120,
    spread: 0.075,
    pellets: 1,
    projectileRadius: 3,
    knockback: 1,
    color: "#74b9ff",
  },
  nova: {
    id: "nova",
    label: "Nova",
    damage: 14,
    cooldownMs: 265,
    projectileSpeed: 755,
    spread: 0.14,
    pellets: 2,
    projectileRadius: 3,
    knockback: 2,
    color: "#ffeaa7",
  },
  ion: {
    id: "ion",
    label: "Ion",
    damage: 21,
    cooldownMs: 305,
    projectileSpeed: 1060,
    spread: 0.024,
    pellets: 1,
    projectileRadius: 4,
    knockback: 3,
    color: "#a29bfe",
  },
  glacier: {
    id: "glacier",
    label: "Glacier",
    damage: 32,
    cooldownMs: 680,
    projectileSpeed: 720,
    spread: 0.018,
    pellets: 1,
    projectileRadius: 5,
    knockback: 8,
    color: "#81ecec",
  },
  inferno: {
    id: "inferno",
    label: "Inferno",
    damage: 6,
    cooldownMs: 68,
    projectileSpeed: 665,
    spread: 0.19,
    pellets: 1,
    projectileRadius: 3,
    knockback: 1,
    color: "#ff7675",
  },
  typhoon: {
    id: "typhoon",
    label: "Typhoon",
    damage: 12,
    cooldownMs: 420,
    projectileSpeed: 735,
    spread: 0.26,
    pellets: 2,
    projectileRadius: 4,
    knockback: 4,
    color: "#55efc4",
  },
  singularity: {
    id: "singularity",
    label: "Singularity",
    damage: 50,
    cooldownMs: 920,
    projectileSpeed: 1180,
    spread: 0.011,
    pellets: 1,
    projectileRadius: 6,
    knockback: 15,
    color: "#6c5ce7",
  },
};

/**
 * Top-down art hint so pickups and held guns can echo the weapon’s name / role.
 */
export type WeaponSilhouetteKind =
  | "pistol"
  | "revolver"
  | "magnum"
  | "smg"
  | "shotgun"
  | "flak"
  | "storm"
  | "vortex"
  | "lmg"
  | "carbine"
  | "burst"
  | "dmr"
  | "marksman"
  | "sniper"
  | "rail"
  | "needle"
  | "inferno"
  | "tempest"
  | "comet"
  | "ion"
  | "pulsar"
  | "typhoon"
  | "nova"
  | "zenith"
  | "glacier"
  | "singularity";

export const WEAPON_SILHOUETTE: Record<WeaponId, WeaponSilhouetteKind> = {
  pistol: "pistol",
  smg: "smg",
  shotgun: "shotgun",
  dmr: "dmr",
  sniper: "sniper",
  lmg: "lmg",
  carbine: "carbine",
  rail: "rail",
  burst: "burst",
  flak: "flak",
  revolver: "revolver",
  needle: "needle",
  magnum: "magnum",
  storm: "storm",
  vortex: "vortex",
  tempest: "tempest",
  pulsar: "pulsar",
  zenith: "zenith",
  comet: "comet",
  nova: "nova",
  ion: "ion",
  glacier: "glacier",
  inferno: "inferno",
  typhoon: "typhoon",
  singularity: "singularity",
};

export interface WeaponStackEntry {
  weapon: WeaponId;
  /** How many times this weapon was collected (damage scales linearly). */
  stacks: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

/** First scrap thresholds — same order as before; after this list, goals continue forever via `getScrapMilestoneGoal`. */
export const SCRAP_MILESTONE_GOALS: readonly number[] = [
  55, 140, 280, 490, 770, 1180, 1730, 2480,
];

/**
 * Scrap required to unlock milestone pick #`milestoneIndex` (0 = first milestone).
 * After `SCRAP_MILESTONE_GOALS`, uses a rising step so milestones never run out.
 */
export function getScrapMilestoneGoal(milestoneIndex: number): number {
  const i = Math.max(0, Math.floor(milestoneIndex));
  const preset = SCRAP_MILESTONE_GOALS;
  if (i < preset.length) {
    return preset[i]!;
  }
  let g = preset[preset.length - 1]!;
  const baseI = preset.length;
  for (let j = baseI; j <= i; j++) {
    g += 780 + (j - baseI) * 200;
  }
  return Math.floor(g);
}

export interface MilestoneOptionPublic {
  id: string;
  title: string;
  detail: string;
}

/** World pickup: permanent max HP (and heals by the same amount up to new cap). */
export const MAX_HP_PICKUP_COLOR = "#4cff9a";

/** Match achievements — checked server-side; titles shown on unlock + HUD. */
export const ACHIEVEMENT_CATALOG = {
  first_blood: { title: "First blood", desc: "Score your first elimination." },
  goldbreaker: { title: "Goldbreaker", desc: "Destroy a gold cache." },
  diamond_cutter: { title: "Diamond cutter", desc: "Destroy a diamond cache." },
  drone_hunter: { title: "Drone hunter", desc: "Destroy 25 drones." },
  duelist: { title: "Duelist", desc: "Eliminate 10 players." },
  heavy_wallet: { title: "Heavy wallet", desc: "Hold 1,000 scrap at once." },
  mogul: { title: "Mogul", desc: "Hold 5,000 scrap at once." },
  hot_hand: { title: "Hot hand", desc: "Reach an 8 kill streak." },
  rising_star: { title: "Rising star", desc: "Complete 5 scrap milestones." },
} as const;

export type AchievementId = keyof typeof ACHIEVEMENT_CATALOG;

export const ACHIEVEMENT_ORDER: AchievementId[] = [
  "first_blood",
  "goldbreaker",
  "diamond_cutter",
  "drone_hunter",
  "duelist",
  "heavy_wallet",
  "mogul",
  "hot_hand",
  "rising_star",
];

export function achievementInfo(id: AchievementId): {
  title: string;
  desc: string;
} {
  return ACHIEVEMENT_CATALOG[id];
}

export interface PlayerPublic {
  id: string;
  name: string;
  x: number;
  y: number;
  r: number;
  angle: number;
  hp: number;
  maxHp: number;
  scrap: number;
  /** Per-weapon stacks; duplicate pickups increase stacks (damage × stacks per gun). */
  weaponStacks: WeaponStackEntry[];
  kills: number;
  bounty: boolean;
  /** Arena drone / hostile — not a real player. */
  npc?: boolean;
  /** Milestone Power picks — permanent damage multiplier stacks (server applies per stack). */
  milestoneDamageStacks?: number;
  /** Milestone Overdrive picks — permanent move-speed stacks (server applies per stack). */
  milestoneSpeedStacks?: number;
  /** Milestone tiers completed this match. */
  milestonesClaimed?: number;
  /** Next scrap goal, if any. */
  nextMilestoneGoal?: number;
  /** Human cosmetic (not sent for drones). */
  skin?: SkinId;
  /** Human movement trail preset (not sent for drones). */
  trail?: TrailId;
  /** Quick kills in a row (resets after ~8.5s without a kill). */
  killStreak?: number;
  /** Brief on-screen toast after a kill (you only). */
  killFeedback?: {
    victimName: string;
    streak: number;
    streakBonusScrap: number;
    secondsLeft: number;
  };
  /** Unlocked this session (your player only). */
  achievements?: AchievementId[];
  /** Brief achievement unlock banner (you only). */
  achievementToast?: {
    id: AchievementId;
    title: string;
    desc: string;
    secondsLeft: number;
  };
}

export interface ProjectilePublic {
  id: string;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  color: string;
  ownerId: string;
  /** Critical hit — brighter trail on client. */
  crit?: boolean;
}

export interface ScrapHeapPublic {
  id: string;
  x: number;
  y: number;
  amount: number;
}

export interface CratePublic {
  id: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  /** Gold cache — fixed huge payout, extra rings on client. */
  gold?: boolean;
  /** Diamond cache — enormous payout & HP; glow + rings on client. */
  diamond?: boolean;
  /** 1–25 size/tier for normal crates (omit on gold). */
  tier?: number;
  /** Rare jackpot tier — extra scrap, distinct glow. */
  rare?: boolean;
  /** @deprecated Client may still read for older saves; prefer tier/rare/gold. */
  big?: boolean;
}

export interface WeaponPickupPublic {
  id: string;
  x: number;
  y: number;
  weapon: WeaponId;
}

export interface MaxHpPickupPublic {
  id: string;
  x: number;
  y: number;
  maxHpBonus: number;
}

export interface LeaderRow {
  rank: number;
  id: string;
  name: string;
  scrap: number;
  kills: number;
  bounty: boolean;
}

export interface WorldState {
  t: number;
  arena: { w: number; h: number };
  me?: string;
  players: PlayerPublic[];
  projectiles: ProjectilePublic[];
  scrapHeaps: ScrapHeapPublic[];
  crates: CratePublic[];
  weaponPickups: WeaponPickupPublic[];
  maxHpPickups: MaxHpPickupPublic[];
  leaderboard: LeaderRow[];
  /** Your current scrap milestone choice (only on your snapshot). */
  milestonePick?: {
    goal: number;
    options: MilestoneOptionPublic[];
  };
}

export type ClientMessage =
  | { type: "hello"; name: string; skin?: SkinId; trail?: TrailId }
  | {
      type: "input";
      seq: number;
      w: boolean;
      a: boolean;
      s: boolean;
      d: boolean;
      aimAngle: number;
      shoot: boolean;
      /** Hold Shift — faster move, costs HP/sec (server clamps). */
      sprint?: boolean;
      /** Unit-ish move toward cursor (humans); server re-normalizes. */
      navX?: number;
      navY?: number;
    }
  | { type: "milestonePick"; optionId: string };
