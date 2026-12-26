'use strict';
// 효과음. 소리 파일 없이 키보드 키가 눌리고 올라오는 소리를 계산해서 만든다.
const SND = (() => {
  const R = 44100, TAU = Math.PI * 2; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const make = ms => new Float32Array(Math.ceil(ms / 1000 * R));
  // 울림 하나: 주파수 f, 크기 a, 사라지는 시간 d(ms). at(ms)에 시작하고 up(ms) 동안 커진다
  const ring = (b, at, f, a, d, up = .6) => { const n0 = at / 1000 * R | 0, w = TAU * f / R, r = Math.exp(-1000 / (d * R)), c = 2 * r * Math.cos(w), q = r * r, m = Math.max(1, up / 1000 * R), z = Math.min(b.length, n0 + (d * 12 + up) / 1000 * R); let y1 = 0, y2 = -Math.sin(w) / r; for (let i = n0, k = 0; i < z; i++, k++) { const y = c * y1 - q * y2; y2 = y1; y1 = y; b[i] += y * a * (k < m ? k / m : 1); } };
  // 낮은 몸통: 높은 음에서 낮은 음으로 빠르게 떨어진다
  const body = (b, at, f1, f2, a, d, bend = 14) => { const n0 = at / 1000 * R | 0; const z = Math.min(b.length, n0 + d * .012 * R); let ph = 0; for (let i = n0; i < z; i++) { const t = (i - n0) / R * 1000; ph += TAU * (f2 + (f1 - f2) * Math.exp(-t / bend)) / R; b[i] += Math.sin(ph) * a * Math.exp(-t / d) * Math.min(1, t / 1.2); } };
  // 닿는 잡음: 가운데 주파수 f, 폭 q
  const hiss = (b, at, f, q, a, d, up = .3) => { const n0 = at / 1000 * R | 0, w = TAU * f / R, al = Math.sin(w) / (2 * q), a0 = 1 + al, B = al / a0, A1 = -2 * Math.cos(w) / a0, A2 = (1 - al) / a0; const z = Math.min(b.length, n0 + (d * 12 + up) / 1000 * R); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = n0; i < z; i++) { const t = (i - n0) / R * 1000, e = Math.min(1, t / up) * Math.exp(-t / d), x = e > 1e-5 ? (rnd() * 2 - 1) * e : 0, y = B * (x - x2) - A1 * y1 - A2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; b[i] += y * a; } };
  const soft = (b, f) => { const k = 1 - Math.exp(-TAU * f / R); let y = 0; for (let i = 0; i < b.length; i++) b[i] = y += (b[i] - y) * k; return b; }; // 날카로운 끝을 깎는다
  const gain = b => { const n = b.length, W = R * .03 | 0, k = 1 - Math.exp(-TAU * 520 / R); let lo = 0, e = 0, top = 1e-12; const q = new Float32Array(n); for (let i = 0; i < n; i++) { lo += (b[i] - lo) * k; q[i] = (b[i] - lo) ** 2; e += q[i] - (i >= W ? q[i - W] : 0); if (e > top) top = e; } return .1 / Math.sqrt(top / W); }; // 가장 큰 순간이 아니라 귀에 들리는 크기로 맞춘다
  const fin = b => { const n = b.length, g = gain(b), f = Math.min(n, R * .03 | 0); for (let i = 0; i < n; i++) b[i] *= g * (i > n - f ? (n - i) / f : 1); return b; };
  const tap = (b, at, f, k, g) => { const t = make(130), n0 = at / 1000 * R | 0; f(t, 0, k, 1); const v = gain(t) * g; for (let i = 0; i < t.length && n0 + i < b.length; i++) b[n0 + i] += t[i] * v; }; // 키 하나를 따로 만들어 크기를 맞춘 뒤 얹는다

  // 키보드 키 하나: 바닥에 닿는 소리(down)와 다시 올라오며 걸리는 소리(up). 맑은 울림 대신 짧은 잡음으로 때려서 플라스틱처럼 마른 소리를 낸다
  const hitAll = (b, at, k, g, set) => { for (const [f, a, d] of set) { const q = Math.max(.6, Math.PI * f * k * d / 1000); ring(b, at, f * k, a * g * .8, d, .25); hiss(b, at, f * k, q, a * g * .7 * Math.sqrt(q), 1.8); } };
  const KEY = {
    ttogak: {lp: 7800, down: (b, at, k, g) => { hiss(b, at, 3800, 1.3, .80 * g, 1.05); ring(b, at, 3550 * k, .15 * g, 3.3); const t = at + 8; body(b, t, 242 * k, 172 * k, .32 * g, 15, 6.5); hitAll(b, t, k, g, [[304, .32, 14], [610, .50, 11], [1120, .46, 7.5], [1930, .34, 4.6], [3100, .20, 3], [4000, .10, 2]]); hiss(b, t, 2850, .8, .76 * g, 1.35); hiss(b, t + 3.4, 1900, .8, .14 * g, 1.8); },
      up: (b, at, k, g) => { hiss(b, at, 4200, 1.3, .60 * g, 1); ring(b, at, 3900 * k, .10 * g, 3); hitAll(b, at + 4, k, g, [[770, .37, 8], [1560, .36, 5], [2750, .22, 3]]); hiss(b, at + 4, 3500, .8, .20 * g, 1.2); }},
  };
  const keys = (o, K) => {
    const down = (b, at, k, g) => tap(b, at, K.down, k, g), up = (b, at, k, g) => tap(b, at, K.up, k, g), out = b => fin(soft(b, K.lp));
    return {...o, room: .05, pile: .05, vary: 6,
      put: v => { const b = make(230), k = [1, .94, 1.06, .97, 1.10, .91][v]; down(b, 0, k, 1); up(b, 80 + v * 6, k, .42); return out(b); },
      pick: () => { const b = make(110); up(b, 0, 1, 1); return out(b); },
      hov: v => { const b = make(90), k = [1, 1.07, .94][v]; up(b, 0, k, 1); return fin(soft(b, K.lp * .62)); }, // 마우스 밑 칸이 올라올 때. 자주 나니까 끝을 더 둥글게
      fall: () => { const b = make(110); down(b, 0, 1.04, 1); return fin(soft(b, K.lp * .5)); },
      drop: () => { const b = make(130); up(b, 0, .9, 1); up(b, 34, .78, .5); return out(b); }}; };
  // 아이템과 별은 키 소리가 아니다. 아이템은 금속 부품이 착 붙는 소리
  const lock = (b, at, g) => { hiss(b, at, 4200, .9, .95 * g, 1.5); body(b, at, 310, 205, .34 * g, 14, 6); for (const [f, a, d] of [[1180, .30, 15], [1890, .40, 22], [2760, .32, 17], [4130, .18, 10], [5480, .08, 5]]) ring(b, at, f, a * g, d, .3); };
  // 별: 바람이 모이다가(sweep) 낮은 쿵과 밝은 반짝임이 한꺼번에 터지고, 가루처럼 흩어진다. 또렷한 한 음은 쓰지 않는다(띵띵거린다). 별이 많을수록 오래 모으고 크고 길게 흩어진다
  const sweep = (b, at, ms, f0, f1, q, amp) => { const n0 = at / 1000 * R | 0, n = ms / 1000 * R | 0; let lo = 0, bd = 0; for (let i = 0; i < n && n0 + i < b.length; i++) { const u = i / n, g = 2 * Math.sin(Math.PI * Math.min(6800, f0 * (f1 / f0) ** u) / R); bd += g * ((rnd() * 2 - 1) - lo - q * bd); lo += g * bd; b[n0 + i] += bd * amp(u); } };
  const glow = (b, at, f, a, d, up, wob = .5) => { const n0 = at / 1000 * R | 0; let p1 = rnd() * 6, p2 = rnd() * 6; const w = 3.5 + rnd() * 4, o = rnd() * 6; for (let i = n0; i < b.length; i++) { const t = (i - n0) / R, m = t * 1000, e = Math.min(1, m / up) * Math.exp(-Math.max(0, m - up) / d); if (m > up && e < 1e-4) break; p1 += TAU * f * .9965 / R; p2 += TAU * f * 1.0042 / R; b[i] += (Math.sin(p1) + Math.sin(p2) + .35 * Math.sin(p1 * 2) + .16 * Math.sin(p2 * 3)) * a * e * (1 - wob * (.5 + .5 * Math.sin(TAU * w * t + o))); } }; // 여러 겹이라 음이 튀지 않는 부드러운 울림
  const dust = (b, at, n, ms, a, lo, hi) => { for (let i = 0; i < n; i++) { const r = (i + rnd()) / n; ring(b, at + ms * r ** 1.5, lo * (hi / lo) ** rnd(), a * (1 - .8 * r) * (.4 + .6 * rnd()), 14 + 46 * rnd(), 1.5); } }; // 반짝이 가루
  // 별이 찍히는 순간들(ms). 화면(app.js의 stampStars)도 이 표를 읽는다. 마지막 별 앞에서 한 박자 쉬어야 '쾅'이 산다
  const STAR = [[], [110], [120, 290], [120, 235, 415], [120, 220, 320, 520]];
  // 도장처럼 찍기: 아주 짧은 '딱' + 쇠판이 눌리는 '철' + 주먹 같은 '쿵' + 바닥까지 울리는 '궁'. 쇠 울림은 0.04초 안에 끊어서 띵 소리가 안 난다
  const stamp = (b, at, g, k, n) => {
    hiss(b, at, 5200, .5, 2.6 * g, .9, .1); hiss(b, at, 2600, .6, 1.7 * g, 2.4, .1); hiss(b, at, 950, .5, 1.9 * g, 7 + 3 * n, .2);
    for (const [f, a, d] of [[517, .24, 24], [823, .19, 20], [1371, .15, 15], [2213, .11, 11], [3487, .07, 8]]) ring(b, at, f * k * (.97 + .06 * rnd()), a * g, d * (n ? 1.15 : .8), .2);
    body(b, at, 400 * k, 118 * k, 1.4 * g, 26 + 6 * n, 8); if (n) { body(b, at, 170 * k, [0, 96, 60, 52, 46][n], [0, .5, .9, .8, .78][n] * g, 40 + 22 * n, 18); if (n > 1) { body(b, at + 88 + 8 * n, 150 * k, 70 * k, .30 * g, 40, 10); hiss(b, at + 88 + 8 * n, 800, .5, .34 * g, 9); } } // 눌렸다 튀어 오른 뒤 한 번 더 작게 닿는다
  };
  const EXTRA = {
    item: () => { const b = make(420); lock(b, 0, 1); hiss(b, 47, 5000, 1.2, .42, 1); for (const [f, a, d] of [[2240, .20, 12], [3390, .14, 9], [4870, .06, 5]]) ring(b, 47, f, a, d, .3); ring(b, 4, 3780, .035, 60, 3); return fin(soft(b, 7600)); },
    mix: () => { const b = make(900); hiss(b, 0, 2800, .8, 1, 2.1); body(b, 0, 250, 132, .55, 26, 9); for (const [f, a, d] of [[820, .36, 20], [1430, .38, 24], [2310, .28, 19], [3620, .16, 11]]) ring(b, 0, f, a, d, .3); lock(b, 98, .82); for (const [f, a, d] of [[1174.7, .15, 130], [1760, .11, 150], [2349.3, .05, 100]]) ring(b, 102, f, a, d, 9); return fin(soft(b, 7000)); },
    star: n => { const T = STAR[n], L = T[n - 1], D = [0, 90, 280, 450, 580][n], k = [0, .5, .86, 1, 1.1][n], big = Math.max(0, n - 2), b = make(L + D * 3.4 + 60), h = make(L + 900);
      if (n > 1) { const W = L - 62; sweep(b, 0, W, 360, 1500 + 700 * n, .8, u => u ** 2.4 * .42 * k * Math.min(1, (1 - u) * 9)); sweep(b, W * .35, W * .65, 2400, 6800, 1.1, u => u ** 3 * .22 * k * Math.min(1, (1 - u) * 9)); } // 모이던 바람이 찍히기 직전에 뚝 끊긴다
      T.forEach((t, i) => { if (i < n - 1) stamp(h, t, (.30 + .09 * i) * (n > 3 ? .8 : 1), 1.16 - .07 * i, 0); }); stamp(h, L, [0, .55, 1, 1.18, 1.3][n], [0, 1.12, .94, .84, .76][n], n);
      for (let i = 0; i < h.length && i < b.length; i++) b[i] += Math.tanh(h[i] * 1.7) * .92; // 꽉 눌러 담아서 작은 스피커에서도 묵직하다
      T.forEach((t, i) => { const g = i < n - 1 ? (.28 + .09 * i) * (n > 3 ? .8 : 1) : [0, .6, 1.1, 1.4, 1.6][n]; hiss(b, t, 4300, .45, 2.6 * g, 1.3, .1); hiss(b, t, 1500, .5, 1.7 * g, 3.2, .1); });
      hiss(b, L + 12, 5200, .5, .24 * k, D * .45, 16); hiss(b, L + 12, 1700, .45, .25 * k, D * .5, 18); hiss(b, L + 6, 400, .5, .46 * k, D * .55, 16);
      if (n > 1) { for (const [f, a] of [[293.7, .09], [440, .07], [587.3, .045], [880, .016]]) glow(b, L + 14, f, a * k, D * .7, 40); if (big) for (const [f, a] of [[146.8, .13], [220, .10]]) glow(b, L + 10, f, a * k * (.8 + .2 * big), D * .8, 40); }
      dust(b, L + 26, [0, 5, 22, 40, 56][n], D * 1.6, .09 * k, 2500, 8600); fin(soft(b, 13500)); const c = [0, .5, .36, .31, .29][n]; for (let i = 0; i < b.length; i++) b[i] = c * Math.tanh(b[i] / c); return b; }, // 튀는 끝을 미리 눌러 둬야 출구의 리미터가 '쾅' 전체를 줄이지 않는다
  };
  // ---- 아이템마다 다른 소리 ----
  // TONE: 소리 재료(금속, 칼, 불, 물, 악기 …)  GEAR: 아이템 장면에서 어느 순간에 어떤 재료가 나는지
  const tone = (b, at, f0, f1, ms, a, {up = 6, bend = 1, h = [1], wob = 0, fade = 1.5} = {}) => { const n0 = at / 1000 * R | 0, n = ms / 1000 * R | 0; let ph = 0; for (let i = 0; i < n && n0 + i < b.length; i++) { const u = i / n, m = i / R * 1000; ph += TAU * f0 * (f1 / f0) ** (u ** bend) * (1 + wob * Math.sin(m * .045)) / R; let y = 0; for (let k = 0; k < h.length; k++) y += h[k] * Math.sin(ph * (k + 1)); b[n0 + i] += y * a * Math.min(1, m / up) * (1 - u) ** fade; } }; // 미끄러지는 음
  const buzz = (b, at, f, a, d, up, lp, drive = 1) => { const n0 = at / 1000 * R | 0, k = 1 - Math.exp(-TAU * lp / R); let p = rnd(), q = rnd(), y1 = 0, y2 = 0; for (let i = n0; i < b.length; i++) { const m = (i - n0) / R * 1000, e = Math.min(1, m / up) * Math.exp(-Math.max(0, m - up) / d); if (m > up && e < 1e-4) break; p = (p + f * .9965 / R) % 1; q = (q + f * 1.0042 / R) % 1; y1 += (Math.tanh((p + q - 1) * drive) * e - y1) * k; y2 += (y1 - y2) * k; b[i] += y2 * a; } }; // 톱니 모양 음(기타, 금관, 짐승 소리)
  const grains = (at, ms, n, f) => { for (let i = 0; i < n; i++) f(at + ms * (i + rnd()) / n, i / n); };
  const bars = (b, at, l) => { for (const [f, a, d] of l) ring(b, at, f, a, d, .4); };
  const arch = u => Math.sin(Math.PI * u), mk = (ms, f, lp = 9500) => () => { const b = make(ms); f(b); return fin(soft(b, lp)); };
  const TONE = {
    // 상징 이름에 맞춘 재료
    rune: mk(360, b => { for (const [f, a, d] of [[523, .30, 90], [787, .26, 80], [1318, .16, 60], [2230, .07, 40]]) glow(b, 0, f, a, d, 8, .3); hiss(b, 0, 5200, .8, .30, 18, 6); }, 9000),
    boot: mk(260, b => { body(b, 0, 150, 74, 1, 40, 12); hiss(b, 0, 900, .7, 1, 9); hiss(b, 4, 2600, .8, .5, 7); hiss(b, 34, 1700, .8, .45, 12, 4); }, 5200),
    spur: mk(420, b => { for (const [t, g] of [[0, 1], [64, .6], [120, .8], [205, .4]]) bars(b, t, [[4180, .10 * g, 60], [5630, .12 * g, 74], [7340, .08 * g, 48]]); }, 12000),
    engine: mk(640, b => { let p = 0, y = 0; for (let i = 0; i < b.length; i++) { const u = i / b.length, r = 15 + 32 * u * u; p += r / R; const q = p % 1; y += ((Math.exp(-q * 5) * (rnd() * 1.4 - .7) + Math.sin(TAU * q * 3) * Math.exp(-q * 4) * 1.3) - y) * .16; b[i] += y * (.45 + .55 * u) * Math.min(1, u * 12) * Math.min(1, (1 - u) * 14); } buzz(b, 0, 52, .5, 900, 380, 420, 1.6); }, 3200),
    steam: mk(420, b => { hiss(b, 0, 5600, .5, .9, 100, 26); hiss(b, 0, 2600, .6, .4, 60, 18); }, 9500),
    shutter: mk(170, b => { hiss(b, 0, 3900, 1, 1, 2.2); bars(b, 0, [[2450, .10, 9], [3900, .08, 7]]); hiss(b, 18, 6200, .8, .35, 9, 4); hiss(b, 52, 2900, 1, .9, 2.8); bars(b, 52, [[1870, .12, 10], [3120, .08, 8]]); }, 11000),
    // 금속과 칼
    nick: mk(110, b => { hiss(b, 0, 4600, .9, 1.1, 3); hiss(b, 0, 2100, .9, .5, 5); bars(b, 0, [[2310, .10, 14], [3570, .10, 18], [5210, .06, 12]]); }),
    tink: mk(200, b => { hiss(b, 0, 5200, 1, .7, 1.4); bars(b, 0, [[1760, .20, 34], [2790, .20, 42], [4210, .12, 26], [6030, .05, 14]]); }),
    clank: mk(360, b => { hiss(b, 0, 2500, .7, 1.2, 3.5); body(b, 0, 190, 118, .7, 26, 9); bars(b, 0, [[413, .30, 54], [766, .28, 62], [1287, .26, 48], [1904, .20, 40], [2733, .13, 26], [3810, .07, 16]]); }, 7000),
    chain: mk(240, b => grains(0, 130, 9, (t, r) => { const k = .8 + rnd() * .5, g = 1 - .55 * r; hiss(b, t, 4300 * k, 1.1, .55 * g, 1.6); bars(b, t, [[2150 * k, .10 * g, 12], [3420 * k, .10 * g, 10], [5160 * k, .05 * g, 7]]); }), 8000),
    slash: mk(280, b => { sweep(b, 0, 86, 1500, 6400, .9, u => arch(u ** .55) * 1.5); hiss(b, 12, 5600, .8, .9, 16, 3); bars(b, 16, [[2680, .05, 46], [4030, .06, 56], [5570, .04, 40]]); }, 11000),
    shing: mk(560, b => { sweep(b, 0, 150, 2300, 6700, 1.4, u => u ** .7 * (1 - u) * 1.7); hiss(b, 0, 7200, 1, .7, 2.5); for (const [f, a, d] of [[3120, .13, 130], [3172, .07, 130], [4690, .15, 150], [6240, .10, 110], [8350, .05, 80]]) ring(b, 34, f, a, d, 46); }, 12000),
    deflect: mk(320, b => { hiss(b, 0, 3400, .8, 1.1, 2.2); bars(b, 0, [[1130, .16, 40], [1810, .24, 54], [2960, .20, 46], [4470, .10, 28]]); tone(b, 4, 3600, 1500, 150, .12, {bend: .6, h: [1, .3]}); }),
    chop: mk(200, b => { hiss(b, 0, 1700, .6, 1.4, 6); hiss(b, 0, 4300, .9, .7, 2.5); body(b, 0, 330, 105, .8, 22, 8); bars(b, 0, [[640, .18, 18], [1420, .14, 16]]); }, 7500),
    // 부딪힘
    punch: mk(180, b => { hiss(b, 0, 1250, .55, 1.6, 7); hiss(b, 0, 3100, .8, .45, 2.5); body(b, 0, 310, 82, 1, 30, 9); }, 6000),
    thud: mk(300, b => { body(b, 0, 210, 66, 1.1, 58, 11); hiss(b, 0, 480, .55, 1.3, 16, .6); hiss(b, 0, 1700, .7, .5, 5); }, 4500),
    slam: mk(620, b => { body(b, 0, 240, 50, 1.3, 105, 15); body(b, 0, 420, 130, .6, 26, 9); hiss(b, 0, 900, .5, 1.7, 22, .5); hiss(b, 0, 2800, .6, 1.0, 9); hiss(b, 18, 620, .5, .5, 95, 14); grains(40, 190, 9, (t, r) => hiss(b, t, 900 + 1800 * rnd(), 1.4, .34 * (1 - r), 5)); }, 7000),
    stone: mk(190, b => { hiss(b, 0, 1150, .6, 1.4, 6); bars(b, 0, [[262, .5, 17], [548, .42, 14], [913, .30, 10], [1490, .18, 7]]); grains(14, 60, 4, t => hiss(b, t, 1900 + 900 * rnd(), 1.4, .25, 3)); }, 5200),
    crack: mk(260, b => { for (const [t, g] of [[0, 1], [15, .55], [38, .7], [72, .35]]) { hiss(b, t, 2100 + 1500 * rnd(), .9, 1.3 * g, 3.4); bars(b, t, [[870 + 260 * rnd(), .20 * g, 11], [1720 + 500 * rnd(), .16 * g, 8]]); } hiss(b, 4, 760, .6, .5, 32, 2); }, 7500),
    thorn: mk(230, b => { for (const [t, g] of [[0, .8], [16, 1], [31, .8], [49, .6]]) { sweep(b, t, 34, 2300, 6200, 1.2, u => (1 - u) * 1.1 * g); hiss(b, t, 3000, 1, .55 * g, 2); } body(b, 0, 260, 120, .35, 18, 7); }, 9000),
    drag: mk(520, b => { sweep(b, 0, 430, 260, 520, .7, u => arch(u) * 1.6); grains(10, 400, 24, (t, r) => { hiss(b, t, 700 + 900 * rnd(), 1.2, .55 * (.5 + .5 * r), 5); ring(b, t, 210 + 160 * rnd(), .16, 14); }); }, 4800),
    // 바람과 움직임
    whoosh: mk(340, b => { sweep(b, 0, 300, 480, 2100, .7, u => arch(u ** .8) ** 1.4 * 1.6); sweep(b, 0, 300, 2600, 5200, .9, u => arch(u ** .8) ** 2 * .35); }, 7000),
    swish: mk(170, b => { sweep(b, 0, 130, 1300, 4600, .8, u => arch(u ** .7) ** 1.3 * 1.6); }, 9000),
    suckin: mk(440, b => { sweep(b, 0, 400, 260, 2600, .9, u => u ** 2 * 1.5 * (u > .95 ? (1 - u) / .05 : 1)); tone(b, 0, 70, 190, 400, .35, {up: 260, h: [1, .5, .25], fade: .15}); }, 6000),
    cloth: mk(300, b => { sweep(b, 0, 240, 520, 1500, .7, u => arch(u) * 1.5 * (.55 + .45 * Math.sin(u * 27))); hiss(b, 0, 1900, .7, .35, 10, 3); }, 5000),
    page: mk(230, b => { sweep(b, 0, 120, 1700, 4300, .8, u => arch(u) * 1.1 * (.7 + .3 * Math.sin(u * 50))); hiss(b, 112, 2600, .9, .9, 5); hiss(b, 112, 700, .8, .5, 9); }, 8000),
    vanish: mk(460, b => { sweep(b, 0, 400, 3800, 620, .7, u => (1 - u) ** 1.2 * Math.min(1, u * 14) * 1.3); glow(b, 0, 740, .05, 110, 20); glow(b, 0, 1108, .035, 90, 20); }),
    pop: mk(90, b => { tone(b, 0, 380, 1150, 36, .9, {up: 2, bend: .7, h: [1, .25], fade: .8}); hiss(b, 0, 2400, 1, .35, 2); }, 6000),
    grow: mk(480, b => { tone(b, 0, 84, 215, 420, .8, {up: 60, bend: 1.2, h: [1, .7, .45, .25, .12], wob: .02, fade: .7}); sweep(b, 0, 420, 300, 1100, .8, u => arch(u) * .5); }, 3800),
    shrink: mk(300, b => { tone(b, 0, 780, 1900, 210, .5, {up: 8, bend: .8, h: [1, .3, .1], wob: .015, fade: 1}); sweep(b, 0, 200, 900, 4200, .9, u => arch(u) * .5); }, 7000),
    // 마법
    rise: mk(420, b => { for (const [f, a] of [[196, .34], [294, .26], [392, .20]]) tone(b, 0, f, f * 2, 350, a, {up: 170, bend: 1.3, h: [1, .35, .15], wob: .008, fade: .45}); sweep(b, 0, 340, 900, 3800, .8, u => u ** 1.6 * (1 - u) * 2.2); }, 7000),
    magic: mk(420, b => { hiss(b, 0, 4800, .7, .5, 22, 5); for (const [f, a] of [[523, .11], [784, .09], [1047, .05]]) glow(b, 0, f, a, 100, 14); dust(b, 10, 9, 170, .10, 2400, 6400); body(b, 0, 380, 180, .3, 26, 10); }),
    blast: mk(620, b => { body(b, 0, 380, 74, 1.1, 60, 13); hiss(b, 0, 1700, .5, 1.5, 24, .6); hiss(b, 0, 5200, .6, .9, 30, 1); hiss(b, 6, 2600, .5, .35, 90, 14); for (const [f, a] of [[262, .09], [392, .08], [587, .05]]) glow(b, 0, f, a, 150, 16); }, 9000),
    boom: mk(700, b => { body(b, 0, 170, 43, 1.4, 130, 18); body(b, 0, 360, 110, .7, 30, 10); hiss(b, 0, 420, .5, 1.7, 90, 2); hiss(b, 0, 1900, .5, .9, 20, 1); }, 5000),
    dark: mk(420, b => { buzz(b, 0, 98, .9, 110, 26, 900, 1.6); buzz(b, 0, 103.8, .7, 110, 26, 900, 1.6); sweep(b, 0, 320, 900, 300, .8, u => arch(u) * .5); }, 3200),
    void: mk(560, b => { tone(b, 0, 520, 72, 420, .7, {up: 5, bend: .55, h: [1, .55, .3, .15], wob: .05, fade: 1.2}); hiss(b, 0, 900, .6, .8, 18, 1); sweep(b, 0, 420, 2600, 240, .8, u => (1 - u) * .8); }, 5000),
    glow: mk(760, b => { for (const [f, a] of [[294, .10], [440, .09], [587, .07], [880, .03]]) glow(b, 0, f, a, 210, 60); hiss(b, 0, 5200, .6, .22, 120, 60); }, 8000),
    shimmer: mk(620, b => { dust(b, 0, 26, 380, .16, 3000, 8800); hiss(b, 0, 7200, .7, .28, 110, 20); }, 12000),
    acid: mk(360, b => { grains(0, 240, 20, (t, r) => tone(b, t, 700 + 900 * rnd(), 1700 + 900 * rnd(), 22, .22 * (1 - .6 * r), {up: 2, fade: 1})); hiss(b, 0, 5200, .6, .8, 90, 6); hiss(b, 0, 1300, .7, .6, 16, 1); }, 9000),
    // 보호막, 유리, 시간
    glassup: mk(560, b => { sweep(b, 0, 130, 1400, 5600, .8, u => u ** 1.2 * (1 - u) * 2.2); for (const [f, a, d] of [[932, .10, 120], [1397, .11, 140], [2093, .06, 100]]) glow(b, 34, f, a, d, 26, .35); hiss(b, 60, 6200, .7, .30, 70, 30); body(b, 60, 260, 170, .35, 34, 9); }, 9500),
    shatter: mk(420, b => { hiss(b, 0, 4200, .6, 1.2, 10); dust(b, 0, 34, 230, .30, 2600, 8800); grains(0, 120, 7, (t, r) => hiss(b, t, 3600 + 2600 * rnd(), 1.4, .6 * (1 - r), 3)); }, 11000),
    freeze: mk(760, b => { hiss(b, 0, 3000, .6, 1.1, 5); body(b, 0, 300, 96, .8, 60, 12); bars(b, 0, [[622, .20, 170], [933, .18, 190], [1480, .14, 150], [2217, .08, 110]]); sweep(b, 0, 180, 5200, 900, .8, u => (1 - u) ** 1.5 * .9); }, 8000),
    tock: mk(90, b => { hiss(b, 0, 3000, 1, .9, 1.4); bars(b, 0, [[1240, .34, 9], [2110, .26, 7], [3350, .12, 5]]); }, 7000),
    // 물, 불, 전기
    gulp: mk(230, b => { tone(b, 0, 300, 760, 70, .6, {up: 5, bend: 1.3, h: [1, .3], fade: .6}); tone(b, 62, 460, 1080, 60, .45, {up: 4, bend: 1.3, h: [1, .2], fade: .8}); hiss(b, 0, 1500, .9, .35, 14, 4); }, 5000),
    pour: mk(460, b => { grains(0, 340, 17, (t, r) => { const f = 420 + 500 * rnd() + 380 * r; tone(b, t, f, f * 1.7, 40, .26, {up: 4, bend: 1.4, fade: .8}); }); sweep(b, 0, 400, 700, 2100, .7, u => arch(u) * .7); }, 6000),
    drip: mk(190, b => { tone(b, 0, 560, 1500, 34, .8, {up: 2, bend: 1.6, fade: .5}); ring(b, 30, 1420, .16, 26, 4); hiss(b, 0, 2600, 1, .2, 2); }, 6500),
    wave: mk(1000, b => { sweep(b, 0, 950, 420, 1500, .5, u => arch(u ** .75) ** 1.5 * 1.4); sweep(b, 120, 830, 2800, 5200, .6, u => arch(u ** .7) ** 2 * .7); }, 7500),
    ignite: mk(520, b => { sweep(b, 0, 170, 260, 1300, .6, u => arch(u ** .7) * 1.8); hiss(b, 40, 620, .5, 1.1, 90, 30); body(b, 20, 150, 74, .7, 60, 16); grains(70, 320, 14, (t, r) => hiss(b, t, 2400 + 2600 * rnd(), 1.3, .5 * (1 - r), 2.4)); }, 7500),
    burn: mk(430, b => { hiss(b, 0, 380, .5, .8, 90, 22); hiss(b, 0, 1100, .5, .32, 80, 26); grains(10, 340, 11, (t, r) => { const g = (rnd() < .35 ? 1.5 : .6) * (1 - .55 * r); hiss(b, t, 1600 + 3600 * rnd(), 1.1, g, .8 + 1.1 * rnd(), .1); }); }, 9000),
    zap: mk(210, b => { const t = make(210); hiss(t, 0, 3600, .5, 1.6, 34, .4); hiss(t, 0, 7000, .7, .8, 22, .4); for (let i = 0; i < t.length; i++) { const p = i / R * 118 % 1; b[i] += t[i] * (p < .42 ? 1 : .16); } buzz(b, 0, 118, .5, 36, 1, 2400, 2); hiss(b, 0, 5200, 1, .7, 1.2); }, 11000),
    arc: mk(330, b => grains(0, 260, 20, (t, r) => { hiss(b, t, 3000 + 4200 * rnd(), .9, (.4 + .8 * rnd()) * (1 - .6 * r), 1.5 + 4 * rnd()); if (rnd() > .6) buzz(b, t, 120, .22, 12, 1, 2600, 2); }), 11000),
    thunder: mk(900, b => { hiss(b, 0, 4200, .5, 1.6, 12, .3); for (const t of [14, 32, 55]) hiss(b, t, 2400 + 1400 * rnd(), .7, .9, 7); body(b, 6, 210, 46, 1.2, 120, 20); hiss(b, 20, 380, .5, 1.3, 190, 30); hiss(b, 20, 1100, .5, .5, 110, 20); }, 9500),
    // 생명
    heal: mk(620, b => { for (const [f, a] of [[392, .10], [523, .10], [659, .08], [1047, .03]]) glow(b, 0, f, a, 150, 44, .3); sweep(b, 0, 300, 1200, 4200, .7, u => arch(u) * .5); hiss(b, 40, 6200, .7, .16, 90, 40); }, 8500),
    heart: mk(300, b => { for (const [t, g] of [[0, 1], [124, .72]]) { body(b, t, 135, 58, 1.1 * g, 46, 12); body(b, t, 290, 165, .55 * g, 20, 8); hiss(b, t, 420, .7, .6 * g, 12, 1); } }, 2600),
    suck: mk(300, b => { sweep(b, 0, 260, 1500, 430, 1.4, u => arch(u ** 1.2) * 1.5 * (.7 + .3 * Math.sin(u * 44))); grains(20, 200, 8, (t, r) => tone(b, t, 620 - 260 * r, 330, 34, .28, {up: 4})); }, 4600),
    growl: mk(560, b => { buzz(b, 0, 71, 1, 170, 50, 760, 2.4); buzz(b, 0, 84.5, .8, 150, 60, 900, 2.4); hiss(b, 0, 520, .6, .9, 120, 50); for (let i = 0; i < b.length; i++) b[i] *= .62 + .38 * Math.sin(i / R * TAU * 27); }, 2600),
    ghoul: mk(640, b => { tone(b, 0, 96, 196, 300, .7, {up: 60, h: [1, .8, .6, .45, .3, .2], wob: .06, fade: .3}); tone(b, 280, 190, 88, 300, .6, {up: 20, h: [1, .8, .6, .4, .25], wob: .08, fade: 1}); hiss(b, 0, 900, .6, .9, 140, 70); grains(0, 220, 8, t => hiss(b, t, 800 + 700 * rnd(), 1.2, .4, 6)); }, 3000),
    // 쏘는 것
    twang: mk(300, b => { hiss(b, 0, 2700, .9, .9, 2); for (const [f, a, d] of [[196, .5, 74], [392, .34, 52], [588, .24, 36], [980, .14, 22]]) ring(b, 0, f, a, d, .5); tone(b, 0, 640, 200, 60, .3, {up: 1, bend: .5}); }, 6000),
    draw: mk(330, b => { grains(0, 250, 20, (t, r) => ring(b, t, 330 + 260 * r + 60 * rnd(), .20, 9)); sweep(b, 0, 260, 500, 1500, 1, u => u * (1 - u) * 2); }, 3800),
    arrow: mk(230, b => { sweep(b, 0, 190, 5200, 1500, 1.4, u => arch(u ** .5) * 1.4); }, 9000),
    gun: mk(420, b => { hiss(b, 0, 1500, .45, 2, 14, .2); hiss(b, 0, 4600, .6, 1.3, 7, .2); body(b, 0, 260, 62, 1.1, 44, 9); hiss(b, 8, 700, .5, .6, 70, 6); }, 8500),
    cock: mk(170, b => { for (const [t, g, k] of [[0, .8, 1], [70, 1, .86]]) { hiss(b, t, 3200 * k, 1, 1 * g, 2.4); bars(b, t, [[980 * k, .24 * g, 10], [2240 * k, .20 * g, 9]]); } }, 7500),
    coin: mk(380, b => { for (const [t, g, k] of [[0, .8, 1], [46, 1, 1.335]]) { hiss(b, t, 5600, 1, .4 * g, 1.2); bars(b, t, [[1976 * k, .24 * g, 74], [2960 * k, .10 * g, 40], [4120 * k, .13 * g, 48], [5900 * k, .05 * g, 24]]); } }, 9500),
    spot: mk(560, b => { hiss(b, 0, 1500, .7, 1.3, 4); body(b, 0, 230, 92, 1, 46, 10); bars(b, 0, [[540, .20, 24], [1180, .14, 18]]); buzz(b, 26, 120, .14, 180, 40, 1100); }, 5500),
    // 악기와 무대
    kick: mk(260, b => { body(b, 0, 240, 52, 1.4, 62, 13); hiss(b, 0, 2600, .8, .7, 2.2); body(b, 0, 420, 150, .4, 14, 6); }, 5000),
    snare: mk(230, b => { hiss(b, 0, 2300, .45, 1.6, 34, .4); hiss(b, 0, 5600, .6, .8, 24, .4); bars(b, 0, [[196, .5, 32], [331, .34, 24]]); }, 9500),
    hat: mk(90, b => { hiss(b, 0, 7400, .8, 1.3, 11, .3); }, 13000),
    ride: mk(460, b => { hiss(b, 0, 6400, .8, .8, 4); hiss(b, 0, 7200, .7, .36, 90, 2); bars(b, 0, [[3340, .05, 110], [4710, .05, 120], [6120, .04, 90]]); }, 12000),
    snap: mk(120, b => { hiss(b, 0, 2100, 1.5, 1.6, 5, .3); hiss(b, 9, 2600, 1.2, .8, 9, .5); hiss(b, 0, 5200, 1, .4, 2); }, 8500),
    riff: mk(520, b => { const t = make(520); for (const f of [110, 164.8, 220]) buzz(t, 0, f, .6, 210, 3, 5200, 1.4); for (let i = 0; i < t.length; i++) b[i] = Math.tanh(t[i] * 5) * .5; hiss(b, 0, 2600, .8, .4, 3); }, 3400),
    brass: mk(460, b => { for (const [f, a] of [[233.1, .5], [293.7, .45], [349.2, .4], [440, .3]]) buzz(b, 0, f, a, 105, 22, 2600, 1.2); }, 4200),
    strings: mk(760, b => { for (const [f, a] of [[196, .4], [293.7, .4], [392, .3], [587.3, .2]]) buzz(b, 0, f, a, 180, 130, 2100, 1); hiss(b, 0, 4200, .7, .10, 160, 120); }, 4600),
    synth: mk(420, b => { for (const [f, a] of [[220, .5], [329.6, .4], [440, .4], [554.4, .3]]) buzz(b, 0, f, a, 90, 4, 5200, 1.1); body(b, 0, 220, 60, .8, 40, 10); hiss(b, 0, 7000, .7, .4, 18); }, 8000),
    blip: mk(130, b => { buzz(b, 0, 523.3, .7, 28, 2, 4200, 3); hiss(b, 0, 5200, 1, .25, 1.5); }, 6500),
    marimba: mk(300, b => { bars(b, 0, [[392, .7, 74], [1568, .20, 17], [3860, .06, 7]]); hiss(b, 0, 1500, .9, .4, 3); }, 6000),
    piano: mk(620, b => { for (const [k, a, d] of [[1, .5, 190], [2.003, .30, 130], [3.01, .18, 90], [4.03, .10, 60], [5.05, .05, 40]]) { ring(b, 0, 392 * k, a, d, 1.5); ring(b, 0, 392.9 * k, a * .7, d, 1.5); } hiss(b, 0, 1900, .8, .25, 3); }, 5200),
    scratch: mk(260, b => { sweep(b, 0, 95, 700, 2900, 2.4, u => arch(u) * 1.6); sweep(b, 105, 120, 2600, 560, 2.4, u => arch(u) * 1.5); }, 6500),
    crowd: mk(900, b => { for (const [f, k] of [[620, 1], [1150, .8], [2300, .45]]) sweep(b, 0, 880, f, f * 1.25, .9, u => arch(u ** .6) * k * (.8 + .2 * Math.sin(u * 60 + f))); grains(60, 700, 26, (t, r) => hiss(b, t, 1500 + 900 * rnd(), 1.2, .35 * arch(r), 6)); }, 5200),
    chalice: mk(760, b => { hiss(b, 0, 4800, 1, .35, 1.5); for (const [f, a, d] of [[698, .16, 210], [1046, .10, 170], [1860, .05, 90]]) glow(b, 0, f, a, d, 8, .3); }, 7500),
    pan: mk(620, b => { hiss(b, 0, 2300, .7, 1.3, 3); body(b, 0, 260, 150, .5, 24, 8); bars(b, 0, [[487, .34, 120], [812, .30, 140], [1347, .26, 110], [2095, .14, 70], [3010, .08, 40]]); }, 6500),
  };
  const sq = (ts, n, g0, g1, r0, r1 = r0) => ts.map((t, i) => { const u = i / Math.max(1, ts.length - 1); return `${t} ${n} ${(g0 + (g1 - g0) * u).toFixed(2)} ${(r0 + (r1 - r0) * u).toFixed(3)}`; }).join(', '); // 점점 커지거나 빨라지는 여러 번
  const each = (n, a, d) => Array.from({length: n}, (_, i) => Math.round(a + i * d));
  // '순간(ms) 재료 크기 높낮이'. 순간은 fx.js 장면의 부딪히거나 터지는 시각과 같다. 뒤에 +가 붙은 것은 찬란한 아이템 장면
  const GEAR = {
    _: '100 tink .8, 105 clank .4 1.2',
    Heavenscale19DangerousItem: '10 dark .6 .8, 110 growl .8 .9, 400 growl .6 1.12, 580 chop 1 .78, 582 slam .7 1.1, 760 magic .7 1.19, 765 glow .5 1.1', Heavenscale19HeavenlyPrayer: '40 shimmer .5, 180 chalice .5 1.19, 460 heal .9 1.12, 462 glow .7',
    BFSword: '20 shing .5 .9, 160 slash .9 .72, 165 thud .5', RecurveBow: sq([20, 160, 270, 360, 430, 490], 'twang', .55, .8, 1.1, 1.42), NeedlesslyLargeRod: '10 rise .8 .9, 200 magic .7', ChainVest: '50 chain .9, 190 chain .9 .9, 192 clank .35 1.1', NegatronCloak: '10 cloth .8, 50 glassup .6 1.1', GiantsBelt: '10 cloth .8 .7, 30 grow .6 1.1', SparringGloves: '30 punch .4 1.25, 220 punch 1, 222 slash .4 1.3', TearOfTheGoddess: '20 drip 1, 130 drip .5 1.2, 240 gulp .6',
    Spatula: '20 whoosh .7 1.25, 400 pan .7 1.35', FryingPan: '20 pan 1',
    Crownguard: '40 clank .8, 260 glassup .9, 262 magic .6', Evenshroud: '20 clank .4 .8, 100 crack .8 1.08, 240 crack .9 .9, 250 dark .5', 'Evenshroud+': '20 clank .6 .72, 100 crack .8 1.12, 250 crack .9 .96, 400 crack 1.05 .8, 405 dark .8 .85, 410 thud .5',
    Fimbulwinter: '90 gulp .7, 280 blast .55 1.2, 500 gulp .6 1.12, 560 glassup .9, 562 clank .4 .8', 'Fimbulwinter+': '50 pour .6, 200 gulp .8 1.1, 280 blast .7 1.1, 500 gulp .7 1.12, 560 glassup 1.1 .86, 562 clank .7 .7',
    AdaptiveHelm: '80 clank .75 1.12, 280 clank 1 .86, 285 thud .4', NashorsTooth: sq([20, 130, 240, 350], 'nick', .5, .6, .96, 1.1) + ', 170 gulp .35, 390 gulp .4 1.1, 460 slash .9 1.1, 610 gulp .8 1.22', 'NashorsTooth+': sq([20, 130, 240, 350], 'nick', .6, .75, .92, 1.08) + ', ' + sq([160, 270, 380, 490], 'gulp', .5, .7, 1, 1.24) + ', 460 slash 1 1, 540 blast .5 1.3',
    LudensEcho: '20 rise .5 .8, 320 rise .65 1, 620 rise .85 1.26, 800 glow .4', Bloodthirster: '30 slash .7 .88, 270 slash .8 .96, 320 suck .8, 520 suck .8 1.16, 700 glassup .7 .78, 705 heart .8', BlueSentinel: '20 pour .5, 240 gulp .8, 280 pour .5 1.1, 500 gulp .85 1.14, 540 pour .5 1.2, 760 gulp 1 1.3', 'BlueSentinel+': '10 pour .6 1.05, ' + sq([170, 330, 490, 650, 810], 'gulp', .75, 1.05, .96, 1.42) + ', 420 pour .6 1.2, 815 blast .4 1.4',
    BrambleVest: '30 chain .8 .76, 220 stone .55 1.3, 255 thorn 1.05, 275 thorn .5 1.2', LordsEdge: '40 whoosh .6 .8, 320 slam 1, 322 slash .6 .68', DragonsClaw: '20 chain .6 .7, 30 growl .5, ' + sq([180, 280, 380], 'suckin', .3, .4, 1.6, 1.9) + ', 580 heal .7, 860 heal .8 1.06',
    GuardianAngel: '10 vanish .9, 850 swish .5 .9, 860 heal .6 1.2', 'GuardianAngel+': '10 vanish .9, 850 swish .5 .9, 860 heal 1.1 1, 862 blast .5 1.3, 870 pour .5', IronWill: sq(each(6, 30, 85), 'stone', .5, .95, 1.18, .82) + ', 540 thud .6 .9', GiantSlayer: '10 cloth .3, 160 whoosh .7 1.1, 360 slash 1 .82, 362 punch .8 .8, 700 thud .7',
    GuinsoosRageblade: sq([20, 220, 370, 480, 560, 620, 670], 'nick', .5, .85, .9, 1.24) + ', 710 slash .8 1.2', 'GuinsoosRageblade+': sq([20, 150, 250, 330, 390, 440, 483, 521, 555, 586, 615, 643, 670, 696, 721, 745, 769], 'nick', .5, .95, .88, 1.5) + ', 792 slash 1 1.32, 400 rise .5 1.2',
    HandofJustice: '20 magic .5 .9, 24 slash .3, 520 thud .6, 620 suck .8, 880 heart .8', HextechGunblade: '20 gun .55 1.5, 24 zap .3, 220 gun .6 1.6, 360 heal .7, 560 heal .7 1.06', 'HextechGunblade+': '20 gun .65 1.4, 24 zap .4, 220 gun .7 1.5, 340 heal 1 .94, 560 heal 1.1 1, 565 shimmer .5',
    InfinityEdge: '10 shing .7, 260 slash 1.1 .78, 262 slam .7 1.15, 266 deflect .35 .8', IonicSpark: '10 zap .7, 20 arc .9, 230 arc .75 1.1, 440 arc .6 .94', 'IonicSpark+': '20 zap 1 .9, 30 arc 1, 240 zap 1.05 .84, 250 arc .95 1.08, 460 zap 1.1 .78, 470 arc .9 .94, 680 arc .5 1.1',
    ArcaneGauntlet: '10 rise .6 1.1, 420 blast 1 1.1, 422 slash .8 1.25, 430 shimmer .4', LastWhisper: '40 draw .6, 300 twang 1, 304 arrow .7, 326 crack .7 1.12, 384 crack .75 1, 443 crack .85 .88', 'LastWhisper+': '40 draw .6, 300 twang 1.1 .94, 304 arrow .8, 326 crack .8 1.06, 384 crack .9 .94, 443 crack 1.05 .8, 460 thud .7, 720 dark .4 .8',
    Morellonomicon: '10 page .9, 120 magic .5 .75, 320 ignite .9, ' + sq([520, 720, 920], 'burn', .65, .45, 1, .9), Quicksilver: '20 dark .4, 240 deflect .9, 330 dark .35 1.1, 540 deflect 1 1.12, ' + sq([600, 660, 712, 758, 800], 'nick', .3, .4, 1.1, 1.3), 'Quicksilver+': '10 dark .4, ' + sq([180, 420, 660, 900], 'deflect', .85, 1.1, .94, 1.24) + ', ' + sq([500, 560, 740, 790, 960, 1000, 1036, 1070], 'nick', .3, .5, 1.1, 1.5),
    RabadonsDeathcap: '20 magic .4 .8, 60 suckin .6 1.7, 260 boom .9, 262 blast 1 .74, 280 glow .5 .75', RedBuffItem: sq([20, 110, 200, 290], 'punch', .5, .7, 1.2, 1.05) + ', 300 ignite .7, ' + sq([500, 700, 900, 1100], 'burn', .7, .5, 1.05, .9), Redemption: '20 heart .4 .9, 240 heal 1 .9, 560 heal .7 1, 840 heal .55 1.12', 'Redemption+': '20 heart .4 .9, 200 heal 1.2 .84, 210 pour .5, 500 heal 1 .95, 760 heal .85 1.06, 770 shimmer .5',
    RunaansHurricane: sq(each(15, 20, 46), 'nick', .28, .6, .84, 1.26) + ', 740 clank .7 1.2, 742 blast .5 1.3, ' + sq(each(6, 800, 52), 'swish', .5, .6, 1.1, 1.3), 'RunaansHurricane+': sq(each(15, 20, 46), 'nick', .36, .8, .8, 1.2) + ', 740 clank .9 1.05, 742 blast .75 1.15, ' + sq(each(13, 790, 29), 'swish', .45, .7, 1.2, 1.6),
    SpearofShojin: '20 nick .8 .74, 200 gulp .5, 220 nick .8 .78, 400 gulp .55 1.12, 420 nick .85 .82, 600 gulp .65 1.24, 720 blast .9 1.12', 'SpearofShojin+': '20 nick .9 .7, 160 gulp .7, 180 nick .9 .74, 320 gulp .8 1.2, 400 blast .9 1.05, 600 nick .9 .74, 740 gulp .75 1.1, 742 nick .9 .78, 880 gulp .85 1.3, 960 blast 1.1 1.18',
    VoidStaff: '10 rise .4 .7, 340 slam .6 1.25, 360 void .9, 460 void .65 .88, 560 void .65 .76', 'VoidStaff+': '10 rise .5 .66, 340 slam .8 1.1, 360 void 1 .92, 460 void .8 .8, 560 void .85 .68, 780 dark .5 .75', SteadfastHeart: '30 clank .8 .78, ' + sq([240, 380, 520], 'deflect', .55, .65, .9, .8) + ', 680 heart .9',
    Guardbreaker: sq([30, 210, 390, 570], 'punch+clank', .5, .95, 1.15, .86), SunfireCape: '0 ignite 1 .8, ' + sq([150, 290, 430, 570], 'burn', .5, .55, 1.12, .94), ThiefsGloves: sq(each(6, 5, 125), 'swish', .5, .6, 1, 1.24) + ', 800 coin .6, 920 coin .7 1.12', 'ThiefsGloves+': sq(each(6, 5, 125), 'swish', .55, .65, 1, 1.3) + ', 800 coin .8, 805 shimmer .7, 940 coin .9 1.12, 945 glow .6 1.2',
    TitansResolve: sq(each(7, 20, 78), 'punch', .35, .75, 1.2, .94) + ', 620 slam 1 .86, 625 growl .5 .84', WarmogsArmor: '20 grow 1, 620 slam 1 .76, 625 heart .5', SteraksGage: '20 growl .8, 400 slam .9, 430 glassup .9 .7, 432 clank .4 .7', 'SteraksGage+': '20 growl 1 .9, 400 slam 1.1 .82, 430 glassup 1.1 .62, 432 clank .6 .62, 860 glow .4 .7',
    StatikkShiv: '20 nick .55, 140 nick .6 1.1, 260 slash .7 1.1, 270 zap 1, 350 arc .8 1.08, 520 zap .45 1.24', VoidGauntlet: '10 suckin .6 .75, 180 suckin .8 .85, 560 boom 1, 562 void .7 .72', Dawncore: '20 pour .4 .9, ' + sq([360, 600, 770, 890], 'blast', .5, .85, .96, 1.36), EternalPact: '40 shing .35 .8, 60 strings .4 1.2, 320 glassup .9 1.08, 330 heart .6', ForbiddenIdol: '20 glassup .8 1.1, 300 suckin .4 1.7, 520 grow .5 1.3, 525 heal .9',
    HorizonFocus: '0 rise .35 1.3, 160 thunder 1.1, 165 zap .5', LichBane: '20 rise .6 1.05, 440 slash .9 1.06, 442 blast .6 1.25', RapidFirecannon: sq([20, 200, 380], 'gun', .6, .95, 1.2, .86), SilvermereDawn: '60 whoosh .5 .58, 520 whoosh .5 .95, 660 slam 1.1 .78, 662 clank .9 .58', TalismanOfAscension: sq([0, 155, 310, 465], 'tock', .4, .65, 1, 1.12) + ', 200 rise .4 .72, 620 blast .9 .88, 625 glow 1, 640 shimmer .5',
    BeachPopEmblem: '0 BeachPopEmblem', BodyguardEmblem: '40 boot .85, 240 boot .9 .96, 440 clank+slam 1 .84, 446 clank .5 1.12, 820 whoosh .4 1.4, 900 deflect 1 .9, 902 thud .6', IllbeatsEmblem: '0 IllbeatsEmblem', ManagerEmblem: '40 spot 1, 200 crowd .32, 380 shutter .8, 500 shutter .6 1.08, 590 shutter .85 .96, 700 shutter .6 1.12, 760 shutter .8, 880 shutter .7 1.05, 960 shutter .6 .94, 1180 shutter 1 .9, 1184 shutter .8 1.1', ArcanistEmblem: sq([40, 115, 190, 265, 340, 415], 'rune', .45, .8, .84, 1.5) + ', 40 rise .55 1.1, 640 magic 1 .8, 642 boom .55 1.1, 650 shimmer .5 1.1', ClassicalEmblem: '0 ClassicalEmblem',
    FrontmanEmblem: '0 FrontmanEmblem', HeartsteelEmblem: '0 HeartsteelEmblem', HitmakerEmblem: '0 HitmakerEmblem', KDAEmblem: '0 KDAEmblem',
    PentakillEmblem: '0 PentakillEmblem', ProdigyEmblem: '0 ProdigyEmblem', RockEmblem: '0 RockEmblem', JazzEmblem: '0 JazzEmblem',
    Chalice: '10 chalice .9, 160 chalice .4 1.5', ZekesHerald: '0 brass .7 .75, 10 strings .3, ' + sq(each(7, 20, 85), 'nick', .3, .5, 1, 1.3), OrnnItemRanduinsOmen: '40 clank .9 .74, 60 glassup .9 .8', ZzRotPortal: '0 void .6 1.2, 400 ghoul .7 1.35, 402 pop .6 .7', ForceofNature: '80 stone .9, 85 brass .4 1.189, 300 coin .8', TacticiansCape: '10 cloth .7, 80 stone .8, 440 coin .8', TacticiansShield: '80 stone .8, 84 clank .7 .84, 520 coin .8',
    AegisOfDawn: '20 crack .5 1.1, 280 clank .4, 282 heal .7, 400 crack .5 1.16, 660 heal .8 1.06, 662 clank .4 1.06', AegisOfDusk: '20 suckin .4 1.5, 280 dark .7, 400 suckin .4 1.6, 660 dark .6 .9, 662 blast .6 .9', BlightingJewel: sq([80, 240, 400], 'acid', .75, .95, 1.1, .86) + ', 720 gulp .8 1.1, 840 gulp .5 1.3', CappaJuice: sq([20, 150, 280, 410, 540], 'pop', .55, .95, .9, 1.6) + ', 60 pour .3, 1120 thud .5 1.1',
    Fishbones: '20 gun .5 .9, 165 boom .5 1.5, 200 gun .5 1, 345 boom .5 1.4, 380 gun .5 .94, 525 boom .55 1.55, 560 gun .5 1.06, 705 boom .6 1.35', Flickerblade: '20 swish .5 1.1, 140 swish .5 1.16, 270 slash .7, 490 swish .5 1.2, 585 swish .5 1.26, 690 slash .8 1.08, 870 swish .5 1.32, 945 swish .55 1.38, 1030 slash .95 1.16', GamblersBlade: sq([220, 350, 470, 580], 'coin', .5, .65, 1, 1.19) + ', ' + sq([640, 720, 790, 850, 905, 955], 'nick', .35, .6, 1, 1.3) + ', 730 coin .5 1.335', HellfireHatchet: '0 ignite .4, ' + sq([120, 366, 526, 654, 764, 861], 'chop', .55, 1, .9, 1.2),
    Hullcrusher: '40 clank .8 .74, 42 thud .9, 60 growl .45', IndomitableGauntlet: '10 clank .5 .7, 160 drag 1, 620 slam .8 1.1, 622 punch .6', LightshieldCrest: '40 magic .5 1.19, 280 glassup .8 1.1, 440 magic .5 1.26, 680 glassup .9 1.18', LudensTempest: '120 blast .85, 122 slash .4, 200 whoosh .4 1.2, 450 blast .6 1.3, 480 blast .45 1.45', Mittens: '20 shrink .8, 220 swish .7, 400 swish .7 1.12, 580 swish .7 1.24, 860 pop .9 .7, 865 grow .3 1.5', MogulsMail: sq(each(7, 20, 80), 'clank', .35, .75, 1.3, .92) + ', 660 coin 1, 860 coin .5 1.19',
    OrnnItemDeathsDance: '80 punch 1, 82 clank .5 .86, ' + sq([260, 460, 660, 860], 'drip', .75, .35, .9, .7), OrnnItemMuramana: '140 blast .6, 260 pour 1, 400 gulp .5 1.1, 580 blast .8 1.12, 820 blast .95 1.26', OrnnItemTheCollector: '100 gun 1.05, 340 coin .8, 420 coin .5 1.12, 500 coin .5 .94, 620 coin .4 1.26', OrnnItemTrinityForce: '10 tink .7, 120 tink .7 1.26, 230 tink .7 1.498, 380 whoosh .5 1.2, 780 slam .5 1.3, 782 glow .9 1.1, 785 clank .5 1.2',
    OrnnItemZhonyasHourglass: '140 freeze 1, 340 tock .5, 540 tock .5, 740 tock .5, 1000 shatter .6', SeekersArmguard: '20 punch .5, 240 clank .5 1, 280 punch .55, 500 clank .6 1.08, 540 punch .6, 760 clank .75 1.16, 764 magic .5', TitanicHydra: '40 shing .4 .8, 240 whoosh 1 .72, 255 slash .7 .84, 335 slash .55 .76, 420 slash .45 .68, 430 thud .5', WitsEnd: '20 nick .7, 22 magic .35 1.4, 240 heal .4 1.1, 260 nick .7 1.05, 262 magic .35 1.5, 480 heal .45 1.17, 500 nick .75 1.1, 502 magic .4 1.6, 720 heal .5 1.24',
    ChoreographerEmblem: '0 ChoreographerEmblem', JuggernautEmblem: '0 engine .9, 470 steam .6, 600 clank+thud .8 .9, 900 clank+thud .9 .84, 1200 slam 1 .8, 1204 clank .8 .7, 1300 steam .5 .85', HyperpopEmblem: '0 HyperpopEmblem', SlayerEmblem: '20 growl .45 1.15, 120 slash .8, 320 slash .9 1.1, 480 slash .95 .94, 800 shing .5 1.1, 900 chop+slash 1.1 .8, 906 thud .7',
    IonicSparkEmblem: '0 IonicSparkEmblem', TrueDamageEmblem: '0 TrueDamageEmblem', SwiftstrikerEmblem: '20 swish .5, 60 punch .55 1.1, 235 swish .5 1.1, 260 punch .6 1.16, 410 punch+swish .65 1.22, 520 punch+swish .7 1.28, 600 punch+swish .75 1.34, 670 punch+swish .8 1.4, 820 whoosh .8 1.35, 940 slam 1 1.1, 942 slash .7 1.1', RenegadeEmblem: '20 spur .6, 110 swish .4 1.3, 230 swish .45 1.45, 350 swish .5 1.6, 500 cock .85, 720 gun 1.15 .84, 724 deflect .35 1.2, 1060 tink .4 1.3, 1140 tink .22 1.45',
  };
  const WET = {star: .12, mix: .12, item: .08}; // 방 울림. 나머지는 묶음마다 정한 값
  const PACK = {ttogak: keys({n: '또각', t: '살짝 걸리게'}, KEY.ttogak)};
  const PARTS = [...Array(6).keys()].map(v => ['put' + v, p => p.put(v % p.vary)]).concat([1, 2, 3, 4].map(n => ['star' + n, () => EXTRA.star(n)]), [0, 1, 2].map(v => ['hov' + v, p => p.hov(v)]), ['item', 'mix'].map(k => [k, EXTRA[k]]), ['pick', 'fall', 'drop'].map(k => [k, p => p[k]()]));

  let pack = 'ttogak', on = false, vol = .8, ctx = null, out = null, last = -1; const raw = {}, buf = new Map(), live = new Set();
  // ---- 상징 음악 ----
  // 이름에 어울리는 짧은 곡(직접 지은 가락). BT: 빠르기와 박자표(박 단위). 소리와 장면(fx.js)이 이 표 하나를 같이 본다. k 킥, s 스네어나 박수, n 가락, e 마지막 한 방
  const BT = {
    KDAEmblem: {bpm: 126, k: [0, .75, 1.5], s: [1], n: [0, .25, .75, 1.25, 1.5, 1.75], e: 2},
    TrueDamageEmblem: {bpm: 160, k: [0, .75, 2.25], s: [1.5], n: [.75, 1.125, 1.5, 2.25, 2.625], e: 3},
    HeartsteelEmblem: {bpm: 124, k: [0, .33, 1, 1.33], s: [.67, 1.67], n: [0, .33, .67, 1, 1.33, 1.67], e: 2},
    PentakillEmblem: {bpm: 200, k: [0, .5, .75, 1, 1.5, 1.75, 2, 2.5, 2.75], s: [1, 2], n: [0, 1, 2, 2.5], e: 3},
    RockEmblem: {bpm: 138, k: [0, .75, 1.25], s: [1, 1.5, 1.75], n: [0, .5, .75, 1.25, 1.5], e: 2},
    HyperpopEmblem: {bpm: 168, k: [0, .75, 2], s: [1], n: [0, .5, 1, 1.5, 2, 2.25, 2.5, 2.75], e: 3},
    JazzEmblem: {bpm: 150, k: [0, 1, 2], s: [.67, 1.67], n: [2, 2.33], e: 2.67},
    ClassicalEmblem: {bpm: 112, k: [0, 1], s: [], n: [0, .25, .5, .75, 1, 1.25, 1.5, 1.75], e: 2},
    BeachPopEmblem: {bpm: 126, k: [0, 1], s: [.5, 1.5], n: [0, .5, .75, 1.25, 1.5], e: 2},
    IllbeatsEmblem: {bpm: 96, k: [0, .67, 1.67], s: [1], n: [1.25, 1.5], e: 2},
    IonicSparkEmblem: {bpm: 165, k: [0, 1, 2], s: [0, 1, 2, 2.5], n: [0, .5, 1, 1.5, 2, 2.5], e: 3},
    FrontmanEmblem: {bpm: 108, k: [0, .5], s: [1], n: [1.4], e: 2},
    ChoreographerEmblem: {bpm: 128, k: [0, 1], s: [1], n: [0, .5, 1, 1.5], e: 2},
    ProdigyEmblem: {bpm: 120, k: [], s: [], n: [...Array(16).keys()].map(i => 1.68 * (1 - (1 - i / 16) ** 1.3)), e: 1.9},
    HitmakerEmblem: {bpm: 132, k: [0, .75, 1.5], s: [1, 1.75, 1.875, 2, 2.125], n: [0, .75, 1.5], e: 2.25},
  };
  const beat = k => { const B = BT[k], q = 60 / B.bpm, f = a => a.map(x => .04 + x * q); return {q, k: f(B.k), s: f(B.s), n: f(B.n), e: .04 + B.e * q}; };
  const mid = n => 440 * 2 ** ((n - 69) / 12), seg = (b, at, ms) => { const a = Math.max(0, at / 1000 * R | 0); return b.subarray(a, Math.max(a, Math.min(b.length, a + (ms / 1000 * R | 0)))); };
  const lay = (b, at, x, g = 1, rate = 1) => { const n0 = at / 1000 * R | 0; for (let i = 0; n0 + i < b.length; i++) { const p = i * rate, k = p | 0; if (k + 1 >= x.length) break; if (n0 + i >= 0) b[n0 + i] += (x[k] + (x[k + 1] - x[k]) * (p - k)) * g; } }; // 다른 소리를 얹는다
  const svf = q => { let l = 0, d = 0, g = .1; return {f: hz => { g = 2 * Math.sin(Math.PI * Math.min(7000, hz) / R); }, lp: x => { d += g * (x - l - q * d); l += g * d; return l; }}; };
  const step = (x, d) => x < d ? (x /= d, x + x - x * x - 1) : x > 1 - d ? (x = (x - 1) / d, x * x + x + x + 1) : 0; // 톱니파의 거친 끝을 다듬는다
  // 타악기
  const kik = (b, at, a = 1, f = 48, d = 90, c = .5) => { const s = seg(b, at, d * 5); body(s, 0, 220, f, a, d, 16); hiss(s, 0, 3200, .7, c * a, 2.2); };
  const snr = (b, at, a = 1, d = 70, f = 185) => { const s = seg(b, at, d * 5); body(s, 0, 320, f, .55 * a, d * .5, 9); hiss(s, 0, 2000, .5, .9 * a, d * .55); hiss(s, 0, 6200, .6, 1.25 * a, d); };
  const clp = (b, at, a = 1, d = 60) => { for (const [t, g] of [[0, .6], [10, .7], [20, .8]]) hiss(seg(b, at + t, 60), 0, 1500, 1.1, 1.4 * a * g, 3.4); hiss(seg(b, at + 30, 400), 0, 1450, .9, 1.8 * a, d * .5); hiss(seg(b, at + 30, 400), 0, 4200, .7, .95 * a, d); };
  const snp = (b, at, a = 1) => { hiss(seg(b, at, 120), 0, 2300, 3, 1.5 * a, 9); hiss(seg(b, at, 120), 0, 3900, 2, .8 * a, 5); ring(seg(b, at, 120), 0, 1650, .22 * a, 13); };
  const hat = (b, at, a = .3, d = 13) => hiss(seg(b, at, d * 6), 0, 8600, .6, 2 * a, d * 1.15, .2);
  const csh = (b, at, a = .5, d = 330) => { const s = seg(b, at, d * 5); hiss(s, 0, 7000, .4, 1.5 * a, d, 3); hiss(s, 0, 4000, .5, a * .6, d * .5, 2); for (const [f, g] of [[3410, .05], [4870, .05], [6130, .04]]) ring(s, 0, f, a * g, d, 2); };
  const rid = (b, at, a = 1) => { const s = seg(b, at, 700); hiss(s, 0, 8600, .8, .5 * a, 26); hiss(s, 0, 7200, .6, .17 * a, 150); for (const [f, g] of [[3270, .05], [4430, .06], [5910, .05], [7480, .03]]) ring(s, 0, f, a * g, 150, .4); };
  // 808 베이스: 짧게 뚝 떨어진 뒤 길게 울린다. n0에서 n1으로 미끄러진다
  const sub = (b, at, ms, n0, n1, a, dr = 2.2, pw = .4) => { const s = seg(b, at, ms), N = s.length; let ph = 0; for (let i = 0; i < N; i++) { const u = i / N, m = i / R * 1000, g = Math.max(0, Math.min(1, (u - .35) / .25)); ph += TAU * mid(n0 + (n1 - n0) * g * g * (3 - 2 * g)) * (1 + 1.8 * Math.exp(-m / 9)) / R; s[i] += Math.tanh((Math.sin(ph) + .22 * Math.sin(ph * 2)) * dr) * a * Math.min(1, m / 2) * (1 - u) ** pw * Math.min(1, (N - i) / (R * .012)); } };
  // 신시사이저, 현악기, 금관: 조금씩 어긋난 톱니파 여러 개를 필터에 통과시킨다
  const saw = (b, at, ms, ns, a, {v = 5, det = .11, lo = 400, hi = 5000, q = 1.1, atk = 0, fd = 140, up = 4, rel = 30, d = 1e9, vib = 0, bend = 0, sw = 0, air = 0} = {}) => {
    const s = seg(b, at, ms), N = s.length, P = [], F = svf(q), g = a / Math.sqrt(ns.length * v); for (const n of ns) for (let i = 0; i < v; i++) P.push(rnd(), mid(n + det * (v > 1 ? i / (v - 1) * 2 - 1 : 0)) / R);
    let k = 1; for (let i = 0; i < N; i++) { const m = i / R * 1000; if (!(i & 15)) { F.f(lo + (hi - lo) * (atk ? Math.min(1, m / atk) : 1) * Math.exp(-Math.max(0, m - atk) / fd)); k = (1 + vib * Math.sin(m * .0352) * Math.min(1, m / 160)) * (bend ? 2 ** (bend * Math.exp(-m / 28) / 12) : 1); }
      let y = 0; for (let j = 0; j < P.length; j += 2) { const z = P[j + 1] * k; let x = P[j] + z; if (x >= 1) x -= 1; P[j] = x; y += 2 * x - 1 - step(x, z); }
      const w = F.lp(y); s[i] += (w + (y - w) * air) * g * Math.min(1, m / up) * Math.exp(-m / d) * Math.min(1, (N - i) / (R * rel / 1000)) * (sw ? (i / N) ** sw : 1); } };
  // 줄: 퉁긴 줄 하나(기타, 베이스)
  const str = (N, f, t60, br) => { const L = R / f - .5, n = Math.floor(L - .1), c = (1 - (L - n)) / (1 + (L - n)), dl = new Float32Array(n), o = new Float32Array(N), g = 10 ** (-3 / (f * t60)); let y = 0, x1 = 0, a1 = 0, z1 = 0; for (let i = 0; i < n; i++) dl[i] = y += (rnd() * 2 - 1 - y) * br; for (let i = 0, p = 0; i < N; i++) { const x = o[i] = dl[p], w = .5 * (x + x1) * g, z = c * w + a1 - c * z1; x1 = x; a1 = w; z1 = z; dl[p] = z; if (++p === n) p = 0; } return o; };
  const gtr = (b, at, ms, ns, a, {mute = 0, dr = 6, top = 3300, rel = 20} = {}) => { const s = seg(b, at, ms), N = s.length, kh = 1 - Math.exp(-TAU * 130 / R); for (const [cents, late] of [[0, 0], [.07, 260]]) { const t = new Float32Array(N); for (const n of ns) { const x = str(N, mid(n + cents), mute ? .17 : 2.8, mute ? .30 : .6); for (let i = 0; i < N; i++) t[i] += x[i]; } const F = svf(.8), G = svf(1.1); F.f(top); G.f(top * 1.25); let h = 0; for (let i = late; i < N; i++) { const v = t[i - late]; h += (v - h) * kh; const x = (v - h * .8) * dr; s[i] += G.lp(F.lp(Math.tanh(x + .15 * x * x / (1 + x * x)))) * a * .62 * Math.min(1, (i - late) / 40) * Math.min(1, (N - i) / (R * rel / 1000)); } } }; // 찌그러진 전기 기타
  const plk = (b, at, ms, n, a, t60 = 1, br = .5) => { const s = seg(b, at, ms), N = s.length, x = str(N, mid(n), t60, br); for (let i = 0; i < N; i++) s[i] += x[i] * a * Math.min(1, (N - i) / (R * .02)); };
  const bas = (b, at, ms, n, a) => { plk(b, at, ms, n, 1.1 * a, .9, .16); const s = seg(b, at, ms); ring(s, 0, mid(n), .5 * a, 190, 4); hiss(s, 0, 900, .8, .25 * a, 5); }; // 콘트라베이스
  const pno = (b, at, n, a, d = 420) => { const f = mid(n), s = seg(b, at, d * 4), z = d * (1.5 - n / 110); for (let k = 1; k < 9; k++) { const h = f * k * Math.sqrt(1 + 5e-4 * k * k); if (h > 11000) break; for (const w of [.9994, 1.0007]) ring(s, 0, h * w, a * .32 * k ** -1.25, z / (1 + .5 * k), .8); } hiss(s, 0, 1500, .7, .22 * a, 5); };
  const epn = (b, at, ms, ns, a, d = 420) => { for (const n of ns) { const s = seg(b, at, ms), w = TAU * mid(n) / R; const k1 = Math.exp(-1000 / 170 / R), k2 = Math.exp(-1000 / 45 / R), k3 = Math.exp(-1000 / d / R); let p = rnd(), e1 = 1.25, e2 = .16, e3 = a; for (let i = 0; i < s.length; i++) { const m = i / R * 1000; p += w; e1 *= k1; e2 *= k2; e3 *= k3; s[i] += (Math.sin(p + e1 * Math.sin(p)) + (e2 > 1e-3 ? e2 * Math.sin(p * 14) : 0)) * Math.min(1, m / 2) * e3 * (1 - .22 * Math.sin(m * .034)) * Math.min(1, (s.length - i) / Math.max(900, s.length * .35)); } } }; // 전기 피아노
  const mrb = (b, at, n, a) => { const f = mid(n), s = seg(b, at, 700); ring(s, 0, f, .8 * a, 150, .8); ring(s, 0, f * 3.93, .30 * a, 42, .4); ring(s, 0, Math.min(12000, f * 9.4), .10 * a, 16, .3); hiss(s, 0, 1200, .8, .3 * a, 4); };
  const pan2 = (b, at, n, a) => { const f = mid(n), s = seg(b, at, 900); for (const [k, g, d, u] of [[1, .6, 210, 1], [2.004, .5, 170, 7], [2.996, .24, 110, 10], [4.02, .12, 70, 4]]) ring(s, 0, f * k, g * a, d, u); hiss(s, 0, 2600, .8, .2 * a, 3); }; // 스틸팬
  const bel = (b, at, n, a, d = 200) => { const f = mid(n), s = seg(b, at, d * 4); for (const [k, g, z] of [[1, .5, 1], [2.01, .22, .7], [3.01, .16, .45], [5.4, .06, .2]]) if (f * k < 14000) ring(s, 0, f * k, g * a, d * z, .8); };
  // 목소리: 톱니파를 입 모양(모음)에 맞는 울림 네 개에 통과시킨다. sh가 크면 아기 목소리처럼 높아진다
  const VOW = {a: [820, 1180, 2850, 3900], o: [470, 820, 2750, 3700], e: [480, 1900, 2650, 3700], i: [310, 2250, 3050, 3800], u: [340, 760, 2450, 3500]};
  const vox = (b, at, ms, n0, n1, vw, a, {sh = 1, vib = .006, up = 14, dr = 0, d = 1e9} = {}) => { const s = seg(b, at, ms), N = s.length, V = VOW[vw].map((f, i) => { const w = TAU * Math.min(15000, f * sh) / R, al = Math.sin(w) / (2 * [7, 9, 11, 12][i]), a0 = 1 + al; return [al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0, 0, 0, [1, .62, .34, .16][i]]; }); let p = 0, p2 = .4, x1 = 0, x2 = 0; for (let i = 0; i < N; i++) { const m = i / R * 1000, u = i / N, g = Math.min(1, u / .4), z = mid(n0 + (n1 - n0) * g * g * (3 - 2 * g) - .7 * Math.exp(-m / 22)) * (1 + vib * Math.sin(m * .036) * Math.min(1, m / 200)) / R; p += z; if (p >= 1) p -= 1; p2 += z * 1.006; if (p2 >= 1) p2 -= 1; let x = 2 * p - 1 - step(p, z) + .6 * (2 * p2 - 1 - step(p2, z)) + (rnd() - .5) * .25, y = 0; for (const c of V) { const o = c[0] * (x - x2) - c[1] * c[3] - c[2] * c[4]; c[4] = c[3]; c[3] = o; y += o * c[5]; } x2 = x1; x1 = x; if (dr) y = Math.tanh(y * dr); s[i] += y * a * Math.min(1, m / up) * Math.exp(-m / d) * Math.min(1, (N - i) / (R * .03)); } };
  const duck = (b, T, ms, dep) => { let n = 0, e = 1e9; const S = T.map(t => t / 1000 * R | 0); for (let i = 0; i < b.length; i++) { while (n < S.length && i >= S[n]) { n++; e = 0; } const u = Math.min(1, e++ / (ms / 1000 * R)); b[i] *= 1 - dep * (1 - u) ** 2; } }; // 킥이 칠 때마다 나머지를 눌러 울컥거리게 한다
  const glue = (b, g) => { const v = gain(b) * g; for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * v); };
  const E5 = r => [r, r + 7, r + 12];
  // 노래하는 전기 기타: 음을 끌어올리며(n0→n1) 떤다
  const led = (b, at, ms, n0, n1, a, {dr = 5, vib = .012, gl = 90, d = 1e9, top = 2900} = {}) => { const s = seg(b, at, ms), N = s.length, F = svf(1.1), G = svf(.9); let p = 0, h = 0; F.f(1500); G.f(top); for (let i = 0; i < N; i++) { const m = i / R * 1000, g = Math.min(1, m / gl), z = mid(n0 + (n1 - n0) * g * g * (3 - 2 * g)) * (1 + vib * Math.sin(m * .035) * Math.min(1, Math.max(0, m - 160) / 200)) / R; p += z; if (p >= 1) p -= 1; const x = F.lp(2 * p - 1 - step(p, z)); h += (x - h) * .012; s[i] += G.lp(Math.tanh((x - h) * dr)) * a * Math.min(1, m / 5) * Math.exp(-m / d) * Math.min(1, (N - i) / (R * .09)); } };
  const bub = (b, at, n, k, a, d = 34) => { const s = seg(b, at, d * 5), f = mid(n); let p = 0; for (let i = 0; i < s.length; i++) { const m = i / R * 1000; p += TAU * f * 2 ** (k / 12 * Math.min(1, m / d)) / R; s[i] += (Math.sin(p) + .22 * Math.sin(p * 2)) * a * Math.min(1, m / 1.5) * Math.exp(-m / d); } }; // 톡 터지는 방울
  const tom = (b, at, f, a, d = 90) => { const s = seg(b, at, d * 5); body(s, 0, f * 1.9, f, a, d, 14); hiss(s, 0, 1500, .6, .35 * a, 6); };
  const inh = (b, at, ms, a) => sweep(b, at, ms, 900, 3400, .9, u => u * u * (1 - u ** 8) * a); // 숨을 들이마시는 소리
  const shout = (b, at, ms, a) => { const x = make(ms + 40); for (let i = 0; i < 9; i++) vox(x, rnd() * 26, ms, 50 + rnd() * 13, 47 + rnd() * 12, 'e', .5, {sh: .92 + rnd() * .2, vib: 0, up: 8, d: ms * .55, dr: 1.6}); hiss(x, 0, 1700, .6, .5, ms * .3, 10); soft(x, 3600); lay(b, at, x, a); }; // 여럿이 한꺼번에 지르는 "헤이"
  // 곡: [길이ms, 끝 깎기Hz, 홀 울림, t => 층 목록]. t(박) = 몇 ms인지. 층을 하나씩 나눠 만들어 화면이 끊기지 않게 한다
  // 기계 목소리로 가락을 부르지 않는다. 가짜 티가 나서 어색하다(사용자: "몇몇개가 좀 짜치고"). 길이는 마지막 한 방이 1초 안팎, 장면은 1.6~1.9초
  const SONG = {
    // 세련된 케이팝 댄스: 어두운 베이스, 셋씩 당겨 치는 신스, 숨소리 뒤에 한 방
    KDAEmblem: [1800, 13000, .15, (t, B) => [
      b => { for (const [x, n, l] of [[0, 40, .42], [.5, 52, .15], [.75, 40, .38], [1.25, 43, .2], [1.5, 45, .22], [1.75, 47, .2]]) { saw(b, t(x), l * 470, [n], 1, {v: 2, det: .05, lo: 140, hi: 2300, fd: 55, q: .75}); if (n < 50) sub(b, t(x), l * 470, n - 12, n - 12, .24, 1.5); } saw(b, t(2), 420, [40], .9, {v: 2, det: .06, lo: 120, hi: 1800, fd: 90}); sub(b, t(2), 620, 40, 28, .46, 2, 1.4); },
      b => { for (const [x, c, l] of [[0, [59, 64, 67, 74], 105], [.75, [59, 64, 67, 74], 105], [1.5, [57, 62, 66, 73], 95], [1.75, [57, 62, 66, 71], 80]]) saw(b, t(x), l, c, 1.4, {v: 7, det: .13, lo: 600, hi: 6200, fd: 62, air: .35, rel: 18}); },
      b => { for (const [x, n] of [[.25, 83], [.5, 79], [1, 78], [1.25, 74], [1.625, 81]]) for (const [d, g] of [[0, .55], [.375, .2]]) if (x + d < 2) saw(b, t(x + d), 80, [n], g, {v: 2, det: .06, lo: 900, hi: 6500, fd: 34, rel: 12}); saw(b, t(2), 620, [52, 59, 64, 67, 71, 78], 1.75, {v: 7, det: .14, lo: 700, hi: 6800, fd: 230, d: 230, rel: 120, air: .35}); },
      b => { duck(b, B.k.concat(B.e).map(t), 160, .5); for (const x of B.k) kik(b, t(x), .95, 52, 70); clp(b, t(1), .8); snp(b, t(1), .5); for (let x = 0; x < 1.5; x += .25) hat(b, t(x), x % .5 ? .15 : .3, x % .5 ? 9 : 18); for (let i = 0; i < 6; i++) hat(b, t(1.5 + i / 12 * 1), .14 + .035 * i, 9); inh(b, t(1.35), 290, .9); kik(b, t(2), 1.2, 46, 120); clp(b, t(2), .85); csh(b, t(2), .34, 240); glue(b, 1.5); }]],
    // 힙합과 트랩: 미끄러지는 808, 굴러가는 하이햇, 어두운 줄 가락
    TrueDamageEmblem: [1980, 12000, .14, (t, B) => [
      b => { epn(b, t(0), 560, [53, 60, 63, 68], .26, 420); epn(b, t(1.5), 560, [49, 56, 60, 65], .26, 400); epn(b, t(3), 760, [53, 60, 63, 67, 72], .30, 380); },
      b => { sub(b, t(0), 250, 29, 29, .6, 3); sub(b, t(.75), 260, 29, 32, .58, 3); sub(b, t(1.5), 260, 25, 25, .58, 3); sub(b, t(2.25), 270, 25, 32, .6, 3); sub(b, t(3), 760, 29, 29, .8, 3.4, 1.3); },
      b => { for (const [x, n, a] of [[.75, 72, .8], [1.125, 68, .6], [1.5, 73, .8], [2.25, 75, .85], [2.625, 72, .7], [3, 77, .8]]) for (const [d, g] of [[0, 1], [.75, .28]]) { plk(b, t(x + d), 420, n, a * g * 1.7, .55, .45); plk(b, t(x + d), 300, n - 12, a * g * .8, .5, .3); } },
      b => { for (const x of B.k) kik(b, t(x), .95, 46, 60, .8); snr(b, t(1.5), 1, 85, 180); clp(b, t(1.5), .8); for (const [x, a] of [[0, .36], [.375, .24], [.75, .34], [1.125, .24], [1.5, .34], [1.6875, .2], [1.875, .28]]) hat(b, t(x), a, 11); for (let i = 0; i < 9; i++) hat(b, t(2.25 + i / 12), .16 + .03 * i, 8); kik(b, t(3), 1.1, 44, 110, .9); snr(b, t(3), .7, 90, 170); clp(b, t(3), .9); glue(b, 2.2); }]],
    // 심장 박동 킥 위에 맑은 기타 줄과 따뜻한 신스
    HeartsteelEmblem: [1920, 11500, .22, (t, B) => [
      b => { saw(b, t(0), 480, [51, 58, 61, 66], 1.05, {v: 4, lo: 420, hi: 1900, atk: 90, fd: 500, up: 14, rel: 60}); saw(b, t(1), 480, [47, 54, 59, 63, 66], 1.2, {v: 4, lo: 500, hi: 2700, atk: 220, fd: 500, up: 10, rel: 40}); },
      b => { for (const [x, n, a] of [[0, 70, .85], [.33, 73, .6], [.67, 78, .7], [1, 71, .85], [1.33, 75, .65], [1.67, 80, .8]]) { plk(b, t(x), 640, n, a * 1.5, 1.3, .5); plk(b, t(x) + 6, 520, n - 12, a * .6, 1.1, .35); } [54, 61, 66, 70, 73, 78, 82].forEach((n, i) => plk(b, t(2) + i * 9, 860, n, .8, 1.6, .5)); },
      b => { for (const [x, n, l] of [[0, 39, 470], [1, 35, 470], [2, 42, 700]]) { saw(b, t(x), l, [n], .75, {v: 2, det: .04, lo: 110, hi: 620, fd: 150, rel: 50}); sub(b, t(x), l, n - 12, n - 12, .16, 1.3, .9); } saw(b, t(2), 780, [54, 61, 66, 68, 73, 78], 1.6, {v: 6, det: .11, air: .2, lo: 700, hi: 4600, fd: 300, d: 300, rel: 150, up: 7}); },
      b => { duck(b, [0, 1, 2].map(t), 210, .45); for (const [i, x] of B.k.entries()) kik(b, t(x), i % 2 ? .95 : 1.3, i % 2 ? 58 : 47, i % 2 ? 90 : 85, .14); for (const x of B.s) { snp(b, t(x), .9); clp(b, t(x), .32); } kik(b, t(2), 1.2, 47, 130, .25); clp(b, t(2), .5); lay(b, t(2), TONE.clank(), .22, .8); csh(b, t(2), .26, 260); glue(b, 1.3); }]],
    // 헤비메탈: 말발굽처럼 달리는 뮤트 기타와 더블 베이스 드럼
    PentakillEmblem: [1820, 9000, .15, (t, B) => [
      b => { for (const x of [.5, .75, 1.5, 1.75, 2.75]) gtr(b, t(x), 74, [38, 45], 1.05, {mute: 1, dr: 8}); },
      b => { for (const [x, r, l] of [[0, 38, .46], [1, 41, .46], [2, 44, .46], [2.5, 43, .24]]) gtr(b, t(x), l * 300, E5(r), 1.05, {dr: 8}); },
      b => { gtr(b, t(3), 860, [38, 45, 50, 57], 1.2, {dr: 8, top: 2900, rel: 380}); saw(b, t(3), 820, [26, 38], .85, {v: 2, det: .03, lo: 110, hi: 1000, fd: 260, d: 420, rel: 160}); },
      b => { for (const [x, r, l] of [[0, 38, 1], [1, 41, 1], [2, 44, .5], [2.5, 43, .5]]) saw(b, t(x), l * 290, [r - 12, r], .75, {v: 1, lo: 110, hi: 900, fd: 200}); },
      b => { for (let x = 0; x < 3; x += .25) kik(b, t(x), x % 1 ? .55 : .85, 55, 26, 1.1); for (const x of B.s) snr(b, t(x), 1.1, 80, 200); snr(b, t(2.5), .8, 50, 200); snr(b, t(2.75), .95, 50, 200); for (let x = 0; x < 3; x++) hat(b, t(x), .4, 40); csh(b, t(0), .4, 200); kik(b, t(3), 1.4, 44, 140, 1); snr(b, t(3), .9, 120); csh(b, t(3), .6, 400); glue(b, 1.65); }]],
    // 락 밴드: 파워 코드 리프와 곧은 드럼, 탐탐으로 몰아가서 한 방
    RockEmblem: [1780, 9000, .16, (t, B) => [
      b => { for (const [x, r, l] of [[0, 40, .42], [.5, 43, .2], [.75, 45, .42], [1.25, 43, .2], [1.5, 38, .42]]) gtr(b, t(x), l * 455, E5(r), 1.05, {dr: 6}); gtr(b, t(1), 92, [40, 47], .8, {mute: 1, dr: 7}); },
      b => gtr(b, t(2), 860, [40, 47, 52, 56, 59, 64], 1.45, {dr: 5, rel: 380}),
      b => { for (const [x, r, l] of [[0, 40, .5], [.5, 43, .25], [.75, 45, .5], [1.25, 43, .25], [1.5, 38, .5], [2, 40, 1.8]]) saw(b, t(x), l * 420, [r - 12, r], .75, {v: 1, lo: 120, hi: 850, fd: 200, rel: x === 2 ? 160 : 20}); },
      b => { for (const x of B.k) kik(b, t(x), 1.15, 52, 70, .8); snr(b, t(1), 1.15, 95, 190); snr(b, t(1.5), .8, 60); tom(b, t(1.625), 150, .8, 70); tom(b, t(1.75), 118, .95, 80); tom(b, t(1.875), 92, 1, 90); for (let x = 0; x < 1.5; x += .5) hat(b, t(x), .36, x % 1 ? 26 : 40); csh(b, t(0), .4, 220); kik(b, t(2), 1.4, 46, 130, .9); snr(b, t(2), .8, 100); csh(b, t(2), .62, 420); glue(b, 1.5); }]],
    // 하이퍼팝: 찌그러진 808이 미끄러지고, 방울이 톡톡 튀고, 신스가 더듬다가 터진다
    HyperpopEmblem: [1780, 14000, .10, (t, B) => [
      b => { sub(b, t(0), 330, 29, 41, .62, 7); sub(b, t(1), 330, 32, 32, .62, 7); for (let i = 0; i < 4; i++) sub(b, t(2 + i / 4), 80, 34 + i * 2, 34 + i * 2, .75, 7); sub(b, t(3), 620, 41, 29, .85, 6, 1.4); },
      b => { for (const [x, c] of [[.5, [65, 69, 72, 76]], [1.5, [67, 71, 74, 79]]]) saw(b, t(x), 135, c, 1.5, {v: 7, det: .2, lo: 1500, hi: 6800, fd: 120, rel: 14, up: 2, air: .5, bend: 5}); [0, 2, 4, 7].forEach((k, i) => saw(b, t(2 + i / 4), 58, [69, 72, 76, 81].map(n => n + k), .95 + .12 * i, {v: 7, det: .2, lo: 1500 + 700 * i, hi: 7000, fd: 90, rel: 8, up: 2, air: .5})); },
      b => { for (const [x, n, k] of [[0, 77, 12], [.25, 84, 7], [.75, 81, -12], [1, 86, 12], [1.25, 79, 7], [1.75, 88, -12]]) bub(b, t(x), n, k, .95, 34); saw(b, t(3), 520, [53, 60, 65, 69, 72, 76, 81], 1.8, {v: 7, det: .2, air: .5, lo: 900, hi: 7000, fd: 190, d: 190, rel: 80, bend: 9}); for (const [i, n] of [84, 91, 88].entries()) bub(b, t(3) + 70 + i * 62, n, i % 2 ? -12 : 12, .5 - .1 * i, 30); },
      b => { duck(b, [0, .75, 2].map(t), 130, .5); for (const x of B.k) kik(b, t(x), 1.5, 56, 60, 1.2); clp(b, t(1), 1); snr(b, t(1), .6, 50, 260); for (let x = 0; x < 2; x += .25) hat(b, t(x), x % .5 ? .18 : .28, 9); kik(b, t(3), 1.7, 48, 110, 1.3); clp(b, t(3), 1); csh(b, t(3), .3, 150); glue(b, 2.5); }]],
    // 재즈: 걸어가는 콘트라베이스, 손가락 튕김, 피아노, 마지막에 관악기가 짧게 "빠밥"
    JazzEmblem: [1980, 9000, .22, (t, B) => [
      b => { for (const [x, n, l] of [[0, 38, 390], [1, 43, 390], [2, 47, 250], [2.67, 48, 800]]) bas(b, t(x), l, n, x > 2.5 ? 1.2 : 1.6); },
      b => { for (const [x, c, d] of [[.67, [53, 57, 60, 64], 120], [1.67, [53, 57, 59, 64], 120], [2.67, [52, 57, 62, 67, 74], 460]]) for (const n of c) pno(b, t(x), n, x > 2.5 ? .36 : .72, d); },
      b => { const br = {v: 3, det: .06, lo: 420, hi: 2700, atk: 26, fd: 150, up: 10, rel: 24, vib: .003, bend: -.8}; for (const [x, c, l] of [[2, [62, 65, 69, 74], 105], [2.33, [59, 65, 67, 71], 95], [2.67, [60, 64, 69, 74], 165]]) saw(b, t(x), l, c, x > 2.5 ? .95 : 1, br); },
      b => { for (const x of [0, 1, 1.67, 2, 2.67]) rid(b, t(x), x > 2.5 ? 1.2 : x % 1 ? 1.6 : 2); snp(b, t(1), 1.1); hat(b, t(1), .22, 9); hiss(seg(b, t(1), 200), 0, 3300, .6, .16, 38, 12); snr(b, t(2.33), .2, 40); kik(b, t(2.67), .75, 60, 80, .2); snr(b, t(2.67), .34, 60); csh(b, t(2.67), .16, 300); glue(b, .85); }]],
    // 관현악: 부풀어 오르는 현악과 하프, 팀파니 굴림, 마지막 화음
    ClassicalEmblem: [2150, 8500, .42, (t, B) => [
      b => saw(b, t(0), 1060, [45, 57, 64, 67, 73], 1, {v: 4, det: .07, lo: 600, hi: 3000, atk: 1000, fd: 400, up: 260, rel: 50, vib: .004, sw: .8}),
      b => { [57, 61, 64, 67, 69, 73, 76, 81].forEach((n, i) => plk(b, t(i * .25), 700, n, .40 + .05 * i, 1.8, .22)); for (const [x, n, l] of [[0, 76, .95], [1, 81, .5], [1.5, 85, .5]]) saw(b, t(x), l * 536, [n], .32 + .16 * x, {v: 4, det: .06, lo: 1100, hi: 3300, atk: 100, fd: 700, up: 50, rel: 40, vib: .006}); },
      b => saw(b, t(2), 980, [38, 50, 57, 62, 66, 69, 74], 1.6, {v: 4, det: .07, lo: 800, hi: 3600, atk: 40, fd: 560, up: 20, d: 440, rel: 260, vib: .004}),
      b => { saw(b, t(2), 940, [78, 86], .5, {v: 4, det: .06, lo: 1200, hi: 3800, atk: 40, fd: 600, up: 24, d: 440, rel: 260, vib: .006}); for (const n of [50, 62, 66, 69, 74, 78]) pno(b, t(2), n, .24, 460); },
      b => { body(seg(b, t(0), 300), 0, 130, 110, .28, 70, 10); for (let i = 0; i < 10; i++) body(seg(b, t(1 + i / 10), 300), 0, 120, 110, .08 + .055 * i, 70, 9); body(seg(b, t(2), 900), 0, 130, 73.4, 1.25, 200, 18); hiss(seg(b, t(2), 200), 0, 300, .6, .7, 18); csh(b, t(2), .32, 420); glue(b, .65); }]],
    // 바닷가: 마림바 화음과 부드러운 피리 신스, 끝에 파도
    BeachPopEmblem: [1900, 10000, .18, (t, B) => [
      b => { for (const [x, c, l] of [[0, [65, 69, 72, 76], .7], [.75, [65, 69, 72, 76], .55], [1.25, [67, 71, 74, 79], .6], [1.5, [67, 71, 74, 79], .55]]) for (const n of c) { mrb(b, t(x), n, l * .85); plk(b, t(x), 130, n - 12, l * .6, .3, .4); } [60, 67, 72, 76, 79, 84].forEach((n, i) => { mrb(b, t(2) + i * 11, n, .8); plk(b, t(2) + i * 11, 620, n, .5, .9, .45); }); },
      b => { for (const [x, n, l] of [[0, 81, .42], [.5, 79, .2], [.75, 81, .42], [1.25, 83, .2], [1.5, 86, .42], [2, 88, 1.1]]) saw(b, t(x), l * 476, [n - 12], .85, {v: 2, det: .05, lo: 700, hi: 2300, fd: 260, up: 12, rel: x === 2 ? 220 : 26, bend: -2, vib: .005, d: 420}); },
      b => { for (const [x, n, l] of [[0, 41, .45], [.75, 41, .35], [1.25, 43, .2], [1.5, 43, .45], [2, 36, 1.3]]) saw(b, t(x), l * 460, [n], .62, {v: 1, lo: 120, hi: 760, fd: 110, up: 5}); },
      b => { duck(b, [0, 1, 2].map(t), 200, .5); for (const x of B.k) kik(b, t(x), .85, 54, 60, .16); for (const x of B.s) { snp(b, t(x), .7); hat(b, t(x), .22, 24); } for (let x = 0; x < 2; x += .25) hiss(seg(b, t(x), 70), 0, 7200, 1, x % .5 ? .09 : .16, 12, 6); kik(b, t(2), 1.05, 50, 100, .2); hiss(seg(b, t(1.5), 1100), 0, 1100, .4, .36, 270, 240); hiss(seg(b, t(1.5), 1100), 0, 4200, .5, .18, 280, 250); glue(b, .85); }]],
    // 붐뱁: 레코드 잡음, 먹먹한 건반, 묵직한 드럼, 스크래치
    IllbeatsEmblem: [2100, 7800, .10, (t, B) => [
      b => { epn(b, t(0), 640, [57, 60, 64, 67, 71], .2, 420); epn(b, t(1), 420, [53, 57, 60, 64, 67], .19, 320); epn(b, t(2), 760, [57, 60, 64, 71, 76], .2, 420); soft(b, 2200); },
      b => { for (const [x, n, l] of [[0, 45, .5], [.67, 45, .25], [1, 41, .5], [1.67, 43, .28], [2, 45, 1]]) bas(b, t(x), l * 620, n, 1.2); },
      b => { for (const x of B.k) kik(b, t(x), 1.3, 54, 75, .5); snr(b, t(1), 1.15, 85, 195); for (const x of [0, .33, .67, 1, 1.33, 1.67]) hat(b, t(x), x % 1 ? .2 : .32, 14); },
      b => { const z = TONE.scratch(); lay(b, t(1.25), z, 1.9, 1.3); lay(b, t(1.5), z, 2.2, 1); kik(b, t(2), 1.4, 48, 110, .6); snr(b, t(2), 1, 100, 190); for (let i = 0; i < 42; i++) hiss(seg(b, 1900 * rnd(), 12), 0, 2200 + 3600 * rnd(), 1.4, .05 + .2 * rnd() ** 4, .7); hiss(b, 0, 2600, .4, .010, 1900, 20); glue(b, 1.3); }]],
    // 아이돌 무대: 반짝이는 신스 화음, 팬들의 박수와 함성
    IonicSparkEmblem: [1880, 13000, .20, (t, B) => [
      b => { for (const [x, c, l] of [[0, [53, 65, 69, 72, 76], 150], [.75, [53, 65, 69, 72, 76], 80], [1, [55, 67, 71, 74, 79], 150], [1.75, [55, 67, 71, 74, 79], 80], [2, [57, 69, 72, 76, 81], 150], [2.5, [59, 71, 74, 79, 83], 150]]) saw(b, t(x), l, c, .8, {v: 7, det: .17, lo: 1200, hi: 6500, fd: 170, up: 4, rel: 22, air: .4}); },
      b => { for (const [x, n, l] of [[0, 76, 150], [.5, 79, 150], [1, 83, 150], [1.5, 79, 150], [2, 84, 150], [2.5, 86, 160], [3, 88, 520]]) saw(b, t(x), l, [n, n - 12], x === 3 ? .8 : .55, {v: 3, det: .07, lo: 1500, hi: 5200, fd: 220, up: 6, rel: x === 3 ? 200 : 30, bend: -2, vib: .005, d: x === 3 ? 260 : 1e9}); },
      b => { saw(b, t(3), 720, [48, 60, 64, 67, 72, 76, 79], 1.9, {v: 7, det: .17, air: .4, lo: 1000, hi: 6800, fd: 280, d: 280, rel: 150}); for (const [x, n, l] of [[0, 41, 330], [1, 43, 330], [2, 45, 170], [2.5, 47, 170], [3, 36, 620]]) saw(b, t(x), l, [n], .8, {v: 2, det: .05, lo: 110, hi: 800, fd: 120}); },
      b => { duck(b, [0, 1, 2, 3].map(t), 180, .55); for (const x of B.k) kik(b, t(x), 1.1, 50, 80, .4); for (const x of B.s) for (const d of [0, 7, 17]) clp(b, t(x) + d, .36, 45); for (let x = .5; x < 3; x++) hat(b, t(x), .32, 26); const z = TONE.crowd(); lay(b, t(1.9), z, .5); lay(b, t(2.8), z, 1.2, 1.1); kik(b, t(3), 1.35, 46, 130, .5); for (const d of [0, 9, 21]) clp(b, t(3) + d, .55); csh(b, t(3), .34, 260); glue(b, 1.3); }]],
    // 스타디움: 쿵, 쿵, 짝, 숨을 들이마시고, 다 같이 "헤이"와 노래하는 기타
    FrontmanEmblem: [2080, 9500, .40, (t, B) => [
      b => { for (const x of B.k) { kik(b, t(x), 2, 56, 95, .6); for (const d of [0, 11, 24]) { hiss(seg(b, t(x) + d, 200), 0, 420, .6, 1.9, 24); hiss(seg(b, t(x) + d, 200), 0, 1100, .7, .8, 9); } } for (const d of [0, 8, 17, 29]) clp(b, t(1) + d, 1.05, 70); kik(b, t(1), .4, 60, 60); inh(b, t(1.35), 330, 2.6); },
      b => { gtr(b, t(2), 900, [45, 52, 57, 61, 64], 1.05, {dr: 5, rel: 380}); saw(b, t(2), 860, [33, 45], .8, {v: 1, lo: 120, hi: 750, fd: 300, rel: 200}); },
      b => { led(b, t(2), 880, 74, 76, .62, {gl: 120, d: 620}); led(b, t(2) + 9, 880, 67, 69, .3, {gl: 120, d: 620}); shout(b, t(2) - 6, 230, .9); },
      b => { const z = TONE.crowd(); lay(b, t(1.9), z, 1, .9); kik(b, t(2), 1.4, 46, 140, .7); snr(b, t(2), .9, 110); csh(b, t(2), .55, 420); glue(b, 1.35); }]],
    // 안무 연습실: 손가락 튕기는 박자, 튀는 베이스, 짧게 끊는 디스코 현악
    ChoreographerEmblem: [1780, 11500, .14, (t, B) => [
      b => { for (const [x, n] of [[0, 40], [.25, 52], [.75, 40], [1, 43], [1.25, 55], [1.5, 45], [1.75, 47]]) { plk(b, t(x), 105, n, 1, .5, .55); saw(b, t(x), 100, [n], .8, {v: 1, lo: 160, hi: 2300, fd: 32, q: .6}); } plk(b, t(2), 420, 40, 1.1, .7, .5); saw(b, t(2), 340, [40], .8, {v: 1, lo: 140, hi: 1900, fd: 60}); },
      b => { for (const [x, c] of [[.5, [64, 67, 71, 74]], [1.5, [66, 69, 74, 76]]]) saw(b, t(x), 82, c, .8, {v: 4, det: .08, lo: 900, hi: 4600, fd: 70, rel: 16}); saw(b, t(1), 460, [71, 76], .4, {v: 4, det: .08, lo: 1100, hi: 4000, atk: 380, fd: 400, up: 160, rel: 20, vib: .004, sw: 1}); saw(b, t(2), 260, [52, 64, 67, 71, 74, 79], 1.2, {v: 5, lo: 800, hi: 5400, fd: 120, d: 130, rel: 60}); },
      b => { for (const x of B.k) kik(b, t(x), 1.1, 52, 75, .5); clp(b, t(1), .85); for (const x of B.n) snp(b, t(x), .95); for (let x = .5; x < 2; x++) hat(b, t(x), .36, 38); for (let x = 0; x < 2; x += .25) hat(b, t(x), .12, 9); kik(b, t(2), 1.3, 48, 120, .6); clp(b, t(2), 1); snp(b, t(2), 1); csh(b, t(2), .26, 200); glue(b, 1.3); }]],
    // 피아노 신동: 점점 빨라지며 건반을 쓸어 올린다
    ProdigyEmblem: [1850, 9500, .34, (t, B) => [
      b => { [48, 55, 60, 62, 63, 67, 72, 74].forEach((n, i) => pno(b, t(B.n[i]), n, .5 + .02 * i, 200)); },
      b => { [75, 79, 84, 86, 87, 91, 96, 98].forEach((n, i) => pno(b, t(B.n[i + 8]), n, .60 + .03 * i, 170)); },
      b => { for (const n of [36, 48, 55, 60, 63, 67, 72, 75]) pno(b, t(B.e), n, .66, 480); hiss(seg(b, t(B.e), 120), 0, 260, .7, .6, 16); }]],
    // 히트곡 제조: 관악기가 한 칸씩 올라가는 팡파르, 드럼 굴리기, 큰 화음
    HitmakerEmblem: [1900, 10500, .26, (t, B) => [
      b => { const br = {v: 4, det: .07, lo: 550, hi: 4200, atk: 18, fd: 170, up: 6, rel: 26, vib: .003, bend: -1}; for (const [x, c] of [[0, [42, 54, 61, 66, 70]], [.75, [44, 56, 63, 68, 72]], [1.5, [44, 56, 63, 68, 75]]]) saw(b, t(x), x > 1 ? 250 : 210, c, 1.2, br); },
      b => saw(b, t(2.25), 700, [34, 46, 58, 62, 65, 70, 74, 77], 1.6, {v: 4, det: .07, lo: 700, hi: 4800, atk: 22, fd: 330, up: 6, d: 330, rel: 180, vib: .004, bend: -1}),
      b => { for (const [x, n, l] of [[0, 30, 270], [.75, 32, 270], [1.5, 32, 270], [2.25, 34, 640]]) sub(b, t(x), l, n, n, .75); for (const x of B.k) { kik(b, t(x), 1.15, 50, 75, .7); snr(b, t(x), .5, 60); } for (const x of B.s) snr(b, t(x), x === 1 ? .6 : .3 + (x - 1.5) * 1.1, 42); },
      b => { lay(b, t(2.15), TONE.crowd(), .9, 1); kik(b, t(2.25), 1.4, 45, 150, .8); tom(b, t(2.25), 74, 1, 170); clp(b, t(2.25), .7); csh(b, t(2.25), .5, 360); glue(b, 1.4); }]],
  };
  const jam = {}; // 만드는 중인 곡
  const jamStep = k => { const j = jam[k] ||= (() => { const [ms, , , f] = SONG[k], B = BT[k], q = 60000 / B.bpm; return {b: make(ms), l: f(x => 40 + x * q, B)}; })(); if (j.l.length) { j.l.shift()(j.b); return false; } raw[k] = fin(soft(j.b, SONG[k][1])); delete jam[k]; return true; }; // 층 하나를 더 쌓는다. 다 쌓이면 true
  // ---- 상징 음악 끝 ----
  // 귀에 들리는 크기를 재서 맞춘 값
  const LEVEL = {song: {KDAEmblem: .539, TrueDamageEmblem: .846, HeartsteelEmblem: .518, PentakillEmblem: .447, RockEmblem: .455, HyperpopEmblem: .644, JazzEmblem: .547, ClassicalEmblem: .483, BeachPopEmblem: .585, IllbeatsEmblem: .817, IonicSparkEmblem: .503, FrontmanEmblem: .448, ChoreographerEmblem: .619, ProdigyEmblem: .644, HitmakerEmblem: .572}, extra: {item: .685, mix: .897, star1: .97, star2: 1.437, star3: 1.763, star4: 2.077}, tone: {rune: .542, boot: .526, spur: .489, engine: .415, steam: .48, shutter: .677, nick: .602, tink: .599, clank: .592, chain: .506, slash: .588, shing: .477, deflect: .547, chop: .674, punch: .703, thud: .657, slam: .605, stone: .65, crack: .576, thorn: .619, drag: .4, whoosh: .422, swish: .502, suckin: .386, cloth: .519, page: .523, vanish: .433, pop: .69, grow: .492, shrink: .433, rise: .412, magic: .49, blast: .668, boom: .561, dark: .458, void: .426, glow: .385, shimmer: .438, acid: .46, glassup: .425, shatter: .451, freeze: .502, tock: .595, gulp: .608, pour: .376, drip: .668, wave: .351, ignite: .434, burn: .42, zap: .7, arc: .528, thunder: .511, heal: .374, heart: .493, suck: .43, growl: .37, ghoul: .407, twang: .587, draw: .45, arrow: .602, gun: .679, cock: .651, coin: .505, spot: .673, kick: .74, snare: .665, hat: .817, ride: .545, snap: .648, riff: .389, brass: .491, strings: .383, synth: .515, blip: .708, marimba: .596, piano: .439, scratch: .475, crowd: .356, chalice: .367, pan: .416}, ttogak: {put: .908, drop: .353, pick: .346, hov: .278, fall: .229}};
  const level = (k, name) => LEVEL.extra[name] ?? LEVEL.tone[name] ?? LEVEL.song[name] ?? LEVEL[k]?.[name.replace(/^(put|hov)\d/, '$1')] ?? .3;
  const cook = (k, name) => SONG[name] ? (raw[name] || (() => { while (!jamStep(name)); return raw[name]; })()) : TONE[name] ? raw[name] ||= TONE[name]() : raw[LEVEL.extra[name] ? name : k + name] ||= PARTS.find(p => p[0] === name)[1](PACK[k]);
  const bake = () => { const todo = Object.keys(PACK).sort(k => k === pack ? -1 : 1).flatMap(k => PARTS.map(p => [k, p[0]])).concat([...Object.keys(TONE), ...Object.keys(SONG)].map(n => [pack, n])), step = () => { const t = performance.now(); while (todo.length && performance.now() - t < 5) { const [k, n] = todo[0]; if (SONG[n] && !raw[n]) { if (jamStep(n)) todo.shift(); } else cook(...todo.shift()); } if (todo.length) setTimeout(step, 24); }; step(); }; // 화면이 끊기지 않게 조금씩 미리 만든다
  // 볼륨 → 작은 방 울림 → 겹쳐도 찢어지지 않게 누르는 단
  const space = (c, ms, d, dark) => { const n = R * ms / 1000 | 0, ir = c.createBuffer(2, n, R); for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let y = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / R; y += ((rnd() * 2 - 1) - y) * (.55 - dark * i / n); x[i] = i < R * .006 ? 0 : y * Math.exp(-t / d) * Math.min(1, (n - i) / (R * .06)); e += x[i] * x[i]; } e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) x[i] *= e; } const v = c.createConvolver(); v.normalize = false; v.buffer = ir; return v; };
  function chain(c, dest = c.destination) {
    const master = c.createGain(), lim = c.createDynamicsCompressor(), dry = c.createGain(), wet = c.createGain(), low = c.createBiquadFilter(), trim = c.createGain();
    const far = c.createGain(), room = space(c, 300, .05, .4), hall = space(c, 1500, .30, .3); // 작은 방과 넓은 홀. 홀은 별 소리에만 쓴다
    low.type = 'highpass'; low.frequency.value = 42; lim.threshold.value = -8; lim.knee.value = 4; lim.ratio.value = 10; lim.attack.value = .002; lim.release.value = .09; trim.gain.value = .66;
    dry.connect(master); wet.connect(room); room.connect(master); far.connect(hall); hall.connect(master); master.connect(low); low.connect(lim); lim.connect(trim); trim.connect(dest); return {dry, wet, far, master};
  }
  const fresh = () => new (window.AudioContext || webkitAudioContext)({latencyHint: 'interactive', sampleRate: R});
  function wake(own) { // 브라우저는 보통 손이 한 번 닿은 뒤에야 소리를 허락한다
    if (!on) return; try { if (!ctx) { ctx = own instanceof BaseAudioContext ? own : fresh(); out = chain(ctx); out.master.gain.value = vol; } if (ctx.state !== 'running') ctx.resume(); } catch { on = false; }
  }
  function early() { // 열자마자 소리가 허락되는 곳인지 살짝 본다. 되면 그대로 쓰고, 아니면 버린다(막힌 채 남겨 두면 클릭해도 안 켜진다)
    if (!on || ctx) return; try { const c = fresh(), end = () => { c.onstatechange = null; if (ctx !== c) c.close(); }, t = setTimeout(end, 1500); c.onstatechange = () => { if (c.state !== 'running') return; clearTimeout(t); if (on && !ctx) wake(c); end(); }; } catch {}
  }
  function voice(c, o, name, {g = 1, at = 0, pan = 0, rate = 1} = {}, k = pack) {
    const d = cook(k, name), key = k + name + (c === ctx ? '' : Math.random()); let b = buf.get(key); if (!b) { b = c.createBuffer(1, d.length, R); b.copyToChannel(d, 0); if (c === ctx) buf.set(key, b); }
    const s = c.createBufferSource(), a = c.createGain(), w = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; a.gain.value = g * level(k, name); w.gain.value = WET[name.replace(/\d$/, '')] ?? (TONE[name] ? .16 : SONG[name] ? .10 : PACK[k].room); p.pan.value = pan; s.connect(a); a.connect(p); p.connect(o.dry); p.connect(w); w.connect(o.wet); if (SONG[name] || /^star/.test(name)) { const h = c.createGain(); h.gain.value = SONG[name] ? SONG[name][2] : [.12, .32, .46, .54][name[4] - 1]; p.connect(h); h.connect(o.far); } s.start(at); if (SONG[name]) s.vol = a.gain; if (/^star/.test(name)) s.star = a.gain; return s;
  }
  function hit(name, ms = 0, o = {}) {
    if (!on || !ctx || document.hidden || (ctx.state !== 'running' && ctx.state !== 'suspended')) return;
    const t = ctx.currentTime + Math.max(0, (ms ? ms + 26 : 0) / 1000 - (ctx.outputLatency || ctx.baseLatency || 0)); // 화면에 그려지는 시간(약 26ms)만큼 늦추고, 스피커까지 가는 시간만큼 먼저 보낸다
    if (/^star/.test(name)) for (const x of live) if (x.star) { x.star.setTargetAtTime(0, ctx.currentTime, .012); try { x.stop(ctx.currentTime + .09); } catch {} live.delete(x); } // 별을 연달아 바꾸면 앞의 '쾅'은 거둔다
    const s = voice(ctx, out, name, {...o, at: t}); s.t = t; live.add(s); s.onended = () => live.delete(s);
  }
  const hush = () => { if (ctx) for (const s of live) if (s.t > ctx.currentTime + .01) { try { s.stop(); } catch {} live.delete(s); } else if (s.vol) { s.vol.setTargetAtTime(0, ctx.currentTime, .035); try { s.stop(ctx.currentTime + .25); } catch {} live.delete(s); } }; // 아직 안 난 소리는 거두고, 나오던 음악은 부드럽게 줄인다
  const hushSong = () => { if (ctx) for (const s of live) if (s.vol) { if (s.t > ctx.currentTime) { try { s.stop(); } catch {} } else { s.vol.setTargetAtTime(0, ctx.currentTime, .035); try { s.stop(ctx.currentTime + .25); } catch {} } live.delete(s); } }; // 새 아이템을 끼우면 앞 음악은 물러난다
  const cues = {}, read = k => cues[k] ||= GEAR[k].split(', ').map(c => { const [t, n, g = 1, r = 1] = c.split(' '); return {t: +t, n: n.split('+'), g: +g, r: +r}; });
  // 아이템 장면에 맞춘 소리. ms = 장면이 시작하는 때(장면은 .09초 동안 나타난 뒤 움직인다). one이면 장면이 안 나오는 화면이라 대표 소리 하나만 낸다
  const HARD = new Set(['slam', 'thud', 'punch', 'boom', 'blast', 'stone', 'chop', 'gun', 'kick', 'boot', 'crack', 'shatter', 'thunder', 'clank']), force = x => 1.3 * (HARD.has(x) ? 1.22 : 1); // 부딪히고 터지는 것은 더 세게
  function gear(key, base, ms, {pan = 0, big = false, one = false} = {}) {
    if (!on) return; hushSong(); const n = GEAR[key] ? key : GEAR[base] ? base : '_', own = big && GEAR[n + '+'], l = read(own ? n + '+' : n), up = big && !own, top = l.reduce((a, c) => c.g >= a.g ? c : a);
    for (const c of one ? [top] : l) for (const x of c.n) hit(x, ms + (one ? 60 : 90 + c.t), {pan, g: c.g * force(x) * (up ? 1.16 : 1) * (c.n.length > 1 ? .8 : 1), rate: c.r * (up ? .92 : 1)}); // 찬란한 아이템은 같은 소리가 조금 더 묵직하다
    if (big) hit('shimmer', ms + (one ? 90 : 96 + top.t), {pan, g: .5}); // 찬란한 금빛 가루
  }
  const pan = p => ((p % 7 + (p / 7 | 0) % 2 / 2) - 3.25) / 3.25 * .38;
  function plan(l) { // l: [{p, ms, k}] 한꺼번에 앉는 말들. 많이 겹칠수록 하나하나를 줄이고, 같은 순간에 몰리면 아주 조금 흩는다
    const n = l.length, P = PACK[pack], near = l.filter(x => Math.abs(x.ms - l[0].ms) < 12).length, tight = near > 1;
    return l.slice().sort((a, b) => a.ms - b.ms).map((x, i) => ({name: 'put' + (last + 1 + i * 5) % P.vary, ms: x.ms + (tight ? Math.min(i, 7) * 13 : 0), g: x.k * (n > 1 ? Math.pow(n, tight ? -.18 : -P.pile) : 1) * (1 - (i * 7 + last + 1) % 4 * .05), pan: pan(x.p), rate: 1 + ((x.p * 37) % 9 - 4) * .011})).slice(0, 12); // 칸마다 제 키 소리가 있다
  }
  const put = l => { if (!on || !l.length) return; for (const x of plan(l)) hit(x.name, x.ms, x); last += l.length; };
  let was = 0, nth = 0;
  function rise(p, full) { // 마우스를 따라 칸이 오르내릴 때. 빠르게 훑으면 작게, 너무 촘촘하면 건너뛴다
    if (ctx?.state !== 'running') return; const now = performance.now(), dt = now - was; if (dt < 32) return; was = now; const ease = dt < 80 ? .6 : dt < 170 ? .8 : 1;
    if (p < 0) hit('fall', 0, {g: ease}); else hit('hov' + nth++ % 3, 0, {g: ease * (full ? .72 : 1), rate: (full ? .84 : 1) + ((p * 37) % 9 - 4) * .018, pan: pan(p)});
  }
  return {STAR, PACK, TONE, SONG, BT, beat, cook: n => cook(pack, n), GEAR, read, force, gear, wake, rise, put, hit, hush, pan, plan, chain, voice, bake, get on() { return on; }, set on(v) { on = !!v; if (on) { bake(); if (navigator.userActivation?.hasBeenActive) wake(); else setTimeout(early, 300); } else { hush(); ctx?.suspend(); } }, get pack() { return pack; }, set pack(v) { if (PACK[v]) pack = v; }, get vol() { return vol; }, set vol(v) { vol = v; if (out) out.master.gain.setTargetAtTime(v, ctx.currentTime, .02); }};
})();
for (const t of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(t, () => SND.wake(), {capture: true, passive: true});
document.addEventListener('visibilitychange', () => { if (document.hidden) SND.hush(); });
