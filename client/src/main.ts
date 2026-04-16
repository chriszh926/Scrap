import "./style.css";
import {
  ACHIEVEMENT_ORDER,
  type SkinId,
  type SkinPattern,
  type TrailId,
  type WorldState,
  SKIN_LABEL,
  SKIN_ORDER,
  SKIN_STYLE,
  TRAIL_DRAW,
  TRAIL_LABEL,
  TRAIL_ORDER,
  WEAPONS,
  achievementInfo,
  coerceSkinId,
  coerceTrailId,
} from "@scrapzone/shared";
import {
  drawWeaponGroundIcon,
  strokeTopDownGuns,
  weaponPickupSpin,
} from "./weaponDraw";

function defaultWsUrl(): string {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
  // Vite dev serves the page on :5173; game server WebSocket is on :3001.
  if (import.meta.env.DEV) {
    return `ws://${window.location.hostname}:3001`;
  }
  // Production: static + WebSocket on the same host and port.
  const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${wsProto}//${window.location.host}`;
}

const WS_URL = defaultWsUrl();

const WEAPON_PICKUP_R = 22;

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;

/** Cap pixel ratio so huge canvases (4K) don’t tank FPS. */
const MAX_CANVAS_DPR = 1.35;

/** Match `PLAYER_R_BASE` on server — FOV scales from this reference radius. */
const PLAYER_R_BASE_FOV = 18;

/** Zoom out grows more gently with radius than before (less “wide FOV” at size). */
function fovScaleFromRadius(r: number): number {
  const rr = Math.max(8, r);
  const lin = PLAYER_R_BASE_FOV / rr;
  if (rr <= 48) return Math.min(1, Math.max(0.42, lin));
  const over = rr - 48;
  const attenuate = lin / (1 + over * 0.0085);
  return Math.min(1, Math.max(0.32, attenuate));
}

/** Name / trail scale exactly with body vs baseline radius (capped for UI). */
function cosmeticScale(pr: number): number {
  return Math.min(4.2, pr / PLAYER_R_BASE_FOV);
}

/** Trail thickness tracks body radius 1:1 with the server curve (no UI cap). */
function trailBodyWidthScale(pr: number): number {
  return Math.max(0.35, pr / PLAYER_R_BASE_FOV);
}

function resizeGameCanvas(): void {
  const box = canvas.parentElement;
  if (!box) return;
  const rw = box.clientWidth;
  const rh = box.clientHeight;
  if (rw < 1 || rh < 1) return;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_CANVAS_DPR);
  const w = Math.max(1, Math.floor(rw * dpr));
  const h = Math.max(1, Math.floor(rh * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

window.addEventListener("resize", resizeGameCanvas);
document.addEventListener("fullscreenchange", resizeGameCanvas);
resizeGameCanvas();

function tryEnterGameFullscreen(): void {
  const app = document.querySelector<HTMLElement>("#app");
  if (!app) return;
  const el = app as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  const fn = app.requestFullscreen ?? el.webkitRequestFullscreen;
  if (!fn) return;
  void Promise.resolve(fn.call(app)).catch(() => {});
}
const overlay = document.querySelector<HTMLDivElement>("#overlay")!;
const hud = document.querySelector<HTMLDivElement>("#hud")!;
const hudStats = document.querySelector<HTMLDivElement>("#hud-stats")!;
const hudBoard = document.querySelector<HTMLDivElement>("#hud-board")!;
const hudAchievements =
  document.querySelector<HTMLDivElement>("#hud-achievements")!;
const minimap = document.querySelector<HTMLCanvasElement>("#minimap")!;
const mctx = minimap.getContext("2d")!;
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
const playBtn = document.querySelector<HTMLButtonElement>("#play")!;
const milestoneModal = document.querySelector<HTMLDivElement>("#milestone-modal")!;
const milestoneSub = document.querySelector<HTMLParagraphElement>("#milestone-sub")!;
const milestoneOptionsEl =
  document.querySelector<HTMLDivElement>("#milestone-options")!;
const skinOptionsEl = document.querySelector<HTMLDivElement>("#skin-options")!;
const trailOptionsEl = document.querySelector<HTMLDivElement>("#trail-options")!;
const customizePreviewEl = document.querySelector<HTMLCanvasElement>(
  "#customize-preview",
);

const SKIN_STORAGE_KEY = "scrapzone-skin";
const TRAIL_STORAGE_KEY = "scrapzone-trail";

function loadStoredSkin(): SkinId {
  try {
    return coerceSkinId(localStorage.getItem(SKIN_STORAGE_KEY));
  } catch {
    return "default";
  }
}

function loadStoredTrail(): TrailId {
  try {
    return coerceTrailId(localStorage.getItem(TRAIL_STORAGE_KEY));
  } catch {
    return "none";
  }
}

let selectedSkin: SkinId = loadStoredSkin();
let selectedTrail: TrailId = loadStoredTrail();

/** Menu preview orbit (only while overlay visible). */
let menuPreviewAngle = 0;
let menuPreviewTrailPts: { x: number; y: number }[] = [];

function paintSkinSwatch(btn: HTMLButtonElement, id: SkinId): void {
  const { fill, stroke } = SKIN_STYLE[id];
  btn.style.background = `radial-gradient(circle at 35% 30%, ${stroke}, ${fill})`;
}

function paintTrailSwatch(btn: HTMLButtonElement, id: TrailId): void {
  const spec = TRAIL_DRAW[id];
  if (spec.maxPoints < 1) {
    btn.style.background =
      "linear-gradient(90deg, #2a3344 0%, #3d4a5c 50%, #2a3344 100%)";
    return;
  }
  btn.style.background = `linear-gradient(90deg, ${spec.tail}, ${spec.head})`;
}

function refreshSkinSelectionUi(): void {
  for (const btn of skinOptionsEl.querySelectorAll<HTMLButtonElement>(
    ".skin-opt",
  )) {
    btn.setAttribute(
      "aria-pressed",
      btn.dataset.skin === selectedSkin ? "true" : "false",
    );
  }
}

function refreshTrailSelectionUi(): void {
  for (const btn of trailOptionsEl.querySelectorAll<HTMLButtonElement>(
    ".trail-opt",
  )) {
    btn.setAttribute(
      "aria-pressed",
      btn.dataset.trail === selectedTrail ? "true" : "false",
    );
  }
}

function initSkinPicker(): void {
  skinOptionsEl.replaceChildren();
  for (const id of SKIN_ORDER) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "skin-opt";
    btn.dataset.skin = id;
    btn.title = SKIN_LABEL[id];
    paintSkinSwatch(btn, id);
    btn.addEventListener("click", () => {
      selectedSkin = id;
      menuPreviewTrailPts = [];
      try {
        localStorage.setItem(SKIN_STORAGE_KEY, id);
      } catch {
        /* ignore */
      }
      refreshSkinSelectionUi();
    });
    skinOptionsEl.appendChild(btn);
  }
  refreshSkinSelectionUi();
}

function initTrailPicker(): void {
  trailOptionsEl.replaceChildren();
  for (const id of TRAIL_ORDER) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "trail-opt";
    btn.dataset.trail = id;
    btn.title = TRAIL_LABEL[id];
    paintTrailSwatch(btn, id);
    btn.addEventListener("click", () => {
      selectedTrail = id;
      menuPreviewTrailPts = [];
      try {
        localStorage.setItem(TRAIL_STORAGE_KEY, id);
      } catch {
        /* ignore */
      }
      refreshTrailSelectionUi();
    });
    trailOptionsEl.appendChild(btn);
  }
  refreshTrailSelectionUi();
}

type BodyPaint = { fill: string; stroke: string; pattern?: SkinPattern };

function playerBodyStyle(p: WorldState["players"][number]): BodyPaint {
  if (p.npc) return { fill: "#d14f35", stroke: "#ff8f72" };
  return SKIN_STYLE[p.skin ?? "default"] ?? SKIN_STYLE.default;
}

function drawSkinPattern(
  c: CanvasRenderingContext2D,
  px: number,
  py: number,
  pr: number,
  pattern: SkinPattern,
  stroke: string,
  fill: string,
): void {
  const step = Math.max(6, pr * 0.42 + (pr > 42 ? (pr - 42) * 0.08 : 0));
  c.globalAlpha = 0.22;
  c.strokeStyle = stroke;
  c.lineWidth = Math.max(0.9, pr * 0.07);
  c.lineCap = "round";

  if (pattern === "dots") {
    c.fillStyle = `${stroke}55`;
    let drawn = 0;
    const maxDots = pr > 48 ? 48 : 120;
    for (let dy = -pr; dy <= pr; dy += step * 0.92) {
      for (let dx = -pr; dx <= pr; dx += step * 0.92) {
        if (dx * dx + dy * dy > pr * pr * 0.85) continue;
        if (drawn++ >= maxDots) break;
        c.beginPath();
        c.arc(px + dx * 0.95, py + dy * 0.95, pr * 0.09, 0, Math.PI * 2);
        c.fill();
      }
      if (drawn >= maxDots) break;
    }
  } else if (pattern === "stripes") {
    c.save();
    c.translate(px, py);
    c.rotate(0.42);
    let n = 0;
    for (let u = -pr * 2; u <= pr * 2; u += step * 0.65) {
      if (n++ > 26) break;
      c.beginPath();
      c.moveTo(u, -pr * 2);
      c.lineTo(u + pr * 0.35, pr * 2);
      c.stroke();
    }
    c.restore();
  } else if (pattern === "hex") {
    const h = step * 0.86;
    const lim = pr > 52 ? 2 : pr > 36 ? 3 : 3;
    for (let row = -lim; row <= lim; row++) {
      const oy = py + row * h * 0.75;
      for (let col = -lim; col <= lim; col++) {
        const ox = px + col * h * 1.05 + (row % 2 ? h * 0.52 : 0);
        if ((ox - px) ** 2 + (oy - py) ** 2 > pr * pr * 1.05) continue;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 - Math.PI / 6;
          const x = ox + Math.cos(a) * (h * 0.38);
          const y = oy + Math.sin(a) * (h * 0.38);
          if (k === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.closePath();
        c.stroke();
      }
    }
  } else if (pattern === "scales") {
    c.strokeStyle = fill;
    c.globalAlpha = 0.35;
    for (let ring = 1; ring <= 4; ring++) {
      const rr = (pr * ring) / 4.6;
      c.beginPath();
      c.arc(px, py + pr * 0.08, rr, Math.PI * 1.08, Math.PI * 1.92);
      c.stroke();
    }
    c.globalAlpha = 0.2;
    c.strokeStyle = stroke;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.arc(px + i * step * 0.4, py - pr * 0.12, pr * 0.42, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    }
  }

  c.globalAlpha = 1;
}

function drawPlayerDisc(
  c: CanvasRenderingContext2D,
  px: number,
  py: number,
  pr: number,
  body: BodyPaint,
): void {
  c.fillStyle = body.fill;
  c.beginPath();
  c.arc(px, py, pr, 0, Math.PI * 2);
  c.fill();
  const pat = body.pattern;
  if (pat) {
    c.save();
    c.beginPath();
    c.arc(px, py, pr * 0.98, 0, Math.PI * 2);
    c.clip();
    drawSkinPattern(c, px, py, pr, pat, body.stroke, body.fill);
    c.restore();
  }
  c.strokeStyle = body.stroke;
  c.lineWidth = Math.max(1.5, pr * 0.09);
  c.beginPath();
  c.arc(px, py, pr, 0, Math.PI * 2);
  c.stroke();
}

function drawGooglyEyes(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pr: number,
  pang: number,
  _vel: { x: number; y: number } | undefined,
  now: number,
): void {
  if (pr < 7) return;
  const pxv = Math.cos(pang + Math.PI / 2);
  const pyv = Math.sin(pang + Math.PI / 2);
  /** Center of the player disc (“middle” of the body on screen). */
  const bx = px;
  const by = py;
  const eyeR = Math.min(pr * 0.3, Math.max(7.5, pr * 0.26));
  const sep = Math.min(pr * 0.44, eyeR * 1.48);
  const maxPupilOff = eyeR * 0.48;
  const lookX = Math.cos(pang);
  const lookY = Math.sin(pang);
  const drawOne = (side: number) => {
    const ex = bx + pxv * side * sep;
    const ey = by + pyv * side * sep;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(12,16,24,0.55)";
    ctx.lineWidth = Math.max(1.35, pr * 0.056);
    ctx.stroke();
    /** Pupils follow aim; tiny wobble keeps a bit of life. */
    const t = now * 0.0014;
    const wobble = 0.07 * maxPupilOff;
    const wx = Math.sin(t * 1.1 + side * 1.4) * wobble;
    const wy = Math.cos(t * 0.95 - side * 0.6) * wobble;
    let pupX = ex + lookX * maxPupilOff * 0.82 + wx;
    let pupY = ey + lookY * maxPupilOff * 0.82 + wy;
    const pdx = pupX - ex;
    const pdy = pupY - ey;
    const pd = Math.hypot(pdx, pdy);
    if (pd > maxPupilOff && pd > 0) {
      const s = maxPupilOff / pd;
      pupX = ex + pdx * s;
      pupY = ey + pdy * s;
    }
    ctx.fillStyle = "#141820";
    ctx.beginPath();
    ctx.arc(pupX, pupY, eyeR * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.arc(
      pupX - eyeR * 0.14,
      pupY - eyeR * 0.14,
      eyeR * 0.14,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  };
  drawOne(-1);
  drawOne(1);
}

/** Mouse in canvas pixel space + aim angle from screen center (matches server aim). */
function canvasMouseAim(): { mx: number; my: number; aimAngle: number } {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mx = (mouseClientX - rect.left) * scaleX;
  const my = (mouseClientY - rect.top) * scaleY;
  const tcx = canvas.width / 2;
  const tcy = canvas.height / 2;
  return { mx, my, aimAngle: Math.atan2(my - tcy, mx - tcx) };
}

/** Custom pointer drawn on the canvas (replaces OS cursor during play). Tip = hotspot. */
function drawScreenAimCursor(
  c: CanvasRenderingContext2D,
  mx: number,
  my: number,
  ang: number,
): void {
  c.save();
  c.translate(mx, my);
  c.rotate(ang);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-20, 8.5);
  c.lineTo(-11, 0);
  c.lineTo(-20, -8.5);
  c.closePath();
  const g = c.createLinearGradient(-22, 0, 4, 0);
  g.addColorStop(0, "rgba(200,220,255,0.5)");
  g.addColorStop(0.55, "rgba(255,255,255,0.95)");
  g.addColorStop(1, "rgba(255,248,230,1)");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "rgba(12,16,28,0.72)";
  c.lineWidth = 1.35;
  c.stroke();
  c.restore();
}

/** #1 on leaderboard — sits just above the name, over the head. */
function drawLeaderCrown(
  c: CanvasRenderingContext2D,
  px: number,
  crownCenterY: number,
  scale: number,
): void {
  const s = Math.max(0.75, Math.min(2.4, scale));
  c.save();
  c.translate(px, crownCenterY);
  c.scale(s, s);
  c.beginPath();
  c.moveTo(-15, 7);
  c.lineTo(-11, -9);
  c.lineTo(-5, 0);
  c.lineTo(0, -13);
  c.lineTo(5, 0);
  c.lineTo(11, -9);
  c.lineTo(15, 7);
  c.closePath();
  const g = c.createLinearGradient(-12, -12, 12, 8);
  g.addColorStop(0, "#ffe08a");
  g.addColorStop(0.5, "#ffd24d");
  g.addColorStop(1, "#e8a928");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "rgba(62,38,8,0.72)";
  c.lineWidth = 1.35;
  c.stroke();
  c.restore();
}

function drawMoveTrail(
  c: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  spec: (typeof TRAIL_DRAW)[TrailId],
  widthScale = 1,
  flameBlend = 0,
  fadeAlpha = 1,
): void {
  if (points.length < 2 || spec.maxPoints < 1) return;
  const f = Math.max(0, Math.min(1, flameBlend));
  const vis = Math.max(0, Math.min(1, fadeAlpha));
  if (vis <= 0.002) return;
  const stride =
    f > 0.4
      ? points.length > 52
        ? 2
        : 1
      : points.length > 28
        ? 2
        : 1;

  const thick = 1.38;
  const base = spec.width * widthScale;
  const normalVis = (1 - f) * vis;

  if (normalVis > 0.003) {
    for (let i = 0; i < points.length - 1; i += stride) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const t = (i + 1) / Math.max(1, points.length - 1);
      c.strokeStyle = i / (points.length - 1) < 0.35 ? spec.tail : spec.head;
      c.globalAlpha = (0.18 + t * 0.75) * normalVis;
      c.lineWidth =
        spec.width *
        widthScale *
        thick *
        (0.48 + t * 0.58) *
        (stride > 1 ? 1.1 : 1) *
        (1 - f * 0.18);
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
      c.globalAlpha = 1;
    }
  }

  if (f > 0.003) {
    for (let i = 0; i < points.length - 1; i += stride) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const t = (i + 1) / Math.max(1, points.length - 1);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const wCore = base * (0.55 + t * 1.05);
      const flick = Math.sin(i * 1.1 + t * 2.4) * base * 0.14;

      const layers: { w: number; r: number; g: number; b: number; al: number }[] =
        [
          { w: wCore * 3.4, r: 255, g: 70, b: 28, al: 0.06 + t * 0.1 },
          { w: wCore * 2.35, r: 255, g: 120, b: 45, al: 0.1 + t * 0.18 },
          { w: wCore * 1.55, r: 255, g: 175, b: 80, al: 0.16 + t * 0.26 },
          { w: wCore * 1.05, r: 255, g: 220, b: 140, al: 0.22 + t * 0.32 },
        ];
      for (let li = 0; li < layers.length; li++) {
        const L = layers[li]!;
        const off = (li - 1.5) * 0.55 + flick * 0.08;
        const al = L.al * f * vis;
        c.strokeStyle = `rgba(${L.r},${L.g},${L.b},${al})`;
        c.globalAlpha = 1;
        c.lineWidth = L.w;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(a.x + nx * off, a.y + ny * off);
        c.lineTo(b.x + nx * off, b.y + ny * off);
        c.stroke();
      }
      c.strokeStyle =
        i / (points.length - 1) < 0.35 ? spec.tail : spec.head;
      c.globalAlpha = (0.35 + t * 0.55) * f * vis;
      c.lineWidth = wCore * 0.72;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
}

let ws: WebSocket | null = null;
let world: WorldState | null = null;
let seq = 0;

const keys = { w: false, a: false, s: false, d: false };
let sprintHeld = false;
/** Hold Space — no movement. */
let spaceBrakeHeld = false;
let pointerShootHeld = false;
let aimAngle = 0;
let mouseClientX = window.innerWidth / 2;
let mouseClientY = window.innerHeight / 2;

const smoothPlayers = new Map<
  string,
  { x: number; y: number; r: number; angle: number }
>();
const smoothProj = new Map<string, { x: number; y: number }>();
const projTrail = new Map<string, { x: number; y: number }[]>();
const playerMoveTrail = new Map<string, { x: number; y: number }[]>();
const playerTrailFade = new Map<string, number>();
const playerDisplayVel = new Map<string, { x: number; y: number }>();
const PROJ_TRAIL_LEN = 5;

let lastFrame = performance.now();
/** 1 = normal; eases toward ~0.84 while sprinting for smooth zoom-out. */
let sprintZoomSmoothed = 1;
/** 0–1 blend for sprint flame trail + extra trail samples (eased like zoom). */
let sprintFlameSmoothed = 0;
let lastMeHp = 280;
let lastHudAt = 0;
let lastHudSig = "";
let lastBoardSig = "";
let lastMinimapMs = 0;
/** After first world snapshot with `me`: circular “open” wipe + zoom until this time. */
let gameIntroEndMs = 0;
const GAME_INTRO_MS = 920;
/** True from Play until first state assigns `world.me` (starts login intro once). */
let pendingLoginIntro = false;
/** Avoid replacing milestone buttons every server tick (breaks click before mouseup). */
let milestoneContentKey = "";

function connect(name: string, skin: SkinId, trail: TrailId): void {
  ws?.close();
  ws = new WebSocket(WS_URL);
  ws.addEventListener("open", () => {
    ws?.send(JSON.stringify({ type: "hello", name, skin, trail }));
  });
  ws.addEventListener("message", (ev) => {
    let data: unknown;
    try {
      data = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    if (!data || typeof data !== "object") return;
    const d = data as Record<string, unknown>;
    if (d.type === "state" && d.world && typeof d.world === "object") {
      const next = d.world as WorldState;
      world = next;
      if (pendingLoginIntro && next.me) {
        pendingLoginIntro = false;
        gameIntroEndMs = performance.now() + GAME_INTRO_MS;
        hud.hidden = true;
      }
      syncMilestoneUi(next);
    }
  });
}

function sendMilestonePick(optionId: string): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: "milestonePick", optionId }));
}

/** Close milestone UI immediately on pick; server state will stay in sync. */
function pickMilestoneOption(optionId: string): void {
  milestoneContentKey = "";
  milestoneModal.hidden = true;
  milestoneOptionsEl.replaceChildren();
  spaceBrakeHeld = false;
  pointerShootHeld = false;
  sendMilestonePick(optionId);
}

function syncMilestoneUi(w: WorldState): void {
  const pick = w.milestonePick;
  if (!pick || !pick.options.length) {
    milestoneContentKey = "";
    milestoneModal.hidden = true;
    milestoneOptionsEl.replaceChildren();
    return;
  }
  const key = `${pick.goal}:${[...pick.options]
    .map((o) => o.id)
    .sort()
    .join("|")}`;
  if (key === milestoneContentKey) {
    milestoneModal.hidden = false;
    return;
  }
  milestoneContentKey = key;
  milestoneModal.hidden = false;
  spaceBrakeHeld = false;
  pointerShootHeld = false;
  sprintHeld = false;
  keys.w = keys.a = keys.s = keys.d = false;
  milestoneSub.textContent = `You hit ${pick.goal} scrap. Choose one reward:`;
  milestoneOptionsEl.replaceChildren();
  for (const opt of pick.options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.innerHTML = `<strong>${opt.title}</strong>${opt.detail}`;
    btn.addEventListener("click", () => pickMilestoneOption(opt.id));
    milestoneOptionsEl.appendChild(btn);
  }
}

function sendInput(): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const { aimAngle: aa } = canvasMouseAim();
  aimAngle = aa;

  let wK = keys.w;
  let aK = keys.a;
  let sK = keys.s;
  let dK = keys.d;
  if (spaceBrakeHeld) {
    wK = aK = sK = dK = false;
  }
  if (!milestoneModal.hidden) {
    wK = aK = sK = dK = false;
  }

  seq++;
  const shootHeld = pointerShootHeld && milestoneModal.hidden;
  const sprintOut = milestoneModal.hidden && sprintHeld;
  ws.send(
    JSON.stringify({
      type: "input",
      seq,
      w: wK,
      a: aK,
      s: sK,
      d: dK,
      aimAngle,
      shoot: shootHeld,
      sprint: sprintOut,
      navX: 0,
      navY: 0,
    }),
  );
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    if (!overlay.hidden) return;
    e.preventDefault();
    if (milestoneModal.hidden) spaceBrakeHeld = true;
    return;
  }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    if (!overlay.hidden || !milestoneModal.hidden) return;
    sprintHeld = true;
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (!overlay.hidden || !milestoneModal.hidden) return;
  const k = e.key.toLowerCase();
  if (k === "w") keys.w = true;
  if (k === "a") keys.a = true;
  if (k === "s") keys.s = true;
  if (k === "d") keys.d = true;
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    if (!overlay.hidden) return;
    spaceBrakeHeld = false;
    e.preventDefault();
    return;
  }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    if (!overlay.hidden) return;
    sprintHeld = false;
    e.preventDefault();
    return;
  }
  /** Always sync WASD releases while in-game, including when the milestone modal is open — otherwise keyup is skipped and movement sticks. */
  if (!overlay.hidden) return;
  const k = e.key.toLowerCase();
  if (k === "w") keys.w = false;
  if (k === "a") keys.a = false;
  if (k === "s") keys.s = false;
  if (k === "d") keys.d = false;
});

window.addEventListener("blur", () => {
  sprintHeld = false;
  spaceBrakeHeld = false;
  pointerShootHeld = false;
  keys.w = keys.a = keys.s = keys.d = false;
});

window.addEventListener("pointermove", (e) => {
  mouseClientX = e.clientX;
  mouseClientY = e.clientY;
});

canvas.addEventListener("pointerdown", (e) => {
  if (!overlay.hidden || !milestoneModal.hidden) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  mouseClientX = e.clientX;
  mouseClientY = e.clientY;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  pointerShootHeld = true;
  e.preventDefault();
});

canvas.addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  pointerShootHeld = false;
});

canvas.addEventListener("pointercancel", () => {
  pointerShootHeld = false;
});

canvas.addEventListener("lostpointercapture", () => {
  pointerShootHeld = false;
});

setInterval(() => sendInput(), 1000 / 45);

function stepSmooth(w: WorldState, dt: number): void {
  const aPlayer = 1 - Math.exp(-17 * dt);
  const aProj = 1 - Math.exp(-22 * dt);
  const seenP = new Set<string>();

  for (const p of w.players) {
    seenP.add(p.id);
    let s = smoothPlayers.get(p.id);
    if (!s) {
      smoothPlayers.set(p.id, { x: p.x, y: p.y, r: p.r, angle: p.angle });
      playerMoveTrail.delete(p.id);
      playerTrailFade.delete(p.id);
      playerDisplayVel.delete(p.id);
      continue;
    }
    const prevX = s.x;
    const prevY = s.y;
    s.x += (p.x - s.x) * aPlayer;
    s.y += (p.y - s.y) * aPlayer;
    s.r += (p.r - s.r) * aPlayer;
    if (dt > 1e-5) {
      playerDisplayVel.set(p.id, {
        x: (s.x - prevX) / dt,
        y: (s.y - prevY) / dt,
      });
    }
    let d = p.angle - s.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    s.angle += d * aPlayer;

    const spec = TRAIL_DRAW[coerceTrailId(p.trail)];
    if (p.npc || p.hp <= 0) {
      playerMoveTrail.delete(p.id);
      playerTrailFade.delete(p.id);
    } else if (spec.maxPoints >= 1) {
      const pr = s.r;
      let minEff = spec.minDist * (1 + Math.max(0, pr - 22) * 0.014);
      let cap = Math.min(
        124,
        spec.maxPoints + Math.min(28, Math.floor(pr * 0.14)),
      );
      /** Extra trail samples ramp with sprint flame blend (not milestone UI). */
      const boostMag = Math.min(1, Math.max(0, sprintFlameSmoothed));
      const sprintBoost =
        p.id === w.me && milestoneModal.hidden && boostMag > 0.02;
      if (sprintBoost) {
        minEff *= 1 - 0.78 * boostMag;
        const capSprint = Math.min(
          138,
          Math.max(cap, Math.floor(spec.maxPoints * 2.1) + (pr > 48 ? 14 : 0)),
        );
        cap = Math.round(cap + (capSprint - cap) * boostMag);
      }
      const arr = playerMoveTrail.get(p.id) ?? [];
      const last = arr[arr.length - 1];
      if (!last) {
        playerTrailFade.set(p.id, 1);
        playerMoveTrail.set(p.id, [...arr, { x: s.x, y: s.y }].slice(-cap));
      } else {
        const dx = s.x - last.x;
        const dy = s.y - last.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= minEff) {
          playerTrailFade.set(p.id, 1);
          /** Fill large gaps with a few interpolated samples for smoother trails. */
          const steps = Math.min(6, Math.floor(dist / Math.max(1e-4, minEff)));
          if (steps <= 1) {
            playerMoveTrail.set(p.id, [...arr, { x: s.x, y: s.y }].slice(-cap));
          } else {
            const out = [...arr];
            for (let k = 1; k <= steps; k++) {
              const t = k / steps;
              out.push({
                x: last.x + dx * t,
                y: last.y + dy * t,
              });
            }
            playerMoveTrail.set(p.id, out.slice(-cap));
          }
        } else if (arr.length > 0) {
          /**
           * Fade trail opacity continuously while idle; once almost invisible,
           * clear stored points so movement resumes without stale trail pop-in.
           */
          const decay = 1 - Math.exp(-5.8 * dt);
          const fadeNow = playerTrailFade.get(p.id) ?? 1;
          const fadeNext = fadeNow + (0 - fadeNow) * decay;
          if (fadeNext <= 0.03) {
            playerMoveTrail.delete(p.id);
            playerTrailFade.delete(p.id);
          } else {
            playerTrailFade.set(p.id, fadeNext);
          }
        }
      }
    } else {
      playerTrailFade.delete(p.id);
    }
  }
  for (const id of [...smoothPlayers.keys()]) {
    if (!seenP.has(id)) {
      smoothPlayers.delete(id);
      playerMoveTrail.delete(id);
      playerTrailFade.delete(id);
      playerDisplayVel.delete(id);
    }
  }

  const seenB = new Set<string>();
  for (const b of w.projectiles) {
    seenB.add(b.id);
    let s = smoothProj.get(b.id);
    if (!s) {
      s = { x: b.x, y: b.y };
      smoothProj.set(b.id, s);
    } else {
      s.x += (b.x - s.x) * aProj;
      s.y += (b.y - s.y) * aProj;
    }
    let trail = projTrail.get(b.id) ?? [];
    trail = [...trail, { x: s.x, y: s.y }].slice(-PROJ_TRAIL_LEN);
    projTrail.set(b.id, trail);
  }
  for (const id of [...smoothProj.keys()]) {
    if (!seenB.has(id)) smoothProj.delete(id);
  }
  for (const id of [...projTrail.keys()]) {
    if (!seenB.has(id)) projTrail.delete(id);
  }
}

function drawViewGrid(
  camX: number,
  camY: number,
  arenaW: number,
  worldZoom: number,
): void {
  let grid = Math.max(120, Math.min(900, Math.floor(arenaW / 52)));
  const pad = grid * 2;
  const halfW = canvas.width / (2 * worldZoom) + pad;
  const halfH = canvas.height / (2 * worldZoom) + pad;
  const left = camX - halfW;
  const right = camX + halfW;
  const top = camY - halfH;
  const bottom = camY + halfH;
  let nx = Math.ceil((right - left) / grid);
  let ny = Math.ceil((bottom - top) / grid);
  while (nx + ny > 130 && grid < 4000) {
    grid *= 2;
    nx = Math.ceil((right - left) / grid);
    ny = Math.ceil((bottom - top) / grid);
  }

  ctx.strokeStyle = "rgba(130, 150, 195, 0.11)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const x0 = Math.floor(left / grid) * grid;
  for (let x = x0; x <= right; x += grid) {
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
  }
  const y0 = Math.floor(top / grid) * grid;
  for (let y = y0; y <= bottom; y += grid) {
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
  }
  ctx.stroke();
}

function viewBounds(
  camX: number,
  camY: number,
  pad: number,
  worldZoom: number,
): {
  l: number;
  r: number;
  t: number;
  b: number;
} {
  const hw = canvas.width / (2 * worldZoom) + pad;
  const hh = canvas.height / (2 * worldZoom) + pad;
  return {
    l: camX - hw,
    r: camX + hw,
    t: camY - hh,
    b: camY + hh,
  };
}

function inWorldView(
  x: number,
  y: number,
  extent: number,
  vb: { l: number; r: number; t: number; b: number },
): boolean {
  return (
    x + extent >= vb.l &&
    x - extent <= vb.r &&
    y + extent >= vb.t &&
    y - extent <= vb.b
  );
}

function drawMenuCustomizePreview(now: number): void {
  const pc = customizePreviewEl;
  if (!pc) return;
  const pctx = pc.getContext("2d");
  if (!pctx) return;
  const pw = pc.width;
  const ph = pc.height;
  menuPreviewAngle += 0.052;
  const cx = pw / 2;
  const cy = ph / 2;
  const orbit = Math.min(pw, ph) * 0.36;
  const px = cx + Math.cos(menuPreviewAngle) * orbit;
  const py = cy + Math.sin(menuPreviewAngle * 1.25) * orbit * 0.52;
  const spec = TRAIL_DRAW[selectedTrail];
  if (spec.maxPoints >= 1) {
    const last = menuPreviewTrailPts[menuPreviewTrailPts.length - 1];
    if (!last || Math.hypot(px - last.x, py - last.y) >= spec.minDist * 0.4) {
      menuPreviewTrailPts = [...menuPreviewTrailPts, { x: px, y: py }].slice(
        -spec.maxPoints,
      );
    }
  } else {
    menuPreviewTrailPts = [];
  }

  pctx.clearRect(0, 0, pw, ph);
  pctx.fillStyle = "#1e2431";
  pctx.fillRect(0, 0, pw, ph);
  pctx.strokeStyle = "rgba(130,150,195,0.18)";
  pctx.lineWidth = 1;
  pctx.strokeRect(0.5, 0.5, pw - 1, ph - 1);
  const pr = Math.min(11, orbit * 0.38);
  drawMoveTrail(pctx, menuPreviewTrailPts, spec, trailBodyWidthScale(pr));
  drawPlayerDisc(pctx, px, py, pr, SKIN_STYLE[selectedSkin]);
}

/** Iris opens from center; dark mask uses even-odd cut-out. */
function drawIntroOpenEffect(now: number, cx: number, cy: number): void {
  if (gameIntroEndMs <= now) return;
  const raw = 1 - (gameIntroEndMs - now) / GAME_INTRO_MS;
  const t = Math.min(1, Math.max(0, raw));
  const ease = 1 - (1 - t) ** 2.35;
  const maxR = Math.hypot(canvas.width, canvas.height) * 0.78;
  const r = Math.max(2, maxR * ease);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "rgba(28,32,46,0.96)";
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, canvas.height);
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill("evenodd");
  if (t < 0.96) {
    ctx.strokeStyle = `rgba(255, 179, 71, ${0.48 * (1 - t * 0.88)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function draw(now: number): void {
  requestAnimationFrame(draw);
  const dt = Math.min(0.055, (now - lastFrame) / 1000);
  lastFrame = now;

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const introActive = gameIntroEndMs > now;
  const w = world;
  canvas.classList.toggle(
    "game-aim-cursor",
    !!w && overlay.hidden && milestoneModal.hidden,
  );
  const connecting = overlay.hidden && !w;

  if (!w) {
    const zDecay = 1 - Math.exp(-14 * dt);
    sprintZoomSmoothed += (1 - sprintZoomSmoothed) * zDecay;
    sprintFlameSmoothed += (0 - sprintFlameSmoothed) * zDecay;
    if (!connecting) {
      drawMenuCustomizePreview(now);
      return;
    }
    ctx.fillStyle = "#222836";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = "600 22px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(200,210,230,0.92)";
    ctx.fillText("Connecting…", cx, cy);
    return;
  }

  if (!introActive && hud.hidden) {
    hud.hidden = false;
    hud.classList.remove("hud-enter");
    void hud.offsetWidth;
    hud.classList.add("hud-enter");
    hud.addEventListener(
      "animationend",
      () => hud.classList.remove("hud-enter"),
      { once: true },
    );
  }

  const meSprint = w.players.find((p) => p.id === w.me);
  const sprintWantFlame = !!(
    meSprint &&
    sprintHeld &&
    milestoneModal.hidden
  );
  const flameAlpha = 1 - Math.exp(-9 * dt);
  sprintFlameSmoothed +=
    ((sprintWantFlame ? 1 : 0) - sprintFlameSmoothed) * flameAlpha;

  stepSmooth(w, dt);

  const leaderBoardTopId = w.leaderboard[0]?.id ?? null;

  const me = meSprint;
  const meSm = w.me ? smoothPlayers.get(w.me) : undefined;
  const camX = meSm ? meSm.x : w.arena.w / 2;
  const camY = meSm ? meSm.y : w.arena.h / 2;

  if (me) lastMeHp = me.hp;

  ctx.fillStyle = "#1c2130";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const introT =
    gameIntroEndMs > now ? 1 - (gameIntroEndMs - now) / GAME_INTRO_MS : 1;
  const introEase = introT >= 1 ? 1 : 1 - (1 - introT) ** 2.25;
  const introZoom = 1 + (1 - introEase) * 0.068;
  const prMe = meSm?.r ?? me?.r ?? PLAYER_R_BASE_FOV;
  const fovScale = me ? fovScaleFromRadius(prMe) : 1;
  const sprintWant = !!(me && sprintHeld && milestoneModal.hidden);
  const sprintZoomTarget = sprintWant ? 0.84 : 1;
  const zAlpha = 1 - Math.exp(-8.5 * dt);
  sprintZoomSmoothed +=
    (sprintZoomTarget - sprintZoomSmoothed) * zAlpha;
  const worldZoom = introZoom * fovScale * sprintZoomSmoothed;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(worldZoom, worldZoom);
  ctx.translate(-camX, -camY);

  drawViewGrid(camX, camY, w.arena.w, worldZoom);

  ctx.strokeStyle = "#5c6d88";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w.arena.w - 4, w.arena.h - 4);

  const vb = viewBounds(camX, camY, 64, worldZoom);

  for (const c of w.crates) {
    const diamond = !!c.diamond;
    const gold = !!c.gold;
    const special = diamond || gold || !!c.big || !!c.rare;
    const extent = diamond ? c.r + 88 : gold ? c.r + 52 : c.r + 32;
    if (!inWorldView(c.x, c.y, extent, vb)) continue;

    if (diamond) {
      const pulse = 0.45 + 0.55 * Math.sin(now / 260);
      const ringCols = ["#b8f0ffcc", "#62c8f088"];
      for (let ri = 0; ri < ringCols.length; ri++) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r + 14 + ri * 22, 0, Math.PI * 2);
        ctx.strokeStyle = ringCols[ri] ?? "#7ae7ff";
        ctx.lineWidth = ri === 0 ? 3 : 2;
        ctx.globalAlpha = 0.45 + 0.25 * pulse;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(22,48,88,${0.78 + 0.12 * pulse})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(200,245,255,${0.7 + 0.28 * pulse})`;
      ctx.lineWidth = Math.min(10, 4 + c.r * 0.015);
      ctx.stroke();
    } else if (gold) {
      for (let ri = 0; ri < 2; ri++) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r + 8 + ri * 14, 0, Math.PI * 2);
        ctx.strokeStyle = ri === 0 ? "#ffd24dbb" : "#c9a22777";
        ctx.lineWidth = ri === 0 ? 2 : 1.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = "#4a3a12";
      ctx.fill();
      ctx.strokeStyle = "#ffd24d";
      ctx.lineWidth = Math.min(8, 3 + c.r * 0.012);
      ctx.stroke();
    } else if (special) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = "#3d2d5c";
      ctx.fill();
      ctx.strokeStyle = "#ff44dd55";
      ctx.lineWidth = Math.min(12, 4 + (c.tier ?? 1) * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.strokeStyle = "#00e8d4";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(4, c.r - 6), 0, Math.PI * 2);
      ctx.strokeStyle = "#c9a0ff";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      const tint = Math.min(1, ((c.tier ?? 1) - 1) / 24);
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgb(${60 + tint * 55}, ${74 - tint * 20}, ${56 - tint * 15})`;
      ctx.fill();
      ctx.strokeStyle = `rgb(${184 + tint * 40}, ${146 + tint * 30}, ${58 + tint * 20})`;
      ctx.lineWidth = 2 + tint * 2;
      ctx.stroke();
    }

    const pct = c.hp / c.maxHp;
    ctx.fillStyle = diamond
      ? "#9dedff"
      : gold
        ? "#ffd24d"
        : special
          ? "#5dffc4"
          : "#ff4d4d";
    const barH = diamond ? 8 : gold ? 7 : special ? 6 : 4;
    const barTop = diamond ? c.y - c.r - 12 : c.y - c.r - 8;
    ctx.fillRect(c.x - c.r, barTop, c.r * 2 * pct, barH);
    ctx.strokeStyle = "#1a2230";
    ctx.lineWidth = 1;
    ctx.strokeRect(c.x - c.r, barTop, c.r * 2, barH);
  }

  for (const h of w.scrapHeaps) {
    const he = 22 + Math.min(10, h.amount / 25);
    if (!inWorldView(h.x, h.y, he, vb)) continue;
    ctx.fillStyle = "#c9e86c";
    ctx.beginPath();
    ctx.arc(h.x, h.y, 10 + Math.min(8, h.amount / 20), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a2230";
    ctx.font = "bold 14px JetBrains Mono, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(h.amount), h.x, h.y);
  }

  for (const wp of w.weaponPickups) {
    if (!inWorldView(wp.x, wp.y, WEAPON_PICKUP_R + 8, vb)) continue;
    const col = WEAPONS[wp.weapon].color;
    ctx.fillStyle = `${col}28`;
    ctx.beginPath();
    ctx.arc(wp.x, wp.y, WEAPON_PICKUP_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.stroke();
    const spin = weaponPickupSpin(now, wp.x * 0.01 + wp.y * 0.01);
    drawWeaponGroundIcon(ctx, wp.x, wp.y, WEAPON_PICKUP_R, wp.weapon, spin);
    ctx.fillStyle = col;
    ctx.font = "600 11px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(WEAPONS[wp.weapon].label, wp.x, wp.y + WEAPON_PICKUP_R + 4);
  }

  for (const p of w.players) {
    if (p.hp <= 0) continue;
    const sm = smoothPlayers.get(p.id);
    const px = sm?.x ?? p.x;
    const py = sm?.y ?? p.y;
    const pr = sm?.r ?? p.r;
    if (!inWorldView(px, py, pr + 36, vb)) continue;
    const pang = sm?.angle ?? p.angle;

    if (p.bounty && !p.npc) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 200);
      ctx.strokeStyle = `rgba(255,107,157,${0.35 + pulse * 0.35})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, py, pr + 10 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    const npc = !!p.npc;
    const body = playerBodyStyle(p);
    const tspec = TRAIL_DRAW[coerceTrailId(p.trail)];
    const pts = playerMoveTrail.get(p.id);
    const cs = cosmeticScale(pr);
    const tws = trailBodyWidthScale(pr);
    if (!npc && pts && tspec.maxPoints >= 1) {
      const flameBlend =
        p.id === w.me && milestoneModal.hidden ? sprintFlameSmoothed : 0;
      const fade = playerTrailFade.get(p.id) ?? 1;
      drawMoveTrail(ctx, pts, tspec, tws, flameBlend, fade);
    }
    drawPlayerDisc(ctx, px, py, pr, body);
    strokeTopDownGuns(ctx, px, py, pang, pr, p.weaponStacks);
    if (!npc) {
      drawGooglyEyes(
        ctx,
        px,
        py,
        pr,
        pang,
        playerDisplayVel.get(p.id),
        now,
      );
    }
    const namePx = Math.round(Math.max(11, 12 * cs));
    const nameY = py - pr - 6 - namePx * 0.3;
    if (!npc && leaderBoardTopId === p.id) {
      const crownY = nameY - namePx * 1.22 - 7 * Math.min(1.45, cs);
      drawLeaderCrown(ctx, px, crownY, cs * 0.88);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.font = `bold ${namePx}px Outfit, sans-serif`;
    ctx.lineWidth = Math.min(3.5, 1.1 + namePx / 20);
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.strokeText(p.name, px, nameY);
    ctx.fillStyle = "#e8ecf4";
    ctx.fillText(p.name, px, nameY);
    if (npc && p.maxHp > 0) {
      const bw = pr * 2.2;
      const pct = clamp01(p.hp / p.maxHp);
      ctx.fillStyle = "#2a1818";
      ctx.fillRect(px - bw / 2, py + pr + 5, bw, 5);
      ctx.fillStyle = "#ff7b52";
      ctx.fillRect(px - bw / 2, py + pr + 5, bw * pct, 5);
      ctx.strokeStyle = "#1a1212";
      ctx.lineWidth = 1;
      ctx.strokeRect(px - bw / 2, py + pr + 5, bw, 5);
    }
  }

  for (const b of w.projectiles) {
    const sm = smoothProj.get(b.id);
    const bx = sm?.x ?? b.x;
    const by = sm?.y ?? b.y;
    const ext = b.r * 2.8 + (b.crit ? 22 : 12);
    if (!inWorldView(bx, by, ext, vb)) continue;
    const trail = projTrail.get(b.id);
    if (trail && trail.length > 1) {
      const step = 1;
      for (let i = 0; i < trail.length - 1; i += step) {
        const a = trail[i]!;
        const c = trail[i + 1]!;
        const t = (i + 1) / trail.length;
        ctx.strokeStyle = b.crit
          ? `rgba(255,230,140,${t * 0.55})`
          : b.color;
        ctx.globalAlpha = b.crit ? 1 : 0.22 + t * 0.52;
        const br = Math.max(2.2, b.r);
        const tw =
          (b.crit ? 3.6 + t * 2.6 : 2.6 + t * 2) *
          Math.min(2.85, br / 3.9) *
          1.25;
        ctx.lineWidth = tw;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    if (b.crit) {
      ctx.fillStyle = "rgba(255,248,200,0.45)";
      ctx.beginPath();
      ctx.arc(bx, by, b.r + 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fill();
    if (b.crit) {
      ctx.strokeStyle = "#fff8c4";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  ctx.restore();

  if (me?.achievementToast && me.achievementToast.secondsLeft > 0.05) {
    const at = me.achievementToast;
    ctx.save();
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 8;
    ctx.font = "700 15px Outfit, sans-serif";
    ctx.fillStyle = "#7ae7ff";
    ctx.fillText("Achievement unlocked", cx, cy - 158);
    ctx.font = "800 22px Outfit, sans-serif";
    ctx.fillStyle = "#ffb347";
    ctx.fillText(at.title, cx, cy - 128);
    ctx.font = "600 13px Outfit, sans-serif";
    ctx.fillStyle = "#aeb6c8";
    const d =
      at.desc.length > 48 ? `${at.desc.slice(0, 46)}…` : at.desc;
    ctx.fillText(d, cx, cy - 102);
    ctx.restore();
  }

  if (me?.killFeedback && me.killFeedback.secondsLeft > 0.04) {
    const kf = me.killFeedback;
    ctx.save();
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 10;
    ctx.font = "800 24px Outfit, sans-serif";
    ctx.fillStyle = "#ffb347";
    ctx.fillText(`Dropped ${kf.victimName}`, cx, cy - 110);
    if (kf.streak >= 2) {
      ctx.font = "700 18px Outfit, sans-serif";
      ctx.fillStyle = kf.streak >= 4 ? "#ff6b9d" : "#c9e86c";
      const bonus =
        kf.streakBonusScrap > 0 ? `  +${kf.streakBonusScrap} scrap` : "";
      ctx.fillText(`Streak ×${kf.streak}${bonus}`, cx, cy - 80);
    }
    ctx.restore();
  }

  if (me) {
    const barW = Math.min(320, canvas.width * 0.42);
    const hpPct = me.maxHp > 0 ? me.hp / me.maxHp : 0;
    const barH = 14;
    const by = canvas.height - 44;
    ctx.fillStyle = "#c5cdd9";
    ctx.fillRect(cx - barW / 2, by, barW, barH);
    ctx.fillStyle = "#3dff9a";
    ctx.fillRect(cx - barW / 2, by, barW * hpPct, barH);
    ctx.strokeStyle = "#7a8aa0";
    ctx.strokeRect(cx - barW / 2, by, barW, barH);
  }

  if (!introActive && now - lastMinimapMs >= 120) {
    lastMinimapMs = now;
    drawMinimap(w, me, meSm);
  }
  updateHudThrottled(w, me, now);

  drawIntroOpenEffect(now, cx, cy);

  if (w && overlay.hidden && milestoneModal.hidden) {
    const { mx, my, aimAngle: cursorAng } = canvasMouseAim();
    drawScreenAimCursor(ctx, mx, my, cursorAng);
  }
}

function drawMinimap(
  w: WorldState,
  me: WorldState["players"][0] | undefined,
  meSm: { x: number; y: number } | undefined,
): void {
  const mw = minimap.width;
  const mh = minimap.height;
  mctx.fillStyle = "#1e2638";
  mctx.fillRect(0, 0, mw, mh);
  const sx = mw / w.arena.w;
  const sy = mh / w.arena.h;
  for (const p of w.players) {
    if (p.hp <= 0) continue;
    const sm = smoothPlayers.get(p.id);
    const px = sm?.x ?? p.x;
    const py = sm?.y ?? p.y;
    mctx.beginPath();
    mctx.arc(px * sx, py * sy, p.id === w.me ? 4 : 3, 0, Math.PI * 2);
    mctx.fillStyle = p.npc
      ? "#ff6b3d"
      : p.bounty
        ? "#ff6b9d"
        : playerBodyStyle(p).fill;
    mctx.fill();
  }
  const mx = meSm?.x ?? me?.x;
  const my = meSm?.y ?? me?.y;
  if (mx != null && my != null) {
    mctx.strokeStyle = "#ffb347";
    mctx.lineWidth = 1;
    mctx.strokeRect(mx * sx - 10, my * sy - 10, 20, 20);
  }
}

function updateHudThrottled(
  w: WorldState,
  me: WorldState["players"][0] | undefined,
  now: number,
): void {
  if (!me) return;

  const kf = me.killFeedback;
  const ach = (me.achievements ?? []).slice().sort().join(",");
  const atoast = me.achievementToast;
  const sig =
    `${me.skin ?? "default"}|${me.hp}|${me.maxHp}|${me.scrap}|${me.kills}|${me.weaponStacks.map((x) => `${x.weapon}:${x.stacks}`).join(",")}|${me.milestonesClaimed ?? 0}|${me.milestoneDamageStacks ?? 0}|${me.milestoneSpeedStacks ?? 0}|${me.killStreak ?? 0}|${kf?.victimName ?? ""}|${(kf?.secondsLeft ?? 0).toFixed(2)}|${ach}|${atoast?.id ?? ""}|${(atoast?.secondsLeft ?? 0).toFixed(2)}`;
  const boardSig = w.leaderboard.map((r) => `${r.id}:${r.scrap}`).join(";");

  if (now - lastHudAt < 90 && sig === lastHudSig && boardSig === lastBoardSig) {
    return;
  }
  lastHudAt = now;
  lastHudSig = sig;
  lastBoardSig = boardSig;

  const loadout =
    me.weaponStacks.length > 0
      ? me.weaponStacks
          .map(({ weapon: wid, stacks }) =>
            stacks > 1
              ? `${WEAPONS[wid].label} ×${stacks}`
              : WEAPONS[wid].label,
          )
          .join(" · ")
      : WEAPONS.pistol.label;
  const mil = me.milestonesClaimed ?? 0;
  const nextG = me.nextMilestoneGoal;
  const buffLines: string[] = [];
  if ((me.milestoneDamageStacks ?? 0) > 0) {
    buffLines.push(
      `<div style="color:#ff6ee8">Power ${me.milestoneDamageStacks}× (perm.)</div>`,
    );
  }
  if ((me.milestoneSpeedStacks ?? 0) > 0) {
    buffLines.push(
      `<div style="color:#ffd24d">Speed ${me.milestoneSpeedStacks}× (perm.)</div>`,
    );
  }
  if ((me.killStreak ?? 0) > 1) {
    buffLines.push(
      `<div style="color:#ff6b9d">Kill streak <strong>×${me.killStreak}</strong> — chain kills within ~8s for bonus scrap</div>`,
    );
  }
  hudStats.innerHTML = [
    `<div><strong>${me.name}</strong></div>`,
    `<div style="color:#9aa3b5">Skin: ${SKIN_LABEL[me.skin ?? "default"]} · trail: ${TRAIL_LABEL[coerceTrailId(me.trail)]}</div>`,
    `<div>Scrap (vitality) ${Math.ceil(me.hp)} / ${me.maxHp} — wealth & body size</div>`,
    `<div>Kills ${me.kills}</div>`,
    `<div>${loadout} · milestones <span style="color:#ffb347">${mil}</span>${nextG != null ? ` · next <span style="color:#c9e86c">${nextG}</span> sc` : ""}</div>`,
    `<div style="color:#8b93a8;margin-top:4px">WASD — move · mouse — aim · tap/hold game to fire · Space — brake · Shift — 2× move + 2× bullet speed; costs 1% current scrap/s</div>`,
    ...buffLines,
  ].join("");

  hudBoard.innerHTML =
    `<h3>Leaderboard</h3>` +
    w.leaderboard
      .map((row) => {
        const cls = row.id === w.me ? "lb-row me" : "lb-row";
        const b = row.bounty ? ` <span class="bounty-tag">HOT</span>` : "";
        return `<div class="${cls}"><span>#${row.rank} ${row.name}${b}</span><span>${row.scrap} sc</span></div>`;
      })
      .join("");

  const unlocked = new Set(me.achievements ?? []);
  const achLines = ACHIEVEMENT_ORDER.map((id) => {
    const ok = unlocked.has(id);
    const { title } = achievementInfo(id);
    return `<div class="ach-row${ok ? " ach-done" : ""}">${ok ? "✓" : "○"} ${title}</div>`;
  }).join("");
  hudAchievements.innerHTML = `<h3>Achievements</h3>${achLines}`;
}

function clearMinimapCanvas(): void {
  const mw = minimap.width;
  const mh = minimap.height;
  if (mw < 1 || mh < 1) return;
  mctx.fillStyle = "#1e2638";
  mctx.fillRect(0, 0, mw, mh);
}

playBtn.addEventListener("click", () => {
  const name = nameInput.value.trim() || "Scrapper";
  world = null;
  sprintZoomSmoothed = 1;
  sprintFlameSmoothed = 0;
  gameIntroEndMs = 0;
  pendingLoginIntro = true;
  overlay.hidden = true;
  hud.hidden = false;
  hudStats.innerHTML =
    '<div style="color:#9aa3b5">Connecting…</div><div style="color:#6b748a;font-size:12px;margin-top:6px">Entering arena</div>';
  hudBoard.innerHTML =
    '<h3>Leaderboard</h3><div style="color:#7a8498;font-size:12px">Syncing…</div>';
  hudAchievements.innerHTML = "<h3>Achievements</h3>";
  lastHudSig = "";
  lastBoardSig = "";
  clearMinimapCanvas();
  milestoneContentKey = "";
  spaceBrakeHeld = false;
  pointerShootHeld = false;
  keys.w = keys.a = keys.s = keys.d = false;
  smoothPlayers.clear();
  smoothProj.clear();
  projTrail.clear();
  playerMoveTrail.clear();
  playerTrailFade.clear();
  playerDisplayVel.clear();
  lastMeHp = 280;
  tryEnterGameFullscreen();
  queueMicrotask(() => resizeGameCanvas());
  connect(name, selectedSkin, selectedTrail);
});

initSkinPicker();
initTrailPicker();
requestAnimationFrame(draw);
