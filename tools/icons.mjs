// Nordic fjord-teal shield & ascending step-bars icon for NO ASK & 37.84% Share Tax.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function inBar(nx, ny, x0, x1, y0, y1) {
  return nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      // Outer crisp paper ring frame inside fjord-teal square
      const outer = nx >= 0.14 && nx <= 0.86 && ny >= 0.14 && ny <= 0.86;
      const inner = nx >= 0.19 && nx <= 0.81 && ny >= 0.19 && ny <= 0.81;
      const frame = outer && !inner;
      // Three ascending pillars representing cost basis, skjerming, and growth
      const b1 = inBar(nx, ny, 0.27, 0.38, 0.54, 0.72);
      const b2 = inBar(nx, ny, 0.445, 0.555, 0.41, 0.72);
      const b3 = inBar(nx, ny, 0.62, 0.73, 0.28, 0.72);
      const ink = frame || b1 || b2 || b3;
      data.writeUIntBE(ink ? 0xf5f3ec : 0x1b4d57, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
