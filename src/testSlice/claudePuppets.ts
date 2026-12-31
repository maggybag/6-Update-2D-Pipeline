// Lossless 100% Vector HTML5 Canvas Port of the 3 Uploaded Claude SVG Puppets:
//   - Momo     (/assets/aistudio/strawberry-girl-puppet-walk_25a89c44.html)
//   - Tori     (/assets/aistudio/yellow-dress-girl-puppet_fe2b34e1.html)
//   - Ms. Cole (/assets/aistudio/red-bob-glasses-puppet_8e534eb8.html)
//
// Uses native Path2D Bezier curves with round caps/joins — ZERO rasterization, ZERO jagged edges,
// exact colors, exact proportions, unified 756x1344 coordinate frame, plus BOTH Front & Side IK walk rigs!

export type PuppetId = 'momo' | 'tori' | 'msCole';
export type PuppetFacing = 'front' | 'side-right' | 'side-left';
export type PuppetExpr =
  | 'sweet'
  | 'laugh'
  | 'shock'
  | 'smirk'
  | 'worried'
  | 'grimace'
  | 'sideeye';
export type PuppetPose =
  | 'idle'
  | 'wave'
  | 'hold-phone'
  | 'shrug'
  | 'hand-on-chest'
  | 'walk';

export interface ClaudePuppetOpts {
  facing?: PuppetFacing;
  expr?: PuppetExpr;
  pose?: PuppetPose;
  /** 0..1 natural blink closure */
  blink?: number;
  /** Optional explicit mouth shape override for lip-sync */
  mouth?: keyof typeof MOUTH_PATHS;
  /** Talking animation toggle when mouth override isn't given */
  talk?: boolean;
  /** -14..14 look X in puppet coords (also accepts normalized -1..1 if abs <= 1.2) */
  lookX?: number;
  /** -11..11 look Y in puppet coords */
  lookY?: number;
  /** Elapsed time in seconds */
  time?: number;
  /** Walk cycle phase in radians/cycles (auto-advances from time if omitted) */
  walkCycle?: number;
  /** 0..1 gait blend (defaults to 1 when pose === 'walk', 0 otherwise) */
  gait?: number;
  /** Breathing bob on/off */
  breathe?: boolean;
  /** Head tilt offset in degrees */
  headTiltDeg?: number;
  /** Overall scale relative to 756x1344 puppet space (0.44 => ~560px tall, 0.85 => big waist-up!) */
  scale?: number;
  /** Ground contact shadow under shoes */
  shadow?: boolean;
  /** Show blue joint pivot dots for rig inspection */
  showJoints?: boolean;
  /** Optional phone screen glow override on hold-phone */
  phoneGlow?: boolean;
}

const TAU = Math.PI * 2;
const CYCLE = 1.15;
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

// Cache Path2D instances lazily (safe in browser)
const pathCache = new Map<string, Path2D>();
function P(d: string): Path2D {
  let p = pathCache.get(d);
  if (!p) {
    p = new Path2D(d);
    pathCache.set(d, p);
  }
  return p;
}

function strokePath(
  ctx: CanvasRenderingContext2D,
  d: string,
  color: string,
  width = 4
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(P(d));
}

function fillPath(ctx: CanvasRenderingContext2D, d: string, color: string) {
  ctx.fillStyle = color;
  ctx.fill(P(d));
}

function foPath(
  ctx: CanvasRenderingContext2D,
  d: string,
  fill: string,
  ink: string,
  width = 4
) {
  const p = P(d);
  ctx.fillStyle = fill;
  ctx.fill(p);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(p);
}

function circle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string | null,
  stroke?: string,
  sw = 4
) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = sw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string | null,
  stroke?: string,
  sw = 4
) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = sw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function rotateAt(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  degAngle: number,
  fn: () => void
) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(rad(degAngle));
  ctx.translate(-px, -py);
  fn();
  ctx.restore();
}

function drawPivot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pivots: Array<[number, number]> | null
) {
  if (!pivots) return;
  const m = ctx.getTransform();
  const pt = new DOMPoint(x, y).matrixTransform(m);
  pivots.push([pt.x, pt.y]);
}

// =========================================================================
// SHARED MOUTHS & EXPRESSIONS (exact match to all 3 Claude puppet files!)
// =========================================================================

export const MOUTH_PATHS = {
  sweet: 'sweet',
  laugh: 'laugh',
  open: 'open',
  shock: 'shock',
  smirk: 'smirk',
  worried: 'worried',
  grimace: 'grimace',
} as const;

type MouthKey = keyof typeof MOUTH_PATHS;

// [mouth, browY, browTilt, lid, lookXOffset]
const EXPR_MAP: Record<PuppetExpr, [MouthKey, number, number, number, number]> = {
  sweet: ['sweet', 0, 0, 0, 0],
  laugh: ['laugh', -6, 0, 0.3, 0],
  shock: ['shock', -16, -4, 0, 0],
  smirk: ['smirk', 0, 8, 0.28, 4],
  worried: ['worried', -4, -16, 0, 0],
  grimace: ['grimace', 3, -9, 0.15, 0],
  sideeye: ['smirk', 4, 6, 0.4, -13],
};

// [left: [sh, el, wr], right: [sh, el, wr]] — positive rotates outward
const POSE_MAP: Record<PuppetPose, [[number, number, number], [number, number, number]]> = {
  idle: [[0, 0, 0], [0, 0, 0]],
  wave: [[0, 0, 0], [70, 105, 0]],
  'hold-phone': [[0, 0, 0], [-5, -145, 0]],
  shrug: [[14, 95, 25], [14, 95, 25]],
  'hand-on-chest': [[0, -128, -10], [0, 0, 0]],
  walk: [[0, 0, 0], [0, 0, 0]],
};

function drawMouth(ctx: CanvasRenderingContext2D, shape: MouthKey, ink: string) {
  switch (shape) {
    case 'sweet':
      fillPath(ctx, 'M361,368Q381,363 401,368Q381,383 361,368Z', '#dc7775');
      strokePath(ctx, 'M354,359Q381,373 408,358', ink, 4);
      break;
    case 'laugh':
      foPath(ctx, 'M340,345Q378,357 416,345Q410,392 378,392Q346,392 340,345Z', '#7c2634', ink, 4);
      fillPath(ctx, 'M347,350Q378,361 409,350L405,361Q378,369 351,361Z', '#fff');
      break;
    case 'open':
      ellipse(ctx, 378, 361, 20, 14, '#7c2634', ink, 4);
      break;
    case 'shock':
      ellipse(ctx, 378, 366, 17, 23, '#7c2634', ink, 4);
      break;
    case 'smirk':
      strokePath(ctx, 'M350,362Q385,370 408,345', ink, 4);
      break;
    case 'worried':
      strokePath(ctx, 'M354,368Q378,348 402,368', ink, 4);
      break;
    case 'grimace':
      foPath(ctx, 'M344,350Q378,344 412,350Q418,377 400,376H356Q338,377 344,350Z', '#fff', ink, 4);
      strokePath(ctx, 'M344,363H412M366,350V375M390,350V375', ink, 4);
      break;
  }
}

function drawPhone(ctx: CanvasRenderingContext2D, ink: string, y: number, glow?: boolean) {
  ctx.save();
  ctx.fillStyle = '#c9b3e6';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(200, y, 58, 105, 10);
  ctx.fill();
  ctx.stroke();
  if (glow) {
    ctx.fillStyle = '#e7f3ff';
    ctx.beginPath();
    ctx.roundRect(206, y + 8, 46, 74, 5);
    ctx.fill();
  }
  circle(ctx, 214, y + 90, 6, ink);
  ctx.restore();
}

// =========================================================================
// CHARACTER PALETTES & SHARED GEOMETRY CONFIG
// =========================================================================

interface Palette {
  ink: string;
  skin: string;
  hair: string;
  iris: string;
  blush: string;
  blushAlpha: number;
  eyeCx: number;
  eyeCy: number;
  eyeR: number;
  eyeMirrorAxis: number;
  limbMirrorAxis: number;
  eyeStrokeW: number;
  browStrokeW: number;
  mouthScale: number;
  mouthY: number;
  footY: number;
  centerX: number;
}

const PALETTES: Record<PuppetId, Palette> = {
  momo: {
    ink: '#3a1520',
    skin: '#f2b083',
    hair: '#2e1519',
    iris: '#5d827d',
    blush: '#ee8588',
    blushAlpha: 0.8,
    eyeCx: 315,
    eyeCy: 282,
    eyeR: 37,
    eyeMirrorAxis: 751,
    limbMirrorAxis: 762,
    eyeStrokeW: 5,
    browStrokeW: 5,
    mouthScale: 1,
    mouthY: 362,
    footY: 1300,
    centerX: 378,
  },
  tori: {
    ink: '#4a1830',
    skin: '#f8bb9c',
    hair: '#8b4a2b',
    iris: '#469b94',
    blush: '#f0898c',
    blushAlpha: 0.75,
    eyeCx: 318,
    eyeCy: 282,
    eyeR: 34,
    eyeMirrorAxis: 754,
    limbMirrorAxis: 756,
    eyeStrokeW: 6,
    browStrokeW: 6,
    mouthScale: 0.85,
    mouthY: 358,
    footY: 1304,
    centerX: 378,
  },
  msCole: {
    ink: '#4a1830',
    skin: '#f8bb9c',
    hair: '#c22f2c',
    iris: '#8a7a3a',
    blush: '#f0898c',
    blushAlpha: 0.7,
    eyeCx: 318,
    eyeCy: 282,
    eyeR: 34,
    eyeMirrorAxis: 754,
    limbMirrorAxis: 756,
    eyeStrokeW: 6,
    browStrokeW: 7,
    mouthScale: 0.85,
    mouthY: 358,
    footY: 1304,
    centerX: 378,
  },
};

function drawFrontEye(
  ctx: CanvasRenderingContext2D,
  id: PuppetId,
  pal: Palette,
  lid: number,
  lookX: number,
  lookY: number,
  mirrored: boolean
) {
  ctx.save();
  if (mirrored) {
    ctx.translate(pal.eyeMirrorAxis, 0);
    ctx.scale(-1, 1);
  }
  ellipse(ctx, pal.eyeCx, pal.eyeCy, pal.eyeR, pal.eyeR, '#fff', pal.ink, pal.eyeStrokeW);

  ctx.save();
  ctx.beginPath();
  ctx.arc(pal.eyeCx, pal.eyeCy, pal.eyeR, 0, TAU);
  ctx.clip();

  // Keep iris tracking symmetric in world space when mirrored
  ctx.save();
  if (mirrored) {
    ctx.translate(pal.eyeCx * 2 + (id === 'momo' ? 4 : 0) - lookX, lookY);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(lookX, lookY);
  }
  if (id === 'momo') {
    circle(ctx, 316, 283, 20, pal.iris, pal.ink, 4);
    circle(ctx, 316, 283, 11, '#17242a');
    circle(ctx, 324, 275, 5.5, '#fff');
    circle(ctx, 309, 291, 2.5, '#fff');
  } else {
    circle(ctx, 319, 283, 21, pal.iris, pal.ink, 4);
    circle(ctx, 319, 283, 11, '#132a33');
    circle(ctx, 327, 275, 6, '#fff');
  }
  ctx.restore();

  if (lid > 0.01) {
    ctx.fillStyle = pal.skin;
    ctx.fillRect(pal.eyeCx - pal.eyeR - 4, pal.eyeCy - pal.eyeR - 2, pal.eyeR * 2 + 8, lid * 78);
  }
  ctx.restore();

  if (lid > 0.9) {
    const shut =
      id === 'momo'
        ? 'M270,285Q280,285 282,290Q315,315 350,288'
        : 'M284,284Q318,312 352,284';
    strokePath(ctx, shut, pal.ink, 7);
  } else {
    const lash =
      id === 'momo'
        ? 'M268,256Q277,262 286,261C304,239 344,243 353,275C339,253 305,247 283,271Q279,262 268,256Z'
        : 'M262,246L283,254C305,235 343,245 353,275C335,252 305,250 285,272Z';
    foPath(ctx, lash, pal.ink, pal.ink, 3);
  }
  ctx.restore();
}

function drawFrontBrow(
  ctx: CanvasRenderingContext2D,
  id: PuppetId,
  pal: Palette,
  by: number,
  br: number,
  mirrored: boolean,
  pivots: Array<[number, number]> | null
) {
  ctx.save();
  if (mirrored) {
    ctx.translate(pal.eyeMirrorAxis, 0);
    ctx.scale(-1, 1);
  }
  ctx.translate(0, by);
  const py = id === 'msCole' ? 218 : 222;
  rotateAt(ctx, 326, py, br, () => {
    drawPivot(ctx, 326, py, pivots);
    const d =
      id === 'momo'
        ? 'M292,236Q319,214 352,222'
        : id === 'tori'
          ? 'M298,230Q320,212 355,221'
          : 'M292,226Q318,208 350,218';
    strokePath(ctx, d, pal.ink, pal.browStrokeW);
  });
  ctx.restore();
}

// =========================================================================
// TWO-BONE IK HELPER (exact match to Claude's side walk rigs!)
// =========================================================================

function footTarget(p: number, S: number): [number, number, number] {
  if (p < 0.55) {
    const u = p / 0.55;
    return [S - 2 * S * u, 1235, u < 0.2 ? -14 * (1 - u / 0.2) : u > 0.7 ? (22 * (u - 0.7)) / 0.3 : 0];
  }
  const u = (p - 0.55) / 0.45;
  const e = (1 - Math.cos(Math.PI * u)) / 2;
  return [-S + 2 * S * e, 1235 - Math.sin(Math.PI * u) * 70, 22 * (1 - u) - 14 * u + Math.sin(Math.PI * u) * 24];
}

function solveIK(hx: number, hy: number, fx: number, fy: number, fr: number) {
  const A = 245;
  const B = 250;
  const dx = fx;
  const dy = fy - hy;
  const d = Math.min(Math.hypot(dx, dy), A + B - 0.5);
  const cos = Math.max(-1, Math.min(1, (A * A + d * d - B * B) / (2 * A * d)));
  const th = Math.atan2(dx, dy) + Math.acos(cos);
  const sh = Math.atan2(dx - A * Math.sin(th), dy - A * Math.cos(th));
  const hip = -deg(th);
  const knee = -deg(sh - th);
  return { hx, hy, hip, knee, ankle: fr - hip - knee };
}

function sideJeanPath(a: number, b: number, h: number) {
  return {
    fill: `M${-a},0C${-a},${h * 0.4} ${-b},${h * 0.6} ${-b},${h}Q0,${h + 18} ${b},${h}C${b},${h * 0.6} ${a},${h * 0.4} ${a},0Q0,-35 ${-a},0Z`,
    line: `M${-a},0C${-a},${h * 0.4} ${-b},${h * 0.6} ${-b},${h}M${a},0C${a},${h * 0.4} ${b},${h * 0.6} ${b},${h}`,
  };
}

function drawSideTube(
  ctx: CanvasRenderingContext2D,
  a: number,
  b: number,
  h: number,
  fill: string,
  ink: string
) {
  circle(ctx, 0, 0, a, fill);
  fillPath(ctx, `M${-a},0L${-b},${h}H${b}L${a},0Z`, fill);
  strokePath(ctx, `M${-a},0L${-b},${h}M${a},0L${b},${h}`, ink, 4);
}

function drawSideEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  rx: number,
  irisColor: string,
  pal: Palette,
  lid: number,
  lookX: number,
  lookY: number
) {
  ellipse(ctx, x, 280, rx, 35, '#fff', pal.ink, 4);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, 280, rx, 35, 0, 0, TAU);
  ctx.clip();
  ctx.save();
  ctx.translate(lookX * 0.5, lookY * 0.7);
  ellipse(ctx, x + 5, 281, rx * 0.52, 19.5, irisColor, pal.ink, 4);
  ellipse(ctx, x + 6, 281, rx * 0.28, 10.5, '#132a33');
  circle(ctx, x + 10, 273, 4.5, '#fff');
  circle(ctx, x, 290, 2.2, '#fff');
  ctx.restore();
  if (lid > 0.01) {
    ctx.fillStyle = pal.skin;
    ctx.fillRect(x - rx - 2, 244, rx * 2 + 4, lid * 78);
  }
  ctx.restore();
  if (lid > 0.9) {
    strokePath(ctx, `M${x - rx},284Q${x},312 ${x + rx},284`, pal.ink, 5);
  } else {
    foPath(
      ctx,
      `M${x - rx - 13},252L${x - rx + 4},257Q${x},232 ${x + rx + 2},266Q${x},246 ${x - rx},270Z`,
      pal.ink,
      pal.ink,
      3.5
    );
  }
}

// =========================================================================
// 1. MOMO (strawberry-girl-puppet-walk)
// =========================================================================

function drawMomoFront(
  ctx: CanvasRenderingContext2D,
  pal: Palette,
  st: RenderState
) {
  const { ink, skin, hair } = pal;
  const pink = '#f5a9c3';
  const shade = '#df87a6';
  const jean = '#668bab';
  const s = Math.sin(st.phase * TAU);

  ctx.save();
  ctx.translate(s * 9 * st.gait, -Math.abs(Math.cos(st.phase * TAU)) * 9 * st.gait);

  // Back hair
  ctx.save();
  ctx.translate(0, st.dy);
  rotateAt(ctx, 378, 120, Math.sin(st.time * 1.4) * 1.1, () => {
    drawPivot(ctx, 378, 120, st.pivots);
    foPath(
      ctx,
      'M378,40C280,40 228,95 226,200C224,300 235,370 218,440C205,495 222,510 212,560C205,605 180,635 182,668C205,685 232,672 240,650C245,682 285,668 292,630C300,648 325,635 330,600L430,600C440,640 462,655 476,632C485,675 522,685 534,652C548,685 572,678 579,650C545,625 540,590 552,550C565,500 520,470 532,400C542,330 532,270 530,200C526,95 475,40 378,40Z',
      hair,
      ink,
      4
    );
    strokePath(ctx, 'M240,650Q262,610 250,560M534,652Q505,610 515,550', ink, 4);
  });
  ctx.restore();

  // Legs (left & mirrored right)
  for (const [isRight, mir] of [[false, false], [true, true]] as const) {
    const v = (isRight ? -s : s) * st.gait;
    const lift = Math.max(0, v);
    const plant = Math.max(0, -v);
    ctx.save();
    if (mir) {
      ctx.translate(pal.limbMirrorAxis, 0);
      ctx.scale(-1, 1);
    }
    rotateAt(ctx, 335, 735, -2.5 * plant, () => {
      drawPivot(ctx, 335, 735, st.pivots);
      ctx.save();
      ctx.translate(0, 945);
      ctx.scale(1, 1 - 0.13 * lift + 0.025 * plant);
      ctx.translate(0, -945);
      drawPivot(ctx, 320, 945, st.pivots);
      ctx.save();
      ctx.translate(310, 1215);
      ctx.scale(1 + 0.07 * plant, 1 - 0.2 * lift + 0.07 * plant);
      ctx.translate(-310, -1215);
      drawPivot(ctx, 310, 1215, st.pivots);
      foPath(ctx, 'M280,1280C278,1250 288,1225 295,1205L340,1205C345,1235 352,1250 352,1282Q316,1305 280,1280Z', pink, ink);
      foPath(ctx, 'M281,1275C285,1248 347,1248 351,1275C358,1310 274,1310 281,1275Z', '#fff', ink);
      strokePath(ctx, 'M301,1220L333,1232M333,1220L301,1232M300,1237L334,1248M334,1237L300,1248', ink);
      ctx.restore();
      fillPath(ctx, 'M268,945C262,1040 250,1130 243,1220Q305,1242 372,1220C372,1130 369,1040 372,945Q320,915 268,945Z', jean);
      strokePath(ctx, 'M268,945C262,1040 250,1130 243,1220Q305,1242 372,1220C372,1130 369,1040 372,945M248,1195Q305,1214 370,1197M270,1170q18,20 45,18', ink);
      ctx.restore();
      fillPath(ctx, 'M311,715C300,730 293,750 292,762C285,820 275,880 268,945Q320,978 372,945C375,890 379,850 381,802L381,715Z', jean);
      strokePath(ctx, 'M292,760C283,820 275,880 268,945M372,945C375,890 379,850 381,802', ink);
    });
    if (!isRight) {
      foPath(ctx, 'M303,985C325,975 340,1000 322,1025Q303,1050 286,1025C265,998 282,975 303,985Z', '#e8485f', ink);
      foPath(ctx, 'M303,988Q290,995 282,983Q297,983 298,970Q308,977 306,983Q318,975 325,984Q315,996 303,988Z', '#6fae5a', ink);
      strokePath(ctx, 'M293,1005v2M307,1000v2M319,1008v2M298,1022v2M311,1018v2', '#fff', 4);
      foPath(ctx, 'M278,1115C240,1090 260,1065 278,1083C296,1065 316,1090 278,1115Z', pink, ink);
    } else {
      foPath(ctx, 'M284,1075C246,1050 266,1025 284,1043C302,1025 322,1050 284,1075Z', pink, ink);
    }
    ctx.restore();
  }

  // Torso (with hidden overlap flap behind jeans waistband!)
  ctx.save();
  ctx.translate(0, st.dy);
  fillPath(ctx, 'M310,620H452L458,750H304Z', skin);
  strokePath(ctx, 'M313,665Q308,690 304,720M449,665Q454,690 458,720', ink);
  foPath(ctx, 'M350,385L348,445L315,460L320,520H440L445,460L408,445L406,385Z', skin, ink);
  fillPath(ctx, 'M350,388Q376,415 406,388L406,412Q378,432 350,410Z', '#e2976f');
  foPath(ctx, 'M325,480L360,495L380,515L402,495L437,480L448,665Q381,676 314,665Z', '#fff', ink);
  foPath(ctx, 'M342,438C300,450 270,470 268,510L305,560L305,648Q340,656 370,648L370,505Z', pink, ink);
  foPath(ctx, 'M416,438C462,450 492,470 494,510L458,560L458,648Q425,656 392,648L392,505Z', pink, ink);
  fillPath(ctx, 'M307,628Q340,636 368,628V646Q340,653 307,646ZM394,628Q425,636 456,628V646Q425,653 394,646Z', shade);
  foPath(ctx, 'M342,430Q305,450 318,470Q340,495 370,510L372,490Q340,462 352,432ZM416,430Q453,450 444,470Q422,495 392,510L390,490Q420,462 406,432Z', pink, ink);
  strokePath(ctx, 'M370,510V655M392,510V655M346,490V575M411,490V575M318,630v17M334,632v18M350,632v18M412,632v18M428,632v18M444,630v17', ink);
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.setLineDash([1, 8]);
  ctx.stroke(P('M375,515V650M387,515V650'));
  ctx.restore();
  circle(ctx, 346, 575, 6, '#fff', ink, 4);
  circle(ctx, 411, 575, 6, '#fff', ink, 4);
  foPath(ctx, 'M437,522C460,515 462,540 437,558C412,540 414,515 437,522Z', '#e8485f', ink);
  strokePath(ctx, 'M430,533v1M443,531v1M437,544v1', '#fff', 3);
  foPath(ctx, 'M424,523Q437,520 437,509Q441,520 452,523Q437,533 424,523Z', '#6fae5a', ink);
  ctx.restore();

  // Hips / pelvis (drawn ON TOP of torso overlap flap!)
  fillPath(ctx, 'M310,688Q381,678 452,688C462,715 466,735 470,760Q465,815 381,795Q300,815 292,760C296,735 300,715 310,688Z', jean);
  strokePath(ctx, 'M292,762C296,735 300,715 310,688Q381,678 452,688C462,715 466,735 470,762M308,714Q381,704 454,714M381,716V795M381,775Q402,772 402,745V716M306,718Q315,755 350,745M456,718Q447,755 412,745M330,684v32M432,684v32', ink);
  circle(ctx, 385, 699, 7, '#fff', ink, 4);

  // Arms (left & mirrored right)
  for (const [isRight, mir] of [[false, false], [true, true]] as const) {
    const a = st.arms[isRight ? 1 : 0];
    ctx.save();
    ctx.translate(0, st.dy);
    if (mir) {
      ctx.translate(pal.limbMirrorAxis, 0);
      ctx.scale(-1, 1);
    }
    rotateAt(ctx, 294, 500, a[0], () => {
      drawPivot(ctx, 294, 500, st.pivots);
      circle(ctx, 256, 632, 34, pink, ink, 4);
      rotateAt(ctx, 256, 632, a[1], () => {
        drawPivot(ctx, 256, 632, st.pivots);
        rotateAt(ctx, 232, 752, a[2], () => {
          drawPivot(ctx, 232, 752, st.pivots);
          foPath(ctx, 'M218,745C205,775 188,800 190,825Q196,838 204,822L208,805L202,838Q208,848 216,835L224,815L220,840Q228,848 233,834L240,808Q246,825 253,820Q258,785 248,750Z', skin, ink);
          if (st.showPhone && isRight) drawPhone(ctx, ink, 770, st.phoneGlow);
        });
        fillPath(ctx, 'M222,632C222,587 290,587 290,632C296,690 285,730 258,760L212,750L203,728C195,695 222,665 222,632Z', pink);
        strokePath(ctx, 'M222,632C222,665 195,695 203,728L212,750M290,632C296,690 285,730 258,760M258,742Q266,725 280,715', ink);
        foPath(ctx, 'M210,742Q234,756 262,754L256,778Q228,782 206,766Z', shade, ink);
        strokePath(ctx, 'M220,752l-3,17M233,756l-2,19M246,757l-2,19', ink);
      });
      fillPath(ctx, 'M322,462C275,465 250,500 240,545C232,575 222,600 222,632C222,677 290,677 290,632C290,605 296,575 304,545L325,480Z', pink);
      strokePath(ctx, 'M322,462C275,465 250,500 240,545C232,575 222,600 222,632M290,632C290,605 296,575 304,540', ink);
    });
    ctx.restore();
  }

  // Head rig
  ctx.save();
  ctx.translate(0, st.dy);
  rotateAt(ctx, 378, 400, st.headTilt, () => {
    drawPivot(ctx, 378, 400, st.pivots);
    foPath(ctx, 'M255,200C255,130 305,100 376,100C448,100 497,130 498,205C500,250 503,290 492,325C475,382 430,409 378,409C325,409 278,384 260,328C250,295 255,245 255,200Z', skin, ink);
    ctx.save();
    ctx.globalAlpha = pal.blushAlpha;
    ellipse(ctx, 291, 330, 25, 15, pal.blush);
    ellipse(ctx, 463, 330, 25, 15, pal.blush);
    ctx.restore();
    strokePath(ctx, 'M372,318Q370,330 379,328', ink);

    drawFrontEye(ctx, 'momo', pal, st.lid, st.lookX, st.lookY, false);
    drawFrontEye(ctx, 'momo', pal, st.lid, st.lookX, st.lookY, true);
    drawMouth(ctx, st.mouth, ink);

    // Front hair + glossy highlights
    fillPath(ctx, 'M392,52C305,48 248,100 248,200L250,272C290,258 345,225 372,188C392,165 402,140 404,120Z', hair);
    fillPath(ctx, 'M392,52C465,52 505,105 503,205L501,262C488,232 470,212 445,200C420,188 405,155 404,120C385,100 378,75 392,52Z', hair);
    strokePath(ctx, 'M250,272C290,258 345,225 372,188C392,165 402,140 404,120C405,155 420,188 445,200C470,212 488,232 501,262', ink);
    strokePath(ctx, 'M288,110Q325,75 380,72M422,82Q455,92 472,115', '#77666b', 13);

    drawFrontBrow(ctx, 'momo', pal, st.browY, st.browTilt, false, st.pivots);
    drawFrontBrow(ctx, 'momo', pal, st.browY, st.browTilt, true, st.pivots);

    // Twin pastel pink notched bows
    rotateAt(ctx, 232, 180, Math.sin(st.time * 2.1) * 3, () => {
      drawPivot(ctx, 232, 180, st.pivots);
      foPath(ctx, 'M222,185Q212,280 191,386L212,374L230,388Q236,280 245,188ZM232,180L188,153V208ZM232,180L280,160L276,200Z', pink, ink);
      fillPath(ctx, 'M230,195Q226,290 214,368L224,375Q230,280 240,195Z', shade);
      circle(ctx, 232, 180, 10, shade, ink);
    });
    rotateAt(ctx, 520, 180, -Math.sin(st.time * 2.1 + 1) * 3, () => {
      drawPivot(ctx, 520, 180, st.pivots);
      foPath(ctx, 'M507,188Q516,280 522,388L540,374L561,386Q540,280 530,185ZM520,180L472,160L476,200ZM520,180L564,153V208Z', pink, ink);
      fillPath(ctx, 'M522,195Q526,290 538,368L530,377Q522,280 512,195Z', shade);
      circle(ctx, 520, 180, 10, shade, ink);
    });
  });
  ctx.restore();
  ctx.restore();
}

function drawMomoSide(ctx: CanvasRenderingContext2D, pal: Palette, st: RenderState) {
  const { ink, skin, hair } = pal;
  const pink = '#f5a9c3';
  const shade = '#df87a6';
  const jean = '#668bab';

  const S = 118 * st.gait;
  const a = footTarget(st.phase, S);
  const b = footTarget((st.phase + 0.5) % 1, S);
  const reach = (x: number) => Math.sqrt(Math.max(1, 494 * 494 - x * x));
  const hy = 1235 - Math.min(493, reach(a[0]), reach(b[0]));
  const lerpF = (f: [number, number, number], rest: number): [number, number, number] => [
    rest + (f[0] - rest) * st.gait,
    1235 + (f[1] - 1235) * st.gait,
    f[2] * st.gait,
  ];
  const nearIK = solveIK(385, hy, ...lerpF(a, 8));
  const farIK = solveIK(372, hy, ...lerpF(b, -12));
  const dy = hy - 742 - st.breath;
  const swing = Math.cos(st.phase * TAU) * st.gait;

  const drawLeg = (ik: ReturnType<typeof solveIK>, near: boolean) => {
    ctx.save();
    if (!near) ctx.filter = 'brightness(0.86)';
    ctx.translate(ik.hx, ik.hy);
    rotateAt(ctx, 0, 0, ik.hip, () => {
      const th = sideJeanPath(52, 40, 245);
      fillPath(ctx, th.fill, jean);
      strokePath(ctx, th.line, ink);
      ctx.save();
      ctx.translate(0, 245);
      rotateAt(ctx, 0, 0, ik.knee, () => {
        ctx.save();
        ctx.translate(0, 250);
        rotateAt(ctx, 0, 0, ik.ankle, () => {
          foPath(ctx, 'M-34,-30Q0,-42 28,-22Q45,0 80,12Q104,24 98,45H-38Q-48,5 -34,-30Z', pink, ink);
          foPath(ctx, 'M-42,42H100Q104,66 80,68H-30Q-46,64 -42,42Z', '#fff', ink);
          strokePath(ctx, 'M16,-20L34,-30M30,-6L50,-16M46,4L64,-6', ink);
        });
        ctx.restore();
        const sh = sideJeanPath(40, 58, 238);
        fillPath(ctx, sh.fill, jean);
        strokePath(ctx, sh.line, ink);
        if (near) {
          foPath(ctx, 'M10,45C35,35 48,65 30,88Q12,112 -6,86C-22,60 -10,38 10,45Z', '#e8485f', ink);
          foPath(ctx, 'M-5,48L10,40L12,28L19,42L35,48L12,56Z', '#6fae5a', ink);
          foPath(ctx, 'M5,165C-28,142 -10,120 5,137C22,120 40,142 5,165Z', pink, ink);
          strokePath(ctx, 'M-48,205Q0,222 52,208', ink);
        }
      });
      ctx.restore();
    });
    ctx.restore();
  };

  const drawArm = (x: number, d: number, near: boolean) => {
    const up = swing * d * 26;
    ctx.save();
    if (!near) ctx.filter = 'brightness(0.86)';
    ctx.translate(x, 492 + dy);
    rotateAt(ctx, 0, 0, up, () => {
      foPath(ctx, 'M-30,0C-34,45 -36,90 -32,130Q0,160 32,130C32,90 34,40 28,0Q0,-30 -30,0Z', pink, ink);
      ctx.save();
      ctx.translate(0, 130);
      rotateAt(ctx, 0, 0, -10 - Math.max(0, -up) * 0.6, () => {
        ctx.save();
        ctx.translate(0, 118);
        rotateAt(ctx, 0, 0, up * 0.2, () => {
          foPath(ctx, 'M-18,-8C-22,25 -16,55 -2,70Q8,74 8,58L10,40Q24,52 30,45Q28,25 18,10L17,-8Z', skin, ink);
        });
        ctx.restore();
        circle(ctx, 0, 0, 30, pink);
        fillPath(ctx, 'M-30,0C-40,45 -40,80 -24,100H24C40,80 36,40 30,0Z', pink);
        strokePath(ctx, 'M-30,0C-40,45 -40,80 -24,100M30,0C36,40 40,80 24,100', ink);
        foPath(ctx, 'M-24,98Q0,108 24,98L20,120Q0,128 -20,120Z', shade, ink);
      });
      ctx.restore();
    });
    ctx.restore();
  };

  // Back hair
  ctx.save();
  ctx.translate(0, dy);
  rotateAt(ctx, 360, 130, 5 * st.gait + Math.sin(st.phase * TAU * 2) * 2 * st.gait, () => {
    foPath(ctx, 'M385,45C270,40 220,130 232,250C240,340 215,430 220,500C225,570 185,610 160,665Q200,682 228,660Q232,695 275,672Q290,705 325,668Q360,690 382,650C350,590 395,500 390,420L470,220C470,110 450,50 385,45Z', hair, ink);
  });
  ctx.restore();

  drawArm(380, -1, false);
  drawLeg(farIK, false);
  drawLeg(nearIK, true);

  // Torso & hips
  ctx.save();
  ctx.translate(0, dy);
  foPath(ctx, 'M360,385V460H410V392Z', skin, ink);
  fillPath(ctx, 'M328,610H425V720H328Z', skin);
  foPath(ctx, 'M335,500L425,480L428,665Q380,678 330,665Z', '#fff', ink);
  foPath(ctx, 'M352,440C305,455 310,540 325,640Q375,655 418,640L416,590Q450,540 420,470L400,440Q380,470 352,440Z', pink, ink);
  foPath(ctx, 'M360,432C300,420 278,455 295,500Q330,505 368,462Z', pink, ink);
  foPath(ctx, 'M325,625Q375,640 418,625V648Q375,662 325,648Z', shade, ink);
  strokePath(ctx, 'M405,455V640M392,465V560', ink);
  foPath(ctx, 'M420,515C438,508 442,532 424,550C408,535 406,510 420,515Z', '#e8485f', ink);
  foPath(ctx, 'M330,690Q378,682 424,690Q440,740 428,780Q378,815 328,780Q312,735 330,690Z', jean, ink);
  strokePath(ctx, 'M330,712Q378,704 427,712M395,712Q392,745 424,748', ink);
  ctx.restore();

  drawArm(372, 1, true);

  // Side head
  ctx.save();
  ctx.translate(0, dy);
  rotateAt(ctx, 385, 400, Math.sin(st.phase * TAU * 2) * st.gait + st.headTilt * 0.4, () => {
    foPath(ctx, 'M300,190C310,110 450,90 488,180C500,215 492,255 500,285L514,318Q510,330 494,330Q495,375 450,400Q400,420 355,385C310,350 295,270 300,190Z', skin, ink);
    ctx.save();
    ctx.globalAlpha = pal.blushAlpha;
    ellipse(ctx, 424, 338, 23, 15, pal.blush);
    ctx.restore();
    drawSideEye(ctx, 452, 25, pal.iris, pal, st.lid, st.lookX, st.lookY);
    ctx.save();
    ctx.translate(0, st.browY);
    rotateAt(ctx, 453, 222, st.browTilt * 0.4, () => {
      strokePath(ctx, 'M426,230Q452,214 480,226', ink);
    });
    ctx.restore();
    ctx.save();
    ctx.translate(473, 361);
    ctx.scale(0.5, 0.62);
    ctx.translate(-378, -361);
    drawMouth(ctx, st.mouth, ink);
    ctx.restore();
    foPath(ctx, 'M390,48C290,48 238,115 248,230C255,320 290,390 280,480C275,540 295,570 320,590C305,520 345,460 335,380L332,270Q345,250 362,268Q372,225 410,190Q435,165 440,130Q450,190 497,230C515,130 475,48 390,48Z', hair, ink);
    foPath(ctx, 'M335,268C300,250 292,330 338,330', skin, ink);
    foPath(ctx, 'M350,250Q372,330 362,420Q358,470 382,500Q335,480 340,410Q345,330 330,265Z', hair, ink);
    strokePath(ctx, 'M330,95Q370,68 420,76', '#77666b', 12);
    rotateAt(ctx, 335, 190, 9 * st.gait + Math.sin(st.time * 3) * 3, () => {
      foPath(ctx, 'M327,195Q325,280 300,370L318,358L332,372Q345,280 343,195ZM335,190L295,165V212ZM335,190L378,170L376,212Z', pink, ink);
      circle(ctx, 335, 190, 10, shade, ink);
    });
  });
  ctx.restore();
}

// =========================================================================
// 2. TORI (yellow-dress-girl-puppet)
// =========================================================================

function drawToriFront(ctx: CanvasRenderingContext2D, pal: Palette, st: RenderState) {
  const { ink, skin, hair } = pal;
  const dress = '#fcc84a';
  const sock = '#fbe3e6';
  const s = Math.sin(st.phase * TAU);

  ctx.save();
  ctx.translate(s * 9 * st.gait, -Math.abs(Math.cos(st.phase * TAU)) * 9 * st.gait);

  // Back hair bun
  ctx.save();
  ctx.translate(0, st.dy);
  rotateAt(ctx, 378, 105, Math.sin(st.time * 1.4) * 1.1, () => {
    drawPivot(ctx, 378, 105, st.pivots);
    ellipse(ctx, 377, 74, 58, 40, hair, ink, 4);
    strokePath(ctx, 'M345,48Q328,75 345,103M377,36Q362,70 372,104M410,48Q428,72 412,102M322,80q-14,2 -18,14M433,78q14,2 20,14', ink);
  });
  ctx.restore();

  // Legs
  for (const [isRight, mir] of [[false, false], [true, true]] as const) {
    const v = (isRight ? -s : s) * st.gait;
    const lift = Math.max(0, v);
    const plant = Math.max(0, -v);
    ctx.save();
    if (mir) {
      ctx.translate(pal.limbMirrorAxis, 0);
      ctx.scale(-1, 1);
    }
    rotateAt(ctx, 330, 850, -2.5 * plant, () => {
      drawPivot(ctx, 330, 850, st.pivots);
      ctx.save();
      ctx.translate(0, 1050);
      ctx.scale(1, 1 - 0.13 * lift + 0.025 * plant);
      ctx.translate(0, -1050);
      drawPivot(ctx, 325, 1050, st.pivots);
      ctx.save();
      ctx.translate(320, 1205);
      ctx.scale(1 + 0.07 * plant, 1 - 0.2 * lift + 0.07 * plant);
      ctx.translate(-320, -1205);
      drawPivot(ctx, 320, 1205, st.pivots);
      foPath(ctx, 'M302,1210H345C350,1245 356,1260 355,1275H279C280,1245 298,1240 302,1210Z', dress, ink);
      foPath(ctx, 'M279,1275C285,1245 350,1245 355,1275C362,1312 273,1312 279,1275Z', sock, ink);
      strokePath(ctx, 'M306,1220h34M304,1232h36M301,1244h40', ink);
      ctx.restore();
      fillPath(ctx, 'M296,1050C292,1100 304,1150 303,1175H340C343,1120 352,1090 350,1050Z', skin);
      strokePath(ctx, 'M296,1050C292,1100 304,1150 303,1175M350,1050C352,1090 343,1120 340,1175', ink);
      foPath(ctx, 'M302,1172Q321,1178 341,1172L343,1212Q322,1220 302,1212Z', '#fff', ink);
      ctx.restore();
      circle(ctx, 323, 1050, 27, skin);
      fillPath(ctx, 'M292,850C290,930 297,990 296,1050H350C350,990 362,930 364,850Z', skin);
      strokePath(ctx, 'M292,850C290,930 297,990 296,1050M364,850C362,930 350,990 350,1050', ink);
    });
    ctx.restore();
  }

  // Torso
  ctx.save();
  ctx.translate(0, st.dy);
  foPath(ctx, 'M354,385C355,430 345,448 312,460C285,470 272,490 270,540H486C484,490 470,470 444,460C412,448 402,430 402,385Z', skin, ink);
  foPath(ctx, 'M300,540H456C452,600 448,630 462,660Q440,690 378,680Q316,690 294,660C308,630 304,600 300,540Z', dress, ink);
  fillPath(ctx, 'M308,660H448L452,720H304Z', dress);
  foPath(ctx, 'M268,496Q378,515 490,496Q505,525 527,545Q505,560 488,548Q470,580 442,564Q410,582 378,564Q345,582 314,564Q286,580 268,548Q250,562 234,546Q255,525 268,496Z', dress, ink);
  strokePath(ctx, 'M310,515l-6,32M346,520l-2,30M410,520l2,30M448,515l6,32', ink);
  ctx.restore();

  // Skirt / hips
  foPath(ctx, 'M310,688C285,730 270,780 258,850H498C486,780 472,730 448,688Z', dress, ink);
  foPath(ctx, 'M262,790C250,820 245,840 238,872Q260,890 290,870Q325,895 362,872Q400,895 436,872Q470,890 490,868Q505,878 518,868C505,830 495,805 488,790Q378,815 262,790Z', dress, ink);
  foPath(ctx, 'M245,862C240,885 235,900 228,915Q255,945 290,930Q325,960 365,942Q400,965 438,942Q470,955 495,930Q515,938 533,918C522,895 515,880 510,860Q470,890 436,872Q400,895 362,872Q325,895 290,870Q265,885 245,862Z', dress, ink);
  foPath(ctx, 'M308,672Q378,664 450,672V694Q378,686 308,694Z', dress, ink);
  strokePath(ctx, 'M330,700l-8,32M378,698v28M426,700l8,32M300,900l-8,30M378,905v35M456,900l8,30', ink);

  // Arms
  for (const [isRight, mir] of [[false, false], [true, true]] as const) {
    const a = st.arms[isRight ? 1 : 0];
    ctx.save();
    ctx.translate(0, st.dy);
    if (mir) {
      ctx.translate(pal.limbMirrorAxis, 0);
      ctx.scale(-1, 1);
    }
    rotateAt(ctx, 290, 525, a[0], () => {
      drawPivot(ctx, 290, 525, st.pivots);
      circle(ctx, 262, 648, 18, skin);
      rotateAt(ctx, 262, 648, a[1], () => {
        drawPivot(ctx, 262, 648, st.pivots);
        rotateAt(ctx, 232, 765, a[2], () => {
          drawPivot(ctx, 232, 765, st.pivots);
          foPath(ctx, 'M220,755C205,780 190,800 188,838Q196,848 204,832L213,810L207,842Q215,852 222,836L228,815L228,838Q236,844 240,830L244,808L250,822Q260,825 256,805Q255,780 245,765Z', skin, ink);
          if (st.showPhone && isRight) drawPhone(ctx, ink, 775, st.phoneGlow);
        });
        fillPath(ctx, 'M244,648C240,690 222,735 220,762H245C255,725 275,690 280,648Z', skin);
        strokePath(ctx, 'M244,648C240,690 222,735 220,762M280,648C275,690 255,725 245,765', ink);
      });
      fillPath(ctx, 'M268,540C255,580 250,615 244,648H280C285,615 292,590 300,550Z', skin);
      strokePath(ctx, 'M244,648C248,625 250,610 253,595M280,648C283,625 288,605 296,575', ink);
      foPath(ctx, 'M300,520C270,515 245,545 242,600Q228,615 232,628Q245,622 250,634Q262,628 270,640Q280,630 292,636Q298,625 290,610L304,555Z', dress, ink);
      strokePath(ctx, 'M243,601Q265,615 290,610', ink);
    });
    ctx.restore();
  }

  // Head rig
  ctx.save();
  ctx.translate(0, st.dy);
  rotateAt(ctx, 378, 405, st.headTilt, () => {
    drawPivot(ctx, 378, 405, st.pivots);
    foPath(ctx, 'M250,285C215,255 205,320 232,335Q245,345 262,335M506,285C541,255 551,320 524,335Q511,345 494,335', skin, ink);
    foPath(ctx, 'M245,220C245,130 300,105 378,105C456,105 511,130 511,220C511,340 470,410 378,412C286,410 245,340 245,220Z', skin, ink);
    ctx.save();
    ctx.globalAlpha = pal.blushAlpha;
    ellipse(ctx, 291, 327, 25, 15, pal.blush);
    ellipse(ctx, 465, 327, 25, 15, pal.blush);
    ctx.restore();
    strokePath(ctx, 'M374,320Q368,332 382,330', ink);

    drawFrontEye(ctx, 'tori', pal, st.lid, st.lookX, st.lookY, false);
    drawFrontEye(ctx, 'tori', pal, st.lid, st.lookX, st.lookY, true);
    ctx.save();
    ctx.translate(378, pal.mouthY);
    ctx.scale(pal.mouthScale, pal.mouthScale);
    ctx.translate(-378, -362);
    drawMouth(ctx, st.mouth, ink);
    ctx.restore();

    foPath(ctx, 'M236,272C228,150 290,98 378,98C466,98 530,150 520,272L498,265C500,225 490,195 450,172Q425,180 415,170Q405,200 385,205Q392,185 385,165C360,200 320,215 285,218C262,232 255,250 258,270Z', hair, ink);
    strokePath(ctx, 'M335,135Q375,150 418,132', ink);
    strokePath(ctx, 'M292,135Q325,108 375,110', '#c08a68', 12);
    foPath(ctx, 'M256,188L304,166L311,181L263,204Z', '#8fe0c0', ink);
    foPath(ctx, 'M268,218L316,196L322,211L275,234Z', '#ffdb4d', ink);

    drawFrontBrow(ctx, 'tori', pal, st.browY, st.browTilt, false, st.pivots);
    drawFrontBrow(ctx, 'tori', pal, st.browY, st.browTilt, true, st.pivots);

    // Gold hoop earrings
    rotateAt(ctx, 243, 333, Math.sin(st.time * 2.1) * 5, () => {
      drawPivot(ctx, 243, 333, st.pivots);
      ellipse(ctx, 247, 350, 13, 18, null, ink, 13);
      ellipse(ctx, 247, 350, 13, 18, null, '#ffcb3d', 6);
    });
    rotateAt(ctx, 513, 333, -Math.sin(st.time * 2.1 + 1) * 5, () => {
      drawPivot(ctx, 513, 333, st.pivots);
      ellipse(ctx, 509, 350, 13, 18, null, ink, 13);
      ellipse(ctx, 509, 350, 13, 18, null, '#ffcb3d', 6);
    });
  });
  ctx.restore();
  ctx.restore();
}

function drawToriSide(ctx: CanvasRenderingContext2D, pal: Palette, st: RenderState) {
  const { ink, skin, hair } = pal;
  const dress = '#fcc84a';
  const sock = '#fbe3e6';

  const S = 118 * st.gait;
  const a = footTarget(st.phase, S);
  const b = footTarget((st.phase + 0.5) % 1, S);
  const reach = (x: number) => Math.sqrt(Math.max(1, 494 * 494 - x * x));
  const hy = 1235 - Math.min(493, reach(a[0]), reach(b[0]));
  const lerpF = (f: [number, number, number], rest: number): [number, number, number] => [
    rest + (f[0] - rest) * st.gait,
    1235 + (f[1] - 1235) * st.gait,
    f[2] * st.gait,
  ];
  const nearIK = solveIK(385, hy, ...lerpF(a, 8));
  const farIK = solveIK(372, hy, ...lerpF(b, -12));
  const dy = hy - 742 - st.breath;
  const swing = Math.cos(st.phase * TAU) * st.gait;

  const drawLeg = (ik: ReturnType<typeof solveIK>, near: boolean) => {
    ctx.save();
    if (!near) ctx.filter = 'brightness(0.88)';
    ctx.translate(ik.hx, ik.hy);
    rotateAt(ctx, 0, 0, ik.hip, () => {
      drawSideTube(ctx, 34, 24, 245, skin, ink);
      ctx.save();
      ctx.translate(0, 245);
      rotateAt(ctx, 0, 0, ik.knee, () => {
        ctx.save();
        ctx.translate(0, 250);
        rotateAt(ctx, 0, 0, ik.ankle, () => {
          foPath(ctx, 'M-26,-12H20Q40,8 80,18Q104,30 98,45H-34Q-42,10 -26,-12Z', dress, ink);
          foPath(ctx, 'M-38,42H100Q104,68 80,70H-26Q-44,66 -38,42Z', sock, ink);
          strokePath(ctx, 'M14,0L32,-4M28,10L46,6M44,18L60,14', ink);
        });
        ctx.restore();
        drawSideTube(ctx, 24, 17, 225, skin, ink);
        foPath(ctx, 'M-18,210H18L20,246Q0,254 -20,246Z', '#fff', ink);
      });
      ctx.restore();
    });
    ctx.restore();
  };

  const drawArm = (x: number, d: number, near: boolean) => {
    const up = swing * d * 26;
    ctx.save();
    if (!near) ctx.filter = 'brightness(0.88)';
    ctx.translate(x, 492 + dy);
    rotateAt(ctx, 0, 0, up, () => {
      drawSideTube(ctx, 20, 18, 130, skin, ink);
      foPath(ctx, 'M-26,-4C-20,-30 24,-28 28,2L36,78Q24,70 16,86Q4,74 -8,88Q-18,76 -34,82Z', dress, ink);
      ctx.save();
      ctx.translate(0, 130);
      rotateAt(ctx, 0, 0, -10 - Math.max(0, -up) * 0.6, () => {
        ctx.save();
        ctx.translate(0, 118);
        rotateAt(ctx, 0, 0, up * 0.2, () => {
          foPath(ctx, 'M-12,-6C-18,25 -14,55 -2,70Q10,72 8,55L10,38Q24,50 28,42Q26,22 14,8L12,-6Z', skin, ink);
        });
        ctx.restore();
        drawSideTube(ctx, 18, 13, 118, skin, ink);
      });
      ctx.restore();
    });
    ctx.restore();
  };

  // Hair bun
  ctx.save();
  ctx.translate(0, dy);
  rotateAt(ctx, 330, 135, 5 * st.gait + Math.sin(st.phase * TAU * 2) * 2 * st.gait, () => {
    rotateAt(ctx, 315, 100, -30, () => {
      ellipse(ctx, 315, 100, 52, 42, hair, ink, 4);
    });
    strokePath(ctx, 'M285,80Q270,110 295,135M320,62Q300,95 325,135', ink);
  });
  ctx.restore();

  drawArm(380, -1, false);
  drawLeg(farIK, false);
  drawLeg(nearIK, true);

  ctx.save();
  ctx.translate(0, dy);
  foPath(ctx, 'M362,385C365,440 340,450 340,520V560H430C440,500 410,460 406,390Z', skin, ink);
  foPath(ctx, 'M338,540H428Q448,585 420,640L422,715H338Q350,620 338,540Z', dress, ink);
  foPath(ctx, 'M336,495Q390,515 425,492Q455,520 462,555Q440,572 425,558Q405,580 385,562Q360,580 340,560Q325,570 312,552Q330,528 336,495Z', dress, ink);
  foPath(ctx, 'M338,690H425C450,750 470,820 484,870H275C300,820 320,750 338,690Z', dress, ink);
  foPath(ctx, 'M282,850L262,918Q290,945 320,928Q350,955 385,936Q420,958 448,935Q475,948 497,918L478,850Q450,885 420,865Q385,895 350,868Q315,890 282,850Z', dress, ink);
  foPath(ctx, 'M336,674H425V695H336Z', dress, ink);
  strokePath(ctx, 'M355,700l-8,35M405,700l10,35', ink);
  ctx.restore();

  drawArm(372, 1, true);

  ctx.save();
  ctx.translate(0, dy);
  rotateAt(ctx, 385, 400, Math.sin(st.phase * TAU * 2) * st.gait + st.headTilt * 0.4, () => {
    foPath(ctx, 'M300,190C310,110 450,90 488,180C500,215 492,255 500,285L514,318Q510,330 494,330Q495,375 450,400Q420,415 385,405C320,385 295,290 300,190Z', skin, ink);
    ctx.save();
    ctx.globalAlpha = pal.blushAlpha;
    ellipse(ctx, 428, 338, 23, 15, pal.blush);
    ctx.restore();
    drawSideEye(ctx, 450, 26, pal.iris, pal, st.lid, st.lookX, st.lookY);
    ctx.save();
    ctx.translate(0, st.browY);
    rotateAt(ctx, 453, 222, st.browTilt * 0.4, () => {
      strokePath(ctx, 'M424,228Q450,212 480,224', ink);
    });
    ctx.restore();
    ctx.save();
    ctx.translate(473, 361);
    ctx.scale(0.5, 0.62);
    ctx.translate(-378, -361);
    drawMouth(ctx, st.mouth, ink);
    ctx.restore();
    foPath(ctx, 'M300,330C255,300 240,230 260,170C285,110 340,95 390,100C455,108 495,150 500,215Q455,205 440,165Q430,200 400,205Q410,185 405,170Q385,215 355,230L358,265Q320,255 325,330Z', hair, ink);
    strokePath(ctx, 'M310,135Q350,108 410,118', '#c08a68', 12);
    foPath(ctx, 'M350,268C312,252 305,335 355,332', skin, ink);
    strokePath(ctx, 'M345,285Q325,295 342,312', ink);
    foPath(ctx, 'M352,180L400,160L406,174L358,194Z', '#8fe0c0', ink);
    foPath(ctx, 'M362,206L408,188L414,202L368,221Z', '#ffdb4d', ink);
    rotateAt(ctx, 340, 332, 6 * st.gait + Math.sin(st.time * 3) * 5, () => {
      ellipse(ctx, 340, 350, 14, 19, null, ink, 13);
      ellipse(ctx, 340, 350, 14, 19, null, '#ffcb3d', 6);
    });
  });
  ctx.restore();
}

// =========================================================================
// 3. MS. COLE (red-bob-glasses-puppet)
// =========================================================================

function drawMsColeFront(ctx: CanvasRenderingContext2D, pal: Palette, st: RenderState) {
  const { ink, skin, hair } = pal;
  const cardi = '#d9a63a';
  const rib = '#c08f2c';
  const s = Math.sin(st.phase * TAU);

  ctx.save();
  ctx.translate(s * 9 * st.gait, -Math.abs(Math.cos(st.phase * TAU)) * 9 * st.gait);

  // Back hair bob
  ctx.save();
  ctx.translate(0, st.dy);
  rotateAt(ctx, 378, 110, Math.sin(st.time * 1.4) * 1.1, () => {
    drawPivot(ctx, 378, 110, st.pivots);
    foPath(ctx, 'M378,56C260,56 215,140 214,250C214,330 195,380 188,405Q230,445 295,440Q310,425 315,400H441Q448,425 462,442Q525,445 568,405C560,380 542,330 542,250C541,140 496,56 378,56Z', hair, ink);
  });
  ctx.restore();

  // Legs
  for (const [isRight, mir] of [[false, false], [true, true]] as const) {
    const v = (isRight ? -s : s) * st.gait;
    const lift = Math.max(0, v);
    const plant = Math.max(0, -v);
    ctx.save();
    if (mir) {
      ctx.translate(pal.limbMirrorAxis, 0);
      ctx.scale(-1, 1);
    }
    rotateAt(ctx, 335, 850, -2.5 * plant, () => {
      drawPivot(ctx, 335, 850, st.pivots);
      ctx.save();
      ctx.translate(0, 1050);
      ctx.scale(1, 1 - 0.13 * lift + 0.025 * plant);
      ctx.translate(0, -1050);
      drawPivot(ctx, 328, 1050, st.pivots);
      ctx.save();
      ctx.translate(320, 1205);
      ctx.scale(1 + 0.07 * plant, 1 - 0.2 * lift + 0.07 * plant);
      ctx.translate(-320, -1205);
      drawPivot(ctx, 320, 1205, st.pivots);
      foPath(ctx, 'M300,1248C290,1262 284,1285 292,1296Q325,1312 356,1296C364,1280 350,1258 348,1248Q325,1275 300,1248Z', '#6f9460', ink);
      ctx.restore();
      fillPath(ctx, 'M306,1050L307,1200Q300,1240 303,1258Q325,1278 346,1256Q348,1235 343,1200L348,1050Z', skin);
      strokePath(ctx, 'M307,1100V1200Q300,1240 303,1256M346,1100L343,1200Q348,1235 346,1254', ink);
      ctx.restore();
    });
    ctx.restore();
  }

  // Torso blouse
  ctx.save();
  ctx.translate(0, st.dy);
  foPath(ctx, 'M354,385V445L320,470V520H440V470L405,445V385Z', skin, ink);
  foPath(ctx, 'M320,455Q380,478 438,455L425,600Q418,640 432,720H328Q345,640 335,600Z', '#f8eeda', ink);
  strokePath(ctx, 'M350,590Q380,615 412,590M358,660l12,14M402,660l-12,14', ink);
  ctx.restore();

  // Pleated terracotta skirt
  ctx.save();
  ctx.translate(378, 680);
  ctx.transform(1, 0, Math.tan(rad(s * 1.8 * st.gait)), 1, 0, 0);
  ctx.translate(-378, -680);
  foPath(ctx, 'M325,678Q378,670 432,678C480,730 500,900 542,1140Q510,1165 470,1152Q430,1175 378,1166Q320,1178 290,1162Q250,1168 222,1138C250,950 270,740 325,678Z', '#bf6147', ink);
  fillPath(ctx, 'M300,940L282,1158L320,1166ZM378,960L364,1165H394ZM458,940L440,1164L478,1150Z', '#a8503c');
  strokePath(ctx, 'M300,900L282,1158M378,920V1164M460,900L476,1150M322,692Q378,684 436,692', ink);
  ctx.restore();

  // Mustard cardigan + signature beaded necklace!
  ctx.save();
  ctx.translate(0, st.dy);
  foPath(ctx, 'M352,448C310,460 285,480 275,520L290,620C285,690 268,750 266,788Q300,802 334,798C340,700 345,650 345,590C345,540 335,490 352,448ZM406,448C448,460 473,480 483,520L468,620C473,690 490,750 492,788Q460,802 424,798C418,700 413,650 413,590C413,540 423,490 406,448Z', cardi, ink);
  strokePath(ctx, 'M338,470C355,540 325,650 322,798M420,470C403,540 433,650 436,798M267,765Q300,778 326,772M432,772Q460,778 491,765M280,772v18M296,776v20M312,776v20M446,776v20M462,776v20M478,772v18', ink);
  const beads: Array<[number, number, number, string]> = [
    [344, 436, 9, '#d9a63a'],
    [412, 436, 9, '#d9a63a'],
    [340, 452, 10, '#b9533f'],
    [418, 452, 10, '#b9533f'],
    [340, 469, 10, '#b9533f'],
    [417, 469, 10, '#b9533f'],
    [346, 487, 11, '#5f8a55'],
    [412, 487, 11, '#5f8a55'],
    [359, 503, 12, '#d9a63a'],
    [399, 503, 12, '#d9a63a'],
    [379, 511, 13, '#b9533f'],
  ];
  for (const [bx, by, br, col] of beads) circle(ctx, bx, by, br, col, ink, 4);
  ctx.restore();

  // Arms
  for (const [isRight, mir] of [[false, false], [true, true]] as const) {
    const a = st.arms[isRight ? 1 : 0];
    ctx.save();
    ctx.translate(0, st.dy);
    if (mir) {
      ctx.translate(pal.limbMirrorAxis, 0);
      ctx.scale(-1, 1);
    }
    rotateAt(ctx, 290, 525, a[0], () => {
      drawPivot(ctx, 290, 525, st.pivots);
      circle(ctx, 255, 648, 28, cardi);
      rotateAt(ctx, 255, 648, a[1], () => {
        drawPivot(ctx, 255, 648, st.pivots);
        rotateAt(ctx, 232, 765, a[2], () => {
          drawPivot(ctx, 232, 765, st.pivots);
          foPath(ctx, 'M220,755C205,780 190,800 188,838Q196,848 204,832L213,810L207,842Q215,852 222,836L228,815L228,838Q236,844 240,830L244,808L250,822Q260,825 256,805Q255,780 245,765Z', skin, ink);
          if (st.showPhone && isRight) drawPhone(ctx, ink, 775, st.phoneGlow);
        });
        fillPath(ctx, 'M228,645L212,745L258,758L284,655Z', cardi);
        strokePath(ctx, 'M228,645L212,745M284,655L258,758', ink);
        foPath(ctx, 'M212,738Q235,752 262,752L258,774Q232,776 208,762Z', rib, ink);
        strokePath(ctx, 'M222,748l-4,16M235,752l-3,20M248,754l-2,19', ink);
      });
      fillPath(ctx, 'M320,462C270,480 260,540 250,580L228,645L284,655C292,625 300,590 308,560Z', cardi);
      strokePath(ctx, 'M320,462C270,480 260,540 250,580L228,645M284,655C292,625 300,590 306,562M255,630l20,-12', ink);
    });
    ctx.restore();
  }

  // Head rig
  ctx.save();
  ctx.translate(0, st.dy);
  rotateAt(ctx, 378, 405, st.headTilt, () => {
    drawPivot(ctx, 378, 405, st.pivots);
    foPath(ctx, 'M250,200C250,130 300,110 378,110C456,110 506,130 506,200C506,330 460,405 378,408C296,405 250,330 250,200Z', skin, ink);
    ctx.save();
    ctx.globalAlpha = pal.blushAlpha;
    ellipse(ctx, 291, 327, 25, 15, pal.blush);
    ellipse(ctx, 465, 327, 25, 15, pal.blush);
    ctx.restore();
    strokePath(ctx, 'M374,320Q368,332 382,330', ink);

    drawFrontEye(ctx, 'msCole', pal, st.lid, st.lookX, st.lookY, false);
    drawFrontEye(ctx, 'msCole', pal, st.lid, st.lookX, st.lookY, true);
    ctx.save();
    ctx.translate(378, pal.mouthY);
    ctx.scale(pal.mouthScale, pal.mouthScale);
    ctx.translate(-378, -362);
    drawMouth(ctx, st.mouth, ink);
    ctx.restore();

    foPath(ctx, 'M378,56C262,56 218,140 215,250C212,340 200,385 188,408Q225,440 262,443C245,380 250,300 262,240L266,200Q290,212 310,200L320,170L316,202Q345,214 372,200L378,165L382,200Q410,215 438,202L436,170L448,200Q470,212 490,202L494,240C506,300 511,380 494,443Q532,440 568,408C556,385 544,340 541,250C538,140 494,56 378,56Z', hair, ink);
    strokePath(ctx, 'M285,112Q330,78 378,86M410,84Q455,90 480,125', '#e05a50', 13);

    drawFrontBrow(ctx, 'msCole', pal, st.browY, st.browTilt, false, st.pivots);
    drawFrontBrow(ctx, 'msCole', pal, st.browY, st.browTilt, true, st.pivots);

    // Signature red cat-eye glasses
    const gd = 'M242,238Q300,226 355,258Q362,325 312,326Q260,322 252,262ZM514,238Q456,226 401,258Q394,325 444,326Q496,322 504,262ZM355,262Q378,250 401,262';
    strokePath(ctx, gd, ink, 18);
    strokePath(ctx, gd, '#c43a35', 10);
  });
  ctx.restore();
  ctx.restore();
}

function drawMsColeSide(ctx: CanvasRenderingContext2D, pal: Palette, st: RenderState) {
  const { ink, skin, hair } = pal;
  const cardi = '#d9a63a';
  const rib = '#c08f2c';

  const S = 118 * st.gait;
  const a = footTarget(st.phase, S);
  const b = footTarget((st.phase + 0.5) % 1, S);
  const reach = (x: number) => Math.sqrt(Math.max(1, 494 * 494 - x * x));
  const hy = 1235 - Math.min(493, reach(a[0]), reach(b[0]));
  const lerpF = (f: [number, number, number], rest: number): [number, number, number] => [
    rest + (f[0] - rest) * st.gait,
    1235 + (f[1] - 1235) * st.gait,
    f[2] * st.gait,
  ];
  const nearIK = solveIK(385, hy, ...lerpF(a, 8));
  const farIK = solveIK(372, hy, ...lerpF(b, -12));
  const F = 385 + Math.max(80, Math.max(a[0], b[0]) * st.gait * 0.9 + 55);
  const R = 385 - Math.max(90, -Math.min(a[0], b[0]) * st.gait * 0.9 + 55);
  const dy = hy - 742 - st.breath;
  const swing = Math.cos(st.phase * TAU) * st.gait;

  const drawLeg = (ik: ReturnType<typeof solveIK>, near: boolean) => {
    ctx.save();
    if (!near) ctx.filter = 'brightness(0.88)';
    ctx.translate(ik.hx, ik.hy);
    rotateAt(ctx, 0, 0, ik.hip, () => {
      drawSideTube(ctx, 34, 24, 245, skin, ink);
      ctx.save();
      ctx.translate(0, 245);
      rotateAt(ctx, 0, 0, ik.knee, () => {
        ctx.save();
        ctx.translate(0, 250);
        rotateAt(ctx, 0, 0, ik.ankle, () => {
          foPath(ctx, 'M-24,8Q-44,40 -32,64Q20,76 90,66Q112,50 80,36Q40,34 24,8Q0,32 -24,8Z', '#6f9460', ink);
        });
        ctx.restore();
        drawSideTube(ctx, 24, 17, 225, skin, ink);
      });
      ctx.restore();
    });
    ctx.restore();
  };

  const drawArm = (x: number, d: number, near: boolean) => {
    const up = swing * d * 26;
    ctx.save();
    if (!near) ctx.filter = 'brightness(0.88)';
    ctx.translate(x, 492 + dy);
    rotateAt(ctx, 0, 0, up, () => {
      drawSideTube(ctx, 32, 24, 130, cardi, ink);
      ctx.save();
      ctx.translate(0, 130);
      rotateAt(ctx, 0, 0, -10 - Math.max(0, -up) * 0.6, () => {
        ctx.save();
        ctx.translate(0, 118);
        rotateAt(ctx, 0, 0, up * 0.2, () => {
          foPath(ctx, 'M-12,-6C-18,25 -14,55 -2,70Q10,72 8,55L10,38Q24,50 28,42Q26,22 14,8L12,-6Z', skin, ink);
        });
        ctx.restore();
        drawSideTube(ctx, 24, 20, 112, cardi, ink);
        foPath(ctx, 'M-22,104H22L18,126H-18Z', rib, ink);
      });
      ctx.restore();
    });
    ctx.restore();
  };

  ctx.save();
  ctx.translate(0, dy);
  rotateAt(ctx, 380, 130, 5 * st.gait + Math.sin(st.phase * TAU * 2) * 2 * st.gait, () => {
    foPath(ctx, 'M385,70C290,70 255,150 260,250C262,330 245,390 232,415Q290,455 370,435L420,200Z', hair, ink);
  });
  ctx.restore();

  drawArm(380, -1, false);
  drawLeg(farIK, false);
  drawLeg(nearIK, true);

  ctx.save();
  ctx.translate(0, dy);
  foPath(ctx, 'M362,385V460H406V390Z', skin, ink);
  foPath(ctx, 'M345,450Q390,470 418,450Q450,540 420,620L425,715H340Z', '#f8eeda', ink);
  foPath(ctx, `M335,678H425C445,780 ${F - 30},1000 ${F},1148Q${(F + R) / 2},1185 ${R},1148C${R + 30},980 320,780 335,678Z`, '#bf6147', ink);
  strokePath(ctx, `M375,850L${(F + R) / 2 - 25},1160M405,900L${F - 55},1155`, ink);
  foPath(ctx, 'M360,445C310,460 320,560 325,640L312,788Q360,805 405,790L400,620Q410,520 392,450Z', cardi, ink);
  strokePath(ctx, 'M316,765Q360,780 403,768', ink);
  circle(ctx, 400, 460, 10, '#b9533f', ink);
  circle(ctx, 412, 478, 11, '#5f8a55', ink);
  circle(ctx, 418, 498, 12, '#d9a63a', ink);
  ctx.restore();

  drawArm(372, 1, true);

  ctx.save();
  ctx.translate(0, dy);
  rotateAt(ctx, 385, 400, Math.sin(st.phase * TAU * 2) * st.gait + st.headTilt * 0.4, () => {
    foPath(ctx, 'M300,190C310,110 450,90 488,180C500,215 492,255 500,285L514,318Q510,330 494,330Q495,375 450,400Q420,415 385,405C320,385 295,290 300,190Z', skin, ink);
    ctx.save();
    ctx.globalAlpha = pal.blushAlpha;
    ellipse(ctx, 428, 340, 23, 14, pal.blush);
    ctx.restore();
    drawSideEye(ctx, 450, 26, pal.iris, pal, st.lid, st.lookX, st.lookY);
    ctx.save();
    ctx.translate(0, st.browY);
    rotateAt(ctx, 453, 222, st.browTilt * 0.4, () => {
      strokePath(ctx, 'M424,226Q450,210 480,222', ink);
    });
    ctx.restore();
    ctx.save();
    ctx.translate(473, 361);
    ctx.scale(0.5, 0.62);
    ctx.translate(-378, -361);
    drawMouth(ctx, st.mouth, ink);
    ctx.restore();
    foPath(ctx, 'M388,68C285,68 240,150 248,260C255,340 235,390 225,415Q300,465 385,430C360,370 355,300 370,230Q400,220 425,198L428,175L440,200Q465,215 495,205L505,215C505,130 465,68 388,68Z', hair, ink);
    strokePath(ctx, 'M300,125Q350,85 420,95', '#e05a50', 12);
    const gd = 'M516,240Q450,228 420,260Q415,322 462,322Q505,320 508,265ZM420,265L360,270';
    strokePath(ctx, gd, ink, 17);
    strokePath(ctx, gd, '#c43a35', 9);
  });
  ctx.restore();
}

// =========================================================================
// PUBLIC ENTRY POINT: drawClaudePuppet()
// =========================================================================

interface RenderState {
  time: number;
  phase: number;
  gait: number;
  breath: number;
  dy: number;
  headTilt: number;
  arms: [[number, number, number], [number, number, number]];
  mouth: MouthKey;
  browY: number;
  browTilt: number;
  lid: number;
  lookX: number;
  lookY: number;
  showPhone: boolean;
  phoneGlow: boolean;
  pivots: Array<[number, number]> | null;
}

export function drawClaudePuppet(
  ctx: CanvasRenderingContext2D,
  id: PuppetId,
  footX: number,
  footY: number,
  opts: ClaudePuppetOpts = {}
) {
  const pal = PALETTES[id];
  const {
    facing = 'front',
    expr = 'sweet',
    pose = 'idle',
    blink = 0,
    mouth: mouthOverride,
    talk = false,
    lookX: rawLookX = 0,
    lookY = 0,
    time = 0,
    walkCycle,
    gait: gaitOverride,
    breathe = true,
    headTiltDeg = 0,
    scale = 0.45,
    shadow = true,
    showJoints = false,
    phoneGlow = true,
  } = opts;

  const isWalk = pose === 'walk';
  const gait = gaitOverride ?? (isWalk ? 1 : 0);
  const phase = walkCycle !== undefined ? ((walkCycle % 1) + 1) % 1 : isWalk ? (time / CYCLE) % 1 : 0;

  const [exprMouth, browY, browTilt, exprLid, exprLookX] = EXPR_MAP[expr];
  let talkSeq: MouthKey[];
  if (expr === 'worried' || expr === 'shock' || expr === 'grimace') {
    talkSeq = ['worried', 'open', 'grimace', 'open', 'worried', 'shock'];
  } else if (expr === 'smirk' || expr === 'sideeye') {
    talkSeq = ['smirk', 'open', 'smirk', 'open'];
  } else {
    talkSeq = ['sweet', 'open', 'laugh', 'open', 'sweet'];
  }
  const mouth: MouthKey = mouthOverride ?? (talk ? talkSeq[Math.floor(time * 8) % talkSeq.length] : exprMouth);

  // Accept either normalized (-1..1) or raw puppet px (-14..14) lookX
  const scaledLookX = Math.abs(rawLookX) <= 1.2 && rawLookX !== 0 ? rawLookX * 12 : rawLookX;
  const lookX = Math.max(-14, Math.min(14, scaledLookX + exprLookX));

  const breath = breathe && !isWalk ? (Math.sin(time * 2) + 1) * 2.5 : 0;
  const dy = isWalk ? 0 : -breath;

  const armsBase = POSE_MAP[pose];
  const arms: [[number, number, number], [number, number, number]] = [
    [...armsBase[0]] as [number, number, number],
    [...armsBase[1]] as [number, number, number],
  ];
  if (isWalk) {
    arms[0][0] = Math.sin(phase * TAU) * 7 * -1;
    arms[1][0] = Math.sin(phase * TAU) * 7 * 1;
  }
  if (pose === 'wave') {
    arms[1][2] = Math.sin(time * 9) * 25;
  }

  const lid = blink > 0.85 ? 1 : Math.max(exprLid, blink);
  const st: RenderState = {
    time,
    phase,
    gait,
    breath,
    dy,
    headTilt: Math.sin(time * 1.1) * 1.2 + headTiltDeg,
    arms,
    mouth,
    browY,
    browTilt,
    lid,
    lookX,
    lookY,
    showPhone: pose === 'hold-phone',
    phoneGlow,
    pivots: showJoints ? [] : null,
  };

  if (shadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(24, 26, 40, 0.24)';
    ctx.beginPath();
    ctx.ellipse(footX, footY - 2, (facing === 'front' ? 120 : 108) * scale, 22 * scale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(scale, scale);
  ctx.translate(-pal.centerX, -pal.footY);

  if (facing === 'front') {
    if (id === 'momo') drawMomoFront(ctx, pal, st);
    else if (id === 'tori') drawToriFront(ctx, pal, st);
    else drawMsColeFront(ctx, pal, st);
  } else {
    ctx.save();
    if (facing === 'side-left') {
      ctx.translate(756, 0);
      ctx.scale(-1, 1);
    }
    if (id === 'momo') drawMomoSide(ctx, pal, st);
    else if (id === 'tori') drawToriSide(ctx, pal, st);
    else drawMsColeSide(ctx, pal, st);
    ctx.restore();
  }

  ctx.restore();

  // Joint pivot dots rendered crisp in screen space
  if (st.pivots) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const [px, py] of st.pivots) {
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, TAU);
      ctx.fillStyle = '#00b7ff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
    ctx.restore();
  }
}
