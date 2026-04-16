import { achievementInfo, getScrapMilestoneGoal, WEAPONS, } from "@scrapzone/shared";
/** World size (44k × 44k playfield). */
const ARENA_W = 44000;
const ARENA_H = 44000;
/** vs original edge length; scales counts and NPC spatial tuning. */
const MAP_LINEAR_SCALE = ARENA_W / 44000;
const TICK_MS = 40;
const TICKS_PER_SEC = 1000 / TICK_MS;
const PLAYER_R_BASE = 18;
/** Body growth from scrap uses `min(scrap, this)` so radius caps at the 100k-scrap curve. */
const PLAYER_SCRAP_FOR_MAX_RADIUS = 100_000;
/** Humans: starting scrap — also acts as max-health pool (size scales with scrap). */
const PLAYER_START_SCRAP = 280;
const WEAPON_PICKUP_R = 22;
const BOUNTY_KILL_THRESHOLD = 4;
/** Human-only: crit chance per pellet and damage multiplier. */
const CRIT_CHANCE = 0.11;
const CRIT_DAMAGE_MULT = 1.48;
/** Streak bonus if kills within this many ticks (~8.5s at 40ms). */
const KILL_STREAK_WINDOW_TICKS = Math.floor(8500 / TICK_MS);
const NPC_COUNT = Math.max(35, Math.round(100 * MAP_LINEAR_SCALE));
/** Map leaderboard avg(scrap)/2 into HP (linear); tuned so P≈39 → ~78 HP. */
const DRONE_HP_BASE = 58;
const DRONE_HP_PER_POWER = 0.52;
const DRONE_HP_MIN = 55;
const DRONE_HP_MAX = 920;
const DRONE_DMG_MULT_MIN = 0.9;
const DRONE_DMG_MULT_MAX = 2.75;
const DRONE_DMG_PER_POWER = 0.0031;
const DRONE_MOVE_MULT_MIN = 0.94;
const DRONE_MOVE_MULT_MAX = 1.28;
const DRONE_MOVE_PER_POWER = 0.00032;
const DRONE_SHOOT_CHANCE_BASE = 0.062;
const DRONE_SHOOT_BIAS_MIN = 0.72;
const DRONE_SHOOT_BIAS_MAX = 1.5;
const DRONE_SHOOT_PER_POWER = 0.0011;
/** When no humans on the board, assume avg scrap 78 (P = 39) so solo lobbies stay playable. */
const DRONE_POWER_EMPTY_LOBBY = 78 / 2;
const BUFF_DAMAGE_MULT = 1.22;
const BUFF_SPEED_MULT = 1.14;
const BUFF_DAMAGE_SEC = 8;
const BUFF_SPEED_SEC = 10;
const BULLET_SPEED_SCRAP_CAP = 25_000;
const SPRINT_SPEED_MULT = 2;
/** Sprint (Shift): lose this fraction of current scrap per second while held. */
const SPRINT_SCRAP_LOSS_PER_SEC = 0.01;
/** World / crate scrap piles vanish after this many seconds (death drops stay). */
const TRANSIENT_SCRAP_SEC = 20;
/** Gold crates: always this many alive; high HP, huge scrap, respawn anywhere when broken. */
const GOLD_CRATE_TARGET = 10;
const GOLD_CRATE_HP = 1500;
const GOLD_CRATE_SCRAP = 5000;
const GOLD_CRATE_R = 54;
const GOLD_BULLET_DIV = 1.28;
/** Base radius at tier 1; radius = tier * this (25× at tier 25). */
const CRATE_BASE_R = 20;
/** Diamond crates — large raid targets; radius = 40× tier-1 normal crate. */
const DIAMOND_CRATE_TARGET = 20;
const DIAMOND_CRATE_HP = 52000;
const DIAMOND_CRATE_SCRAP = 50000;
const DIAMOND_CRATE_R = CRATE_BASE_R * 40;
const DIAMOND_BULLET_DIV = 4.35;
/** Rough crate count scales with map area. */
const INITIAL_CRATE_COUNT = Math.round(3200 * MAP_LINEAR_SCALE * MAP_LINEAR_SCALE);
const CRATE_FLOOR_NON_GOLD = Math.floor(720 * (ARENA_W / 4400));
const INITIAL_WEAPON_PICKUPS = Math.max(8, Math.round(72 * MAP_LINEAR_SCALE * MAP_LINEAR_SCALE));
/** Maintenance caps for pickups (scaled with area). */
const WEAPON_PICKUP_CAP = Math.max(9, Math.round(36 * MAP_LINEAR_SCALE * MAP_LINEAR_SCALE));
/** NPC patrol / combat distances vs map size. */
const NPC_WANDER_RADIUS = Math.round(3600 * MAP_LINEAR_SCALE);
const NPC_SHOOT_DIST_MAX = Math.round(5200 * MAP_LINEAR_SCALE);
const NPC_CHASE_NEAR_DIST = Math.round(360 * MAP_LINEAR_SCALE);
/** Rare jackpot roll: high tier + extra scrap multiplier. */
const RARE_CRATE_CHANCE = 0.022;
let nextEntityId = 1;
function nid(prefix) {
    return `${prefix}_${nextEntityId++}`;
}
function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
}
/** Humans use `scrap` as vitality; keep `hp`/`maxHp` in sync for wire + UI bar peak. */
function syncHumanVitality(p) {
    if (p.npc)
        return;
    p.scrap = Math.max(0, p.scrap);
    p.hp = p.scrap;
    p.maxHp = Math.max(p.maxHp, p.scrap);
}
function entityAlive(p) {
    return p.npc ? p.hp > 0 : p.scrap > 0;
}
function dist2(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
}
function randRange(a, b) {
    return a + Math.random() * (b - a);
}
function jitt() {
    return randRange(-55, 55);
}
function addWeaponToLoadout(p, w) {
    p.weaponStacks.set(w, (p.weaponStacks.get(w) ?? 0) + 1);
}
function weaponStacksWire(m) {
    return [...m.entries()].map(([weapon, stacks]) => ({ weapon, stacks }));
}
function growthRadiusForScrap(scrap) {
    const s = Math.max(0, scrap);
    const grow = Math.sqrt(s) * 0.52 + s * 0.0032;
    return PLAYER_R_BASE + Math.max(0, grow);
}
/** Matches client heap disc:10 + min(8, amount/20) — used for pickup reach. */
function scrapHeapDrawRadius(amount) {
    return 10 + Math.min(8, amount / 20);
}
function tierBulletDiv(tier) {
    const t = Math.max(1, tier);
    return 1 + (t - 1) * 0.05;
}
function tierRadius(tier) {
    const t = Math.max(1, Math.min(25, tier));
    return CRATE_BASE_R * t;
}
function tierMaxHp(tier) {
    const t = Math.max(1, Math.min(25, tier));
    return Math.floor(36 * Math.pow(t, 1.32)) * 2;
}
function tierScrapTotal(tier, rare) {
    const t = Math.max(1, Math.min(25, tier));
    const base = 12 * Math.pow(t, 1.52);
    const mult = rare ? 2.75 : 1;
    return Math.floor(base * randRange(0.9, 1.12) * mult);
}
function pickRandomCrateTier() {
    if (Math.random() < RARE_CRATE_CHANCE) {
        return {
            tier: 21 + Math.floor(Math.random() * 5),
            rare: true,
        };
    }
    let total = 0;
    const weights = [];
    for (let k = 1; k <= 25; k++) {
        const w = Math.pow(26 - k, 1.85);
        weights.push(w);
        total += w;
    }
    let r = Math.random() * total;
    for (let k = 1; k <= 25; k++) {
        r -= weights[k - 1];
        if (r <= 0)
            return { tier: k, rare: false };
    }
    return { tier: 1, rare: false };
}
function createScaledCrateAt(x, y, opts) {
    if (opts?.diamond) {
        return {
            id: nid("c"),
            x,
            y,
            r: DIAMOND_CRATE_R,
            hp: DIAMOND_CRATE_HP,
            maxHp: DIAMOND_CRATE_HP,
            gold: false,
            diamond: true,
            tier: 0,
            rare: false,
        };
    }
    if (opts?.gold) {
        return {
            id: nid("c"),
            x,
            y,
            r: GOLD_CRATE_R,
            hp: GOLD_CRATE_HP,
            maxHp: GOLD_CRATE_HP,
            gold: true,
            diamond: false,
            tier: 0,
            rare: false,
        };
    }
    let tier;
    let rare;
    if (opts?.tier != null) {
        tier = clamp(Math.floor(opts.tier), 1, 25);
        rare = !!opts.rare;
    }
    else {
        const p = pickRandomCrateTier();
        tier = p.tier;
        rare = p.rare;
    }
    const maxHp = tierMaxHp(tier);
    return {
        id: nid("c"),
        x,
        y,
        r: tierRadius(tier),
        hp: maxHp,
        maxHp,
        gold: false,
        diamond: false,
        tier,
        rare,
    };
}
const MARGIN = Math.round(2400 * MAP_LINEAR_SCALE);
function randomSpawn() {
    return {
        x: randRange(MARGIN, ARENA_W - MARGIN),
        y: randRange(MARGIN, ARENA_H - MARGIN),
    };
}
/** Better guns weighted higher for PvP drops; drones slightly favor mid-tier. */
function pickWeightedWeapon(mode) {
    const pvp = [
        { w: "pistol", wt: 16 },
        { w: "smg", wt: 9 },
        { w: "inferno", wt: 8 },
        { w: "needle", wt: 7 },
        { w: "tempest", wt: 7 },
        { w: "shotgun", wt: 7 },
        { w: "lmg", wt: 7 },
        { w: "comet", wt: 6 },
        { w: "carbine", wt: 6 },
        { w: "burst", wt: 6 },
        { w: "storm", wt: 6 },
        { w: "nova", wt: 5 },
        { w: "typhoon", wt: 5 },
        { w: "pulsar", wt: 5 },
        { w: "flak", wt: 5 },
        { w: "vortex", wt: 5 },
        { w: "dmr", wt: 5 },
        { w: "ion", wt: 4 },
        { w: "revolver", wt: 4 },
        { w: "zenith", wt: 4 },
        { w: "magnum", wt: 3 },
        { w: "glacier", wt: 3 },
        { w: "sniper", wt: 3 },
        { w: "rail", wt: 2 },
        { w: "singularity", wt: 2 },
    ];
    const drone = [
        { w: "pistol", wt: 14 },
        { w: "smg", wt: 10 },
        { w: "tempest", wt: 9 },
        { w: "inferno", wt: 9 },
        { w: "needle", wt: 8 },
        { w: "shotgun", wt: 8 },
        { w: "lmg", wt: 8 },
        { w: "comet", wt: 7 },
        { w: "storm", wt: 7 },
        { w: "carbine", wt: 7 },
        { w: "burst", wt: 7 },
        { w: "nova", wt: 6 },
        { w: "typhoon", wt: 6 },
        { w: "vortex", wt: 6 },
        { w: "flak", wt: 6 },
        { w: "pulsar", wt: 5 },
        { w: "dmr", wt: 5 },
        { w: "ion", wt: 5 },
        { w: "zenith", wt: 4 },
        { w: "revolver", wt: 4 },
        { w: "magnum", wt: 4 },
        { w: "glacier", wt: 3 },
        { w: "sniper", wt: 3 },
        { w: "rail", wt: 2 },
        { w: "singularity", wt: 1 },
    ];
    const table = mode === "pvp" ? pvp : drone;
    const t = table.reduce((s, x) => s + x.wt, 0) * Math.random();
    let c = 0;
    for (const row of table) {
        c += row.wt;
        if (t <= c)
            return row.w;
    }
    return table[table.length - 1].w;
}
function pickDroneWeapon() {
    return pickWeightedWeapon("drone");
}
function vecToWasd(mx, my) {
    return {
        w: my < -0.22,
        s: my > 0.22,
        a: mx < -0.22,
        d: mx > 0.22,
    };
}
function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
}
function milestoneTitleDetail(r, _tier) {
    switch (r.t) {
        case "scrap":
            return { title: `+${r.n} scrap`, detail: "Instant salvage" };
        case "weapon":
            return {
                title: `Weapon: ${WEAPONS[r.w].label}`,
                detail: "Adds a stack — duplicate pickups multiply that gun’s damage",
            };
        case "buffdmg":
            return {
                title: `Power +${Math.round((BUFF_DAMAGE_MULT - 1) * 100)}%`,
                detail: "Permanent — stacks each time you pick this",
            };
        case "buffspd":
            return {
                title: `Speed +${Math.round((BUFF_SPEED_MULT - 1) * 100)}%`,
                detail: "Permanent — stacks each time you pick this",
            };
    }
}
export class Game {
    tick = 0;
    players = new Map();
    bySocket = new Map();
    projectiles = [];
    scrapHeaps = [];
    crates = [];
    weaponPickups = [];
    deadThisTick = [];
    /** One replacement crate queued per normal/special cache destroyed. */
    pendingCrateRespawns = 0;
    /** Cached at tick start: mean(leaderboard scrap)/2 — drives NPC HP, damage, speed, fire rate. */
    dronePowerMetric = DRONE_POWER_EMPTY_LOBBY;
    /** Same top-12 alive humans as `buildLeaderboard`; returns avg(scrap)/2. */
    computeDronePowerMetric() {
        const alive = [...this.players.values()]
            .filter((p) => p.scrap > 0 && !p.npc)
            .sort((a, b) => b.scrap - a.scrap || b.kills - a.kills)
            .slice(0, 12);
        if (alive.length === 0)
            return DRONE_POWER_EMPTY_LOBBY;
        let sum = 0;
        for (const p of alive)
            sum += p.scrap;
        return sum / alive.length / 2;
    }
    applyDronePowerToNpc(p, power) {
        const hp = Math.floor(clamp(DRONE_HP_BASE + power * DRONE_HP_PER_POWER, DRONE_HP_MIN, DRONE_HP_MAX));
        p.maxHp = hp;
        p.hp = hp;
    }
    unlockAchievement(p, id) {
        if (p.npc || p.achievements.has(id))
            return;
        p.achievements.add(id);
        p.achievementToastId = id;
        p.achievementToastUntilTick = this.tick + Math.floor(3600 / TICK_MS);
    }
    tickAchievementScrapMilestones(p) {
        if (p.npc || p.scrap <= 0)
            return;
        if (p.scrap >= 1000)
            this.unlockAchievement(p, "heavy_wallet");
        if (p.scrap >= 5000)
            this.unlockAchievement(p, "mogul");
        if (p.milestonesClaimed >= 5)
            this.unlockAchievement(p, "rising_star");
    }
    addPlayer(socketId, name, skin, trail) {
        const spawn = randomSpawn();
        const p = {
            id: nid("p"),
            socketId,
            name: name.slice(0, 16) || "Scrapper",
            skin,
            trail,
            npc: false,
            x: spawn.x,
            y: spawn.y,
            vx: 0,
            vy: 0,
            angle: 0,
            hp: PLAYER_START_SCRAP,
            maxHp: PLAYER_START_SCRAP,
            scrap: PLAYER_START_SCRAP,
            weaponStacks: new Map([["pistol", 1]]),
            kills: 0,
            deaths: 0,
            lastWeaponShotTick: {},
            killsSinceSpawn: 0,
            permaDamageStacks: 0,
            permaSpeedStacks: 0,
            aiStrafe: Math.random() < 0.5 ? 1 : -1,
            milestonesClaimed: 0,
            pendingMilestone: null,
            killStreak: 0,
            lastKillStreakTick: -1_000_000,
            killToastVictim: "",
            killToastStreak: 0,
            killToastBonusScrap: 0,
            killToastUntilTick: 0,
            achievements: new Set(),
            droneKills: 0,
            playerKills: 0,
            achievementToastId: null,
            achievementToastUntilTick: 0,
            input: {
                w: false,
                a: false,
                s: false,
                d: false,
                aimAngle: 0,
                shoot: false,
                sprint: false,
                navX: 0,
                navY: 0,
            },
        };
        this.players.set(p.id, p);
        this.bySocket.set(socketId, p);
        return p;
    }
    addNpcDrone() {
        const spawn = randomSpawn();
        const p = {
            id: nid("npc"),
            socketId: "",
            name: "Drone",
            skin: "default",
            trail: "none",
            npc: true,
            x: spawn.x,
            y: spawn.y,
            vx: 0,
            vy: 0,
            angle: 0,
            hp: DRONE_HP_MIN,
            maxHp: DRONE_HP_MIN,
            scrap: Math.floor(randRange(14, 30)),
            weaponStacks: new Map([[pickDroneWeapon(), 1]]),
            kills: 0,
            deaths: 0,
            lastWeaponShotTick: {},
            killsSinceSpawn: 0,
            permaDamageStacks: 0,
            permaSpeedStacks: 0,
            aiStrafe: Math.random() < 0.5 ? 1 : -1,
            milestonesClaimed: 0,
            pendingMilestone: null,
            killStreak: 0,
            lastKillStreakTick: -1_000_000,
            killToastVictim: "",
            killToastStreak: 0,
            killToastBonusScrap: 0,
            killToastUntilTick: 0,
            achievements: new Set(),
            droneKills: 0,
            playerKills: 0,
            achievementToastId: null,
            achievementToastUntilTick: 0,
            input: {
                w: false,
                a: false,
                s: false,
                d: false,
                aimAngle: 0,
                shoot: false,
                sprint: false,
                navX: 0,
                navY: 0,
            },
        };
        this.players.set(p.id, p);
        this.applyDronePowerToNpc(p, this.computeDronePowerMetric());
        return p;
    }
    removePlayerBySocket(socketId) {
        const p = this.bySocket.get(socketId);
        if (!p)
            return;
        this.players.delete(p.id);
        this.bySocket.delete(socketId);
    }
    getPlayerBySocket(socketId) {
        return this.bySocket.get(socketId);
    }
    handleMilestonePick(socketId, optionId) {
        const p = this.bySocket.get(socketId);
        if (!p || p.npc || !p.pendingMilestone)
            return;
        const opt = p.pendingMilestone.options.find((o) => o.id === optionId);
        if (!opt)
            return;
        this.applyMilestoneReward(p, opt.reward);
        p.milestonesClaimed += 1;
        p.pendingMilestone = null;
    }
    applyMilestoneReward(p, r) {
        if (p.npc)
            return;
        switch (r.t) {
            case "scrap":
                p.scrap += r.n;
                break;
            case "weapon":
                addWeaponToLoadout(p, r.w);
                break;
            case "buffdmg":
                p.permaDamageStacks += 1;
                break;
            case "buffspd":
                p.permaSpeedStacks += 1;
                break;
        }
        syncHumanVitality(p);
    }
    buildMilestoneChoice(p) {
        const idx = p.milestonesClaimed;
        const goal = getScrapMilestoneGoal(idx);
        if (p.scrap < goal)
            return null;
        const tier = idx;
        const pool = [
            { t: "scrap", n: Math.floor(45 + tier * 28 + randRange(0, 38)) },
            { t: "weapon", w: pickWeightedWeapon("pvp") },
            { t: "weapon", w: pickWeightedWeapon("pvp") },
            { t: "weapon", w: pickWeightedWeapon("pvp") },
            { t: "buffdmg", sec: 9 + tier * 0.85 },
            { t: "buffspd", sec: 11 + tier * 0.9 },
        ];
        shuffleInPlace(pool);
        const picked = pool.slice(0, 3);
        const options = picked.map((reward) => {
            const { title, detail } = milestoneTitleDetail(reward, tier);
            return {
                id: nid("ms"),
                title,
                detail,
                reward,
            };
        });
        return { goal, options };
    }
    processMilestones() {
        for (const p of this.players.values()) {
            if (p.npc || p.scrap <= 0)
                continue;
            if (p.pendingMilestone)
                continue;
            const choice = this.buildMilestoneChoice(p);
            if (choice)
                p.pendingMilestone = choice;
        }
    }
    resolvePlayerCollisions() {
        const list = [...this.players.values()].filter((p) => entityAlive(p));
        for (let iter = 0; iter < 2; iter++) {
            for (let i = 0; i < list.length; i++) {
                for (let j = i + 1; j < list.length; j++) {
                    const a = list[i];
                    const b = list[j];
                    if (!entityAlive(a) || !entityAlive(b))
                        continue;
                    const ra = this.playerRadius(a);
                    const rb = this.playerRadius(b);
                    let dx = b.x - a.x;
                    let dy = b.y - a.y;
                    const dist = Math.hypot(dx, dy);
                    const minDist = ra + rb;
                    if (dist >= minDist || dist < 1e-4)
                        continue;
                    const push = (minDist - dist) * 0.52;
                    dx /= dist;
                    dy /= dist;
                    a.x -= dx * push;
                    a.y -= dy * push;
                    b.x += dx * push;
                    b.y += dy * push;
                    const rma = this.playerRadius(a);
                    const rmb = this.playerRadius(b);
                    a.x = clamp(a.x, rma, ARENA_W - rma);
                    a.y = clamp(a.y, rma, ARENA_H - rma);
                    b.x = clamp(b.x, rmb, ARENA_W - rmb);
                    b.y = clamp(b.y, rmb, ARENA_H - rmb);
                }
            }
        }
    }
    handleMessage(socketId, msg) {
        const p = this.bySocket.get(socketId);
        if (!p || p.npc)
            return;
        if (msg.type === "input") {
            p.input.w = msg.w;
            p.input.a = msg.a;
            p.input.s = msg.s;
            p.input.d = msg.d;
            p.input.aimAngle = msg.aimAngle;
            p.input.shoot = msg.shoot;
            p.input.sprint = !!msg.sprint;
            p.input.navX =
                typeof msg.navX === "number" ? clamp(msg.navX, -1, 1) : 0;
            p.input.navY =
                typeof msg.navY === "number" ? clamp(msg.navY, -1, 1) : 0;
        }
    }
    damageMult(p) {
        let m = 1;
        if (p.permaDamageStacks > 0)
            m *= Math.pow(BUFF_DAMAGE_MULT, p.permaDamageStacks);
        return m;
    }
    cooldownMult(_p) {
        return 1;
    }
    spreadMult(_p) {
        return 1;
    }
    projectileSpeedMult(_p) {
        return 1;
    }
    knockbackMult(_p) {
        return 1;
    }
    magnetRadiusMult(_p) {
        return 1;
    }
    damageTakenMult(_p) {
        return 1;
    }
    /** Body radius — also used for projectile / pickup hit tests and player separation. */
    playerRadius(p) {
        if (p.npc) {
            const span = DRONE_HP_MAX - DRONE_HP_MIN;
            const t = clamp((p.maxHp - DRONE_HP_MIN) / Math.max(1, span), 0, 1);
            return (PLAYER_R_BASE + t * 36 + Math.sqrt(Math.max(0, p.maxHp)) * 0.24);
        }
        const s = Math.min(Math.max(0, p.scrap), PLAYER_SCRAP_FOR_MAX_RADIUS);
        return growthRadiusForScrap(s);
    }
    playerBulletSpeedSizeMul(p) {
        if (p.npc)
            return 1;
        const capped = Math.min(Math.max(0, p.scrap), BULLET_SPEED_SCRAP_CAP);
        const rr = growthRadiusForScrap(capped);
        return rr / PLAYER_R_BASE;
    }
    isBounty(p) {
        if (p.npc)
            return false;
        return p.killsSinceSpawn >= BOUNTY_KILL_THRESHOLD;
    }
    spawnScrapHeaps(x, y, total, pieces = 5, persistent = false) {
        const t = this.tick;
        let left = total;
        for (let i = 0; i < pieces && left > 0; i++) {
            const n = i === pieces - 1 ? left : Math.ceil((total / pieces) * randRange(0.6, 1.2));
            const take = clamp(Math.floor(n), 1, left);
            left -= take;
            this.scrapHeaps.push({
                id: nid("s"),
                x: x + randRange(-40, 40),
                y: y + randRange(-40, 40),
                amount: take,
                spawnTick: t,
                persistent,
            });
        }
    }
    spawnWeaponPickupNear(x, y, weapon) {
        this.weaponPickups.push({
            id: nid("w"),
            x: x + jitt(),
            y: y + jitt(),
            weapon,
        });
    }
    spawnDeathLoot(x, y, mode) {
        const wChance = mode === "pvp" ? 0.16 : 0.2;
        const extraGunChance = mode === "pvp" ? 0.22 : 0.32;
        const sChance = mode === "pvp" ? 0.16 : 0.26;
        if (Math.random() < wChance) {
            this.spawnWeaponPickupNear(x, y, pickWeightedWeapon(mode));
        }
        if (Math.random() < extraGunChance) {
            this.spawnWeaponPickupNear(x, y, pickWeightedWeapon(mode));
        }
        if (Math.random() < sChance) {
            this.spawnScrapHeaps(x, y, Math.floor(randRange(12, 28)), 4);
        }
    }
    updateNpcBrains() {
        for (const n of this.players.values()) {
            if (!n.npc || n.hp <= 0)
                continue;
            const targets = [...this.players.values()].filter((p) => p.id !== n.id && entityAlive(p));
            let tx = n.x + Math.cos(this.tick * 0.023 + n.id.length) * NPC_WANDER_RADIUS;
            let ty = n.y + Math.sin(this.tick * 0.019) * NPC_WANDER_RADIUS;
            let best = 1e12;
            for (const t of targets) {
                const d2 = dist2(n.x, n.y, t.x, t.y);
                if (d2 < best) {
                    best = d2;
                    tx = t.x;
                    ty = t.y;
                }
            }
            const dx = tx - n.x;
            const dy = ty - n.y;
            const dist = Math.hypot(dx, dy) || 1;
            const toX = dx / dist;
            const toY = dy / dist;
            const perpX = -toY * n.aiStrafe;
            const perpY = toX * n.aiStrafe;
            if (this.tick % 45 === (n.id.charCodeAt(4) | 0) % 45) {
                n.aiStrafe *= -1;
            }
            const chase = dist > NPC_CHASE_NEAR_DIST ? 1 : 0.45;
            let mx = toX * chase + perpX * 0.55;
            let my = toY * chase + perpY * 0.55;
            const mlen = Math.hypot(mx, my) || 1;
            mx /= mlen;
            my /= mlen;
            const wasd = vecToWasd(mx, my);
            n.input.w = wasd.w;
            n.input.a = wasd.a;
            n.input.s = wasd.s;
            n.input.d = wasd.d;
            const aim = Math.atan2(ty - n.y, tx - n.x) + (Math.random() - 0.5) * 0.14;
            n.input.aimAngle = aim;
            const facing = Math.cos(aim) * toX + Math.sin(aim) * toY;
            const inRange = dist > 120 && dist < NPC_SHOOT_DIST_MAX;
            const shootBias = clamp(0.82 + this.dronePowerMetric * DRONE_SHOOT_PER_POWER, DRONE_SHOOT_BIAS_MIN, DRONE_SHOOT_BIAS_MAX);
            n.input.shoot =
                inRange &&
                    facing > 0.88 &&
                    Math.random() < DRONE_SHOOT_CHANCE_BASE * shootBias;
        }
    }
    initWorld() {
        for (let i = 0; i < INITIAL_CRATE_COUNT; i++) {
            const { x, y } = randomSpawn();
            this.crates.push(createScaledCrateAt(x, y));
        }
        for (let i = 0; i < GOLD_CRATE_TARGET; i++) {
            const { x, y } = randomSpawn();
            this.crates.push(createScaledCrateAt(x, y, { gold: true }));
        }
        for (let i = 0; i < DIAMOND_CRATE_TARGET; i++) {
            const { x, y } = randomSpawn();
            this.crates.push(createScaledCrateAt(x, y, { diamond: true }));
        }
        for (let i = 0; i < INITIAL_WEAPON_PICKUPS; i++) {
            const { x, y } = randomSpawn();
            this.weaponPickups.push({
                id: nid("w"),
                x,
                y,
                weapon: pickWeightedWeapon("pvp"),
            });
        }
        for (let i = 0; i < NPC_COUNT; i++) {
            this.addNpcDrone();
        }
    }
    tickSim() {
        this.tick++;
        this.dronePowerMetric = this.computeDronePowerMetric();
        this.deadThisTick = [];
        this.updateNpcBrains();
        this.movePlayers();
        this.resolvePlayerCollisions();
        this.fireWeapons();
        this.integrateProjectiles();
        for (const p of this.deadThisTick)
            this.respawnPlayer(p);
        this.pickupScrap();
        this.processMilestones();
        this.pickupWeapons();
        this.cleanupScrap();
        for (const p of this.players.values())
            this.tickAchievementScrapMilestones(p);
    }
    movePlayers() {
        const baseSpeed = 300 / TICKS_PER_SEC;
        for (const p of this.players.values()) {
            if (!entityAlive(p))
                continue;
            let mx = 0;
            let my = 0;
            if (p.input.w)
                my -= 1;
            if (p.input.s)
                my += 1;
            if (p.input.a)
                mx -= 1;
            if (p.input.d)
                mx += 1;
            const len = Math.hypot(mx, my);
            if (len > 0) {
                mx /= len;
                my /= len;
            }
            let sp = baseSpeed;
            if (p.permaSpeedStacks > 0)
                sp *= Math.pow(BUFF_SPEED_MULT, p.permaSpeedStacks);
            if (p.npc) {
                const dp = this.dronePowerMetric;
                sp *= clamp(DRONE_MOVE_MULT_MIN + dp * DRONE_MOVE_PER_POWER, DRONE_MOVE_MULT_MIN, DRONE_MOVE_MULT_MAX);
            }
            const wantsSprint = !p.npc && p.input.sprint && len > 0;
            if (wantsSprint && p.scrap > 1)
                sp *= SPRINT_SPEED_MULT;
            p.vx = mx * sp;
            p.vy = my * sp;
            p.x += p.vx;
            p.y += p.vy;
            p.angle = p.input.aimAngle;
            const r = this.playerRadius(p);
            p.x = clamp(p.x, r, ARENA_W - r);
            p.y = clamp(p.y, r, ARENA_H - r);
            /** Shift held: lose scrap continuously (vitality). */
            if (!p.npc && p.input.sprint && p.scrap > 0) {
                p.scrap -= (p.scrap * SPRINT_SCRAP_LOSS_PER_SEC) / TICKS_PER_SEC;
                syncHumanVitality(p);
                if (p.scrap <= 0)
                    this.killPlayer(p, null);
            }
        }
    }
    fireWeapons() {
        const dp = this.dronePowerMetric;
        const droneDmgMul = clamp(DRONE_DMG_MULT_MIN + dp * DRONE_DMG_PER_POWER, DRONE_DMG_MULT_MIN, DRONE_DMG_MULT_MAX);
        for (const p of this.players.values()) {
            if (!entityAlive(p))
                continue;
            if (!p.input.shoot)
                continue;
            for (const [wpn, stacks] of p.weaponStacks) {
                const def = WEAPONS[wpn];
                const cd = def.cooldownMs * this.cooldownMult(p);
                const ticksCd = cd / TICK_MS;
                const last = p.lastWeaponShotTick[wpn] ?? -999;
                if (this.tick - last < ticksCd)
                    continue;
                p.lastWeaponShotTick[wpn] = this.tick;
                const stackMul = Math.max(1, stacks);
                let dmg = def.damage * stackMul * this.damageMult(p);
                if (p.npc)
                    dmg *= droneDmgMul;
                const pierce = 0;
                const spMul = this.spreadMult(p);
                const pr = this.playerRadius(p);
                /** Keep bullet size tied to visible body radius. */
                const sizeMul = p.npc ? 1 : pr / PLAYER_R_BASE;
                /** Bullet speed growth caps at 25k scrap (independent from radius cap). */
                const speedSizeMul = this.playerBulletSpeedSizeMul(p);
                let speedBase = def.projectileSpeed * speedSizeMul * this.projectileSpeedMult(p);
                if (!p.npc && p.input.sprint)
                    speedBase *= 2;
                const pelletR = def.projectileRadius * sizeMul;
                const kbMul = this.knockbackMult(p);
                for (let i = 0; i < def.pellets; i++) {
                    const spread = (Math.random() - 0.5) * 2 * def.spread * spMul * (p.npc ? 1.08 : 1);
                    const ang = p.angle + spread;
                    const vx = (Math.cos(ang) * speedBase) / TICKS_PER_SEC;
                    const vy = (Math.sin(ang) * speedBase) / TICKS_PER_SEC;
                    const crit = (!p.npc && Math.random() < CRIT_CHANCE) ||
                        (p.npc && Math.random() < 0.045);
                    const pelletDmg = crit ? dmg * CRIT_DAMAGE_MULT : dmg;
                    this.projectiles.push({
                        id: nid("b"),
                        ownerId: p.id,
                        x: p.x + Math.cos(ang) * pr,
                        y: p.y + Math.sin(ang) * pr,
                        vx,
                        vy,
                        damage: pelletDmg,
                        r: pelletR,
                        color: def.color,
                        knockback: def.knockback * kbMul * (crit ? 1.12 : 1),
                        tickBorn: this.tick,
                        pierceLeft: pierce,
                        crit: crit ? true : undefined,
                    });
                }
            }
        }
    }
    integrateProjectiles() {
        const maxAge = Math.floor(2.2 * TICKS_PER_SEC);
        const next = [];
        for (const b of this.projectiles) {
            if (this.tick - b.tickBorn > maxAge)
                continue;
            b.x += b.vx;
            b.y += b.vy;
            if (b.x < -80 || b.y < -80 || b.x > ARENA_W + 80 || b.y > ARENA_H + 80) {
                continue;
            }
            let dead = false;
            const bAng = Math.atan2(b.vy, b.vx);
            for (const p of this.players.values()) {
                if (!entityAlive(p))
                    continue;
                if (p.id === b.ownerId)
                    continue;
                const pr = this.playerRadius(p);
                const rr = (b.r + pr) ** 2;
                if (dist2(b.x, b.y, p.x, p.y) > rr)
                    continue;
                const taken = b.damage * this.damageTakenMult(p);
                if (p.npc) {
                    p.hp -= taken;
                }
                else {
                    p.scrap -= taken;
                    syncHumanVitality(p);
                }
                const owner = this.players.get(b.ownerId);
                if (owner && entityAlive(owner)) {
                    const kb = (b.knockback * 2.4) / TICKS_PER_SEC;
                    p.x += Math.cos(bAng) * kb;
                    p.y += Math.sin(bAng) * kb;
                }
                if (p.npc) {
                    if (p.hp <= 0)
                        this.killPlayer(p, b.ownerId);
                }
                else if (p.scrap <= 0) {
                    this.killPlayer(p, b.ownerId);
                }
                if (b.pierceLeft > 0) {
                    b.pierceLeft -= 1;
                }
                else {
                    dead = true;
                }
                break;
            }
            if (!dead) {
                for (const c of this.crates) {
                    if (c.hp <= 0)
                        continue;
                    const rr = (b.r + c.r) ** 2;
                    if (dist2(b.x, b.y, c.x, c.y) <= rr) {
                        const div = c.diamond
                            ? DIAMOND_BULLET_DIV
                            : c.gold
                                ? GOLD_BULLET_DIV
                                : tierBulletDiv(c.tier);
                        c.hp -= b.damage / div;
                        if (c.hp <= 0) {
                            const shooter = this.players.get(b.ownerId);
                            if (shooter && !shooter.npc) {
                                if (c.gold)
                                    this.unlockAchievement(shooter, "goldbreaker");
                                if (c.diamond)
                                    this.unlockAchievement(shooter, "diamond_cutter");
                            }
                            if (c.diamond) {
                                this.spawnScrapHeaps(c.x, c.y, DIAMOND_CRATE_SCRAP, 56, false);
                            }
                            else if (c.gold) {
                                this.spawnScrapHeaps(c.x, c.y, GOLD_CRATE_SCRAP, 32, false);
                            }
                            else {
                                const drop = tierScrapTotal(c.tier, c.rare);
                                const pieces = clamp(4 + Math.floor(c.tier / 2), 4, 24);
                                this.spawnScrapHeaps(c.x, c.y, Math.max(6 + c.tier * 3, drop), pieces);
                                const wRoll = clamp(0.022 + c.tier * 0.0025, 0.022, 0.12);
                                const extraWRoll = clamp(0.055 + c.tier * 0.0035, 0.055, 0.24);
                                if (Math.random() < wRoll) {
                                    this.spawnWeaponPickupNear(c.x, c.y, pickWeightedWeapon("drone"));
                                }
                                if (Math.random() < extraWRoll) {
                                    this.spawnWeaponPickupNear(c.x, c.y, pickWeightedWeapon("pvp"));
                                }
                                this.pendingCrateRespawns += 1;
                            }
                        }
                        dead = true;
                        break;
                    }
                }
            }
            if (!dead)
                next.push(b);
        }
        this.projectiles = next;
    }
    /** Streak scrap + kill toast for human killers. */
    applyKillJuice(killer, victim) {
        if (killer.npc || !entityAlive(killer))
            return;
        const gap = this.tick - killer.lastKillStreakTick;
        if (gap <= KILL_STREAK_WINDOW_TICKS &&
            gap >= 0 &&
            killer.killStreak > 0) {
            killer.killStreak = Math.min(18, killer.killStreak + 1);
        }
        else {
            killer.killStreak = 1;
        }
        killer.lastKillStreakTick = this.tick;
        const streakBonus = killer.killStreak >= 2
            ? Math.min(28, (killer.killStreak - 1) * 2 +
                Math.floor(killer.killStreak / 4) * 4)
            : 0;
        killer.scrap += streakBonus;
        syncHumanVitality(killer);
        killer.killToastVictim = victim.npc
            ? "Drone"
            : victim.name.slice(0, 14) || "Scrapper";
        killer.killToastStreak = killer.killStreak;
        killer.killToastBonusScrap = streakBonus;
        killer.killToastUntilTick = this.tick + Math.floor(2750 / TICK_MS);
        if (killer.killStreak >= 8)
            this.unlockAchievement(killer, "hot_hand");
    }
    killPlayer(victim, killerId) {
        if (killerId === victim.id) {
            killerId = null;
        }
        if (this.deadThisTick.includes(victim))
            return;
        victim.killsSinceSpawn = 0;
        const killer = killerId ? this.players.get(killerId) : undefined;
        if (victim.npc) {
            victim.hp = 0;
            const s = Math.max(0, victim.scrap);
            if (s > 0)
                this.spawnScrapHeaps(victim.x, victim.y, s, 5, true);
            this.spawnDeathLoot(victim.x, victim.y, "drone");
            if (killer && !killer.npc && entityAlive(killer) && killer.id !== victim.id) {
                killer.kills++;
                killer.killsSinceSpawn++;
                if (killer.kills === 1)
                    this.unlockAchievement(killer, "first_blood");
                killer.droneKills += 1;
                if (killer.droneKills >= 25)
                    this.unlockAchievement(killer, "drone_hunter");
                const ks = Math.max(0, killer.scrap);
                const fromDrone = Math.floor(Math.min(110, s) * 0.14);
                const fromWealth = Math.floor(6 + Math.sqrt(ks) * 0.62 + ks * 0.0042);
                killer.scrap += Math.max(8, fromDrone + fromWealth);
                syncHumanVitality(killer);
                const heapExtra = Math.floor(Math.sqrt(ks) * 1.4 + ks * 0.0018);
                if (heapExtra >= 6) {
                    this.spawnScrapHeaps(victim.x, victim.y, Math.min(140, heapExtra), Math.min(6, 3 + Math.floor(heapExtra / 45)), true);
                }
                this.applyKillJuice(killer, victim);
            }
            this.deadThisTick.push(victim);
            return;
        }
        victim.deaths++;
        const s = Math.max(0, victim.scrap);
        victim.scrap = 0;
        victim.hp = 0;
        const drop = Math.floor(s * 0.55);
        if (drop > 0)
            this.spawnScrapHeaps(victim.x, victim.y, drop, 6, true);
        if (killer && killer.id !== victim.id && entityAlive(killer)) {
            if (!killer.npc) {
                killer.kills++;
                killer.killsSinceSpawn++;
                if (killer.kills === 1)
                    this.unlockAchievement(killer, "first_blood");
                killer.playerKills += 1;
                if (killer.playerKills >= 10)
                    this.unlockAchievement(killer, "duelist");
                const bonus = 12 + Math.floor(Math.min(120, s) * 0.1);
                killer.scrap += bonus;
                syncHumanVitality(killer);
                this.spawnDeathLoot(victim.x, victim.y, "pvp");
                this.applyKillJuice(killer, victim);
            }
            else {
                killer.scrap += 18;
            }
        }
        this.deadThisTick.push(victim);
    }
    respawnPlayer(p) {
        if (p.npc) {
            const spawn = randomSpawn();
            p.x = spawn.x;
            p.y = spawn.y;
            p.weaponStacks = new Map([[pickDroneWeapon(), 1]]);
            p.scrap = Math.floor(randRange(14, 30));
            this.applyDronePowerToNpc(p, this.dronePowerMetric);
            p.permaDamageStacks = 0;
            p.permaSpeedStacks = 0;
            p.lastWeaponShotTick = {};
            p.input = {
                w: false,
                a: false,
                s: false,
                d: false,
                aimAngle: 0,
                shoot: false,
                sprint: false,
                navX: 0,
                navY: 0,
            };
            return;
        }
        const spawn = randomSpawn();
        p.x = spawn.x;
        p.y = spawn.y;
        p.maxHp = PLAYER_START_SCRAP;
        p.hp = PLAYER_START_SCRAP;
        p.vx = 0;
        p.vy = 0;
        p.weaponStacks = new Map([["pistol", 1]]);
        p.lastWeaponShotTick = {};
        p.killsSinceSpawn = 0;
        p.playerKills = 0;
        p.droneKills = 0;
        p.scrap = PLAYER_START_SCRAP;
        p.milestonesClaimed = 0;
        p.permaDamageStacks = 0;
        p.permaSpeedStacks = 0;
        p.pendingMilestone = null;
        p.killStreak = 0;
        p.lastKillStreakTick = -1_000_000;
        p.killToastUntilTick = 0;
        p.killToastVictim = "";
        p.killToastStreak = 0;
        p.killToastBonusScrap = 0;
        p.achievements.clear();
        p.achievementToastId = null;
        p.achievementToastUntilTick = 0;
    }
    pickupScrap() {
        const keep = [];
        for (const h of this.scrapHeaps) {
            let taken = false;
            const heapR = scrapHeapDrawRadius(h.amount);
            for (const p of this.players.values()) {
                if (p.npc || p.scrap <= 0)
                    continue;
                const d2 = dist2(p.x, p.y, h.x, h.y);
                const pr = this.playerRadius(p);
                const magnet = (pr + heapR + 22 + pr * 0.12) * this.magnetRadiusMult(p);
                if (d2 <= magnet ** 2) {
                    p.scrap += h.amount;
                    syncHumanVitality(p);
                    taken = true;
                    break;
                }
            }
            if (!taken)
                keep.push(h);
        }
        this.scrapHeaps = keep;
    }
    pickupWeapons() {
        const keep = [];
        for (const w of this.weaponPickups) {
            let taken = false;
            for (const p of this.players.values()) {
                if (p.npc || p.scrap <= 0)
                    continue;
                const pr = this.playerRadius(p);
                if (dist2(p.x, p.y, w.x, w.y) <= (pr + WEAPON_PICKUP_R) ** 2) {
                    addWeaponToLoadout(p, w.weapon);
                    taken = true;
                    break;
                }
            }
            if (!taken)
                keep.push(w);
        }
        this.weaponPickups = keep;
    }
    expireTransientScrap() {
        const maxAge = Math.floor((TRANSIENT_SCRAP_SEC * 1000) / TICK_MS);
        this.scrapHeaps = this.scrapHeaps.filter((h) => h.persistent || this.tick - h.spawnTick < maxAge);
    }
    maintainGoldCrates() {
        const alive = this.crates.filter((c) => c.gold && !c.diamond && c.hp > 0)
            .length;
        for (let i = alive; i < GOLD_CRATE_TARGET; i++) {
            const { x, y } = randomSpawn();
            this.crates.push(createScaledCrateAt(x, y, { gold: true }));
        }
    }
    maintainDiamondCrates() {
        const alive = this.crates.filter((c) => c.diamond && c.hp > 0).length;
        for (let i = alive; i < DIAMOND_CRATE_TARGET; i++) {
            const { x, y } = randomSpawn();
            this.crates.push(createScaledCrateAt(x, y, { diamond: true }));
        }
    }
    cleanupScrap() {
        this.expireTransientScrap();
        this.crates = this.crates.filter((c) => c.hp > 0);
        while (this.pendingCrateRespawns > 0) {
            const { x, y } = randomSpawn();
            this.crates.push(createScaledCrateAt(x, y));
            this.pendingCrateRespawns -= 1;
        }
        const nonGold = this.crates.filter((c) => !c.gold && !c.diamond).length;
        if (nonGold < CRATE_FLOOR_NON_GOLD && this.tick % 55 === 0) {
            const { x, y } = randomSpawn();
            this.crates.push(createScaledCrateAt(x, y));
        }
        this.maintainGoldCrates();
        this.maintainDiamondCrates();
        if (this.weaponPickups.length < WEAPON_PICKUP_CAP && this.tick % 160 === 0) {
            const { x, y } = randomSpawn();
            this.weaponPickups.push({
                id: nid("w"),
                x,
                y,
                weapon: pickWeightedWeapon("pvp"),
            });
        }
    }
    buildLeaderboard() {
        const alive = [...this.players.values()]
            .filter((p) => p.scrap > 0 && !p.npc)
            .sort((a, b) => b.scrap - a.scrap || b.kills - a.kills);
        return alive.slice(0, 12).map((p, i) => ({
            rank: i + 1,
            id: p.id,
            name: p.name,
            scrap: Math.floor(p.scrap),
            kills: p.kills,
            bounty: this.isBounty(p),
        }));
    }
    toPublicPlayer(p) {
        const mi = p.milestonesClaimed;
        return {
            id: p.id,
            name: p.name,
            x: p.x,
            y: p.y,
            r: this.playerRadius(p),
            angle: p.angle,
            hp: Math.max(0, Math.floor(p.npc ? p.hp : p.scrap)),
            maxHp: Math.floor(p.maxHp),
            scrap: Math.floor(p.scrap),
            weaponStacks: weaponStacksWire(p.weaponStacks),
            kills: p.kills,
            bounty: this.isBounty(p),
            npc: p.npc || undefined,
            milestoneDamageStacks: !p.npc && p.permaDamageStacks > 0 ? p.permaDamageStacks : undefined,
            milestoneSpeedStacks: !p.npc && p.permaSpeedStacks > 0 ? p.permaSpeedStacks : undefined,
            milestonesClaimed: !p.npc ? mi : undefined,
            nextMilestoneGoal: !p.npc ? getScrapMilestoneGoal(mi) : undefined,
            skin: !p.npc ? p.skin : undefined,
            trail: !p.npc && p.trail !== "none" ? p.trail : undefined,
            killStreak: !p.npc && p.killStreak > 1 ? p.killStreak : undefined,
            killFeedback: !p.npc && this.tick < p.killToastUntilTick
                ? {
                    victimName: p.killToastVictim,
                    streak: p.killToastStreak,
                    streakBonusScrap: p.killToastBonusScrap,
                    secondsLeft: Math.max(0, ((p.killToastUntilTick - this.tick) * TICK_MS) / 1000),
                }
                : undefined,
            achievements: !p.npc ? [...p.achievements] : undefined,
            achievementToast: !p.npc &&
                p.achievementToastId &&
                this.tick < p.achievementToastUntilTick
                ? (() => {
                    const info = achievementInfo(p.achievementToastId);
                    return {
                        id: p.achievementToastId,
                        title: info.title,
                        desc: info.desc,
                        secondsLeft: Math.max(0, ((p.achievementToastUntilTick - this.tick) * TICK_MS) / 1000),
                    };
                })()
                : undefined,
        };
    }
    snapshotFor(me) {
        const players = [...this.players.values()].map((p) => this.toPublicPlayer(p));
        const projectiles = this.projectiles.map((b) => ({
            id: b.id,
            x: b.x,
            y: b.y,
            r: b.r,
            vx: b.vx,
            vy: b.vy,
            color: b.color,
            ownerId: b.ownerId,
            crit: b.crit ? true : undefined,
        }));
        const scrapHeaps = this.scrapHeaps.map((h) => ({
            id: h.id,
            x: h.x,
            y: h.y,
            amount: h.amount,
        }));
        const crates = this.crates.map((c) => ({
            id: c.id,
            x: c.x,
            y: c.y,
            r: c.r,
            hp: c.hp,
            maxHp: c.maxHp,
            diamond: c.diamond ? true : undefined,
            gold: c.gold ? true : undefined,
            tier: !c.gold && !c.diamond ? c.tier : undefined,
            rare: !c.gold && !c.diamond && c.rare ? true : undefined,
            big: !c.gold && !c.diamond && (c.rare || c.tier >= 19)
                ? true
                : undefined,
        }));
        const weaponPickups = this.weaponPickups.map((w) => ({
            id: w.id,
            x: w.x,
            y: w.y,
            weapon: w.weapon,
        }));
        const maxHpPickups = [];
        const milestonePick = me && me.pendingMilestone
            ? {
                goal: me.pendingMilestone.goal,
                options: me.pendingMilestone.options.map((o) => ({
                    id: o.id,
                    title: o.title,
                    detail: o.detail,
                })),
            }
            : undefined;
        return {
            t: this.tick,
            arena: { w: ARENA_W, h: ARENA_H },
            me: me?.id,
            players,
            projectiles,
            scrapHeaps,
            crates,
            weaponPickups,
            maxHpPickups,
            leaderboard: this.buildLeaderboard(),
            milestonePick,
        };
    }
}
export const GAME_TICK_MS = TICK_MS;
