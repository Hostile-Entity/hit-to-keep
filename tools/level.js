// Sets a clip to a loudness as the ear hears it (LUFS, ITU-R BS.1770) and rounds off peaks that would distort.
// raw 16-bit stereo 44.1 kHz in and out:  node level.js -15.45 3 < in > out        only measure:  node level.js - 3 < in
// second number: moments this many dB below the song's own level count as quiet and are left out (10 is the usual standard)
const SR = 44100, CEIL = 10 ** (-1 / 20), W = 220, target = !process.argv[2] || process.argv[2] === "-" ? undefined : +process.argv[2], QUIET = +(process.argv[3] || 10);
const K1 = Math.tan(Math.PI * 1681.974450955533 / SR), Q1 = .7071752369554196, V = 10 ** (3.999843853973347 / 20), B = V ** .4996667741545416, n1 = 1 + K1 / Q1 + K1 * K1;
const K2 = Math.tan(Math.PI * 38.13547087602444 / SR), Q2 = .5003270373238773, n2 = 1 + K2 / Q2 + K2 * K2;
const EAR = [[(V + B * K1 / Q1 + K1 * K1) / n1, 2 * (K1 * K1 - V) / n1, (V - B * K1 / Q1 + K1 * K1) / n1, 2 * (K1 * K1 - 1) / n1, (1 - K1 / Q1 + K1 * K1) / n1], [1, -2, 1, 2 * (K2 * K2 - 1) / n2, (1 - K2 / Q2 + K2 * K2) / n2]];
function filter(x, [b0, b1, b2, a1, a2]) { const y = new Float64Array(x.length); let p = 0, q = 0, r = 0, s = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * p + b2 * q - a1 * r - a2 * s; q = p; p = x[i]; s = r; r = v; y[i] = v; } return y; }
const db = v => -.691 + 10 * Math.log10(v + 1e-12), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
function loudness(ch) {
  const n = ch[0].length, w = .4 * SR | 0, z = [], sums = ch.map(x => { const y = filter(filter(x, EAR[0]), EAR[1]), c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + y[i] * y[i]; return c; });
  for (let i = 0; i + w <= n; i += .1 * SR) z.push(sums.reduce((s, c) => s + (c[i + w] - c[i]) / w, 0));
  const g = z.filter(v => db(v) > -70), low = db(mean(g)) - QUIET; return db(mean(g.filter(v => db(v) > low)));
}
function louder(ch, gain) {   // gain, then a limiter: looks 5 ms ahead, lets go over 80 ms
  const n = ch[0].length, need = new Float64Array(n), low = new Float64Array(n), out = ch.map(() => new Float64Array(n)), back = 1 - Math.exp(-1 / (.08 * SR)); let hit = false;
  for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(ch[0][i]), Math.abs(ch[1][i])) * gain; need[i] = p > CEIL ? (hit = true, CEIL / p) : 1; }
  if (!hit) return ch.map((x, c) => out[c].map((_, i) => x[i] * gain));
  const dq = new Int32Array(n); let a = 0, b = 0, j = 0, e = 1;
  for (let i = 0; i < n; i++) { for (; j < n && j <= i + W; j++) { while (b > a && need[dq[b - 1]] >= need[j]) b--; dq[b++] = j; } while (dq[a] < i) a++; e = Math.min(need[dq[a]], e + (1 - e) * back); low[i] = e; }
  let sum = low[0] * (W + 1); for (let i = 0; i < n; i++) { if (i) sum += low[i] - low[Math.max(0, i - W - 1)]; const g = Math.min(sum / (W + 1), need[i]) * gain; out[0][i] = ch[0][i] * g; out[1][i] = ch[1][i] * g; }
  return out;
}
const raw = require("fs").readFileSync(0), n = raw.length >> 2, ch = [0, 2].map(o => Float64Array.from({ length: n }, (_, i) => raw.readInt16LE(i * 4 + o) / 32768)), was = loudness(ch);
if (target === undefined) console.log(was.toFixed(2));
else {
  let gain = 10 ** ((target - was) / 20), out; for (let k = 0; k < 6; k++) { out = louder(ch, gain); const off = target - loudness(out); if (Math.abs(off) < .05) break; gain *= 10 ** (off / 20); }
  const b = Buffer.alloc(n * 4); for (let i = 0; i < n; i++) for (const c of [0, 1]) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(out[c][i] * 32768))), i * 4 + c * 2); process.stdout.write(b);
}
