"use strict";
/* ---------- settings ---------- */
const FIRST = 6;    // seconds each song plays while a year is being shown
const FULL = 30;    // seconds when a song is played again (length of the files in audio/)
const FADE_OUT = 1.2, FADE_STOP = .04;   // seconds: the end of a fragment; pause or skip (too short to hear, only prevents a click). A song starts at full volume
const MORE = 6;     // seconds the selected song goes on for before the next year
const SHOW = 1200, FLY = 750, PATIENCE = 8000;   // milliseconds: big year on screen at least, its flight to the corner, longest wait for all ten songs
const Y0 = 1960, Y1 = 2000, KEY = "song-million-1";

const T = {
  en: { name: "A Hit to Keep", pick: "Choose a year to start from.", go: y => `Start from ${y}`, cont: "Continue game", begin0: "Start game", years: "Start from a year", mine: "My result", menu: "Main menu", saves: n => n === 1 ? "1 selected" : `${n} selected`, lose: "Start over? The songs you selected so far will be cleared.",
    saved: y => y > Y1 ? "Selected" : `Selected. Next: ${y}`, fail: "This song did not load. Try again or skip it.",
    begin: "Play", resume: "Continue", skip: "Skip", save: "Select", isSaved: "Selected", play: "Play", pause: "Pause", vol: "Volume",
    top: "You selected most from", tops: "You selected equally from", mixed: "Every song you selected is by a different artist", of: (a, b) => `${a} of ${b} songs selected`, yours: n => n === 1 ? "The song you selected" : `The ${n} songs you selected`,
    playAll: "Play all selected", pic: "Share picture", back: y => `Back to ${y}`, stop: "Stop", nextSong: "Next song", picTop: "My number one", picTops: "My number ones", picMix: "My selected songs", songs: n => n === 1 ? "1 song" : `${n} songs`,
    picFail: "The picture could not be made in this browser.", other: "Русский",
    locked: { none: "This is a private game. Open it with the full link you were sent.", wrong: "This link did not work. Check that you copied all of it.", net: "The game did not load. Check your connection and try again." }, again: "Try again" },
  ru: { name: "Хит на память", pick: "С какого года начнём?", go: y => `Начать с ${y}`, cont: "Продолжить игру", begin0: "Начать игру", years: "Начать с года", mine: "Мой результат", menu: "Главное меню", saves: n => `выбрано ${n}`, lose: "Начать заново? Уже выбранные песни сбросятся.",
    saved: y => y > Y1 ? "Выбрана" : `Выбрана. Дальше ${y}`, fail: "Песня не загрузилась. Попробуйте ещё раз или пропустите.",
    begin: "Слушать", resume: "Продолжить", skip: "Дальше", save: "Выбрать", isSaved: "Выбрана", play: "Слушать", pause: "Пауза", vol: "Громкость",
    top: "Чаще всего вы выбирали", tops: "Поровну выбранных песен", mixed: "Все выбранные песни у разных артистов", of: (a, b) => `выбрано ${a} из ${b}`, yours: n => n === 1 ? "Выбранная песня" : `Выбранные песни: ${n}`,
    playAll: "Слушать все", pic: "Картинка для друзей", back: y => `Вернуться в ${y}`, stop: "Стоп", nextSong: "Следующая", picTop: "Мой номер один", picTops: "Мои номера один", picMix: "Мои выбранные песни", songs: n => { const a = n % 10, b = n % 100; return n + (a === 1 && b !== 11 ? " песня" : a > 1 && a < 5 && (b < 12 || b > 14) ? " песни" : " песен"); },
    picFail: "В этом браузере картинку сделать не получилось.", other: "English",
    locked: { none: "Это закрытая игра. Откройте её по полной ссылке, которую вам прислали.", wrong: "Ссылка не подошла. Проверьте, что она скопирована целиком.", net: "Игра не загрузилась. Проверьте интернет и попробуйте ещё раз." }, again: "Попробовать ещё раз" }
};

/* ---------- data and saved progress ---------- */
// songs.js: [year, place, title, performers as shown, performers who get the point, clip version]
let SONGS = [];
const fill = rows => SONGS = rows.map(s => ({ y: s[0], n: s[1], title: s[2], artist: s[3], who: s[4], id: `${s[0]}-${String(s[1]).padStart(2, "0")}`, v: s[5] }));
const ofYear = y => SONGS.filter(s => s.y === y).sort((a, b) => a.n - b.n);
const audio = s => `audio/${s.id}.mp3?v=${s.v}`;

let mem = { lang: "ru", vol: 1, run: null };
try { const m = JSON.parse(localStorage.getItem(KEY)); if (m && T[m.lang]) mem = { ...mem, ...m, lang: m.asked ? m.lang : "ru" }; } catch {}   // asked: the player pressed the language button; older saves only hold the browser's language
const r = mem.run;   // ignore a damaged save instead of failing on it
if (r && !(r.from >= Y0 && r.year >= r.from && r.year <= Y1 && r.picks && typeof r.picks === "object")) mem.run = null;
const settle = R => { if (R.picks[R.year] && R.year < Y1) { R.year++; R.pos = -1; R.done = false; R.at = {}; } };   // left right after a save: the next year is due
if (mem.run) settle(mem.run);
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
const t = () => T[mem.lang];

/* ---------- small helpers ---------- */
const app = document.getElementById("app"), live = document.getElementById("live");
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) k.includes("-") || k === "role" ? e.setAttribute(k, props[k]) : e[k] = props[k]; e.append(...kids.filter(x => x != null)); return e; }
const btn = (cls, text, onclick, props = {}) => el("button", { type: "button", className: cls, textContent: text, onclick, ...props });
const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13l11-6.5z"/></svg>', PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>';
const NEXT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 2v12l9-6zM11.5 2h3v12h-3z"/></svg>';
const CROSS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
const phone = () => innerWidth <= 760;
const disc = y => el("div", { className: "", innerHTML: `<svg class="disc" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#050505" stroke="#39302a"/><g class="rot"><g fill="none" stroke="#2b2724" stroke-width=".8"><circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="41"/><circle cx="50" cy="50" r="37"/><circle cx="50" cy="50" r="33"/></g><path d="M50 5a45 45 0 0 1 32 13L68 32a25 25 0 0 0-18-7z" fill="#fff" opacity=".08"/><path d="M50 95a45 45 0 0 1-32-13l14-14a25 25 0 0 0 18 7z" fill="#fff" opacity=".05"/><circle cx="50" cy="50" r="24" fill="#f0764f"/><circle cx="50" cy="50" r="2" fill="#100e0d"/><text x="50" y="43.5" font-size="13">${y}</text><path d="M38 60h24M42 64.5h16" stroke="#1a0d08" stroke-width="1.3" opacity=".65"/></g></svg>` }).firstChild;
const langBtn = () => btn("lang", t().other, () => { mem.lang = mem.lang === "ru" ? "en" : "ru"; mem.asked = true; keep(); draw(); }, { lang: mem.lang === "ru" ? "en" : "ru" });

/* ---------- the published copy is encrypted (tools/publish.py) and opens only with the key from the private link ---------- */
const LOCKED = !window.SONGS, KEYBOX = KEY + "-key"; let lock = null, why = "none";
const unseal = (k, name, b) => crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(b, 0, 12), additionalData: new TextEncoder().encode(name) }, k, new Uint8Array(b, 12));
async function sealed(name, v, signal) { const a = await fetch(`${name}.bin?v=${v}`, { signal }); if (!a.ok) throw new Error("not loaded"); return unseal(lock, name, await a.arrayBuffer()); }
async function unlockGame() {
  const given = location.hash.slice(1); let kept = ""; try { kept = localStorage.getItem(KEYBOX) || ""; } catch {}
  const keys = [given, kept].filter(k => /^[\w-]{43}$/.test(k)); why = given ? "wrong" : "none"; let saved = true;
  if (keys.length) {
    let list; try { const a = await fetch("songs.bin", { cache: "no-cache" }); if (!a.ok) throw 0; list = await a.arrayBuffer(); } catch { why = "net"; return; }   // the link stays in the address for another try
    for (const text of keys) try {
      const k = await crypto.subtle.importKey("raw", Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]);
      fill(JSON.parse(new TextDecoder().decode(await unseal(k, "songs", list)))); lock = k; try { localStorage.setItem(KEYBOX, text); } catch { saved = false; } break;
    } catch {}
    if (!lock) why = "wrong";
  }
  if (location.hash && saved) history.replaceState(null, "", location.pathname + location.search);   // keeps the key out of the address bar, unless the browser cannot remember it
}
const covers = new Map(), coming = new Map(), extra = new Map();   // decrypted covers, songs on their way, and songs played outside a loaded year
function image(kind, s) {
  if (!LOCKED) return Promise.resolve(`${kind}/${s.id}.webp`);
  const n = `${kind}/${s.id}`; if (!covers.has(n)) { const p = sealed(n, s.v).then(b => URL.createObjectURL(new Blob([b], { type: "image/webp" }))); covers.set(n, p); p.catch(() => covers.delete(n)); } return covers.get(n);
}
function img(kind, s, props) { const i = el("img", { alt: "", ...props }); if (LOCKED) image(kind, s).then(u => i.src = u, () => {}); else i.src = `${kind}/${s.id}.webp`; return i; }
function song(s) { if (!coming.has(s.id)) { const p = sealed(`audio/${s.id}`, s.v).then(b => { extra.set(s.id, URL.createObjectURL(new Blob([b], { type: "audio/mpeg" }))); }); coming.set(s.id, p); p.catch(() => coming.delete(s.id)); } return coming.get(s.id); }

/* ---------- loading a whole year ahead ---------- */
const packs = new Map(), wait = ms => new Promise(ok => setTimeout(ok, ms));   // packs: year -> its songs, held in memory
function load(y) {
  if (packs.has(y)) return packs.get(y);
  const songs = ofYear(y), queue = [...songs], p = { urls: {}, done: 0, total: songs.length * 2, stop: new AbortController() }; packs.set(y, p);
  let first; p.first = new Promise(ok => first = ok);
  const lane = async () => {
    for (let s; s = queue.shift();) {
      try { let b; if (LOCKED) b = await sealed(`audio/${s.id}`, s.v, p.stop.signal); else { const a = await fetch(audio(s), { signal: p.stop.signal }); if (!a.ok) throw 0; b = await a.arrayBuffer(); } if (packs.get(y) === p) p.urls[s.id] = URL.createObjectURL(new Blob([b], { type: "audio/mpeg" })); } catch {}   // a song missing here is loaded again when it is played
      p.done++; if (s === songs[0]) first();
    }
  };
  const pic = s => image("covers", s).then(u => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = u; }), () => {}).then(() => { p.done++; });
  p.all = Promise.all([lane(), lane(), lane(), lane(), ...songs.map(pic)]); return p;
}
function unload(except) { for (const [y, p] of packs) if (y !== except) { packs.delete(y); p.stop.abort(); Object.values(p.urls).forEach(u => URL.revokeObjectURL(u)); } }

/* ---------- sound: one element, so phones keep it unlocked after the first tap ---------- */
const au = new Audio(), ahead = new Audio(); au.preload = ahead.preload = "auto";
let limit = FULL, onStop = null, sounding = false, failed = false;
let at = {}, loaded = null, base = 0;   // at: where each song stopped; base: where the loaded one started this time
let zero = 0;                           // where the progress bar starts
let turn = 0, pending = false;          // pending: the wanted song is still being loaded and decrypted
let fade = null, waiting = null;        // a stopping song fades out first, then the waiting one starts
ahead.volume = .5; const canVolume = ahead.volume === .5; let ctx = null, gain = null;   // iPhones ignore .volume, so fade through Web Audio there
function volume(v) { if (canVolume) au.volume = v; else if (gain) gain.gain.value = v; }
function unlock() {
  if (canVolume || !/^http/.test(location.protocol)) return;
  try { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = ctx.createGain(); ctx.createMediaElementSource(au).connect(gain).connect(ctx.destination); } if (ctx.state !== "running") ctx.resume(); } catch {}
}
// phones allow sound only from a tap, and the first song starts after the big year, so a moment of silence is played in the tap itself
const SILENCE = "data:audio/wav;base64," + btoa("RIFF\xb4\x01\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x90\x01\0\0" + "\x80".repeat(400));
function prime() { if (sounding || !au.paused) return; unlock(); loaded = null; au.src = SILENCE; au.play().catch(() => {}); }
const curve = k => Math.sin(Math.max(0, Math.min(1, k)) * Math.PI / 2);
function level() {
  if (fade) return volume(mem.vol * fade.from * curve(1 - (performance.now() - fade.t) / 1000 / FADE_STOP));
  const c = au.currentTime; now = curve((limit - c) / FADE_OUT); volume(mem.vol * now);
}
let now = 0;
function note() { if (loaded && !fade) { const c = au.currentTime; at[loaded] = c >= FULL - .4 || au.ended ? 0 : +c.toFixed(2); keep(); } }
// plays from where this song last stopped, or from the beginning
// more: play this many seconds from there, instead of up to a fixed point
function play(s, seconds, stopped, fresh, more) {
  if (sounding && !waiting) hush();
  limit = seconds; onStop = stopped; failed = false; sounding = true; const my = ++turn;
  const begin = () => {
    pending = false; unlock(); const ready = packs.get(s.y)?.urls[s.id] || extra.get(s.id);
    if (LOCKED && !ready) {   // silence now, inside the tap, so phones let the song start later
      pending = true; loaded = null; au.src = SILENCE; au.play().catch(() => {});
      return song(s).then(() => { if (my === turn) begin(); }, () => { if (my === turn) { pending = sounding = false; failed = true; sync(); } });
    }
    base = fresh ? 0 : at[s.id] || 0; if (base > limit - .4) base = 0;
    zero = 0; if (more) { zero = base = Math.min(base, FULL - more); limit = base + more; }
    const u = ready || new URL(audio(s), location.href).href; loaded = s.id;
    if (au.src !== u || au.error) au.src = u;
    if (Math.abs(au.currentTime - base) > .05) au.currentTime = base;
    now = 1; volume(mem.vol);
    // skipping rejects the skipped song's play(); only a real refusal means we are paused
    au.play().catch(e => { if (e.name === "AbortError") return; sounding = false; failed = e.name !== "NotAllowedError"; sync(); });
  };
  if (fade) waiting = begin; else begin();
}
function hush() {
  if (!au.paused && !fade) { note(); fade = { t: performance.now(), from: now }; }
  waiting = null; sounding = pending = false; turn++;
}
function beat() {
  if (fade) {
    if (performance.now() - fade.t < FADE_STOP * 1000) return level();
    au.pause(); fade = null; const next = waiting; waiting = null; if (next) next(); return;
  }
  if (!sounding || pending) return;
  level();
  if (au.ended || au.currentTime >= limit) { note(); au.pause(); sounding = false; const f = onStop; if (f) f(); }
}
const playhead = () => waiting || pending ? 0 : au.currentTime;
au.addEventListener("timeupdate", beat); au.addEventListener("ended", beat); setInterval(beat, 40);
addEventListener("pagehide", () => { if (sounding) note(); });
au.addEventListener("error", () => { if (sounding && !pending) { sounding = false; failed = true; sync(); } });
// the system can pause the sound (a call, headphones pulled out)
au.addEventListener("pause", () => { if (sounding && !pending && au.paused && !fade && !au.ended && au.currentTime < limit - .1) { note(); sounding = false; sync(); } });
au.addEventListener("play", () => { if (loaded && !sounding && !fade && !au.paused) { sounding = true; sync(); } });

/* ---------- one year ---------- */
let view = "menu", from = mem.run ? mem.run.from : Y0, sync = () => {};
let G = null;   // {songs, pos: last shown, cur: loaded in the player, sel: big one on phones, done, moved}
function openYear() {
  const R = mem.run, songs = ofYear(R.year), pos = R.pos ?? -1;
  G = { songs, pos, cur: null, sel: Math.max(0, pos), done: !!R.done, moved: 0, going: 0, opened: performance.now() };
  view = "year"; hush(); at = R.at = R.at || {}; load(R.year); unload(R.year); draw(); scrollTo(0, 0);
}
// the year fills the screen while its songs load, then flies to its place in the header
let opening = false;
async function travel(y, before) {
  if (opening) return; opening = true; hush(); app.inert = true;
  const p = load(y), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, veil = el("div", { className: "veil" }), num = el("b", { textContent: y }), bar = el("i"), line = el("div", { className: "load" }, bar);
  const box = el("div", { className: "intro", "aria-hidden": "true" }, veil, num, line), title = () => document.querySelector(".head h1"); document.body.append(box);
  box.animate({ opacity: [0, 1] }, 250); if (!calm) num.animate({ transform: ["translate(5%,5%) scale(.9)", "none"] }, { duration: 500, easing: "cubic-bezier(.2,.8,.2,1)" });
  const tick = setInterval(() => bar.style.transform = `scaleX(${p.done / p.total})`, 50);
  await wait(260); before(); openYear(); title().style.visibility = "hidden";
  await Promise.all([wait(SHOW - 260), Promise.race([p.all, wait(PATIENCE).then(() => Promise.race([p.first, wait(PATIENCE)]))])]);
  clearInterval(tick); bar.style.transform = "none"; box.classList.add("off");
  const o = { duration: FLY, easing: "cubic-bezier(.65,0,.2,1)", fill: "forwards" }, text = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  line.animate({ opacity: 0 }, { duration: 200, fill: "forwards" });
  if (calm) box.animate({ opacity: 0 }, o);
  else {
    const n = num.getBoundingClientRect(), a = text(num), b = text(title()), k = b.height / a.height;
    veil.animate({ opacity: [1, 0] }, o); num.animate({ transform: ["none", `translate(${b.left - n.left - (a.left - n.left) * k}px,${b.top - n.top - (a.top - n.top) * k}px) scale(${k})`] }, o);
  }
  opening = false; app.inert = false; G.opened = performance.now(); if (G.pos < 0) reveal(); else if (!G.done) start(G.pos);
  await wait(FLY); const h = title(); if (h && !opening) h.style.visibility = ""; box.remove();
}
function reveal() {
  if (G.pos >= 9) return;
  const follow = G.sel === G.pos || G.pos < 0; G.pos++; if (follow || G.sel === G.cur) { G.sel = G.pos; G.moved = performance.now(); }
  mem.run.pos = G.pos; keep(); start(G.pos);
  const s = G.songs[G.pos]; live.textContent = `${s.title}, ${s.artist}`;
}
function start(i) { G.cur = i; play(G.songs[i], G.done ? FULL : FIRST, () => G.done || G.pos >= 9 ? finishYear() : reveal()); sync(); }
function finishYear() { if (!G.done) { G.done = true; mem.run.done = true; keep(); } sync(); }
function skip() { if (G.going) return; if (G.pos >= 9) { hush(); finishYear(); } else reveal(); }
function toggle(i) { if (G.going) return; if (G.cur === i && sounding) { hush(); sync(); } else start(i); }
function save(i) {
  if (!G.done || G.going) return;   // selecting opens once all ten have played, and closes with the choice
  const g = G, s = g.songs[i], y = mem.run.year, c = au.currentTime;
  mem.run.picks[y] = s.n; keep(); live.textContent = t().saved(y + 1); if (y < Y1) load(y + 1);
  const next = () => { clearInterval(g.going); if (G === g && !g.left) { g.left = true; nextYear(); } }; g.next = next;
  if (sounding && !pending && !waiting && loaded === s.id && c <= FULL - MORE) { zero = c; limit = c + MORE; onStop = next; }   // already playing: it just goes on
  else play(s, FULL, next, false, MORE);
  g.cur = i; if (phone()) g.sel = i;
  const late = performance.now() + PATIENCE + MORE * 1000; let quiet = 0;   // no sound (not loaded, a phone call): do not get stuck here
  g.going = setInterval(() => { quiet = sounding || fade ? 0 : quiet + 1; if (quiet > 6 || performance.now() > late) next(); }, 250); sync();
}
function nextYear() {
  const R = mem.run; if (R.year >= Y1) return showEnd();
  travel(R.year + 1, () => { R.year++; R.pos = -1; R.done = false; R.at = {}; keep(); });
}
function mainButton() {
  if (G.pos < 0) return [t().begin, reveal];
  if (G.going) return [t().skip, G.next];        // a song is selected: do not wait for its last seconds
  if (G.done) return ["", () => {}];             // the year ends with a save, not with this button
  if (G.cur === null) return [t().resume, () => start(G.pos)];
  return [t().skip, skip];
}
// long names wrap, and get smaller only when they would not fit under the cover
function fit() { document.querySelectorAll(".year .info").forEach(e => { for (let f = 1; f > .55; f -= .05) { e.style.setProperty("--f", f); if (e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth) break; } }); }
function goto(v) { hush(); unload(); if (G) clearInterval(G.going); G = list = null; view = v; draw(); scrollTo(0, 0); }
function leave() { goto("menu"); }
function drawYear() {
  const x = t(), y = mem.run.year, ph = phone();
  const msg = el("div", { className: "msg", role: "alert" }), fin = btn("close", "", leave, { "aria-label": x.menu, title: x.menu, innerHTML: CROSS }), main = btn("b skip", "", () => mainButton()[1]());
  const box = el("main", { className: "year" }), title = el("div", { className: "t" }, el("h1", { textContent: y }));
  const info = s => el("div", { className: "info" }, el("b", { title: s.title, textContent: s.title }), el("span", { textContent: s.artist, title: s.artist }));
  const pair = f => { const sv = btn("sv", "", () => save(f())), pl = el("span", { className: "pl", "aria-hidden": "true" }); return { sv, pl, acts: el("div", { className: "acts" }, sv) }; };
  const cards = G.songs.map((s, i) => {
    const pr = el("span", { className: "pr" }), cov = el("button", { type: "button", className: "cov" }, el("span", { className: "n", textContent: s.n }), img("covers", s, { draggable: false }), pr);
    if (ph) { cov.setAttribute("aria-label", s.title); cov.onclick = () => { if (i <= G.pos && !G.going) { G.sel = i; G.moved = 0; sync(); } }; return { c: el("div", { className: "card" }, cov), pr, cov }; }
    const p = pair(() => i); cov.append(p.pl); cov.onclick = () => toggle(i); return { c: el("div", { className: "card" }, cov, info(s), p.acts), pr, cov, hit: cov, ...p };
  });
  const board = el("div", { className: "board" }, ...cards.map(c => c.c));
  let hero = null, H = null, shown = -2;
  if (ph) {
    H = pair(() => G.sel); H.big = H.hit = el("button", { type: "button", className: "big", onclick: () => toggle(G.sel) }); H.info = el("div"); hero = el("div", { className: "hero" }, H.big, H.info, H.acts);
    box.append(el("header", { className: "head" }, title, el("div", { className: "acts2" }, langBtn(), fin)), hero, board, el("div", { className: "foot" }, main), msg);
  } else {
    const vol = el("input", { type: "range", className: "vol", min: 0, max: 1, step: .05, value: mem.vol, "aria-label": x.vol, title: x.vol, oninput: () => { mem.vol = +vol.value; level(); keep(); } });
    box.append(el("header", { className: "head" }, title, el("div", { className: "acts2" }, vol, langBtn(), fin)), board, el("div", { className: "foot" }, main), msg);
  }
  const paint = (p, i) => {
    const s = G.songs[i], on = G.cur === i && sounding, mine = mem.run.picks[y] === s.n;
    p.sv.textContent = mine ? x.isSaved : x.save; p.sv.disabled = !G.done || !!G.going && !mine; p.sv.setAttribute("aria-pressed", mine); p.sv.setAttribute("aria-label", `${mine ? x.isSaved : x.save}: ${s.title}`);
    p.pl.innerHTML = on ? PAUSE : PLAY; p.hit.setAttribute("aria-label", `${on ? x.pause : x.play}: ${s.title}`); p.hit.disabled = !!G.going || !G.done && G.cur !== i;
  };
  sync = () => {
    const mine = mem.run.picks[y], [label] = mainButton();
    board.classList.toggle("chosen", !!mine); board.classList.toggle("going", !!G.going);
    cards.forEach((c, i) => {
      const open = i <= G.pos; c.c.classList.toggle("open", open); c.c.classList.toggle("now", G.cur === i && sounding); c.c.classList.toggle("saved", mine === G.songs[i].n);
      if (ph) { c.c.classList.toggle("sel", open && i === G.sel); c.cov.disabled = !open || !!G.going && mine !== G.songs[i].n; } else { paint(c, i); if (!open) c.hit.disabled = true; }
    });
    if (ph) {
      const i = G.pos < 0 ? -1 : G.sel, s = G.songs[i];
      if (i !== shown) { shown = i; H.big.replaceChildren(...(s ? [img("covers", s), H.pr = el("span", { className: "pr" }), H.pl] : [])); H.info.replaceWith(H.info = s ? info(s) : el("div", { className: "info" })); fit(); }
      hero.classList.toggle("empty", !s); hero.classList.toggle("now", !!s && G.cur === i && sounding); H.big.disabled = !s; hero.classList.toggle("chosen", !!mine); hero.classList.toggle("going", !!G.going); hero.classList.toggle("saved", !!s && mine === s.n); if (s) paint(H, i);
    }
    msg.textContent = failed ? x.fail : ""; msg.hidden = !failed;
    if (label && main.dataset.l !== label) { main.dataset.l = label; main.innerHTML = label + (label === x.skip ? NEXT : PLAY); } main.hidden = !label;
  };
  bars = () => { const p = G.cur === null ? 0 : Math.min(100, Math.max(0, 100 * (playhead() - zero) / (limit - zero))), idle = !sounding && au.currentTime >= limit - .4;
    cards.forEach((c, i) => c.pr.style.width = (i === G.cur && !idle ? p : 0) + "%"); if (ph && H.pr) H.pr.style.width = (G.sel === G.cur && !idle ? p : 0) + "%"; };
  app.append(box); sync(); fit();
}

/* ---------- result ---------- */
function result() {
  const R = mem.run, got = SONGS.filter(s => R.picks[s.y] === s.n), last = R.year, heard = SONGS.filter(s => s.y >= R.from && s.y <= last), by = new Map();
  for (const s of got) for (const a of s.who) by.set(a, [...(by.get(a) || []), s]);
  const most = Math.max(0, ...[...by.values()].map(l => l.length));
  const top = most === 1 && got.length > 1 ? [] : [...by].filter(([, l]) => l.length === most).map(([a, l]) => ({ name: a, songs: l, of: heard.filter(s => s.who.includes(a)).length }));
  const ys = got.map(s => s.y); return { got, top, a: Math.min(...ys), b: Math.max(...ys) };
}
const span = (a, b) => a === b ? String(a) : `${a}–${b}`;
let list = null;   // {i, songs} while saved songs play on the result screen
function showEnd() { if (G) clearInterval(G.going); hush(); at = {}; G = null; list = null; unload(); view = "end"; draw(); scrollTo(0, 0); }
function playAt(i, all, fresh) {
  const { got } = result(); if (i >= got.length) { hush(); list = null; return sync(); }
  list = { i, songs: got, all }; play(got[i], FULL, () => list.all ? playAt(list.i + 1, true, true) : (list = null, sync()), fresh); if (all && got[i + 1]) { if (LOCKED) song(got[i + 1]).catch(() => {}); else ahead.src = audio(got[i + 1]); } sync();
}
function resume() { if (sounding) { hush(); sync(); } else playAt(list.i, list.all); }
function drawEnd() {
  const x = t(), R = mem.run, { got, top, a, b } = result(), sq = [], d = disc(b);
  const tile = (s, full) => { const e = el("button", { type: "button", className: "sq", title: `${s.title}, ${s.artist}`, onclick: () => { const i = got.indexOf(s); if (list && list.i === i) resume(); else playAt(i, false); } }, img("thumbs", s, { loading: "lazy" }), el("small", {}, full ? el("b", { textContent: s.title }) : null, full ? `${s.y}, ${s.artist}` : `${s.y}, ${s.title}`)); sq.push([e, s]); return e; };
  const box = el("main", { className: "end" }, el("header", { className: "head" }, d, el("div", { className: "t" }, el("h1", { textContent: span(a, b) })), langBtn()));
  box.append(el("p", { className: "lab", textContent: !top.length ? x.mixed : top.length > 1 ? x.tops : x.top }));
  if (top.length) box.append(el("div", { className: "tops" + (top.length > 3 ? " many" : "") }, ...top.map(p => el("section", { className: "top" }, el("h2", { textContent: p.name }), el("p", { textContent: x.of(p.songs.length, p.of) }), el("div", { className: "row" }, ...p.songs.map(s => tile(s)))))));
  const all = btn("b hot", x.playAll, () => playAt(0, true, true)), pic = btn("b", x.pic, () => picture(pic));
  box.append(el("div", { className: "endacts" }, all, pic, btn("b", x.back(R.year), () => travel(R.year, () => {})), btn("b", x.menu, () => goto("menu"))));
  box.append(el("p", { className: "lab", textContent: x.yours(got.length) }), el("div", { className: "wall" }, ...got.map(s => tile(s, true))));
  const pr = el("span", { className: "pr" }), name = el("b"), who = el("span"), pl = btn("pl", "", () => resume()), nx = btn("b", x.nextSong, () => playAt(list.i + 1, true, true)), st = btn("b", x.stop, () => { hush(); list = null; sync(); });
  const bar = el("div", { className: "player", hidden: true }, pr, el("div", {}, pl, el("div", { className: "w" }, name, who), nx, st));
  box.append(bar);
  sync = () => {
    const s = list && list.songs[list.i]; bar.hidden = !s; d.classList.toggle("spin", sounding); sq.forEach(([e, q]) => e.classList.toggle("play", q === s));
    if (s) { name.textContent = s.title; who.textContent = failed ? x.fail : `${s.artist}, ${s.y}`; pl.innerHTML = sounding ? PAUSE : PLAY; pl.setAttribute("aria-label", sounding ? x.pause : x.play); nx.hidden = !list.all || list.i + 1 >= list.songs.length; }
  };
  bars = () => { pr.style.width = Math.min(100, Math.max(0, 100 * (playhead() - zero) / (limit - zero))) + "%"; };
  app.append(box); sync();
}
async function picture(button) {
  button.disabled = true;
  try {
    const x = t(), { got, top, a, b } = result(), W = 1080, H = 1350, M = 64;
    const pics = await Promise.all(got.map(s => image("covers", s).then(u => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; }), () => null)));
    const paint = covers => {
      const cv = el("canvas", { width: W, height: H }), c = cv.getContext("2d"), F = '"Segoe UI","Noto Sans",Roboto,Ubuntu,"Helvetica Neue",system-ui,sans-serif';
      const text = (s, X, Y, size, weight, col, max) => { do c.font = `${weight} ${size}px ${F}`; while (c.measureText(s).width > max && --size > 16); c.fillStyle = col; c.fillText(s, X, Y); return size; };
      c.fillStyle = "#100e0d"; c.fillRect(0, 0, W, H);
      c.save(); c.translate(W - M - 80, M + 80); for (const [q, col] of [[80, "#050505"], [36, "#f0764f"], [4, "#100e0d"]]) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.fillStyle = col; c.fill(); if (q === 80) { c.strokeStyle = "#39302a"; c.lineWidth = 2; for (const z of [80, 70, 60, 50]) { c.beginPath(); c.arc(0, 0, z, 0, 7); c.stroke(); } } } c.restore();
      text(x.name, M, M + 62, 62, 800, "#f5ebdf", W - 2 * M - 200); text(`${span(a, b)}, ${x.songs(got.length)}`, M, M + 112, 34, 400, "#b3a598", W - 2 * M - 200);
      let Y = M + 220; text(!top.length ? x.picMix : top.length > 1 ? x.picTops : x.picTop, M, Y, 34, 400, "#b3a598", W - 2 * M);
      const names = top.slice(0, 3); const more = top.length - names.length; Y += 14;
      names.forEach((p, i) => { const size = names.length === 1 ? 92 : 62; Y += size * 1.08; text(p.name + (i === 2 && more ? ` +${more}` : ""), M, Y, size, 800, "#f0764f", W - 2 * M); });
      Y += 44; const room = H - Y - M, n = got.length, g = 10; let cols = 1, side = 0;
      for (let k = 1; k <= n; k++) { const s = Math.min((W - 2 * M - (k - 1) * g) / k, (room - (Math.ceil(n / k) - 1) * g) / Math.ceil(n / k)); if (s > side) { side = s; cols = k; } }
      const hit = new Set(top.flatMap(p => p.songs));
      got.forEach((s, i) => { const X = M + i % cols * (side + g), Z = Y + Math.floor(i / cols) * (side + g), m = covers && pics[i]; c.fillStyle = "#1d1916"; c.fillRect(X, Z, side, side);
        if (m) { const q = side / Math.max(m.width, m.height), w = m.width * q, h = m.height * q; c.drawImage(m, X + (side - w) / 2, Z + (side - h) / 2, w, h); } else { c.textAlign = "center"; text(String(s.y), X + side / 2, Z + side / 2 + side * .1, Math.round(side * .28), 700, "#b3a598", side - 8); c.textAlign = "left"; }
        if (hit.has(s)) { c.strokeStyle = "#f0764f"; c.lineWidth = 6; c.strokeRect(X + 3, Z + 3, side - 6, side - 6); } });
      return new Promise((ok, no) => { try { cv.toBlob(z => z ? ok(z) : no(new Error("empty")), "image/png"); } catch (e) { no(e); } });
    };
    // opened as a local file, browsers refuse to export covers: fall back to years
    const blob = await paint(true).catch(() => paint(false)), file = new File([blob], "a-hit-to-keep.png", { type: "image/png" });
    if (matchMedia("(pointer:coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const u = URL.createObjectURL(blob); el("a", { href: u, download: file.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  } catch { alert(t().picFail); } finally { button.disabled = false; }
}

/* ---------- start ---------- */
const canGoOn = R => R && !R.picks[Y1] && (R.pos >= 0 || R.year > R.from);
function newGame(y) {
  const R = mem.run; if (canGoOn(R) && Object.keys(R.picks).length && !confirm(t().lose)) return;
  prime(); travel(y, () => { mem.run = { from: y, year: y, picks: {}, pos: -1, done: false }; keep(); });
}
function goOn() { prime(); settle(mem.run); keep(); travel(mem.run.year, () => {}); }
function drawMenu() {
  const x = t(), R = mem.run, n = R ? Object.keys(R.picks).length : 0, on = canGoOn(R), next = on ? R.year + (R.picks[R.year] ? 1 : 0) : Y0;
  const item = (hot, name, note, f) => el("button", { type: "button", className: "item" + (hot ? " hot" : ""), onclick: f }, el("b", { textContent: name }), el("span", { textContent: note }));
  app.append(el("main", { className: "start home" }, el("div", { className: "topline" }, langBtn()), disc(next), el("div", {}, el("h1", { textContent: x.name }), el("nav", { className: "menu" },
    on ? item(true, x.cont, next, goOn) : null, item(!on, x.begin0, Y0, () => newGame(Y0)), item(false, x.years, `${Y0}–${Y1}`, () => goto("start")), n ? item(false, x.mine, x.saves(n), showEnd) : null))));
}
function drawStart() {
  const x = t(), box = el("main", { className: "start" }), side = el("div"), begin = btn("b hot", x.go(from), () => newGame(from));
  let d = disc(from); const years = el("div", { role: "group", "aria-label": x.pick }), all = [];
  for (let k = Y0; k <= Y1; k += 10) { const row = el("div", { className: "dec" }); for (let y = k; y < k + 10 && y <= Y1; y++) { const e = btn("", y, () => { from = y; all.forEach(q => q.setAttribute("aria-pressed", q === e)); const n = disc(y); d.replaceWith(n); d = n; begin.textContent = x.go(y); }, { "aria-pressed": y === from }); all.push(e); row.append(e); } years.append(row); }
  side.append(el("h1", { className: "ask", textContent: x.pick }), years, el("div", { className: "go" }, begin));
  box.append(el("div", { className: "topline" }, langBtn(), btn("close", "", () => goto("menu"), { "aria-label": x.menu, title: x.menu, innerHTML: CROSS })), d, side); app.append(box);
}

function drawLocked() {
  const x = t(); app.append(el("main", { className: "start home" }, el("div", { className: "topline" }, langBtn()), disc(""), el("div", {}, el("h1", { textContent: x.name }), el("p", { textContent: x.locked[why] }), why === "net" ? el("div", { className: "go" }, btn("b hot", x.again, enter)) : null)));
}

/* ---------- drawing, keys, resizing ---------- */
let bars = () => {}, wasPhone = phone();
function draw() {
  sync = bars = () => {}; app.textContent = ""; document.documentElement.lang = mem.lang; document.title = t().name; app.className = phone() ? "ph" : "";
  ({ menu: drawMenu, start: drawStart, year: drawYear, end: drawEnd, locked: drawLocked })[view]();
}
addEventListener("resize", () => { if (phone() !== wasPhone) { wasPhone = phone(); draw(); } else fit(); });
addEventListener("keydown", e => {
  if (view !== "year" || opening || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const onButton = e.target.closest && e.target.closest("button,input");
  if (e.key === " " && !onButton) { e.preventDefault(); if (G.cur !== null) toggle(G.cur); else mainButton()[1](); }
  else if (e.key === "ArrowRight" && !(onButton && onButton.tagName === "INPUT")) { const [, f, off] = mainButton(); if (!off) f(); }
  else if (/^[0-9]$/.test(e.key)) { const i = (+e.key + 9) % 10; if (i <= G.pos) save(i); }
});
(function frame() { bars(); requestAnimationFrame(frame); })();
async function enter() { await unlockGame(); view = lock ? "menu" : "locked"; draw(); }
if (LOCKED) { addEventListener("hashchange", () => { if (!lock) enter(); else if (location.hash) history.replaceState(null, "", location.pathname + location.search); }); enter(); } else { fill(window.SONGS); draw(); }
