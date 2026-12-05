// Draw the Cutest Puppy — a big-eyed cartoon puppy, drawn entirely with code.
// Pure TypeScript, Node builtins only (node:fs, node:zlib, node:path). No network,
// no dependencies. Writes exactly one file: /output/entry.png (768x768 PNG).
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

type RGBA = [number, number, number, number];
const C = (r: number, g: number, b: number, a = 1): RGBA => [r, g, b, a];

const SS = 2; // supersampling factor for smooth edges

class Canvas {
  w = 768;
  h = 768;
  ss = SS;
  W = 768 * SS;
  H = 768 * SS;
  buf = new Float32Array(this.W * this.H * 4);

  put(x: number, y: number, c: RGBA): void {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || yi < 0 || xi >= this.W || yi >= this.H) return;
    const i = (yi * this.W + xi) * 4;
    const sa = c[3];
    const da = this.buf[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return;
    for (let k = 0; k < 3; k++) {
      this.buf[i + k] = (c[k] * sa + this.buf[i + k] * da * (1 - sa)) / oa;
    }
    this.buf[i + 3] = oa * 255;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA, rot = 0, feather = 0): void {
    const s = this.ss;
    const X = cx * s, Y = cy * s, RX = rx * s, RY = ry * s;
    const co = Math.cos(rot), si = Math.sin(rot);
    const x0 = Math.max(0, Math.floor(X - RX - 2));
    const x1 = Math.min(this.W - 1, Math.ceil(X + RX + 2));
    const y0 = Math.max(0, Math.floor(Y - RY - 2));
    const y1 = Math.min(this.H - 1, Math.ceil(Y + RY + 2));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - X) / RX;
        const dy = (y + 0.5 - Y) / RY;
        const u = dx * co + dy * si;
        const v = -dx * si + dy * co;
        const d = u * u + v * v;
        if (d > 1) continue;
        let a = c[3];
        if (feather > 0) {
          const f = 1 - Math.max(0, (Math.sqrt(d) - (1 - feather)) / feather);
          a *= Math.max(0, Math.min(1, f));
        }
        if (a <= 0) continue;
        this.put(x, y, [c[0], c[1], c[2], a]);
      }
    }
  }

  circle(cx: number, cy: number, r: number, c: RGBA, feather = 0): void {
    this.ellipse(cx, cy, r, r, c, 0, feather);
  }

  radial(cx: number, cy: number, rx: number, ry: number, c0: RGBA, c1: RGBA): void {
    const s = this.ss;
    const X = cx * s, Y = cy * s, RX = rx * s, RY = ry * s;
    const x0 = Math.max(0, Math.floor(X - RX - 2));
    const x1 = Math.min(this.W - 1, Math.ceil(X + RX + 2));
    const y0 = Math.max(0, Math.floor(Y - RY - 2));
    const y1 = Math.min(this.H - 1, Math.ceil(Y + RY + 2));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - X) / RX;
        const dy = (y + 0.5 - Y) / RY;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 1) continue;
        const t = Math.min(1, d);
        const cc: RGBA = [
          c0[0] + (c1[0] - c0[0]) * t,
          c0[1] + (c1[1] - c0[1]) * t,
          c0[2] + (c1[2] - c0[2]) * t,
          c0[3] + (c1[3] - c0[3]) * t,
        ];
        this.put(x, y, cc);
      }
    }
  }

  vgrad(x: number, y: number, w: number, h: number, cTop: RGBA, cBot: RGBA): void {
    for (let yy = 0; yy < h * this.ss; yy++) {
      const t = yy / (h * this.ss);
      const c: RGBA = [
        cTop[0] + (cBot[0] - cTop[0]) * t,
        cTop[1] + (cBot[1] - cTop[1]) * t,
        cTop[2] + (cBot[2] - cTop[2]) * t,
        cTop[3] + (cBot[3] - cTop[3]) * t,
      ];
      for (let xx = 0; xx < w * this.ss; xx++) this.put(x * this.ss + xx, y * this.ss + yy, c);
    }
  }

  poly(pts: Array<[number, number]>, c: RGBA): void {
    const s = this.ss;
    const P = pts.map((p) => [p[0] * s, p[1] * s] as [number, number]);
    let minY = Infinity, maxY = -Infinity;
    for (const p of P) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(this.H - 1, Math.ceil(maxY)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) {
          xs.push(a[0] + ((y + 0.5 - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.max(0, Math.ceil(xs[i])); x <= Math.min(this.W - 1, xs[i + 1]); x++) this.put(x, y, c);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, w: number, c: RGBA): void {
    const s = this.ss;
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(len * s));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.circle(x0 + dx * t, y0 + dy * t, w / 2, c);
    }
  }

  qbez(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, c: RGBA): void {
    const steps = 60;
    let px = x0, py = y0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      this.line(px, py, x, y, w, c);
      px = x; py = y;
    }
  }

  softShadow(cx: number, cy: number, rx: number, ry: number, alpha = 0.12): void {
    for (let i = 4; i >= 1; i--) {
      this.ellipse(cx, cy, rx * (1 + i * 0.05), ry * (1 + i * 0.05), C(120, 80, 80, alpha * 0.15));
    }
    this.ellipse(cx, cy, rx, ry, C(120, 80, 80, alpha));
  }

  toPNG(): Buffer {
    const w = this.w, h = this.h, s = this.ss;
    const rgb = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let dy = 0; dy < s; dy++) {
          for (let dx = 0; dx < s; dx++) {
            const i = ((y * s + dy) * this.W + (x * s + dx)) * 4;
            const aa = this.buf[i + 3] / 255;
            r += this.buf[i] * aa;
            g += this.buf[i + 1] * aa;
            b += this.buf[i + 2] * aa;
            a += aa;
          }
        }
        const n = s * s;
        const o = (y * w + x) * 3;
        const aa = a / n;
        rgb[o] = Math.round((r / n) * aa + 255 * (1 - aa));
        rgb[o + 1] = Math.round((g / n) * aa + 255 * (1 - aa));
        rgb[o + 2] = Math.round((b / n) * aa + 255 * (1 - aa));
      }
    }
    const raw = Buffer.alloc(h * (1 + w * 3));
    for (let y = 0; y < h; y++) {
      raw[y * (1 + w * 3)] = 0;
      rgb.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
    }
    const idat = zlib.deflateSync(raw, { level: 9 });
    const crcTable = makeCrc();
    const chunk = (type: string, data: Buffer): Buffer => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length);
      const td = Buffer.concat([Buffer.from(type), data]);
      const crc = Buffer.alloc(4);
      crc.writeUInt32BE(crcTable(td));
      return Buffer.concat([len, td, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
  }
}

function makeCrc(): (buf: Buffer) => number {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
}

// ---- small drawing helpers -------------------------------------------------
function heart(cv: Canvas, x: number, y: number, s: number, c: RGBA): void {
  cv.circle(x - s * 0.32, y - s * 0.15, s * 0.36, c);
  cv.circle(x + s * 0.32, y - s * 0.15, s * 0.36, c);
  cv.poly([[x - s * 0.62, y - s * 0.05], [x + s * 0.62, y - s * 0.05], [x, y + s * 0.75]], c);
}

function pawPrint(cv: Canvas, x: number, y: number, s: number, c: RGBA): void {
  cv.ellipse(x, y, s * 0.55, s * 0.42, c);
  cv.circle(x - s * 0.5, y - s * 0.45, s * 0.22, c);
  cv.circle(x, y - s * 0.58, s * 0.22, c);
  cv.circle(x + s * 0.5, y - s * 0.45, s * 0.22, c);
}

function bigEye(cv: Canvas, x: number, y: number, r: number): void {
  cv.circle(x, y, r, C(43, 28, 24));
  cv.circle(x - r * 0.35, y - r * 0.35, r * 0.38, C(255, 255, 255));
  cv.circle(x + r * 0.3, y + r * 0.32, r * 0.16, C(255, 255, 255, 0.9));
}

// ---- the puppy ---------------------------------------------------------------
function drawPuppy(): Canvas {
  const cv = new Canvas();
  // soft pink backdrop with a gentle glow behind the head
  cv.vgrad(0, 0, 768, 768, C(255, 214, 226), C(255, 240, 235));
  cv.radial(384, 380, 330, 330, C(255, 255, 255, 0.85), C(255, 255, 255, 0));

  // floating hearts and faint paw prints
  heart(cv, 120, 130, 26, C(255, 150, 175, 0.55));
  heart(cv, 650, 110, 20, C(255, 150, 175, 0.5));
  heart(cv, 90, 640, 18, C(255, 150, 175, 0.45));
  heart(cv, 690, 620, 24, C(255, 150, 175, 0.5));
  pawPrint(cv, 140, 330, 16, C(255, 180, 200, 0.35));
  pawPrint(cv, 640, 350, 16, C(255, 180, 200, 0.35));
  pawPrint(cv, 660, 520, 13, C(255, 180, 200, 0.3));

  // soft ground shadow, kept light and tight under the paws
  cv.softShadow(384, 632, 165, 22, 0.1);

  // floppy ears, behind the head
  cv.ellipse(196, 400, 62, 128, C(176, 118, 70), -0.5);
  cv.ellipse(572, 400, 62, 128, C(176, 118, 70), 0.5);
  cv.ellipse(206, 420, 34, 88, C(140, 90, 52), -0.5);
  cv.ellipse(562, 420, 34, 88, C(140, 90, 52), 0.5);

  // head
  cv.circle(384, 400, 195, C(250, 226, 190));
  // caramel patch over the left eye
  cv.ellipse(300, 300, 95, 62, C(214, 158, 104), -0.25);
  cv.ellipse(300, 300, 95, 62, C(214, 158, 104), -0.25, 0.25);
  // one little curl of hair on top
  cv.qbez(384, 210, 378, 176, 356, 184, 7, C(214, 158, 104));

  // huge glossy eyes
  bigEye(cv, 306, 400, 40);
  bigEye(cv, 462, 400, 40);

  // muzzle, nose, little w-mouth and a peeking tongue
  cv.ellipse(384, 500, 92, 58, C(255, 244, 230));
  cv.ellipse(384, 478, 30, 20, C(74, 44, 40));
  cv.ellipse(372, 471, 8, 5, C(255, 255, 255, 0.85));
  cv.qbez(384, 498, 360, 522, 340, 506, 6, C(120, 80, 70));
  cv.qbez(384, 498, 408, 522, 428, 506, 6, C(120, 80, 70));
  cv.ellipse(384, 528, 16, 14, C(255, 150, 165));

  // blush
  cv.ellipse(258, 478, 34, 18, C(255, 140, 160, 0.55), 0, 0.5);
  cv.ellipse(510, 478, 34, 18, C(255, 140, 160, 0.55), 0, 0.5);

  // pink bow on the right ear
  const bow = C(255, 110, 150);
  cv.poly([[540, 268], [500, 240], [500, 296]], bow);
  cv.poly([[540, 268], [580, 240], [580, 296]], bow);
  cv.circle(540, 268, 13, C(230, 70, 115));

  // two front paws tucked under the chin, with toe lines
  cv.ellipse(300, 612, 62, 30, C(250, 226, 190));
  cv.ellipse(468, 612, 62, 30, C(250, 226, 190));
  cv.line(284, 592, 284, 614, 4, C(200, 160, 130));
  cv.line(300, 588, 300, 612, 4, C(200, 160, 130));
  cv.line(316, 592, 316, 614, 4, C(200, 160, 130));
  cv.line(452, 592, 452, 614, 4, C(200, 160, 130));
  cv.line(468, 588, 468, 612, 4, C(200, 160, 130));
  cv.line(484, 592, 484, 614, 4, C(200, 160, 130));

  return cv;
}

function main(): void {
  const outDir = "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const png = drawPuppy().toPNG();
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
  console.log(`wrote /output/entry.png (${png.length} bytes)`);
}

main();
