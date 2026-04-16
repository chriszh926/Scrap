export type WeaponId = "pistol" | "smg" | "shotgun" | "dmr" | "sniper" | "lmg" | "carbine" | "rail" | "burst" | "flak" | "revolver" | "needle" | "magnum" | "storm" | "vortex" | "tempest" | "pulsar" | "zenith" | "comet" | "nova" | "ion" | "glacier" | "inferno" | "typhoon" | "singularity";
/** Cosmetic body colors for human players (chosen at join). */
export declare const SKIN_ORDER: readonly ["default", "ember", "jade", "violet", "sunset", "ice", "gold"];
export type SkinId = (typeof SKIN_ORDER)[number];
export declare const SKIN_ID_SET: Set<string>;
export declare function coerceSkinId(raw: unknown): SkinId;
/** Optional body overlay — client draws inside the disc clip. */
export type SkinPattern = "dots" | "stripes" | "hex" | "scales";
export declare const SKIN_LABEL: Record<SkinId, string>;
/** World / minimap body tint; `pattern` adds texture on the client for some skins. */
export declare const SKIN_STYLE: Record<SkinId, {
    fill: string;
    stroke: string;
    pattern?: SkinPattern;
}>;
/** Movement trail cosmetic (client samples smoothed positions; server echoes id for others). */
export declare const TRAIL_ORDER: readonly ["none", "ribbon", "ember", "ion", "aurora", "comet", "prism", "void"];
export type TrailId = (typeof TRAIL_ORDER)[number];
export declare const TRAIL_ID_SET: Set<string>;
export declare function coerceTrailId(raw: unknown): TrailId;
export declare const TRAIL_LABEL: Record<TrailId, string>;
/** How the client draws each movement trail (world space, behind the body). */
export declare const TRAIL_DRAW: Record<TrailId, {
    maxPoints: number;
    minDist: number;
    width: number;
    tail: string;
    head: string;
}>;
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
export declare const WEAPONS: Record<WeaponId, WeaponDef>;
/**
 * Top-down art hint so pickups and held guns can echo the weapon’s name / role.
 */
export type WeaponSilhouetteKind = "pistol" | "revolver" | "magnum" | "smg" | "shotgun" | "flak" | "storm" | "vortex" | "lmg" | "carbine" | "burst" | "dmr" | "marksman" | "sniper" | "rail" | "needle" | "inferno" | "tempest" | "comet" | "ion" | "pulsar" | "typhoon" | "nova" | "zenith" | "glacier" | "singularity";
export declare const WEAPON_SILHOUETTE: Record<WeaponId, WeaponSilhouetteKind>;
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
export declare const SCRAP_MILESTONE_GOALS: readonly number[];
/**
 * Scrap required to unlock milestone pick #`milestoneIndex` (0 = first milestone).
 * After `SCRAP_MILESTONE_GOALS`, uses a rising step so milestones never run out.
 */
export declare function getScrapMilestoneGoal(milestoneIndex: number): number;
export interface MilestoneOptionPublic {
    id: string;
    title: string;
    detail: string;
}
/** World pickup: permanent max HP (and heals by the same amount up to new cap). */
export declare const MAX_HP_PICKUP_COLOR = "#4cff9a";
/** Match achievements — checked server-side; titles shown on unlock + HUD. */
export declare const ACHIEVEMENT_CATALOG: {
    readonly first_blood: {
        readonly title: "First blood";
        readonly desc: "Score your first elimination.";
    };
    readonly goldbreaker: {
        readonly title: "Goldbreaker";
        readonly desc: "Destroy a gold cache.";
    };
    readonly diamond_cutter: {
        readonly title: "Diamond cutter";
        readonly desc: "Destroy a diamond cache.";
    };
    readonly drone_hunter: {
        readonly title: "Drone hunter";
        readonly desc: "Destroy 25 drones.";
    };
    readonly duelist: {
        readonly title: "Duelist";
        readonly desc: "Eliminate 10 players.";
    };
    readonly heavy_wallet: {
        readonly title: "Heavy wallet";
        readonly desc: "Hold 1,000 scrap at once.";
    };
    readonly mogul: {
        readonly title: "Mogul";
        readonly desc: "Hold 5,000 scrap at once.";
    };
    readonly hot_hand: {
        readonly title: "Hot hand";
        readonly desc: "Reach an 8 kill streak.";
    };
    readonly rising_star: {
        readonly title: "Rising star";
        readonly desc: "Complete 5 scrap milestones.";
    };
};
export type AchievementId = keyof typeof ACHIEVEMENT_CATALOG;
export declare const ACHIEVEMENT_ORDER: AchievementId[];
export declare function achievementInfo(id: AchievementId): {
    title: string;
    desc: string;
};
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
    arena: {
        w: number;
        h: number;
    };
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
export type ClientMessage = {
    type: "hello";
    name: string;
    skin?: SkinId;
    trail?: TrailId;
} | {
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
} | {
    type: "milestonePick";
    optionId: string;
};
//# sourceMappingURL=index.d.ts.map