// Генератор иконки приложения (PNG, без зависимостей)
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const SIZE = Number(process.argv[2]) || 512;
const OUT = process.argv[3] || path.join(__dirname, 'assets', 'icon.png');
const RADIUS = Math.round(SIZE * 0.22);

// --- цвет градиента ---
function lerp(a, b, t) { return a + (b - a) * t; }
function gradColor(x, y) {
  const t = (x / SIZE + y / SIZE) / 2;
  // #4d6bfe -> #7a5af8
  const r = Math.round(lerp(0x4d, 0x7a, t));
  const g = Math.round(lerp(0x6b, 0x5a, t));
  const b = Math.round(lerp(0xfe, 0xf8, t));
  return [r, g, b];
}

// --- маска скруглённого квадрата ---
function insideRounded(x, y) {
  const x2 = SIZE - 1 - x, y2 = SIZE - 1 - y;
  const corners = [[RADIUS, RADIUS], [x2, y2], [x2, RADIUS], [RADIUS, y2]];
  // проверяем каждый угол
  const inCorner = (cx, cy) => {
    const dx = x - cx, dy = y - cy;
    return dx * dx + dy * dy <= RADIUS * RADIUS;
  };
  if (x < RADIUS && y < RADIUS) return inCorner(RADIUS, RADIUS);
  if (x2 < RADIUS && y < RADIUS) return inCorner(SIZE - 1 - RADIUS, RADIUS);
  if (x < RADIUS && y2 < RADIUS) return inCorner(RADIUS, SIZE - 1 - RADIUS);
  if (x2 < RADIUS && y2 < RADIUS) return inCorner(SIZE - 1 - RADIUS, SIZE - 1 - RADIUS);
  return true;
}

// --- галочка: расстояние до ломаной ---
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}
const CHECK_W = SIZE * 0.066;
const K = SIZE / 512;
const CHECK_PTS = [
  [138 * K, 268 * K], [222 * K, 352 * K], [382 * K, 168 * K]
];

function insideCheck(x, y) {
  for (let i = 0; i < CHECK_PTS.length - 1; i++) {
    const [ax, ay] = CHECK_PTS[i], [bx, by] = CHECK_PTS[i + 1];
    if (distToSegment(x, y, ax, ay, bx, by) <= CHECK_W / 2) return true;
  }
  return false;
}

// --- сборка RGBA ---
const raw = Buffer.alloc(SIZE * SIZE * 4);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4;
    if (!insideRounded(x, y)) { raw[i + 3] = 0; continue; }
    let [r, g, b] = gradColor(x, y);
    let a = 255;
    if (insideCheck(x, y)) { r = 255; g = 255; b = 255; }
    raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = a;
  }
}

// --- PNG ---
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8;  // bit depth
ihdr[9] = 6;  // RGBA

// scanlines с фильтром 0
const filtered = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  filtered[y * (SIZE * 4 + 1)] = 0;
  raw.copy(filtered, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(filtered, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
]);

const out = OUT;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log('icon written:', out, png.length, 'bytes');
