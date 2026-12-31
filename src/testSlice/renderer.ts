// 10-Shot Pure Flat 2D HTML5 Canvas Renderer — True Movie Continuity Edition!
// - ZERO black edges: mathematically clamped camera transform ALWAYS covers 1280x720.
// - Unified parking-lot world: Shots 1, 2, 4, and 8a keep Ms. Cole, Tori, and the blue sedan
//   in EXACT real world positions; Shot 2 & 4 physically zoom the camera into Ms. Cole's spot!
// - Full-body believable teen background students WITH LEGS walking naturally on the sidewalk
//   (never legless stubs standing beside the main characters!).
// - Shot 3 features real art-room acting around a painted wooden easel (zero childish heart clipart).
// - Shot 9 keeps the fixed edge-anchored Tori shoulder, ruffled yellow sleeve & reaching hand.

import { drawBgStudent } from './backgroundStudents';
import { drawClaudePuppet } from './claudePuppets';
import {
  drawArtEasel,
  drawColeSedan,
  drawStudentArtTable,
  getSliceAssets,
} from './environments2d';
import { getCaptionAt, getSfxTime, getShotAt, SLICE_DURATION, SLICE_H, SLICE_W } from './timeline';

const INK = '#1B0F19';
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeOutBack = (x: number) => {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function springPop(elapsed: number, dur = 0.18): number {
  if (elapsed <= 0) return 0;
  if (elapsed >= dur) return 1;
  const p = elapsed / dur;
  return p < 0.7 ? easeOutCubic(p / 0.7) * 1.12 : 1.12 - 0.12 * ((p - 0.7) / 0.3);
}

function getShake(t: number, triggerTime: number, amp = 7, dur = 0.18): { x: number; y: number } {
  const dt = t - triggerTime;
  if (dt < 0 || dt > dur) return { x: 0, y: 0 };
  const decay = 1 - dt / dur;
  return {
    x: Math.sin(dt * 185) * amp * decay,
    y: Math.cos(dt * 220) * amp * 0.7 * decay,
  };
}

function blinkAt(t: number, period: number, phase: number): number {
  const m = (t + phase) % period;
  const edge = period - 0.15;
  if (m < edge) return 0;
  return Math.sin(((m - edge) / 0.15) * Math.PI);
}

// Guaranteed edge-safe camera transform — NEVER exposes black bars!
function applySafeCamera(
  ctx: CanvasRenderingContext2D,
  focusX: number,
  focusY: number,
  zoom: number,
  shakeX = 0,
  shakeY = 0
) {
  const margin = Math.max(Math.abs(shakeX), Math.abs(shakeY));
  const minZoom = 1 + (margin * 2 + 4) / SLICE_W;
  const z = Math.max(minZoom, zoom);
  let tx = SLICE_W * 0.5 - focusX * z + shakeX;
  let ty = SLICE_H * 0.5 - focusY * z + shakeY;
  tx = Math.min(0, Math.max(SLICE_W - SLICE_W * z, tx));
  ty = Math.min(0, Math.max(SLICE_H - SLICE_H * z, ty));
  ctx.translate(tx, ty);
  ctx.scale(z, z);
}

function drawVignette(ctx: CanvasRenderingContext2D, alpha: number, color = '#120C1E') {
  const g = ctx.createRadialGradient(
    SLICE_W * 0.5,
    SLICE_H * 0.48,
    SLICE_W * 0.28,
    SLICE_W * 0.5,
    SLICE_H * 0.5,
    SLICE_W * 0.72
  );
  g.addColorStop(0, 'rgba(18,12,30,0)');
  g.addColorStop(1, color);
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SLICE_W, SLICE_H);
  ctx.restore();
}

function drawHudPill(ctx: CanvasRenderingContext2D, text: string, accent = '#FFE45E') {
  ctx.save();
  ctx.font = '900 18px "Nunito", "Plus Jakarta Sans", sans-serif';
  const tw = ctx.measureText(text).width;
  const pw = tw + 40;
  const ph = 42;
  const px = 28;
  const py = 22;

  ctx.fillStyle = 'rgba(22, 16, 28, 0.88)';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(px + 6, py + 7, 8, ph - 14, 4);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, px + 22, py + ph / 2 + 1);
  ctx.restore();
}

// Lightweight floating sunlight dust motes for living movie depth (zero blur/perf cost!)
function drawSunMotes(ctx: CanvasRenderingContext2D, t: number, count: number, color = '#FFF8D6', alpha = 0.42) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const seed = i * 197.3;
    const x = ((seed * 1.7 + t * (12 + (i % 5) * 4)) % (SLICE_W + 40)) - 20;
    const y = ((seed * 0.9 - t * (9 + (i % 4) * 3)) % (SLICE_H + 40) + SLICE_H + 40) % (SLICE_H + 40) - 20;
    const r = 2.2 + (i % 4) * 1.1;
    ctx.globalAlpha = alpha * (0.45 + 0.55 * Math.sin(t * 2.4 + i));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Draw the real sidewalk + sedan + Tori actors in shared world coordinates
function drawParkingLotWorldBase(
  ctx: CanvasRenderingContext2D,
  bg: HTMLCanvasElement,
  t: number,
  options: {
    showWalkers?: boolean;
    doorOpen?: number;
    toriX?: number;
    toriWalk?: boolean;
    toriWalkCycle?: number;
    toriExpr?: 'sweet' | 'shock' | 'worried';
    toriPose?: 'idle' | 'hand-on-chest' | 'walk';
    showMomo?: boolean;
    coleFacing?: 'side-left' | 'front';
    coleExpr?: 'sweet' | 'smirk';
    colePose?: 'idle' | 'hand-on-chest';
    coleHeadTilt?: number;
    coleBlink?: number;
    coleLookX?: number;
    coleOnlyColor?: boolean;
  }
) {
  const {
    showWalkers = true,
    doorOpen = 0.22,
    toriX = 720,
    toriWalk = false,
    toriWalkCycle = 0,
    toriExpr = 'sweet',
    toriPose = 'idle',
    showMomo = false,
    coleFacing = 'side-left',
    coleExpr = 'sweet',
    colePose = 'idle',
    coleHeadTilt = 0,
    coleBlink = 0,
    coleLookX = 6,
    coleOnlyColor = false,
  } = options;

  const assets = getSliceAssets();

  // Draw backdrop (instant pre-baked B&W during Shot 1 spotlight — zero per-frame filter/blend lag!)
  ctx.drawImage(coleOnlyColor ? assets.shot1WorldDesat : bg, 0, 0, SLICE_W, SLICE_H);

  // Full-body students WITH LEGS & BACKPACKS walking naturally on the FAR sidewalk behind the car!
  if (showWalkers) {
    drawBgStudent(ctx, 'maya', 150 + t * 28, 494, {
      expr: 'neutral',
      walkPhase: t * 5.2,
      facing: 1,
      scale: 0.48,
      prop: 'backpack',
      lookX: 0.5,
    });
    drawBgStudent(ctx, 'leo', 488 - t * 24, 496, {
      expr: 'smile',
      walkPhase: t * 4.8 + 1.4,
      facing: -1,
      scale: 0.49,
      prop: 'backpack',
      lookX: 0.4,
    });
    drawBgStudent(ctx, 'zoe', 1170 - t * 20, 494, {
      expr: 'neutral',
      walkPhase: t * 4.6 + 0.8,
      facing: -1,
      scale: 0.46,
      prop: 'sketchbook',
      lookX: 0.3,
    });
  }

  // Ms. Cole's big glossy blue sedan right in the center-right staff spot!
  if (coleOnlyColor) {
    ctx.drawImage(assets.shot1SedanDesat, 0, 0, SLICE_W, SLICE_H);
  } else {
    drawColeSedan(ctx, 858, 556, 1.56, doorOpen, false);
  }

  // Tori standing RIGHT next to the car & Ms. Cole (facing her, grounded at y = 700!)
  drawClaudePuppet(ctx, 'tori', toriX, 700, {
    facing: 'side-right',
    expr: toriExpr,
    pose: toriWalk ? 'walk' : toriPose,
    walkCycle: toriWalkCycle,
    gait: toriWalk ? 0.92 : 0,
    blink: blinkAt(t, 3.2, 0.7),
    lookX: 7,
    scale: 0.35,
    time: t,
    shadow: true,
  });

  if (showMomo) {
    drawClaudePuppet(ctx, 'momo', 268, 706, {
      facing: 'front',
      expr: 'worried',
      pose: 'hand-on-chest',
      blink: blinkAt(t, 2.8, 0.2),
      lookX: 11,
      scale: 0.36,
      time: t,
      shadow: true,
    });
  }

  if (coleOnlyColor) {
    // Ultra-fast GPU veil muting background walkers & Tori so ONLY Ms. Cole pops vibrant full color!
    ctx.save();
    ctx.fillStyle = 'rgba(42, 46, 58, 0.46)';
    ctx.fillRect(-120, -120, SLICE_W + 240, SLICE_H + 240);
    ctx.restore();
  }

  // Ms. Cole standing RIGHT beside her open blue car door! (100% vibrant color & sharp!)
  // Grounded at footY = 700, scale = 0.38 => adult height ~477px beside her car!
  drawClaudePuppet(ctx, 'msCole', 958, 700, {
    facing: coleFacing,
    expr: coleExpr,
    pose: colePose,
    headTiltDeg: coleHeadTilt,
    blink: coleBlink,
    lookX: coleLookX,
    scale: 0.38,
    time: t,
    shadow: true,
  });
}

// Cute Cartoon Bird in Glasses Avatar ("Birdie")
function drawBirdieAvatar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = r / 54;
  ctx.scale(s, s);

  ctx.fillStyle = '#D2F5EE';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 51, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#5BA4C4';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 28, 34, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FBF6EB';
  ctx.beginPath();
  ctx.ellipse(0, 34, 22, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4B90B0';
  ctx.beginPath();
  ctx.moveTo(-6, -26);
  ctx.lineTo(0, -40);
  ctx.lineTo(8, -26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#68B4D4';
  ctx.beginPath();
  ctx.arc(0, -4, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F4A246';
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const ex of [-11, 11]) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex, -7, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 1, -8.5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(ex, -6, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-1, -6);
  ctx.lineTo(1, -6);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

// Clean Tilted Cream Nameplate Card
function drawTiltedNameplate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  title: string,
  subtitle: string,
  scale: number,
  tiltDeg = 3,
  leaderTo?: { x: number; y: number },
  strikeProgress = 0
) {
  if (scale <= 0.01) return;

  if (leaderTo && scale > 0.25) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 128, y + 10);
    ctx.quadraticCurveTo(x + 190, y + 26, leaderTo.x, leaderTo.y);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(leaderTo.x, leaderTo.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((tiltDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  const bw = 286;
  const bh = 96;
  const bx = -bw / 2;
  const by = -bh / 2;

  ctx.fillStyle = 'rgba(20, 14, 24, 0.28)';
  ctx.beginPath();
  ctx.roundRect(bx + 5, by + 6, bw, bh, 12);
  ctx.fill();

  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 32px "Bricolage Grotesque", "Nunito", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, by + 33);

  ctx.fillStyle = '#FFE88A';
  ctx.beginPath();
  ctx.roundRect(bx + 22, by + 54, bw - 44, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#2B1B23';
  ctx.font = '700 italic 18px "Nunito", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 0, by + 68);

  if (strikeProgress > 0) {
    const p = clamp01(strikeProgress);
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 18, by + 33);
    ctx.lineTo(bx + 18 + (bw - 36) * p, by + 33);
    ctx.stroke();
  }

  ctx.restore();
}

function drawColeIdPortrait(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = '#D7ECFA';
  ctx.fill();
  ctx.clip();

  const scale = (h - 20) / 530;
  const feetY = y + 10 + 1255 * scale;
  drawClaudePuppet(ctx, 'msCole', x + w * 0.5, feetY, {
    facing: 'front',
    expr: 'smirk',
    pose: 'idle',
    blink: 0,
    lookX: 2,
    breathe: false,
    scale,
    shadow: false,
  });
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.stroke();
  ctx.restore();
}

// ── SHOT 1 (0.00-2.90s): REAL MOVIE ESTABLISHING 2-SHOT AT THE CAR! ───────────
// Full-body students walking on the far sidewalk; Tori & Ms. Cole standing RIGHT
// beside the big blue sedan talking to each other; crisp B&W color-pop at 0.42s!
function renderShot1(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const assets = getSliceAssets();
  const spotAt = getSfxTime('s1-spot', 0.42);
  const spotOn = t >= spotAt;
  const p = easeOutCubic(local / 2.9);

  // Camera glides smoothly from full car+sidewalk establishing into tighter 2-shot toward Ms. Cole!
  const zoom = 1.04 + p * 0.28;
  const focusX = 720 + p * 125;
  const focusY = 470 - p * 35;

  ctx.save();
  applySafeCamera(ctx, focusX, focusY, zoom);
  drawParkingLotWorldBase(ctx, assets.lotA0, t, {
    showWalkers: true,
    doorOpen: 0.22,
    toriX: 720,
    toriExpr: 'sweet',
    toriPose: 'hand-on-chest',
    coleFacing: 'side-left',
    coleExpr: spotOn ? 'smirk' : 'sweet',
    colePose: 'idle', // Calm natural stance — NOT waving at the camera!
    coleHeadTilt: spotOn ? -3 : Math.sin(t * 2.2) * 1.4,
    coleBlink: blinkAt(t, 3.3, 1.5),
    coleLookX: 8,
    coleOnlyColor: spotOn,
  });
  ctx.restore();

  drawSunMotes(ctx, t, 14, '#FFF9DE', 0.32);
  drawHudPill(ctx, 'OAKRIDGE HIGH · AFTERNOON', '#FFE45E');
  drawVignette(ctx, spotOn ? 0.16 : 0.08);
}

// ── SHOT 2 (2.90-4.82s): TRUE MOVIE ZOOM-IN ON MS. COLE'S EXACT SPOT! ─────────
// Same car behind her, same Tori right next to her, NO teleporting, NO waving!
function renderShot2(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const assets = getSliceAssets();
  const p = easeOutCubic(local / 1.92);

  // Physical camera push-in onto Ms. Cole standing RIGHT beside her blue sedan & Tori!
  const zoom = 1.92 + p * 0.16;
  const focusX = 878;
  const focusY = 398 - p * 8;

  ctx.save();
  applySafeCamera(ctx, focusX, focusY, zoom);
  drawParkingLotWorldBase(ctx, assets.lotA6, t, {
    showWalkers: false,
    doorOpen: 0.22,
    toriX: 720, // EXACT same spot as Shot 1 — NEVER deleted or teleported!
    toriExpr: 'sweet',
    toriPose: 'idle',
    coleFacing: 'side-left',
    coleExpr: 'sweet',
    colePose: 'hand-on-chest', // Warm polite teacher listening to Tori — NOT waving!
    coleHeadTilt: -1.5 + Math.sin(t * 2.4) * 1.5,
    coleBlink: blinkAt(t, 3.1, 0.4),
    coleLookX: 7,
  });
  ctx.restore();

  const pop = springPop(local - 0.08, 0.2);
  drawTiltedNameplate(ctx, 356, 132, 'MS. COLE', 'our new art teacher', pop, -3, { x: 662, y: 242 });
  drawVignette(ctx, 0.12);
}

// ── SHOT 3 (4.82-6.14s): "EVERYBODY LOVES HER" — Packed Warm Art Room! ─────────
// Ms. Cole beaming front-facing beside her painted easel, surrounded by 7 diverse teen
// students clapping, waving, snapping photos, holding iced coffee & a red apple!
function renderShot3(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const assets = getSliceAssets();
  const p = easeOutCubic(local / 1.32);
  const zoom = 1.03 + p * 0.09;
  const focusX = 640 + Math.sin(p * Math.PI) * 14;
  const gPhase = t * 5.2;

  ctx.save();
  applySafeCamera(ctx, focusX, 424, zoom);

  ctx.drawImage(assets.classroomShot3Glow, 0, 0, SLICE_W, SLICE_H);

  // Midground back-row high schoolers (realistic teen height ~400-415px behind tables!)
  drawBgStudent(ctx, 'sam', 124, 650, {
    expr: 'admire',
    facing: 1,
    lookX: 0.9,
    blink: blinkAt(t, 3.7, 0.2),
    gesturePhase: gPhase + 0.4,
    scale: 0.92,
    prop: 'wave',
  });
  drawBgStudent(ctx, 'dev', 362, 636, {
    expr: 'admire',
    facing: 1,
    lookX: 0.8,
    blink: blinkAt(t, 3.4, 1.3),
    gesturePhase: gPhase + 1.1,
    scale: 0.91,
    prop: 'clap',
  });
  drawBgStudent(ctx, 'chloe', 926, 636, {
    expr: 'admire',
    facing: -1,
    lookX: 0.85,
    blink: blinkAt(t, 3.2, 2.0),
    gesturePhase: gPhase + 0.8,
    scale: 0.92,
    prop: 'clap',
  });
  drawBgStudent(ctx, 'nina', 1148, 650, {
    expr: 'admire',
    facing: -1,
    lookX: 0.9,
    blink: blinkAt(t, 3.9, 0.9),
    scale: 0.93,
    prop: 'phone-snap',
  });

  // Student art tables anchoring the midground depth cleanly
  drawStudentArtTable(ctx, 18, 536, 206, 126, '#53A8E2');
  drawStudentArtTable(ctx, 1056, 536, 206, 126, '#D97B8F');

  // Painted wooden sunset easel right beside Ms. Cole
  drawArtEasel(ctx, 492, 676, 1.06);

  // Ms. Cole BEAMING front-facing with big genuine warm laugh/smile & happy nod!
  // height ~515px grounded at 708 (head top ≈ 193px)
  const coleBounce = Math.abs(Math.sin(t * 4.4)) * 5;
  drawClaudePuppet(ctx, 'msCole', 666, 708 - coleBounce, {
    facing: 'front',
    expr: 'laugh',
    pose: 'hand-on-chest',
    headTiltDeg: Math.sin(t * 3.8) * 3.2,
    blink: blinkAt(t, 3.4, 0.5),
    lookX: Math.sin(t * 2.1) * 5,
    scale: 0.43,
    time: t,
    shadow: true,
  });

  // 3 foreground full-body high-school teenagers (scale 1.07-1.10 => ~470-482px, right near Ms. Cole's height!)
  drawBgStudent(ctx, 'maya', 258, 712, {
    expr: 'admire',
    facing: 1,
    lookX: 0.95,
    blink: blinkAt(t, 3.5, 0.4),
    headTiltDeg: 2.5,
    scale: 1.07,
    prop: 'coffee', // Iced coffee gift for favorite teacher!
  });
  drawBgStudent(ctx, 'leo', 862, 712, {
    expr: 'admire',
    facing: -1,
    lookX: 0.9,
    blink: blinkAt(t, 3.8, 1.2),
    headTiltDeg: -2.5,
    scale: 1.09,
    prop: 'apple', // Classic shiny red teacher apple!
  });
  drawBgStudent(ctx, 'zoe', 1034, 716, {
    expr: 'admire',
    facing: -1,
    lookX: 0.95,
    blink: blinkAt(t, 3.3, 1.9),
    gesturePhase: gPhase,
    headTiltDeg: -1.5,
    scale: 1.08,
    prop: 'clap', // Enthusiastically clapping!
  });

  drawSunMotes(ctx, t, 14, '#FFF6C8', 0.44);
  ctx.restore();
  drawHudPill(ctx, 'ROOM 108 · ART CLASS', '#69DB7C');
  drawVignette(ctx, 0.08, '#3B2308');
}

// ── SHOT 4 (6.14-8.44s): EXACT RETURN TO SHOT 2'S SPOT — SWEET -> COLD SMIRK! ─
function renderShot4(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const assets = getSliceAssets();
  const slashAt = getSfxTime('s4-slash', 7.4);
  const badgeAt = getSfxTime('s4-badge', 7.52);
  const isCold = t >= 7.0;
  const p = easeOutCubic(local / 2.3);
  const shake = getShake(t, slashAt, 7, 0.18);

  // Camera pushes even tighter into Ms. Cole's exact spot beside her car!
  const zoom = 1.98 + p * 0.24;
  ctx.save();
  applySafeCamera(ctx, 888, 384 - p * 12, zoom, shake.x, shake.y);
  drawParkingLotWorldBase(ctx, assets.lotA8Slate, t, {
    showWalkers: false,
    doorOpen: 0.22,
    toriX: 720,
    toriExpr: 'sweet',
    toriPose: 'idle',
    coleFacing: isCold ? 'front' : 'side-left',
    coleExpr: isCold ? 'smirk' : 'sweet',
    colePose: 'idle',
    coleHeadTilt: isCold ? 4.5 : -1.5,
    coleBlink: t > 6.92 && t < 7.04 ? 1 : blinkAt(t, 3.6, 0.2),
    coleLookX: isCold ? -8 : 7,
  });
  ctx.restore();

  // Cold twist flash + quick cyan tension ring pulse as her mask slips!
  if (t >= 6.96 && t < 7.22) {
    const twistA = (1 - (t - 6.96) / 0.26) * 0.2;
    ctx.fillStyle = `rgba(120, 175, 255, ${twistA.toFixed(3)})`;
    ctx.fillRect(0, 0, SLICE_W, SLICE_H);
  }
  if (t >= slashAt && t < slashAt + 0.06) {
    ctx.fillStyle = 'rgba(225, 29, 72, 0.22)';
    ctx.fillRect(0, 0, SLICE_W, SLICE_H);
  }

  const strikeP = t >= slashAt ? clamp01((t - slashAt) / 0.12) : 0;
  drawTiltedNameplate(ctx, 316, 138, 'MS. COLE', 'our new art teacher', 1.0, -3, undefined, strikeP);

  if (t >= badgeAt) {
    const bp = springPop(t - badgeAt, 0.16);
    ctx.save();
    ctx.translate(322, 238);
    ctx.rotate((-3 * Math.PI) / 180);
    ctx.scale(bp, bp);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(-146 + 5, -28 + 6, 292, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#E11D48';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-146, -28, 292, 56, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 26px "Nunito", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NOT MS. COLE', 0, 2);
    ctx.restore();
  }

  drawVignette(ctx, 0.34, '#0A0716');
}

// ── SHOT 5 (8.44-10.56s): High-Contrast Faculty ID + FAKE Stamp Slam ──────────
function renderShot5(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const assets = getSliceAssets();
  const stampAt = getSfxTime('s5-stamp', 9.52);
  const shake = getShake(t, stampAt, 9, 0.2);
  const zoom = 1 + 0.05 * (local / 2.12);

  ctx.drawImage(assets.classroom8, 0, 0);
  ctx.fillStyle = 'rgba(20, 16, 34, 0.42)';
  ctx.fillRect(0, 0, SLICE_W, SLICE_H);

  ctx.save();
  ctx.translate(SLICE_W * 0.5 + shake.x, SLICE_H * 0.47 + shake.y);
  ctx.rotate((-2.8 * Math.PI) / 180);
  const cardPop = easeOutBack(local / 0.22) * zoom;
  ctx.scale(cardPop, cardPop);

  const cw = 776;
  const ch = 442;
  const cx = -cw / 2;
  const cy = -ch / 2;

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(cx + 10, cy + 12, cw, ch, 18);
  ctx.fill();

  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2C4D8C';
  ctx.beginPath();
  ctx.roundRect(cx + 3, cy + 3, cw - 6, 88, [14, 14, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px "Bricolage Grotesque", "Nunito", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('OAKRIDGE HIGH SCHOOL', cx + 32, cy + 47);
  ctx.fillStyle = '#FFE45E';
  ctx.font = '800 17px "JetBrains Mono", monospace';
  ctx.fillText('FACULTY CREDENTIAL · DISTRICT PORTAL', cx + 32, cy + 74);

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-42, cy + 12, 84, 12, 6);
  ctx.fill();

  drawColeIdPortrait(ctx, cx + 34, cy + 116, 208, 256);

  const fx = cx + 278;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5B5668';
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText('NAME', fx, cy + 136);
  ctx.fillStyle = INK;
  ctx.font = '900 40px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Laura Cole', fx, cy + 178);

  ctx.fillStyle = '#5B5668';
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText('ROLE', fx, cy + 224);
  ctx.fillStyle = INK;
  ctx.fillRect(fx - 6, cy + 236, 260, 38);
  ctx.fillStyle = '#FFE45E';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Art Teacher (Sub)', fx + 4, cy + 264);

  ctx.fillStyle = '#5B5668';
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.fillText('VERIFICATION', fx, cy + 314);
  ctx.fillStyle = t >= stampAt ? '#E6222E' : '#C87810';
  ctx.font = '900 26px "JetBrains Mono", monospace';
  ctx.fillText(t >= stampAt ? 'NOT ON STAFF' : 'CHECKING…', fx, cy + 348);

  // Subtle amber verification scan line sweeping across the ID before the red stamp hits
  if (t < stampAt) {
    const scanY = cy + 96 + ((local * 210) % 290);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
    ctx.fillRect(cx + 16, scanY, cw - 32, 16);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(cx + 16, scanY + 7, cw - 32, 3);
  }

  if (t >= stampAt) {
    const dt = t - stampAt;
    const stampScale = dt < 0.11 ? 1.9 - 0.9 * easeOutCubic(dt / 0.11) : 1.0;

    // Small crisp crimson ink dust flecks bursting on stamp impact
    if (dt < 0.42) {
      const fp = dt / 0.42;
      ctx.save();
      ctx.globalAlpha = 1 - fp;
      ctx.fillStyle = '#E6222E';
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + 0.25;
        const dist = 128 + fp * 95;
        ctx.beginPath();
        ctx.arc(120 + Math.cos(ang) * dist, 26 + Math.sin(ang) * dist * 0.55, 6 * (1 - fp * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(120, 26);
    ctx.rotate((-12 * Math.PI) / 180);
    ctx.scale(stampScale, stampScale);

    ctx.fillStyle = 'rgba(230, 34, 46, 0.16)';
    ctx.strokeStyle = '#E6222E';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(-162, -62, 324, 124, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E6222E';
    ctx.font = '900 76px "Nunito", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FAKE', 0, 5);
    ctx.restore();
  }

  ctx.restore();

  if (t >= stampAt && t < stampAt + 0.06) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, 0, SLICE_W, SLICE_H);
  }
  drawVignette(ctx, 0.24);
}

// ── SHOT 6 (10.56-12.60s): Big Phone + Staggered Chat Bubbles ────────────────
function renderShot6(ctx: CanvasRenderingContext2D, local: number) {
  const assets = getSliceAssets();
  const zoom = 1 + 0.06 * (local / 2.04);
  const creepy = local >= 0.95;

  ctx.drawImage(assets.classroom8, 0, 0);
  ctx.fillStyle = creepy ? 'rgba(56, 16, 32, 0.34)' : 'rgba(20, 18, 36, 0.24)';
  ctx.fillRect(0, 0, SLICE_W, SLICE_H);

  const slide = easeOutCubic(local / 0.22);
  const pw = 396;
  const ph = 602;
  const px = SLICE_W * 0.5 - pw / 2;
  const py = 18 + (1 - slide) * 560;

  ctx.save();
  ctx.translate(SLICE_W * 0.5, SLICE_H * 0.45);
  ctx.rotate((-1.5 * Math.PI) / 180);
  ctx.scale(zoom, zoom);
  ctx.translate(-SLICE_W * 0.5, -SLICE_H * 0.45);

  ctx.fillStyle = '#f5a9c3';
  ctx.strokeStyle = '#3a1520';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(px + pw - 20, py + 500);
  ctx.lineTo(px + pw + 260, SLICE_H + 80);
  ctx.lineTo(px + pw + 60, SLICE_H + 80);
  ctx.lineTo(px + pw - 44, py + 560);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(px + 10, py + 12, pw, ph, 44);
  ctx.fill();
  ctx.fillStyle = '#262436';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 44);
  ctx.fill();
  ctx.stroke();

  const sx = px + 12;
  const sy = py + 12;
  const sw = pw - 24;
  const sh = ph - 24;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 33);
  ctx.fill();

  ctx.fillStyle = '#E8F4FA';
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, 118, [33, 33, 0, 0]);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('9:41', sx + 24, sy + 20);
  ctx.beginPath();
  ctx.roundRect(sx + sw / 2 - 46, sy + 8, 92, 18, 9);
  ctx.fill();

  drawBirdieAvatar(ctx, sx + 56, sy + 72, 31);
  ctx.fillStyle = '#22B573';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sx + 79, sy + 94, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 25px "Nunito", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Birdie', sx + 104, sy + 64);
  ctx.fillStyle = '#3C5468';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('@birdie_draws · Online', sx + 104, sy + 90);

  const drawBubble = (by: number, lines: string[], delay: number, mine = false, alert = false) => {
    const p = springPop(local - delay, 0.16);
    if (p <= 0) return;
    const bw = 308;
    const bh = 32 + lines.length * 28;
    const bx = mine ? sx + sw - bw - 14 : sx + 14;
    ctx.save();
    ctx.translate(bx + bw / 2, by + bh / 2);
    ctx.scale(p, p);
    ctx.translate(-bw / 2, -bh / 2);
    ctx.fillStyle = alert ? '#FFE4E8' : mine ? '#3B82F6' : '#EBF0F5';
    ctx.strokeStyle = alert ? '#E11D48' : INK;
    ctx.lineWidth = alert ? 4 : 2.8;
    ctx.beginPath();
    ctx.roundRect(0, 0, bw, bh, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = alert ? '#B91C1C' : mine ? '#FFFFFF' : INK;
    ctx.font = '800 20px "Nunito", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    lines.forEach((ln, i) => ctx.fillText(ln, 16, 31 + i * 28));
    ctx.restore();
  };

  drawBubble(sy + 140, ['I love your horse art!', 'He’s been through a lot.'], 0.06);
  drawBubble(sy + 248, ['Haha thank you!!'], 0.45, true);

  // Brief animated typing dots right before the creepy text lands!
  if (local >= 0.68 && local < 0.95) {
    ctx.save();
    ctx.fillStyle = '#EBF0F5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(sx + 14, sy + 328, 92, 46, 18);
    ctx.fill();
    ctx.stroke();
    for (let d = 0; d < 3; d++) {
      const bounce = Math.sin(local * 18 - d * 1.2) * 4;
      ctx.fillStyle = '#6B7280';
      ctx.beginPath();
      ctx.arc(sx + 38 + d * 22, sy + 351 + bounce, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBubble(sy + 328, ['Home safe, little fox?'], 0.95, false, true);

  ctx.fillStyle = '#f8bb9c';
  ctx.strokeStyle = '#3a1520';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(px + pw - 2, py + 390, 22, 34, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  drawVignette(ctx, creepy ? 0.28 : 0.14);
}

// ── SHOT 7 (12.60-15.48s): Clean 50/50 Split — Birdie Profile vs New Zealand ─
function renderShot7(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const halfW = SLICE_W * 0.5;
  const rightSlide = easeOutCubic(Math.min(1, (local - 0.14) / 0.22));
  const arcP = clamp01((local - 0.28) / 0.85);

  ctx.fillStyle = '#FFF7DE';
  ctx.fillRect(0, 0, halfW, SLICE_H);
  ctx.fillStyle = 'rgba(255, 196, 56, 0.16)';
  for (let gx = 40; gx < halfW; gx += 62) {
    for (let gy = 110; gy < SLICE_H; gy += 62) {
      ctx.beginPath();
      ctx.arc(gx, gy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#2B243E';
  ctx.fillRect(0, 0, halfW, 76);
  ctx.fillStyle = '#FFE45E';
  ctx.font = '900 30px "Nunito", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLAIMED: 20 Y/O GIRL', halfW * 0.5, 39);

  drawBirdieAvatar(ctx, halfW * 0.5, 290, 140);
  ctx.fillStyle = INK;
  ctx.font = '900 46px "Bricolage Grotesque", sans-serif';
  ctx.fillText('“Birdie”', halfW * 0.5, 476);

  ctx.fillStyle = '#FFE45E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(halfW * 0.5 - 220, 512, 440, 50, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 24px "Nunito", sans-serif';
  ctx.fillText('“Art student in New Zealand”', halfW * 0.5, 537);

  ctx.save();
  ctx.translate((1 - rightSlide) * halfW, 0);
  ctx.fillStyle = '#6AC4F0';
  ctx.fillRect(halfW, 0, halfW, SLICE_H);

  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 2;
  for (let gx = halfW + 40; gx < SLICE_W; gx += 72) {
    ctx.beginPath();
    ctx.moveTo(gx, 76);
    ctx.lineTo(gx, SLICE_H);
    ctx.stroke();
  }
  for (let gy = 140; gy < SLICE_H; gy += 72) {
    ctx.beginPath();
    ctx.moveTo(halfW, gy);
    ctx.lineTo(SLICE_W, gy);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(halfW + halfW * 0.52, SLICE_H * 0.52);
  ctx.scale(1.52, 1.52);
  ctx.fillStyle = '#6AD17E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(46, -124);
  ctx.quadraticCurveTo(96, -86, 84, -36);
  ctx.quadraticCurveTo(46, -12, 26, -34);
  ctx.quadraticCurveTo(18, -76, 46, -124);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(14, -18);
  ctx.quadraticCurveTo(46, 22, -4, 92);
  ctx.quadraticCurveTo(-52, 128, -78, 92);
  ctx.quadraticCurveTo(-60, 22, 14, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (arcP > 0) {
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const steps = 28;
    const maxI = Math.ceil(steps * arcP);
    for (let i = 0; i <= maxI; i++) {
      const u = i / steps;
      const ax = (1 - u) * (1 - u) * -190 + 2 * (1 - u) * u * -65 + u * u * 48;
      const ay = (1 - u) * (1 - u) * -135 + 2 * (1 - u) * u * -185 + u * u * -68;
      if (i === 0) ctx.moveTo(ax, ay);
      else ctx.lineTo(ax, ay);
    }
    ctx.stroke();

    // Moving white signal/plane dot racing across the dashed arc!
    const pu = Math.min(1, arcP);
    const dotX = (1 - pu) * (1 - pu) * -190 + 2 * (1 - pu) * pu * -65 + pu * pu * 48;
    const dotY = (1 - pu) * (1 - pu) * -135 + 2 * (1 - pu) * pu * -185 + pu * pu * -68;
    ctx.setLineDash([]);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (arcP > 0.72) {
    const pulse = 1 + Math.sin(t * 9) * 0.16;
    ctx.fillStyle = 'rgba(255, 46, 85, 0.35)';
    ctx.beginPath();
    ctx.arc(48, -68, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF2E55';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(48, -78, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = '#1E344D';
  ctx.fillRect(halfW, 0, halfW, 76);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 30px "Nunito", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEW ZEALAND · 9,000 MI', halfW + halfW * 0.5, 39);

  const warnAt = getSfxTime('s7-warn', 14.5);
  if (t >= warnAt) {
    const qp = springPop(t - warnAt, 0.18);
    ctx.save();
    ctx.translate(SLICE_W - 114, 186);
    ctx.scale(qp, qp);
    ctx.fillStyle = '#E11D48';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 62px "Nunito", sans-serif';
    ctx.fillText('?', 0, 4);
    ctx.restore();
  }
  ctx.restore();

  ctx.fillStyle = INK;
  ctx.fillRect(halfW - 4, 0, 8, SLICE_H);
  drawVignette(ctx, 0.12);
}

// ── SHOT 8a (15.48-17.30s): UNIFIED LOT WALK-UP — Tori Walks RIGHT TO THE CAR! ─
function renderShot8a(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const assets = getSliceAssets();
  const p = easeOutCubic(local / 1.82);

  // Same parking lot world! Momo left, Tori walks right up to the open sedan door, Ms. Cole waiting!
  const zoom = 1.08 + p * 0.14;
  ctx.save();
  applySafeCamera(ctx, 640 + p * 75, 470, zoom);
  drawParkingLotWorldBase(ctx, assets.lotA0, t, {
    showWalkers: true,
    doorOpen: 0.25 + p * 0.25,
    toriX: 540 + p * 188,
    toriWalk: true,
    toriWalkCycle: local / 0.92,
    toriExpr: 'sweet',
    showMomo: true,
    coleFacing: 'side-left',
    coleExpr: 'smirk',
    colePose: 'idle',
    coleHeadTilt: -2,
    coleBlink: blinkAt(t, 3.6, 0.6),
    coleLookX: 8,
  });
  ctx.restore();

  drawHudPill(ctx, 'STAFF PARKING LOT', '#FF6B9E');
  drawVignette(ctx, 0.16);
}

// ── SHOT 8b (17.30-18.96s): Clean Edge-Anchored Tori Arm & Car Door Handle! ──
function renderShot8b(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const latchAt = getSfxTime('s8b-latch', 18.65);
  const zoom = 1 + 0.08 * easeOutCubic(local / 1.66);
  const reach = easeOutCubic(Math.min(1, local / 1.38));
  const shake = getShake(t, latchAt, 7, 0.18);

  ctx.save();
  applySafeCamera(ctx, SLICE_W * 0.5, SLICE_H * 0.5, zoom, shake.x, shake.y);

  // Glossy Loud House blue sedan door (overscanned past edges)
  ctx.fillStyle = '#589ED1';
  ctx.fillRect(-120, -80, SLICE_W + 240, SLICE_H + 160);

  ctx.fillStyle = '#B2E4FF';
  ctx.fillRect(-120, -80, SLICE_W + 240, 266);
  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.beginPath();
  ctx.moveTo(150, -80);
  ctx.lineTo(390, -80);
  ctx.lineTo(200, 186);
  ctx.lineTo(-20, 186);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(470, -80);
  ctx.lineTo(540, -80);
  ctx.lineTo(350, 186);
  ctx.lineTo(280, 186);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#252636';
  ctx.fillRect(-120, 174, SLICE_W + 240, 32);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-120, 174);
  ctx.lineTo(SLICE_W + 120, 174);
  ctx.moveTo(-120, 206);
  ctx.lineTo(SLICE_W + 120, 206);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-120, 232, 1110, 24);
  ctx.fillStyle = '#366F9C';
  ctx.fillRect(-120, 496, SLICE_W + 240, 280);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-120, 496);
  ctx.lineTo(SLICE_W + 120, 496);
  ctx.stroke();

  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(990, -80);
  ctx.lineTo(990, SLICE_H + 80);
  ctx.stroke();

  const hx = 792;
  const hy = 344;
  ctx.fillStyle = '#2B4B6B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(hx - 122, hy - 58, 244, 116, 44);
  ctx.fill();
  ctx.stroke();

  const pullY =
    t >= latchAt ? -7 * Math.sin((t - latchAt) * 44) * Math.max(0, 1 - (t - latchAt) / 0.3) : 0;
  ctx.fillStyle = '#F4F8FC';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(hx - 102, hy - 22 + pullY, 204, 44, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(hx - 82, hy - 14 + pullY, 164, 10, 5);
  ctx.fill();

  // Sharp chrome glint sweep across the door handle right before Tori grabs it!
  if (local > 0.35 && local < 1.15) {
    const gp = (local - 0.35) / 0.8;
    const gx = hx - 95 + gp * 190;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(hx - 102, hy - 22 + pullY, 204, 44, 20);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(gx - 18, hy - 26);
    ctx.lineTo(gx + 10, hy - 26);
    ctx.lineTo(gx - 4, hy + 26);
    ctx.lineTo(gx - 32, hy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Edge-anchored Tori shoulder, ruffled yellow sleeve, tapered arm & reaching hand!
  const TORI_INK = '#4a1830';
  const TORI_SKIN = '#f8bb9c';
  const TORI_SKIN_SHADE = '#e89d7d';
  const TORI_DRESS = '#fcc84a';
  const TORI_DRESS_SHADE = '#e3a528';

  const wristX = 438 + reach * 238;
  const wristY = 408 - reach * 52;
  const shX = -120;
  const shY = 508;
  const angle = Math.atan2(wristY - shY, wristX - shX);
  const armLen = Math.hypot(wristX - shX, wristY - shY);

  ctx.fillStyle = TORI_DRESS;
  ctx.strokeStyle = TORI_INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(-70, 560, 210, 260, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(shX, shY);
  ctx.rotate(angle);

  ctx.fillStyle = TORI_SKIN;
  ctx.strokeStyle = TORI_INK;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(150, -40);
  ctx.lineTo(armLen + 4, -30);
  ctx.lineTo(armLen + 4, 30);
  ctx.lineTo(150, 44);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = TORI_SKIN_SHADE;
  ctx.fillRect(140, 12, armLen, 42);
  ctx.restore();
  ctx.stroke();

  ctx.fillStyle = TORI_DRESS;
  ctx.strokeStyle = TORI_INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-160, -76);
  ctx.quadraticCurveTo(95, -96, 250, -64);
  ctx.quadraticCurveTo(278, 0, 248, 68);
  ctx.quadraticCurveTo(85, 102, -160, 84);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = TORI_DRESS_SHADE;
  ctx.fillRect(-160, 22, 460, 90);
  ctx.restore();
  ctx.stroke();

  ctx.fillStyle = '#ffe17e';
  ctx.beginPath();
  ctx.moveTo(232, -62);
  ctx.quadraticCurveTo(268, -42, 246, -22);
  ctx.quadraticCurveTo(274, 0, 246, 22);
  ctx.quadraticCurveTo(268, 44, 232, 64);
  ctx.lineTo(206, 62);
  ctx.lineTo(206, -60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.translate(armLen, 0);
  ctx.fillStyle = TORI_SKIN;
  ctx.strokeStyle = TORI_INK;
  ctx.lineWidth = 7;

  ctx.beginPath();
  ctx.moveTo(-16, -34);
  ctx.quadraticCurveTo(46, -48, 72, -28);
  ctx.quadraticCurveTo(84, 0, 70, 32);
  ctx.quadraticCurveTo(42, 46, -16, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const [fy, flen, fh] of [
    [-26, 56, 17],
    [-8, 66, 17],
    [10, 62, 16],
    [27, 48, 15],
  ]) {
    ctx.beginPath();
    ctx.roundRect(52, fy - fh * 0.5, flen, fh, fh * 0.48);
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(14, -30);
  ctx.quadraticCurveTo(26, -68, 54, -64);
  ctx.quadraticCurveTo(70, -56, 58, -38);
  ctx.quadraticCurveTo(42, -32, 34, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  ctx.restore();
  drawVignette(ctx, 0.28, '#0C0818');
}

// Exact syllable-beat worried lip-sync for Momo's finale line:
// "and I have about (18.98-19.52) ten seconds to stop her. (19.52-20.68)"
function getMomoFinaleMouth(t: number): 'worried' | 'open' | 'shock' | 'grimace' {
  if (t < 18.98 || t > 20.68) return 'worried';
  const beats: Array<[number, number, 'worried' | 'open' | 'shock' | 'grimace']> = [
    [18.98, 19.1, 'open'], // and
    [19.1, 19.22, 'worried'], // I
    [19.22, 19.36, 'open'], // have
    [19.36, 19.44, 'grimace'], // a-
    [19.44, 19.56, 'open'], // bout
    [19.56, 19.72, 'shock'], // TEN
    [19.72, 19.86, 'open'], // sec-
    [19.86, 20.0, 'grimace'], // onds
    [20.0, 20.14, 'worried'], // to
    [20.14, 20.36, 'shock'], // STOP
    [20.36, 20.54, 'open'], // her
    [20.54, 20.68, 'worried'],
  ];
  for (const [s, e, shape] of beats) {
    if (t >= s && t < e) return shape;
  }
  return 'worried';
}

// ── SHOT 9 (18.96-21.30s): Urgent Momo Reaction Right Inside the Parking Lot! ──
function renderShot9(ctx: CanvasRenderingContext2D, t: number, local: number) {
  const assets = getSliceAssets();
  const p = easeOutCubic(local / 2.34);
  const hb1 = getSfxTime('s9-hb1', 19.0);
  const hb2 = getSfxTime('s9-hb2', 19.95);
  const hb3 = getSfxTime('s9-hb3', 20.85);
  const beatBoost = Math.max(
    t >= hb1 && t < hb1 + 0.28 ? 1 - (t - hb1) / 0.28 : 0,
    t >= hb2 && t < hb2 + 0.28 ? 1 - (t - hb2) / 0.28 : 0,
    t >= hb3 && t < hb3 + 0.28 ? 1 - (t - hb3) / 0.28 : 0
  );

  // Soft out-of-focus parking lot + blue car + Tori reaching RIGHT BEHIND Momo's shoulder!
  ctx.save();
  applySafeCamera(ctx, 690 - p * 28, 390, 1.12 + p * 0.08 + beatBoost * 0.02);
  ctx.drawImage(assets.lotA8Slate, 0, 0);
  drawColeSedan(ctx, 976, 566, 1.54, 0.45, false);

  // Solid Tori & Ms. Cole in depth behind Momo separated by a subtle atmospheric depth veil!
  drawClaudePuppet(ctx, 'tori', 842, 704, {
    facing: 'side-right',
    expr: 'sweet',
    pose: 'idle',
    scale: 0.36,
    time: t,
    shadow: false,
  });
  drawClaudePuppet(ctx, 'msCole', 1076, 704, {
    facing: 'side-left',
    expr: 'smirk',
    pose: 'idle',
    scale: 0.38,
    time: t,
    shadow: false,
  });
  ctx.fillStyle = 'rgba(22, 14, 34, 0.34)';
  ctx.fillRect(-100, -100, SLICE_W + 200, SLICE_H + 200);
  ctx.restore();

  // Tight chest-up Momo — rock-solid anxious/worried expression + exact syllable mouth!
  const tensionTilt = -2.2 + Math.sin(t * 9.5) * 0.6;
  const mouthShape = getMomoFinaleMouth(t);
  ctx.save();
  applySafeCamera(ctx, 456, 386, 1.02 + p * 0.11 + beatBoost * 0.018);
  drawClaudePuppet(ctx, 'momo', 442, 1246, {
    facing: 'front',
    expr: 'worried',
    mouth: mouthShape,
    pose: 'hand-on-chest',
    headTiltDeg: tensionTilt,
    blink: t > 20.68 && t < 20.82 ? 1 : 0,
    lookX: 11,
    lookY: -1,
    scale: 0.99,
    time: t,
    shadow: false,
  });

  for (const [sx, sy, sc] of [
    [232, 182, 1.08],
    [206, 232, 0.74],
  ] as const) {
    ctx.save();
    ctx.translate(sx, sy + (local * 14) % 18);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#6BD1FF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(14, 6, 0, 16);
    ctx.quadraticCurveTo(-14, 6, 0, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Clean ticking countdown badge synced directly to heartbeat ticks!
  const secsLeft = t >= hb3 ? 8 : t >= hb2 ? 9 : 10;
  const beatPulse = 1 + beatBoost * 0.12;
  ctx.save();
  ctx.translate(1056, 98);
  ctx.rotate((-2.5 * Math.PI) / 180);
  ctx.scale(beatPulse, beatPulse);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-114 + 6, -37 + 7, 228, 74, 14);
  ctx.fill();
  ctx.fillStyle = '#E11D48';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(-114, -37, 228, 74, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 40px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`00:${String(secsLeft).padStart(2, '0')}`, 0, 2);
  ctx.restore();

  drawVignette(ctx, 0.28 + beatBoost * 0.26, '#3A0618');
}

// ── Box-Free Karaoke Captions ────────────────────────────────────────────────
function drawKaraokeCaptions(ctx: CanvasRenderingContext2D, t: number) {
  const chunk = getCaptionAt(t);
  if (!chunk) return;

  ctx.save();
  ctx.font = '900 37px "Nunito", "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const gap = 13;
  const widths = chunk.words.map((w) => ctx.measureText(w.text).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (chunk.words.length - 1);
  let curX = SLICE_W * 0.5 - totalW * 0.5;
  const baseY = SLICE_H * 0.9;

  chunk.words.forEach((w, idx) => {
    const isActive = t >= w.start && t < w.end;
    const wWidth = widths[idx];
    const centerX = curX + wWidth * 0.5;

    let scale = 1;
    if (isActive) {
      const elapsed = t - w.start;
      scale = elapsed < 0.09 ? 1 + 0.12 * (1 - elapsed / 0.09) : 1.03;
    }

    const activeColor =
      w.accent === 'pink' ? '#FF6B9E' : w.accent === 'cyan' ? '#38BDF8' : '#FFE45E';

    ctx.save();
    ctx.translate(centerX, baseY);
    ctx.scale(scale, scale);

    // Crisp hard drop shadow (ZERO shadowBlur CPU rasterization stall on mobile!)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.lineWidth = 7;
    ctx.strokeText(w.text, -wWidth * 0.5, 4);

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 6.5;
    ctx.strokeText(w.text, -wWidth * 0.5, 0);

    ctx.fillStyle = isActive ? activeColor : '#FFFFFF';
    ctx.fillText(w.text, -wWidth * 0.5, 0);
    ctx.restore();

    curX += wWidth + gap;
  });

  ctx.restore();
}

export function renderSliceFrame(ctx: CanvasRenderingContext2D, tRaw: number, captionsOn = true) {
  const t = Math.max(0, Math.min(SLICE_DURATION, tRaw));
  const shot = getShotAt(t);
  const local = t - shot.start;

  ctx.clearRect(0, 0, SLICE_W, SLICE_H);

  switch (shot.id) {
    case 's1-lot-spotlight':
      renderShot1(ctx, t, local);
      break;
    case 's2-cole-nameplate':
      renderShot2(ctx, t, local);
      break;
    case 's3-classroom-loved':
      renderShot3(ctx, t, local);
      break;
    case 's4-cole-desat-x':
      renderShot4(ctx, t, local);
      break;
    case 's5-fake-id-stamp':
      renderShot5(ctx, t, local);
      break;
    case 's6-birdie-chat':
      renderShot6(ctx, local);
      break;
    case 's7-nz-profile-map':
      renderShot7(ctx, t, local);
      break;
    case 's8a-tori-walk':
      renderShot8a(ctx, t, local);
      break;
    case 's8b-door-handle':
      renderShot8b(ctx, t, local);
      break;
    case 's9-momo-10sec':
      renderShot9(ctx, t, local);
      break;
  }

  if (shot.transition === 'flash' && local < 0.11) {
    const a = (1 - local / 0.11) * 0.9;
    ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
    ctx.fillRect(0, 0, SLICE_W, SLICE_H);
  }

  if (captionsOn) {
    drawKaraokeCaptions(ctx, t);
  }
}
