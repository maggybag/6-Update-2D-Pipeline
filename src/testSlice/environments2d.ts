// Pure Flat 2D HTML5 Canvas Environments — Loud House Graphic Cartoon Style!
// Bold thick black-ink outlines (#1E121B / #231521), vibrant sunny palettes, stepped cel shadows,
// playful asymmetric charm, and subtle pre-baked blurs so the thick outlines STAY CRISP!
// ZERO live per-frame ctx.filter!

import { drawClaudePuppet } from './claudePuppets';
import { SLICE_H, SLICE_W } from './timeline';

const INK_BG = '#221420'; // Bold 3.5-4px Loud House architectural ink
const INK_PROP = '#1B0F19'; // Chunky 5-6px foreground/midground prop ink

function ink(ctx: CanvasRenderingContext2D, color = INK_BG, width = 3.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Bake subtle blur + optional dramatic indigo-slate grade ONCE onto cached offscreen canvas
function bakeFiltered(
  source: HTMLCanvasElement,
  blurPx: number,
  desat = false,
  brightness = 1,
  coolSlateTint = false
): HTMLCanvasElement {
  const pad = blurPx > 0 ? Math.ceil(blurPx * 3) : 0;
  const out = makeCanvas(source.width, source.height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  if (blurPx === 0 && !desat && brightness === 1 && !coolSlateTint) {
    ctx.drawImage(source, 0, 0);
    return out;
  }

  const tmp = makeCanvas(source.width + pad * 2, source.height + pad * 2);
  const tctx = tmp.getContext('2d');
  if (!tctx) return out;
  tctx.drawImage(source, pad, pad);
  if (pad > 0) {
    tctx.drawImage(source, 0, 0, 1, source.height, 0, pad, pad, source.height);
    tctx.drawImage(source, source.width - 1, 0, 1, source.height, source.width + pad, pad, pad, source.height);
    tctx.drawImage(source, 0, 0, source.width, 1, pad, 0, source.width, pad);
    tctx.drawImage(source, 0, source.height - 1, source.width, 1, pad, source.height + pad, source.width, pad);
  }

  const filters: string[] = [];
  if (blurPx > 0) filters.push(`blur(${blurPx}px)`);
  if (desat) filters.push(coolSlateTint ? 'saturate(0%) contrast(106%)' : 'saturate(0%)');
  if (brightness !== 1) filters.push(`brightness(${Math.round(brightness * 100)}%)`);
  ctx.filter = filters.join(' ');
  ctx.drawImage(tmp, -pad, -pad);
  ctx.filter = 'none';

  // Crisp subtle cool tint ONLY for suspense scenes (Shot 1 spotlight stays crisp B&W like @HeadsUpNia!)
  if (coolSlateTint) {
    ctx.fillStyle = 'rgba(56, 68, 92, 0.14)';
    ctx.fillRect(0, 0, out.width, out.height);
  }
  return out;
}

// Grounded contact shadow oval
export function drawContactShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx = 48, ry = 11) {
  ctx.save();
  ctx.fillStyle = 'rgba(26, 14, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Chunky Loud House puffy cartoon cloud with thick black outline!
function drawLoudCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ink(ctx, INK_BG, 3.8);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-64, 16);
  ctx.bezierCurveTo(-84, 16, -88, -14, -58, -16);
  ctx.bezierCurveTo(-52, -46, -12, -52, 8, -28);
  ctx.bezierCurveTo(30, -48, 72, -32, 66, -4);
  ctx.bezierCurveTo(92, -2, 88, 16, 66, 16);
  ctx.closePath();
  ctx.fill();
  // Cute flat pale-blue bottom cel shadow
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#D7F0FF';
  ctx.fillRect(-90, 5, 190, 20);
  ctx.restore();
  ctx.stroke();
  ctx.restore();
}

// Chunky Loud House bubble tree with thick ink + flat cel shade!
function drawLoudTree(ctx: CanvasRenderingContext2D, tx: number, groundY: number, s = 1, hue: 'green' | 'lime' = 'green') {
  ctx.save();
  ctx.translate(tx, groundY);
  ctx.scale(s, s);
  ink(ctx, INK_BG, 4);

  // Tapered chunky cartoon trunk
  ctx.fillStyle = '#9C6644';
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-12, -135);
  ctx.lineTo(12, -135);
  ctx.lineTo(20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bark notch lines
  ctx.beginPath();
  ctx.moveTo(-5, -45);
  ctx.lineTo(-3, -72);
  ctx.moveTo(6, -88);
  ctx.lineTo(8, -108);
  ctx.stroke();

  const mainCol = hue === 'green' ? '#52BE6E' : '#80CE5B';
  const shadeCol = hue === 'green' ? '#369250' : '#58A33E';
  const hiCol = hue === 'green' ? '#7CE08C' : '#A9EC7E';

  ctx.fillStyle = mainCol;
  ctx.beginPath();
  ctx.moveTo(-58, -110);
  ctx.arc(-52, -148, 42, Math.PI * 0.5, Math.PI * 1.6);
  ctx.arc(-4, -182, 54, Math.PI * 0.95, Math.PI * 2.02);
  ctx.arc(54, -148, 40, Math.PI * 1.4, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = shadeCol;
  ctx.beginPath();
  ctx.arc(38, -112, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hiCol;
  ctx.beginPath();
  ctx.arc(-36, -192, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.stroke();

  ctx.restore();
}

// Chunky bright cartoon parked car (Loud House thick-outlined background car!)
function drawBgParkedCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  curbY: number,
  bodyCol: string,
  shadeCol: string,
  scale = 1
) {
  ctx.save();
  ctx.translate(x, curbY);
  ctx.scale(scale, scale);
  drawContactShadow(ctx, 88, -6, 92, 9);
  ink(ctx, INK_BG, 4);

  // Cabin
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.moveTo(26, -64);
  ctx.lineTo(54, -100);
  ctx.lineTo(128, -100);
  ctx.lineTo(150, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Windows
  ctx.fillStyle = '#B2E4FF';
  ctx.beginPath();
  ctx.moveTo(38, -66);
  ctx.lineTo(58, -92);
  ctx.lineTo(88, -92);
  ctx.lineTo(88, -66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(96, -66);
  ctx.lineTo(96, -92);
  ctx.lineTo(122, -92);
  ctx.lineTo(138, -66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.roundRect(0, -66, 178, 52, 16);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shadeCol;
  ctx.fillRect(0, -34, 178, 22);
  ctx.restore();
  ctx.stroke();

  // Taillight & headlight
  ctx.fillStyle = '#FF5C6C';
  ctx.fillRect(160, -56, 16, 12);
  ctx.strokeRect(160, -56, 16, 12);
  ctx.fillStyle = '#FFF280';
  ctx.fillRect(2, -56, 16, 12);
  ctx.strokeRect(2, -56, 16, 12);

  // Chunky wheels
  for (const wx of [38, 138]) {
    ctx.fillStyle = '#2B2B38';
    ctx.beginPath();
    ctx.arc(wx, -14, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E8EEF5';
    ctx.beginPath();
    ctx.arc(wx, -14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// ── School Staff Parking Lot — Angle A (Vibrant Loud House Cartoon Style!) ──
function paintParkingLotAngleA(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const curbY = Math.round(h * 0.69); // 497px
  const sidewalkTop = curbY - 44;

  // 1. Cheerful Loud House sunny blue sky!
  const sky = ctx.createLinearGradient(0, 0, 0, sidewalkTop);
  sky.addColorStop(0, '#6BC8F5');
  sky.addColorStop(0.65, '#A8E2FF');
  sky.addColorStop(1, '#DFF5FF');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, sidewalkTop);

  // Cute comic sun corner peeking top-left
  ctx.save();
  ctx.fillStyle = '#FFE45E';
  ink(ctx, INK_BG, 4);
  ctx.beginPath();
  ctx.arc(62, 54, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Chunky thick-outlined clouds
  drawLoudCloud(ctx, 250, 92, 1.15);
  drawLoudCloud(ctx, 740, 68, 0.96);
  drawLoudCloud(ctx, 1110, 108, 1.12);

  // Rolling bright green cartoon hills with thick outline!
  ink(ctx, INK_BG, 3.8);
  ctx.fillStyle = '#8AD979';
  ctx.beginPath();
  ctx.moveTo(-10, 392);
  ctx.quadraticCurveTo(220, 294, 520, 358);
  ctx.quadraticCurveTo(920, 272, w + 10, 344);
  ctx.lineTo(w + 10, sidewalkTop);
  ctx.lineTo(-10, sidewalkTop);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chunky trees framing the school
  drawLoudTree(ctx, 74, sidewalkTop + 2, 1.1, 'green');
  drawLoudTree(ctx, 152, sidewalkTop + 2, 0.78, 'lime');
  drawLoudTree(ctx, 1152, sidewalkTop + 2, 1.12, 'green');
  drawLoudTree(ctx, 1236, sidewalkTop + 2, 0.85, 'lime');

  // 2. OAKRIDGE HIGH School Building — Warm Terracotta Brick & Cream Trim, THICK INK!
  const bX = 166;
  const bW = 816;
  const bTop = 172;
  const bH = sidewalkTop - bTop;

  ink(ctx, INK_BG, 4.2);
  ctx.fillStyle = '#F2B88D';
  ctx.fillRect(bX, bTop, bW, bH);

  // Playful comic brick accent patches
  ctx.fillStyle = '#E1996C';
  for (const [bx, by] of [
    [194, 212], [290, 360], [640, 210], [820, 378], [910, 224], [408, 356],
  ]) {
    ctx.fillRect(bx, by, 34, 12);
    ctx.fillRect(bx + 18, by + 16, 26, 10);
  }
  ctx.strokeRect(bX, bTop, bW, bH);

  // Bold cream mid-band & heavy roof parapet
  ctx.fillStyle = '#FFF0D6';
  ctx.fillRect(bX, bTop + 148, bW, 20);
  ctx.strokeRect(bX, bTop + 148, bW, 20);

  ctx.fillStyle = '#536D9E';
  ctx.fillRect(bX - 18, bTop - 26, bW + 36, 30);
  ctx.strokeRect(bX - 18, bTop - 26, bW + 36, 30);
  ctx.fillStyle = 'rgba(25, 16, 28, 0.2)';
  ctx.fillRect(bX, bTop + 4, bW, 18);

  // Flagpole with waving school pennant
  ctx.fillStyle = '#DCE4EC';
  ctx.fillRect(108, 128, 10, sidewalkTop - 128);
  ctx.strokeRect(108, 128, 10, sidewalkTop - 128);
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(113, 124, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E84D84';
  ctx.beginPath();
  ctx.moveTo(118, 134);
  ctx.lineTo(188, 150);
  ctx.lineTo(118, 168);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Entrance awning + chunky pillars + bright teal double doors
  const doorX = 486;
  ctx.fillStyle = '#3B71B8';
  ctx.beginPath();
  ctx.moveTo(doorX - 38, bTop + 136);
  ctx.lineTo(doorX + 154, bTop + 136);
  ctx.lineTo(doorX + 166, bTop + 168);
  ctx.lineTo(doorX - 50, bTop + 168);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Awning stripes
  ctx.fillStyle = '#FFF5DD';
  for (let ax = doorX - 24; ax < doorX + 148; ax += 38) {
    ctx.beginPath();
    ctx.moveTo(ax, bTop + 138);
    ctx.lineTo(ax + 16, bTop + 138);
    ctx.lineTo(ax + 12, bTop + 166);
    ctx.lineTo(ax - 4, bTop + 166);
    ctx.closePath();
    ctx.fill();
  }
  ctx.stroke();

  for (const px of [doorX - 18, doorX + 120]) {
    ctx.fillStyle = '#FFF4E0';
    ctx.fillRect(px, bTop + 168, 14, sidewalkTop - (bTop + 168));
    ctx.strokeRect(px, bTop + 168, 14, sidewalkTop - (bTop + 168));
  }
  ctx.fillStyle = '#8AD2F0';
  ctx.fillRect(doorX, bTop + 178, 116, sidewalkTop - (bTop + 178));
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.beginPath();
  ctx.moveTo(doorX + 10, bTop + 178);
  ctx.lineTo(doorX + 42, bTop + 178);
  ctx.lineTo(doorX + 10, sidewalkTop);
  ctx.closePath();
  ctx.fill();
  ctx.strokeRect(doorX, bTop + 178, 116, sidewalkTop - (bTop + 178));
  ctx.beginPath();
  ctx.moveTo(doorX + 58, bTop + 178);
  ctx.lineTo(doorX + 58, sidewalkTop);
  ctx.stroke();
  // Yellow push bars
  ctx.fillStyle = '#FFE055';
  ctx.fillRect(doorX + 10, sidewalkTop - 48, 38, 10);
  ctx.strokeRect(doorX + 10, sidewalkTop - 48, 38, 10);
  ctx.fillRect(doorX + 68, sidewalkTop - 48, 38, 10);
  ctx.strokeRect(doorX + 68, sidewalkTop - 48, 38, 10);

  // Bold tilted/chunky "OAKRIDGE HIGH" fascia sign
  ctx.fillStyle = '#2B4270';
  ctx.beginPath();
  ctx.roundRect(doorX - 52, bTop + 86, 220, 38, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFE45E';
  ctx.font = '900 17px "Nunito", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OAKRIDGE HIGH', doorX + 58, bTop + 111);

  // Thick-outlined glossy windows with bright sills
  for (const wx of [214, 316, 654, 756, 858]) {
    for (const wy of [bTop + 42, bTop + 186]) {
      ctx.fillStyle = '#A6DEFF';
      ctx.fillRect(wx, wy, 72, 62);
      ctx.fillStyle = 'rgba(255,255,255,0.58)';
      ctx.beginPath();
      ctx.moveTo(wx + 8, wy);
      ctx.lineTo(wx + 32, wy);
      ctx.lineTo(wx + 8, wy + 62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(30, 56, 98, 0.16)';
      ctx.fillRect(wx, wy, 72, 10);
      ink(ctx, INK_BG, 3.6);
      ctx.strokeRect(wx, wy, 72, 62);
      ctx.beginPath();
      ctx.moveTo(wx + 36, wy);
      ctx.lineTo(wx + 36, wy + 62);
      ctx.moveTo(wx, wy + 31);
      ctx.lineTo(wx + 72, wy + 31);
      ctx.stroke();
      ctx.fillStyle = '#FFF0D6';
      ctx.fillRect(wx - 5, wy + 62, 82, 10);
      ctx.strokeRect(wx - 5, wy + 62, 82, 10);
    }
  }

  // Bouncy cartoon hedges along school wall
  for (const [hx, hw] of [
    [186, 224],
    [638, 220],
  ] as const) {
    ctx.fillStyle = '#53B86C';
    ctx.beginPath();
    ctx.roundRect(hx, sidewalkTop - 34, hw, 34, [18, 18, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#36904E';
    ctx.fillRect(hx + 2, sidewalkTop - 12, hw - 4, 12);
    ink(ctx, INK_BG, 3.8);
    ctx.beginPath();
    ctx.roundRect(hx, sidewalkTop - 34, hw, 34, [18, 18, 0, 0]);
    ctx.stroke();
  }

  // Bike rack + bright red hydrant
  ink(ctx, INK_BG, 4.5);
  for (let bx = 874; bx <= 952; bx += 22) {
    ctx.beginPath();
    ctx.moveTo(bx, sidewalkTop);
    ctx.lineTo(bx, sidewalkTop - 24);
    ctx.arc(bx + 7, sidewalkTop - 24, 7, Math.PI, 0, false);
    ctx.lineTo(bx + 14, sidewalkTop);
    ctx.stroke();
  }

  // Chain-link fence right (chunky bold bars)
  ink(ctx, INK_BG, 3.4);
  ctx.beginPath();
  ctx.moveTo(982, sidewalkTop - 102);
  ctx.lineTo(w, sidewalkTop - 102);
  for (let fx = 982; fx <= w; fx += 68) {
    ctx.moveTo(fx, sidewalkTop - 102);
    ctx.lineTo(fx, sidewalkTop);
  }
  ctx.stroke();

  // Bold STAFF PARKING sign
  ctx.fillStyle = '#8B95A8';
  ctx.fillRect(994, sidewalkTop - 150, 10, 150);
  ctx.strokeRect(994, sidewalkTop - 150, 10, 150);
  ctx.fillStyle = '#FFFFFF';
  ink(ctx, INK_BG, 3.8);
  ctx.beginPath();
  ctx.roundRect(960, sidewalkTop - 196, 78, 54, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E63946';
  ctx.fillRect(962, sidewalkTop - 194, 74, 17);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 10px "Nunito", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAFF', 999, sidewalkTop - 182);
  ctx.fillStyle = INK_BG;
  ctx.font = '900 9px "Nunito", sans-serif';
  ctx.fillText('PARKING', 999, sidewalkTop - 163);
  ctx.fillText('ONLY', 999, sidewalkTop - 151);

  // Bright colorful Loud House parked background cars!
  drawBgParkedCar(ctx, 12, curbY, '#FF7F8A', '#D65B68', 1.0);
  drawBgParkedCar(ctx, 212, curbY - 2, '#FFD25A', '#DBAA38', 0.88);
  drawBgParkedCar(ctx, 1072, curbY - 2, '#73D2A2', '#4FB080', 0.94);

  // 3. Chunky Sidewalk & Curb
  ctx.fillStyle = '#EDE4D5';
  ctx.fillRect(0, sidewalkTop, w, curbY - sidewalkTop);
  ink(ctx, INK_BG, 3);
  for (let sx = 64; sx < w; sx += 116) {
    ctx.beginPath();
    ctx.moveTo(sx, sidewalkTop);
    ctx.lineTo(sx - 30, curbY - 12);
    ctx.stroke();
  }
  ctx.fillStyle = '#C9BFB0';
  ctx.fillRect(0, curbY - 12, w, 12);
  ink(ctx, INK_BG, 4);
  ctx.strokeRect(-2, sidewalkTop, w + 4, curbY - sidewalkTop);
  ctx.beginPath();
  ctx.moveTo(0, curbY - 12);
  ctx.lineTo(w, curbY - 12);
  ctx.stroke();

  // 4. Bold Cartoon Asphalt Parking Lot
  const roadGrad = ctx.createLinearGradient(0, curbY, 0, h);
  roadGrad.addColorStop(0, '#6B7791');
  roadGrad.addColorStop(1, '#4C5670');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, curbY, w, h - curbY);
  ctx.fillStyle = 'rgba(20, 14, 24, 0.24)';
  ctx.fillRect(0, curbY, w, 16);

  // Thick-outlined sunny yellow parking stripes
  for (const px of [150, 480, 810, 1140]) {
    ctx.fillStyle = '#FFE055';
    ink(ctx, INK_BG, 2.8);
    ctx.beginPath();
    ctx.moveTo(px, curbY + 6);
    ctx.lineTo(px + 18, curbY + 6);
    ctx.lineTo(px - 66, h);
    ctx.lineTo(px - 88, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Warm comic sun-spill diagonal bar
  ctx.fillStyle = 'rgba(255, 246, 194, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(420, 0);
  ctx.lineTo(800, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
}

// ── School Staff Parking Lot — Angle B (Tight Car-Side Loud House Background) ──
function paintParkingLotAngleB(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const curbY = Math.round(h * 0.66);
  const sky = ctx.createLinearGradient(0, 0, 0, curbY);
  sky.addColorStop(0, '#6BC8F5');
  sky.addColorStop(1, '#DFF5FF');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, curbY);

  drawLoudCloud(ctx, 940, 86, 1.05);
  drawLoudCloud(ctx, 1190, 134, 0.85);

  ink(ctx, INK_BG, 4.5);
  ctx.fillStyle = '#F2B88D';
  ctx.fillRect(-4, 116, 788, curbY - 116);
  ctx.fillStyle = '#536D9E';
  ctx.fillRect(-4, 96, 804, 28);
  ctx.strokeRect(-4, 96, 804, 28);
  ctx.strokeRect(-4, 116, 788, curbY - 116);

  for (const wx of [68, 242, 416, 590]) {
    ctx.fillStyle = '#A6DEFF';
    ctx.fillRect(wx, 188, 112, 118);
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.moveTo(wx + 12, 188);
    ctx.lineTo(wx + 44, 188);
    ctx.lineTo(wx + 12, 306);
    ctx.closePath();
    ctx.fill();
    ctx.strokeRect(wx, 188, 112, 118);
    ctx.beginPath();
    ctx.moveTo(wx + 56, 188);
    ctx.lineTo(wx + 56, 306);
    ctx.moveTo(wx, 247);
    ctx.lineTo(wx + 112, 247);
    ctx.stroke();
  }

  drawLoudTree(ctx, 965, curbY, 1.4, 'green');
  drawLoudTree(ctx, 1168, curbY, 1.65, 'lime');
  drawBgParkedCar(ctx, 64, curbY, '#FFD25A', '#DBAA38', 1.0);

  ctx.fillStyle = '#EDE4D5';
  ctx.fillRect(0, curbY - 30, w, 30);
  ctx.strokeRect(-2, curbY - 30, w + 4, 30);
  const roadGrad = ctx.createLinearGradient(0, curbY, 0, h);
  roadGrad.addColorStop(0, '#6B7791');
  roadGrad.addColorStop(1, '#4C5670');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, curbY, w, h - curbY);
  ctx.fillStyle = 'rgba(20,14,24,0.22)';
  ctx.fillRect(0, curbY, w, 14);
}

// ── Art Classroom Room 108 — Bright Mint & Honey Wood Loud House Style! ──
function paintArtClassroom(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const horizonY = Math.round(h * 0.64);
  const leftCornerX = 214;
  const rightWallX = w - 82;

  ink(ctx, INK_BG, 4);

  // Back wall (cheerful warm buttercream/mint!)
  ctx.fillStyle = '#FFF5DD';
  ctx.fillRect(0, 0, w, horizonY);
  ctx.fillStyle = '#CBEAD8';
  ctx.fillRect(0, 326, w, horizonY - 326);
  ctx.beginPath();
  ctx.moveTo(0, 326);
  ctx.lineTo(w, 326);
  ctx.stroke();

  // Ceiling trim
  ctx.fillStyle = '#97CBB1';
  ctx.fillRect(0, 0, w, 30);
  ctx.strokeRect(-2, -2, w + 4, 32);

  // 3/4 Left wall
  ctx.fillStyle = '#F7E7C6';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(leftCornerX, 30);
  ctx.lineTo(leftCornerX, horizonY);
  ctx.lineTo(0, Math.round(h * 0.84));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right angled edge wall
  ctx.fillStyle = '#F0DEC0';
  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(rightWallX, 30);
  ctx.lineTo(rightWallX, horizonY);
  ctx.lineTo(w, Math.round(h * 0.78));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Baseboard + warm honey wood plank floor!
  ctx.fillStyle = '#B87E4E';
  ctx.fillRect(-2, horizonY - 14, w + 4, 14);
  ctx.strokeRect(-2, horizonY - 14, w + 4, 14);
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  floorGrad.addColorStop(0, '#E8B87E');
  floorGrad.addColorStop(1, '#CC8E56');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  ink(ctx, '#8F5A31', 2.8);
  for (let fx = -160; fx <= w + 180; fx += 136) {
    ctx.beginPath();
    ctx.moveTo(420 + (fx - 420) * 0.34, horizonY);
    ctx.lineTo(fx, h);
    ctx.stroke();
  }

  // Tall sunlit window on left wall
  ink(ctx, INK_BG, 4.4);
  ctx.fillStyle = '#9FE0FF';
  ctx.beginPath();
  ctx.moveTo(26, 66);
  ctx.lineTo(178, 102);
  ctx.lineTo(178, 338);
  ctx.lineTo(26, 386);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6BD17D';
  ctx.beginPath();
  ctx.moveTo(26, 294);
  ctx.lineTo(178, 286);
  ctx.lineTo(178, 338);
  ctx.lineTo(26, 386);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(26, 66);
  ctx.lineTo(178, 102);
  ctx.lineTo(178, 338);
  ctx.lineTo(26, 386);
  ctx.closePath();
  ctx.stroke();
  // Window mullions
  ctx.beginPath();
  ctx.moveTo(102, 84);
  ctx.lineTo(102, 362);
  ctx.moveTo(26, 226);
  ctx.lineTo(178, 220);
  ctx.stroke();

  // Chunky Whiteboard ("COLOR & SHADING")
  ctx.fillStyle = '#FFFFFF';
  ink(ctx, INK_BG, 4.5);
  ctx.beginPath();
  ctx.roundRect(434, 92, 448, 214, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2CA58D';
  ctx.font = '900 24px "Nunito", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COLOR & SHADING', 658, 140);
  // Chunky shapes with black outlines
  ink(ctx, INK_BG, 3.2);
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(574, 222, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#53A8E2';
  ctx.fillRect(630, 198, 56, 48);
  ctx.strokeRect(630, 198, 56, 48);
  ctx.fillStyle = '#FF7B9C';
  ctx.beginPath();
  ctx.moveTo(736, 194);
  ctx.lineTo(766, 250);
  ctx.lineTo(706, 250);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm student-drawn sticky note taped to whiteboard corner ("BEST TEACHER!")
  ctx.save();
  ctx.translate(822, 146);
  ctx.rotate(0.11);
  ctx.fillStyle = '#FFE97D';
  ink(ctx, INK_BG, 2.8);
  ctx.fillRect(-38, -28, 76, 56);
  ctx.strokeRect(-38, -28, 76, 56);
  ctx.fillStyle = '#FF6B9E';
  ctx.fillRect(-14, -35, 28, 12);
  ctx.strokeRect(-14, -35, 28, 12);
  ctx.fillStyle = INK_BG;
  ctx.font = '900 9.5px "Nunito", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BEST', 0, -5);
  ctx.fillText('TEACHER!', 0, 8);
  ctx.fillStyle = '#F59E0B';
  ctx.font = '900 13px sans-serif';
  ctx.fillText('★', 0, 22);
  ctx.restore();

  // Poster 1: "ELEMENTS OF ART"
  ink(ctx, INK_BG, 3.8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(252, 112, 146, 182);
  ctx.strokeRect(252, 112, 146, 182);
  ctx.fillStyle = '#3B71B8';
  ctx.fillRect(252, 112, 146, 32);
  ctx.strokeRect(252, 112, 146, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 11px "Nunito", sans-serif';
  ctx.fillText('ELEMENTS OF ART', 325, 132);
  const wheelCols = ['#FF6B6B', '#FFA94D', '#FFE066', '#69DB7C', '#4DABF7', '#B197FC'];
  wheelCols.forEach((col, i) => {
    ctx.beginPath();
    ctx.moveTo(325, 214);
    ctx.arc(325, 214, 46, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.stroke();
  });

  // Corkboard with colorful student doodles
  ctx.fillStyle = '#D69F66';
  ink(ctx, INK_BG, 4);
  ctx.fillRect(918, 110, 186, 140);
  ctx.strokeRect(918, 110, 186, 140);
  for (const [px, py, pc] of [
    [934, 126, '#74C0FC'],
    [1010, 128, '#FF8787'],
    [938, 186, '#8CE99A'],
    [1012, 184, '#FFE066'],
  ] as const) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px, py, 60, 48);
    ctx.strokeRect(px, py, 60, 48);
    ctx.fillStyle = pc;
    ctx.fillRect(px + 6, py + 6, 48, 30);
  }

  // Chunky cartoon wall clock
  ctx.fillStyle = '#FFFFFF';
  ink(ctx, INK_BG, 4);
  ctx.beginPath();
  ctx.arc(984, 66, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(984, 66);
  ctx.lineTo(984, 50);
  ctx.moveTo(984, 66);
  ctx.lineTo(998, 70);
  ctx.stroke();

  // Bright Loud House pennant banner!
  const bannerCols = ['#FF6B9E', '#FFD43B', '#52BE6E', '#53A8E2', '#B197FC'];
  ink(ctx, INK_BG, 3.2);
  ctx.beginPath();
  ctx.moveTo(320, 40);
  ctx.lineTo(920, 40);
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const bx = 344 + i * 56;
    ctx.fillStyle = bannerCols[i % bannerCols.length];
    ctx.beginPath();
    ctx.moveTo(bx, 40);
    ctx.lineTo(bx + 44, 40);
    ctx.lineTo(bx + 22, 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Back left drying rack
  ink(ctx, INK_BG, 3.5);
  ctx.fillStyle = '#B0B8C9';
  ctx.fillRect(236, 338, 12, 134);
  ctx.strokeRect(236, 338, 12, 134);
  ctx.fillRect(360, 338, 12, 134);
  ctx.strokeRect(360, 338, 12, 134);
  for (let ry = 352; ry <= 448; ry += 24) {
    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(244, ry, 120, 8);
    ctx.strokeRect(244, ry, 120, 8);
  }

  // Back right art cabinet + colorful paint jars
  ctx.fillStyle = '#C9935E';
  ink(ctx, INK_PROP, 4);
  ctx.fillRect(914, 344, 218, 128);
  ctx.strokeRect(914, 344, 218, 128);
  ctx.fillStyle = 'rgba(26,14,24,0.18)';
  ctx.fillRect(916, 358, 214, 12);
  for (const [jx, col] of [
    [936, '#FF6B9E'],
    [972, '#4DABF7'],
    [1008, '#FFD43B'],
    [1044, '#69DB7C'],
    [1080, '#B197FC'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.fillRect(jx, 308, 26, 36);
    ctx.strokeRect(jx, 308, 26, 36);
  }

  // Warm diagonal sunbeam cone!
  ctx.fillStyle = 'rgba(255, 245, 178, 0.24)';
  ctx.beginPath();
  ctx.moveTo(26, 66);
  ctx.lineTo(178, 102);
  ctx.lineTo(660, h);
  ctx.lineTo(120, h);
  ctx.closePath();
  ctx.fill();
}

// Midground student art table (thick black Loud House ink!)
export function drawStudentArtTable(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  backpackColor?: string
) {
  drawContactShadow(ctx, x + w * 0.5, y + h + 6, w * 0.52, 10);
  ctx.save();
  ink(ctx, INK_PROP, 4.2);
  ctx.fillStyle = '#6C7589';
  ctx.fillRect(x + 14, y + 18, 14, h - 14);
  ctx.strokeRect(x + 14, y + 18, 14, h - 14);
  ctx.fillRect(x + w - 28, y + 18, 14, h - 14);
  ctx.strokeRect(x + w - 28, y + 18, 14, h - 14);

  ctx.fillStyle = 'rgba(24, 14, 24, 0.22)';
  ctx.fillRect(x + 12, y + 22, w - 24, 14);

  ctx.fillStyle = '#E8C394';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 26, 7);
  ctx.fill();
  ctx.stroke();

  if (backpackColor) {
    ctx.fillStyle = backpackColor;
    ctx.beginPath();
    ctx.roundRect(x - 18, y + 16, 40, 52, 12);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x + 28, y - 10, 58, 14);
  ctx.strokeRect(x + 28, y - 10, 58, 14);
  ctx.fillStyle = '#FF6B9E';
  ctx.beginPath();
  ctx.ellipse(x + 104, y - 1, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4DABF7';
  ctx.fillRect(x + w - 60, y - 28, 20, 30);
  ctx.strokeRect(x + w - 60, y - 28, 20, 30);
  ctx.fillStyle = '#FF6B6B';
  ctx.fillRect(x + w - 36, y - 22, 18, 24);
  ctx.strokeRect(x + w - 36, y - 22, 18, 24);
  ctx.restore();
}

export function drawTeacherDeskFg(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ink(ctx, INK_PROP, 5);
  ctx.fillStyle = '#C68F5A';
  ctx.fillRect(x, y + 20, w, h);
  ctx.strokeRect(x, y + 20, w, h);
  ctx.fillStyle = '#E0AE79';
  ctx.fillRect(x - 16, y, w + 32, 26);
  ctx.strokeRect(x - 16, y, w + 32, 26);
  ctx.fillStyle = 'rgba(24,14,24,0.22)';
  ctx.fillRect(x, y + 26, w, 16);

  // Cute glossy candy jar
  ctx.fillStyle = 'rgba(220, 244, 255, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x + 54, y - 62, 60, 66, 14);
  ctx.fill();
  ctx.stroke();
  for (const [cx, cy, ccol] of [
    [x + 72, y - 16, '#FF5C77'],
    [x + 96, y - 18, '#FFE055'],
    [x + 84, y - 34, '#69DB7C'],
    [x + 98, y - 40, '#FF8CC6'],
    [x + 72, y - 44, '#53B4F7'],
  ] as const) {
    ctx.fillStyle = ccol;
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ink(ctx, INK_PROP, 4.5);
  ctx.fillStyle = '#FF5C77';
  ctx.fillRect(x + 62, y - 72, 44, 14);
  ctx.strokeRect(x + 62, y - 72, 44, 14);

  // Brush cup
  ctx.fillStyle = '#3B71B8';
  ctx.fillRect(x + w - 102, y - 42, 38, 46);
  ctx.strokeRect(x + w - 102, y - 42, 38, 46);
  ctx.strokeStyle = '#6E4C36';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + w - 88, y - 42);
  ctx.lineTo(x + w - 100, y - 74);
  ctx.moveTo(x + w - 76, y - 42);
  ctx.lineTo(x + w - 66, y - 72);
  ctx.stroke();
  ctx.restore();
}

// ── Chunky Loud House Sedan (thick black 5.5px ink, glossy teal-blue paint!) ──
export function drawColeSedan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  doorOpen = 0,
  highlightHandle = false
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  drawContactShadow(ctx, 0, 70, 246, 16);
  ink(ctx, INK_PROP, 5.2);

  // Roof & cabin
  ctx.fillStyle = '#4B8EC2';
  ctx.beginPath();
  ctx.moveTo(-156, -14);
  ctx.lineTo(-98, -94);
  ctx.lineTo(96, -94);
  ctx.lineTo(158, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright comic windows
  for (const pts of [
    [
      [-128, -18],
      [-86, -78],
      [-6, -78],
      [-6, -18],
    ],
    [
      [8, -18],
      [8, -78],
      [88, -78],
      [136, -18],
    ],
  ]) {
    ctx.fillStyle = '#B2E4FF';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.moveTo(pts[1][0] + 10, -82);
    ctx.lineTo(pts[1][0] + 38, -82);
    ctx.lineTo(pts[1][0] - 8, -14);
    ctx.lineTo(pts[1][0] - 34, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  }

  // Body
  ctx.fillStyle = '#589ED1';
  ctx.beginPath();
  ctx.roundRect(-226, -16, 452, 76, 24);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-198, -4, 396, 11);
  ctx.fillStyle = '#366F9C';
  ctx.fillRect(-226, 28, 452, 34);
  ctx.restore();
  ctx.stroke();

  // Side mirror
  ctx.fillStyle = '#3E7FB0';
  ctx.beginPath();
  ctx.roundRect(-110, -28, 28, 18, 7);
  ctx.fill();
  ctx.stroke();

  // Open door interior peek
  if (doorOpen > 0.02) {
    ctx.save();
    ctx.fillStyle = '#1E1E2E';
    ctx.fillRect(-108, -12, 92, 64);
    ctx.fillStyle = '#62A8D8';
    ctx.beginPath();
    ctx.moveTo(-108, -12);
    ctx.lineTo(-108 + 76 * (1 - doorOpen * 0.45), -20);
    ctx.lineTo(-108 + 76 * (1 - doorOpen * 0.45), 58);
    ctx.lineTo(-108, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Door seam
  ctx.beginPath();
  ctx.moveTo(2, -14);
  ctx.lineTo(2, 58);
  ctx.stroke();

  // Chrome door handle
  const hx = -28;
  const hy = 5;
  ctx.fillStyle = '#F2F6FA';
  ctx.beginPath();
  ctx.roundRect(hx - 17, hy - 5, 34, 11, 5);
  ctx.fill();
  ctx.stroke();
  if (highlightHandle) {
    ctx.save();
    ctx.strokeStyle = '#FF2E55';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(hx, hy, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Taillight & headlight
  ctx.fillStyle = '#FF4D5A';
  ctx.fillRect(202, -4, 20, 18);
  ctx.strokeRect(202, -4, 20, 18);
  ctx.fillStyle = '#FFF280';
  ctx.fillRect(-222, -4, 20, 18);
  ctx.strokeRect(-222, -4, 20, 18);

  // Tires
  for (const wx of [-140, 136]) {
    ctx.fillStyle = '#242430';
    ctx.beginPath();
    ctx.arc(wx, 54, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DCE4EC';
    ctx.beginPath();
    ctx.arc(wx, 54, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8F99A8';
    ctx.beginPath();
    ctx.arc(wx, 54, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ── TRUE Back-3/4 OTS Foreground Tori Silhouette (thick ink, crisp yellow dress!) ──
function bakeFgToriBackOts9(): HTMLCanvasElement {
  const c = makeCanvas(SLICE_W, SLICE_H);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.save();
  ctx.strokeStyle = '#4a1830';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.fillStyle = '#fcc84a';
  ctx.beginPath();
  ctx.moveTo(-40, 740);
  ctx.lineTo(-40, 488);
  ctx.quadraticCurveTo(42, 412, 166, 428);
  ctx.quadraticCurveTo(286, 444, 314, 588);
  ctx.lineTo(318, 740);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8bb9c';
  ctx.beginPath();
  ctx.roundRect(96, 376, 86, 86, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8b4a2b';
  ctx.beginPath();
  ctx.arc(138, 250, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(98, 120, 64, 52, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#c08a68';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(146, 240, 92, -Math.PI * 0.65, -Math.PI * 0.2);
  ctx.stroke();

  ctx.strokeStyle = '#4a1830';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(262, 336, 14, 19, 0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffcb3d';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#f8bb9c';
  ctx.strokeStyle = '#4a1830';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(258, 266, 22, 34, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  return bakeFiltered(c, 4.5, false, 0.94);
}

// ── Pre-baked Crisp B&W Parking Lot Backdrop ONLY (actors render live in world space!) ──
function bakeShot1WorldDesat(lotABase: HTMLCanvasElement): HTMLCanvasElement {
  return bakeFiltered(lotABase, 0, true, 0.96, false);
}

// ── Chunky Loud House Wooden Art Easel + Painted Canvas for Shot 3 Acting ──
export function drawArtEasel(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ink(ctx, INK_PROP, 4.5);

  // Back angled legs
  ctx.fillStyle = '#B57B48';
  ctx.beginPath();
  ctx.moveTo(-10, -240);
  ctx.lineTo(-68, 0);
  ctx.lineTo(-50, 0);
  ctx.lineTo(8, -240);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-8, -240);
  ctx.lineTo(52, 0);
  ctx.lineTo(70, 0);
  ctx.lineTo(10, -240);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal ledge
  ctx.fillStyle = '#D59C66';
  ctx.fillRect(-74, -84, 150, 16);
  ctx.strokeRect(-74, -84, 150, 16);

  // Painted sunset/mountain canvas!
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(-66, -248, 134, 164);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-62, -244, 126, 156);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, -244, 0, -140);
  sky.addColorStop(0, '#4FA3DF');
  sky.addColorStop(1, '#FFD280');
  ctx.fillStyle = sky;
  ctx.fillRect(-62, -244, 126, 156);
  ctx.fillStyle = '#FFE875';
  ctx.beginPath();
  ctx.arc(24, -184, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4B7D5A';
  ctx.beginPath();
  ctx.moveTo(-66, -120);
  ctx.lineTo(-18, -190);
  ctx.lineTo(26, -138);
  ctx.lineTo(56, -166);
  ctx.lineTo(70, -120);
  ctx.lineTo(70, -80);
  ctx.lineTo(-66, -80);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeRect(-66, -248, 134, 164);

  ctx.restore();
}

export interface SliceAssetCache {
  lotA0: HTMLCanvasElement;
  lotA6: HTMLCanvasElement;
  lotA8Slate: HTMLCanvasElement;
  lotB4: HTMLCanvasElement;
  classroom0: HTMLCanvasElement;
  classroomShot3Glow: HTMLCanvasElement;
  classroom8: HTMLCanvasElement;
  shot1WorldDesat: HTMLCanvasElement;
  shot1SedanDesat: HTMLCanvasElement;
  fgToriBackOts9: HTMLCanvasElement;
  fgMomoCarEdge5: HTMLCanvasElement;
}

let cachedAssets: SliceAssetCache | null = null;

export function getSliceAssets(): SliceAssetCache {
  if (cachedAssets) return cachedAssets;

  const lotABase = makeCanvas(SLICE_W, SLICE_H);
  paintParkingLotAngleA(lotABase.getContext('2d')!, SLICE_W, SLICE_H);

  const lotBBase = makeCanvas(SLICE_W, SLICE_H);
  paintParkingLotAngleB(lotBBase.getContext('2d')!, SLICE_W, SLICE_H);

  const classBase = makeCanvas(SLICE_W, SLICE_H);
  paintArtClassroom(classBase.getContext('2d')!, SLICE_W, SLICE_H);

  const classGlow = makeCanvas(SLICE_W, SLICE_H);
  const cgCtx = classGlow.getContext('2d')!;
  cgCtx.drawImage(classBase, 0, 0);
  const warmGlow = cgCtx.createRadialGradient(640, 320, 40, 640, 340, 540);
  warmGlow.addColorStop(0, 'rgba(255, 232, 138, 0.36)');
  warmGlow.addColorStop(0.6, 'rgba(255, 224, 150, 0.12)');
  warmGlow.addColorStop(1, 'rgba(255, 224, 150, 0)');
  cgCtx.fillStyle = warmGlow;
  cgCtx.fillRect(0, 0, SLICE_W, SLICE_H);

  const sedanRaw = makeCanvas(SLICE_W, SLICE_H);
  drawColeSedan(sedanRaw.getContext('2d')!, 858, 556, 1.56, 0.22, false);

  const carEdgeRaw = makeCanvas(SLICE_W, SLICE_H);
  drawColeSedan(carEdgeRaw.getContext('2d')!, 930, 520, 1.32, 0.14, false);

  // Notice: lighter blurs (2.5-3.5px) keep Loud House thick black outlines crisp and punchy!
  cachedAssets = {
    lotA0: lotABase,
    lotA6: bakeFiltered(lotABase, 3, false, 1),
    lotA8Slate: bakeFiltered(lotABase, 3, true, 0.86, true),
    lotB4: bakeFiltered(lotBBase, 2.2, false, 1),
    classroom0: classBase,
    classroomShot3Glow: classGlow,
    classroom8: bakeFiltered(classBase, 3.2, false, 0.96),
    shot1WorldDesat: bakeShot1WorldDesat(lotABase),
    shot1SedanDesat: bakeFiltered(sedanRaw, 0, true, 0.94, false),
    fgToriBackOts9: bakeFgToriBackOts9(),
    fgMomoCarEdge5: bakeFiltered(carEdgeRaw, 3, false, 0.92),
  };
  return cachedAssets;
}
