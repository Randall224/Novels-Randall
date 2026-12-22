// 渲染《像素预测.txt》——把语言模型的逐行像素预测变成真PNG
// 用法：node 渲染像素预测.js
const fs = require('fs');
const zlib = require('zlib');

const grid = fs.readFileSync('像素预测.txt', 'utf8').replace(/\r/g, '').split('\n').filter((l, i, arr) => !(i === arr.length - 1 && l.trim() === ''));
const H = grid.length;
const W = Math.max(...grid.map(l => l.length));
console.log(`预测尺寸：${W} x ${H}`);

// 宽度不一致报告（预测的毛边，渲染时以纸色补齐）
grid.forEach((l, i) => {
  if (l.length !== W) console.log(`  第${i}行预测了${l.length}格（补齐到${W}）`);
});

const PAL = { '.': [243, 238, 221], '+': [106, 100, 85], '#': [29, 28, 25], 'o': [169, 58, 32] };
const S = 12; // 每个预测像素放大12倍（最近邻）
const W2 = W * S, H2 = H * S;

const raw = Buffer.alloc(H2 * (W2 * 3 + 1));
let p = 0;
for (let y = 0; y < H2; y++) {
  raw[p++] = 0; // filter: none
  const gy = Math.floor(y / S);
  const line = (grid[gy] || '').padEnd(W, '.').slice(0, W);
  for (let x = 0; x < W2; x++) {
    const gx = Math.floor(x / S);
    const ch = line[gx] || '.';
    const c = PAL[ch] || PAL['.'];
    raw[p++] = c[0]; raw[p++] = c[1]; raw[p++] = c[2];
  }
}

function crc32(buf) {
  let table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  let crc = 0xFFFFFFFF;
  for (const b of buf) crc = table[(crc ^ b) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W2, 0); ihdr.writeUInt32BE(H2, 4);
ihdr[8] = 8;  // bit depth
ihdr[9] = 2;  // color type: RGB
const idat = zlib.deflateSync(raw, { level: 9 });
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0)),
]);
fs.writeFileSync('自绘像素实验-怀山襄陵.png', png);
console.log(`已写入：自绘像素实验-怀山襄陵.png（${W2} x ${H2}，预测${W * H}个像素）`);
