import {
  WEAPONS,
  WEAPON_SILHOUETTE,
  type WeaponId,
  type WeaponSilhouetteKind,
} from "@scrapzone/shared";

function tip(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.arc(x, y, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

/** Slow spin + bob for ground pickups. */
export function weaponPickupSpin(nowMs: number, seed: number): number {
  return (nowMs * 0.00055 + seed * 0.001) % (Math.PI * 2);
}

/** Top-down schematic on the floor — shape hints at the gun’s identity. */
export function drawWeaponGroundIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  R: number,
  weaponId: WeaponId,
  spin: number,
): void {
  const col = WEAPONS[weaponId].color;
  const k = WEAPON_SILHOUETTE[weaponId];
  const s = R / 22;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = col;
  ctx.fillStyle = col;

  const barrel = (len: number, thick: number) => {
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, 0);
    ctx.lineTo(s * len, 0);
    ctx.stroke();
    tip(ctx, s * len, 0, s);
  };

  switch (k) {
    case "needle":
      ctx.lineWidth = Math.max(0.8, s * 0.14);
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, 0);
      ctx.lineTo(s * 2.1, 0);
      ctx.stroke();
      tip(ctx, s * 2.05, 0, s * 0.65);
      break;
    case "pistol":
      barrel(1.15, Math.max(1.2, s * 0.38));
      ctx.fillRect(-s * 0.55, -s * 0.35, s * 0.35, s * 0.7);
      break;
    case "revolver":
      barrel(1.05, Math.max(1.3, s * 0.42));
      ctx.lineWidth = Math.max(1, s * 0.35);
      ctx.beginPath();
      ctx.arc(-s * 0.15, 0, s * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "magnum":
      barrel(1.25, Math.max(1.8, s * 0.55));
      ctx.fillRect(-s * 0.6, -s * 0.42, s * 0.4, s * 0.84);
      break;
    case "smg":
      barrel(0.95, Math.max(1.1, s * 0.36));
      ctx.fillRect(-s * 0.2, s * 0.15, s * 0.55, s * 0.38);
      break;
    case "shotgun":
      ctx.lineWidth = Math.max(1.4, s * 0.48);
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(s * 0.85, -s * 0.55);
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(s * 0.85, s * 0.55);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.2, s * 0.4);
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(s * 0.45, 0);
      ctx.stroke();
      break;
    case "flak":
      barrel(0.75, Math.max(1.2, s * 0.4));
      for (let a = 0; a < 4; a++) {
        const ang = (a * Math.PI) / 2;
        ctx.lineWidth = Math.max(0.9, s * 0.22);
        ctx.beginPath();
        ctx.moveTo(s * 0.55, 0);
        ctx.lineTo(s * 0.55 + Math.cos(ang) * s * 0.5, Math.sin(ang) * s * 0.5);
        ctx.stroke();
      }
      break;
    case "storm":
      barrel(0.7, Math.max(1.1, s * 0.36));
      ctx.lineWidth = Math.max(0.9, s * 0.24);
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 0.5, 0);
        ctx.lineTo(s * 1.0, i * s * 0.35);
        ctx.stroke();
      }
      break;
    case "vortex":
      ctx.lineWidth = Math.max(1, s * 0.3);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.55, -0.3, Math.PI * 1.2);
      ctx.stroke();
      barrel(0.85, Math.max(1.1, s * 0.34));
      break;
    case "lmg":
      barrel(1.45, Math.max(1.35, s * 0.44));
      ctx.fillRect(-s * 0.15, s * 0.2, s * 0.5, s * 0.55);
      break;
    case "carbine":
      barrel(1.35, Math.max(1.2, s * 0.38));
      break;
    case "burst":
      barrel(0.65, Math.max(1, s * 0.32));
      ctx.lineWidth = Math.max(0.85, s * 0.2);
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 0.55, 0);
        ctx.lineTo(s * 1.05, i * s * 0.2);
        ctx.stroke();
      }
      break;
    case "dmr":
      barrel(1.65, Math.max(1, s * 0.3));
      break;
    case "marksman":
      barrel(1.5, Math.max(1.15, s * 0.34));
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.5);
      ctx.lineTo(-s * 0.2, -s * 0.75);
      ctx.stroke();
      break;
    case "sniper":
      barrel(2.0, Math.max(0.95, s * 0.26));
      ctx.fillRect(-s * 0.25, -s * 0.28, s * 0.5, s * 0.2);
      break;
    case "rail":
      barrel(1.85, Math.max(1.1, s * 0.32));
      ctx.shadowColor = col;
      ctx.shadowBlur = s * 1.2;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, 0);
      ctx.lineTo(s * 1.9, 0);
      ctx.lineWidth = Math.max(1.4, s * 0.4);
      ctx.stroke();
      ctx.shadowBlur = 0;
      tip(ctx, s * 1.85, 0, s);
      break;
    case "inferno":
      ctx.lineWidth = Math.max(1.1, s * 0.34);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const j = i - 1.5;
        ctx.moveTo(-s * 0.3, j * s * 0.12);
        ctx.quadraticCurveTo(s * 0.6, j * s * 0.45, s * 1.1, j * s * 0.08);
      }
      ctx.stroke();
      tip(ctx, s * 1.05, 0, s);
      break;
    case "tempest":
      barrel(0.9, Math.max(1, s * 0.32));
      ctx.lineWidth = Math.max(0.85, s * 0.22);
      for (let i = 0; i < 3; i++) {
        const ay = (i - 1) * 0.28;
        ctx.beginPath();
        ctx.arc(s * 0.35, ay * s, s * 0.35, -0.4, 0.9);
        ctx.stroke();
      }
      break;
    case "comet":
      ctx.lineWidth = Math.max(1, s * 0.3);
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, 0);
      ctx.lineTo(s * 1.8, 0);
      ctx.lineTo(s * 1.25, -s * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    case "ion":
      barrel(1.2, Math.max(1, s * 0.3));
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(s * 0.35, 0, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    case "pulsar":
      barrel(1.1, Math.max(1, s * 0.3));
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = Math.max(0.7, s * 0.18);
        ctx.globalAlpha = 0.35 + i * 0.2;
        ctx.beginPath();
        ctx.arc(-s * 0.1, 0, s * (0.35 + i * 0.22), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    case "typhoon":
      ctx.lineWidth = Math.max(1, s * 0.28);
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, -s * 0.18);
      ctx.lineTo(s * 1.5, -s * 0.18);
      ctx.moveTo(-s * 0.35, s * 0.18);
      ctx.lineTo(s * 1.5, s * 0.18);
      ctx.stroke();
      tip(ctx, s * 1.48, -s * 0.18, s * 0.55);
      tip(ctx, s * 1.48, s * 0.18, s * 0.55);
      break;
    case "nova":
      ctx.lineWidth = Math.max(1.1, s * 0.34);
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, 0);
      ctx.lineTo(s * 0.55, 0);
      ctx.stroke();
      for (const sy of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 0.45, 0);
        ctx.lineTo(s * 1.1, sy * s * 0.42);
        ctx.stroke();
        tip(ctx, s * 1.05, sy * s * 0.4, s * 0.5);
      }
      break;
    case "zenith":
      barrel(1.4, Math.max(1.15, s * 0.36));
      ctx.lineWidth = Math.max(0.9, s * 0.24);
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.65);
      ctx.lineTo(-s * 0.35, -s * 0.95);
      ctx.lineTo(-s * 0.2, -s * 0.65);
      ctx.stroke();
      break;
    case "glacier":
      barrel(1.25, Math.max(1.1, s * 0.34));
      ctx.lineWidth = Math.max(1, s * 0.28);
      ctx.beginPath();
      ctx.moveTo(s * 0.2, -s * 0.55);
      ctx.lineTo(s * 0.55, -s * 0.2);
      ctx.lineTo(s * 0.35, s * 0.45);
      ctx.lineTo(s * 0.05, s * 0.15);
      ctx.closePath();
      ctx.stroke();
      break;
    case "singularity": {
      ctx.lineWidth = Math.max(1.2, s * 0.36);
      ctx.beginPath();
      ctx.arc(s * 0.15, 0, s * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      barrel(1.35, Math.max(1, s * 0.28));
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(s * 0.15, 0, s * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    default:
      barrel(1.1, Math.max(1.2, s * 0.38));
  }

  ctx.restore();
}

function silhouetteGunLength(kind: WeaponSilhouetteKind, pr: number): number {
  switch (kind) {
    case "needle":
    case "sniper":
      return pr + 26;
    case "rail":
      return pr + 24;
    case "dmr":
    case "marksman":
      return pr + 20;
    case "lmg":
      return pr + 19;
    case "shotgun":
    case "flak":
    case "storm":
    case "nova":
    case "typhoon":
      return pr + 13;
    case "pistol":
    case "revolver":
    case "smg":
    case "burst":
    case "inferno":
    case "tempest":
      return pr + 12;
    default:
      return pr + 15;
  }
}

function drawMuzzleFlourish(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  ang: number,
  tipDist: number,
  kind: WeaponSilhouetteKind,
  col: string,
  pr: number,
) {
  const tx = px + Math.cos(ang) * tipDist;
  const ty = py + Math.sin(ang) * tipDist;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineCap = "round";
  const s = pr * 0.35;

  if (kind === "shotgun" || kind === "flak") {
    ctx.lineWidth = Math.max(1.5, pr * 0.12);
    for (const da of [-0.35, 0, 0.35]) {
      const a = ang + da;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(a) * s * 1.2, ty + Math.sin(a) * s * 1.2);
      ctx.stroke();
    }
  } else if (kind === "singularity") {
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(tx, ty, pr * 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (kind === "inferno") {
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(tx, ty, pr * 0.22, -0.5, 0.8);
    ctx.stroke();
  } else if (kind === "glacier") {
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = ang + (i - 1) * 0.4;
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(a) * s, ty + Math.sin(a) * s);
    }
    ctx.stroke();
  } else if (kind === "nova") {
    ctx.lineWidth = 1.2;
    for (const da of [-0.5, 0.5]) {
      const a = ang + da;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(a) * s * 0.9, ty + Math.sin(a) * s * 0.9);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function lineShadowed(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  lw: number,
  col: string,
): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.16)";
  ctx.lineWidth = lw + 2.6;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function fillShade(ctx: CanvasRenderingContext2D, col: string, a = 0.22): void {
  const al = Math.round(a * 255)
    .toString(16)
    .padStart(2, "0");
  ctx.fillStyle = col.startsWith("#") && col.length === 7 ? `${col}${al}` : col;
}

/** Rich top-down gun art in local coords (+x = barrel). */
function drawMountedSilhouette(
  ctx: CanvasRenderingContext2D,
  kind: WeaponSilhouetteKind,
  col: string,
  B: number,
  lw: number,
  pr: number,
  sc: number,
): void {
  const t = Math.min(1.4, 0.85 + sc * 0.06);
  const L = B * t;

  switch (kind) {
    case "pistol": {
      fillShade(ctx, col, 0.2);
      ctx.fillRect(-5, -4.2, 11, 8.4);
      ctx.strokeStyle = "rgba(0,0,0,0.2)";
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-5, -4.2, 11, 8.4);
      lineShadowed(ctx, 2, 0, L, 0, lw, col);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(L, 0, lw * 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "revolver": {
      lineShadowed(ctx, 1, 0, L * 0.94, 0, lw * 1.05, col);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.85;
      ctx.beginPath();
      ctx.arc(-2, 0, pr * 0.14 + 3.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `${col}44`;
      ctx.fill();
      break;
    }
    case "magnum": {
      fillShade(ctx, col, 0.25);
      ctx.fillRect(-6, -5, 13, 10);
      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.strokeRect(-6, -5, 13, 10);
      lineShadowed(ctx, 3, 0, L * 1.02, 0, lw * 1.2, col);
      break;
    }
    case "smg": {
      fillShade(ctx, col, 0.18);
      ctx.fillRect(-3, 2.5, L * 0.38, 4.5);
      lineShadowed(ctx, 0, 0, L * 0.98, 0, lw * 0.95, col);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.5;
      ctx.beginPath();
      ctx.moveTo(L * 0.35, -2.2);
      ctx.lineTo(L * 0.55, -4.5);
      ctx.lineTo(L * 0.72, -2);
      ctx.stroke();
      break;
    }
    case "burst": {
      lineShadowed(ctx, 0, 0, L * 0.72, 0, lw * 0.9, col);
      for (let k = -1; k <= 1; k++) {
        lineShadowed(
          ctx,
          L * 0.55,
          0,
          L * 0.92,
          k * 1.8,
          lw * 0.42,
          col,
        );
      }
      break;
    }
    case "shotgun": {
      const fork = L * 0.42;
      lineShadowed(ctx, -2, 0, fork, 0, lw * 1.05, col);
      lineShadowed(ctx, fork, 0, L, -L * 0.16, lw * 0.75, col);
      lineShadowed(ctx, fork, 0, L, L * 0.16, lw * 0.75, col);
      fillShade(ctx, col, 0.15);
      ctx.fillRect(-5, -3.5, 8, 7);
      break;
    }
    case "flak": {
      lineShadowed(ctx, 0, 0, L * 0.78, 0, lw, col);
      for (let a = 0; a < 4; a++) {
        const ang = (a * Math.PI) / 2;
        lineShadowed(
          ctx,
          L * 0.55,
          0,
          L * 0.55 + Math.cos(ang) * L * 0.22,
          Math.sin(ang) * L * 0.22,
          lw * 0.55,
          col,
        );
      }
      break;
    }
    case "storm": {
      lineShadowed(ctx, 0, 0, L * 0.82, 0, lw * 0.95, col);
      lineShadowed(ctx, L * 0.35, -1.5, L * 0.92, -3.2, lw * 0.5, col);
      lineShadowed(ctx, L * 0.35, 1.5, L * 0.92, 3.2, lw * 0.5, col);
      break;
    }
    case "typhoon": {
      lineShadowed(ctx, -1, -1.8, L * 0.92, -1.8, lw * 0.85, col);
      lineShadowed(ctx, -1, 1.8, L * 0.92, 1.8, lw * 0.85, col);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(L * 0.96, -1.8, lw * 0.28, 0, Math.PI * 2);
      ctx.arc(L * 0.96, 1.8, lw * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "nova": {
      lineShadowed(ctx, -2, 0, L * 0.48, 0, lw, col);
      lineShadowed(ctx, L * 0.45, 0, L * 0.88, -L * 0.14, lw * 0.62, col);
      lineShadowed(ctx, L * 0.45, 0, L * 0.88, L * 0.14, lw * 0.62, col);
      break;
    }
    case "vortex": {
      ctx.strokeStyle = "rgba(0,0,0,0.14)";
      ctx.lineWidth = lw + 2;
      ctx.beginPath();
      ctx.arc(L * 0.22, 0, L * 0.14, 0.2, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.75;
      ctx.stroke();
      lineShadowed(ctx, 0, 0, L * 0.92, 0, lw * 0.9, col);
      break;
    }
    case "lmg": {
      fillShade(ctx, col, 0.2);
      ctx.fillRect(-2, 3, L * 0.42, 5.5);
      lineShadowed(ctx, -1, 0, L * 1.05, 0, lw * 1.08, col);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.45;
      ctx.beginPath();
      ctx.moveTo(L * 0.2, -2.5);
      ctx.lineTo(L * 0.45, -4);
      ctx.lineTo(L * 0.65, -2);
      ctx.stroke();
      break;
    }
    case "carbine":
    case "dmr":
    case "marksman": {
      fillShade(ctx, col, 0.12);
      ctx.fillRect(-3, -2.2, L * 0.22, 4.4);
      lineShadowed(ctx, 0, 0, L, 0, kind === "dmr" ? lw * 0.78 : lw * 0.92, col);
      if (kind === "marksman" || kind === "dmr") {
        lineShadowed(ctx, -4, -4.5, -1, -6.5, lw * 0.4, col);
      }
      break;
    }
    case "needle":
    case "sniper": {
      const thin = kind === "needle" ? lw * 0.52 : lw * 0.62;
      lineShadowed(ctx, 0, 0, L * (kind === "needle" ? 1.08 : 1), 0, thin, col);
      ctx.strokeStyle = col;
      ctx.lineWidth = thin * 0.55;
      ctx.beginPath();
      ctx.rect(L * 0.28, -2.8, L * 0.14, 5.6);
      ctx.stroke();
      ctx.fillStyle = `${col}55`;
      ctx.fill();
      break;
    }
    case "rail": {
      ctx.shadowColor = col;
      ctx.shadowBlur = pr * 0.45 + 6;
      lineShadowed(ctx, -1, 0, L * 1.08, 0, lw * 0.88, col);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.lineWidth = lw + 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(L * 1.05, 0);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.55;
      ctx.stroke();
      break;
    }
    case "inferno": {
      ctx.strokeStyle = "rgba(0,0,0,0.14)";
      ctx.lineWidth = lw + 2;
      ctx.beginPath();
      for (let j = -1.5; j <= 1.5; j++) {
        ctx.moveTo(-2, j * 1.1);
        ctx.quadraticCurveTo(L * 0.45, j * 3.5, L * 0.92, j * 0.9);
      }
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.82;
      ctx.beginPath();
      for (let j = -1.5; j <= 1.5; j++) {
        ctx.moveTo(-2, j * 1.1);
        ctx.quadraticCurveTo(L * 0.45, j * 3.5, L * 0.92, j * 0.9);
      }
      ctx.stroke();
      break;
    }
    case "tempest": {
      lineShadowed(ctx, 0, 0, L * 0.9, 0, lw * 0.88, col);
      for (let i = 0; i < 3; i++) {
        const oy = (i - 1) * 2.4;
        ctx.strokeStyle = "rgba(0,0,0,0.12)";
        ctx.lineWidth = lw * 0.55 + 1.5;
        ctx.beginPath();
        ctx.arc(L * 0.32, oy, L * 0.12, -0.5, 1.2);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = lw * 0.5;
        ctx.stroke();
      }
      break;
    }
    case "comet": {
      fillShade(ctx, col, 0.28);
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(L, 0);
      ctx.lineTo(L * 0.72, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.75;
      ctx.stroke();
      break;
    }
    case "ion": {
      lineShadowed(ctx, 0, 0, L * 0.95, 0, lw * 0.88, col);
      ctx.fillStyle = `${col}77`;
      ctx.beginPath();
      ctx.arc(L * 0.32, 0, L * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "pulsar": {
      lineShadowed(ctx, 0, 0, L * 0.88, 0, lw * 0.85, col);
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.25 + i * 0.22;
        ctx.lineWidth = lw * 0.35;
        ctx.beginPath();
        ctx.arc(-1, 0, 4 + i * 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "zenith": {
      lineShadowed(ctx, 0, 0, L * 0.96, 0, lw * 0.92, col);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.45;
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(-2, -7.5);
      ctx.lineTo(1, -5);
      ctx.stroke();
      break;
    }
    case "glacier": {
      lineShadowed(ctx, 0, 0, L * 0.94, 0, lw * 0.9, col);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * 0.5;
      ctx.beginPath();
      ctx.moveTo(L * 0.18, -4);
      ctx.lineTo(L * 0.48, -1.2);
      ctx.lineTo(L * 0.32, 3.8);
      ctx.lineTo(L * 0.05, 1);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "singularity": {
      ctx.strokeStyle = "rgba(0,0,0,0.14)";
      ctx.lineWidth = lw + 2;
      ctx.beginPath();
      ctx.arc(L * 0.12, 0, L * 0.11, 0, Math.PI * 2);
      ctx.stroke();
      lineShadowed(ctx, 2, 0, L, 0, lw * 0.82, col);
      ctx.strokeStyle = `${col}99`;
      ctx.lineWidth = lw * 0.35;
      ctx.beginPath();
      ctx.arc(L * 0.12, 0, L * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    default:
      lineShadowed(ctx, 0, 0, L, 0, lw, col);
  }
}

export function strokeTopDownGuns(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pang: number,
  pr: number,
  stacks: { weapon: WeaponId; stacks: number }[],
): void {
  const entries =
    stacks.length > 0 ? stacks : [{ weapon: "pistol" as WeaponId, stacks: 1 }];
  const n = entries.length;
  const spread = 0.11;
  for (let i = 0; i < n; i++) {
    const { weapon: wid, stacks: sc } = entries[i]!;
    const kind = WEAPON_SILHOUETTE[wid];
    const col = WEAPONS[wid].color;
    const off = (i - (n - 1) / 2) * spread;
    const ang = pang + off;
    const baseLen = silhouetteGunLength(kind, pr);
    const gunLen = baseLen + Math.min(12, (sc - 1) * 2.2);
    const lw = Math.min(8.5, 2.85 + sc * 0.52);
    /** Anchor on the hull rim so barrels sit on the character’s circumference. */
    const rim = 0.96;
    const sx = px + Math.cos(ang) * pr * rim;
    const sy = py + Math.sin(ang) * pr * rim;
    const barrel = Math.max(10, gunLen - pr * rim);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    drawMountedSilhouette(ctx, kind, col, barrel, lw, pr, sc);
    ctx.restore();
    drawMuzzleFlourish(ctx, px, py, ang, gunLen, kind, col, pr);
  }
}
