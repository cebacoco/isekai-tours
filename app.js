"use strict";
/* ---------- texts ---------- */
let T = {}, lang = "en", current = "day";
const $ = id => document.getElementById(id);
const tx = (block, key) => { const b = T[block] || {}; return b[key + "." + lang] || b[key] || b[key + ".en"] || ""; };
const has = block => !!tx(block, "title");

function parse(raw) {
  const out = {}; let b = null;
  for (let line of raw.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    line = line.trim();
    if (!line || line[0] === ";" || line[0] === "#") continue;
    const s = line.match(/^\[(.+)\]$/);
    if (s) { b = out[s[1].trim()] = {}; continue; }
    const i = line.indexOf("=");
    if (b && i > 0) b[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}
// PRICES.md: the tables with Id, name, Price, and one column for each discount code
let P = {}, CODES = [];
function prices(raw) {
  const out = {}; let head = null; CODES = [];
  for (const line of raw.split(/\r?\n/).map(x => x.trim())) {
    if (line[0] !== "|") { head = null; continue; }
    const c = line.replace(/^\||\|$/g, "").split("|").map(x => x.replace(/[`*]/g, "").trim());
    if (c.every(x => /^:?-*:?$/.test(x))) continue;
    if (!head) { head = c.map(x => x.toLowerCase()); CODES.push(...head.slice(3).filter(x => x && !CODES.includes(x))); continue; }
    const k = /^\d+$/.test(c[0]) ? "extra." + c[0] : TOURS[c[0]] ? "tour." + c[0] : c[0], row = out[k] = {};
    c.slice(2).forEach((x, i) => { const n = /free|gratis/i.test(x) ? "0" : x.replace(/[^\d.]/g, ""); if (n !== "" && isFinite(n)) row[i ? head[i + 2] : "full"] = +n; });
    if (row.full === undefined) delete out[k];
  }
  return out;
}
async function load() {
  try { const r = await fetch("PRICES.md", { cache: "no-cache" }); if (r.ok) P = prices(await r.text()); } catch (e) { /* the page also works without prices */ }
  const places = [window.TEXTS_URL, "texts.txt"].filter(Boolean);
  for (const u of places) {
    try { const r = await fetch(u, { cache: "no-cache" }); if (r.ok) { const p = parse(await r.text()); if (p.site) return p; } } catch (e) { /* try the next place */ }
  }
  throw new Error("texts.txt not found");
}

/* ---------- small helpers ---------- */
const usd = n => "$" + n.toLocaleString("en-US");
const pay = k => P[k] && (P[k][code] ?? P[k].full);   // what the guest pays, with the code if there is one
const cost = k => pay(k) === 0 ? tx("code", "free") : usd(pay(k));
const price = k => pay(k) < P[k].full && pay(k) ? [el("s", {}, usd(P[k].full)), " ", cost(k)] : [cost(k)];
const extraKeys = () => Object.keys(T).filter(k => /^extra\.\d+$/.test(k)).sort((x, y) => x.slice(6) - y.slice(6));
const freeExtras = () => extraKeys().filter(k => P[k] && P[k].full && pay(k) === 0);
const word = (k, f) => (code && pay(k) === 0 && tx(`code.${code}.${k.slice(6)}`, f)) || tx(k, f);   // words of an extra, with the code
const freeText = () => tx("code", freeExtras().length * 2 > extraKeys().length ? "most" : "some");
const tourTags = t => { const k = "tour." + t; return !P[k] ? [] : [el("span", { class: "tag" }, price(k), " ", el("small", {}, tx("code", "per"))), code && t === "day" && freeExtras().length > 0 && el("span", { class: "tag free" }, freeText())]; };
const tourPrice = t => el("span", { class: "prices", "data-tour": t }, tourTags(t));
function setCode(v) {
  code = v; keep.code = v.toUpperCase();
  document.querySelectorAll(".prices").forEach(x => x.replaceChildren(...tourTags(x.dataset.tour).filter(Boolean)));
}
const knows = v => CODES.includes(v) || (/^[^.]+$/.test(v) && !!T["code." + v]);
const shortName = t => tx("tour." + t, "button") || tx("tour." + t, "title");
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style") e.style.cssText = v;
    else if (k === "class") e.className = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(Infinity).filter(k => k !== "" && k != null && k !== false));
  return e;
}
const lines = (text, cls) => text ? text.split("|").map(s => el("p", cls ? { class: cls } : {}, s.trim())) : [];
function icon(d) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(s.namespaceURI, "path");
  for (const [k, v] of Object.entries({ d, fill: "none", stroke: "#2A1A14", "stroke-width": 3.4, "stroke-linecap": "round", "stroke-linejoin": "round" })) p.setAttribute(k, v);
  s.append(p); return s;
}
const I = { close: "M5 5l14 14M19 5L5 19", down: "M5 9l7 7 7-7", next: "M9 4l8 8-8 8", back: "M15 4l-8 8 8 8" };
const closer = dlg => el("button", { class: "close", type: "button", "aria-label": tx("words", "close"), onclick: () => dlg.close() }, icon(I.close));
const pc = (a, b) => (a / b * 100).toFixed(3) + "%";

/* ---------- drawings ---------- */
// whole scene, or only a part of it: [x, y, width, height]
function art(name, part) {
  const S = SCENES[name], [x, y, w, h] = part || [0, 0, S.w, S.h];
  const inner = el("div", { class: "in", style: `left:${pc(-x, w)};top:${pc(-y, h)};width:${pc(S.w, w)};height:${pc(S.h, h)}` },
    el("img", { class: "bg", src: `img/${name}.webp`, alt: "", loading: "lazy", decoding: "async" }));
  for (const [gx, gy, r, c] of S.glow)
    if (gx + r > x && gx - r < x + w && gy + r > y && gy - r < y + h)
      inner.append(el("span", { class: "gl", style: `left:${pc(gx, S.w)};top:${pc(gy, S.h)};width:${pc(2 * r, S.w)};background:radial-gradient(${c}, transparent 68%);--w:-${(gx % 7) / 9}s` }));
  S.s.forEach(([k, sx, sy, sw, sh, move, extra], i) => {
    if (sx + sw * 1.3 < x || sx - sw * .3 > x + w || sy + sh < y || sy > y + h) return;
    inner.append(el("img", { "data-k": k, class: "sp " + move, src: `img/${name}-${k}.webp`, alt: "", decoding: "async", style: `left:${pc(sx, S.w)};top:${pc(sy, S.h)};width:${pc(sw, S.w)};--w:-${(i * .73 % 3).toFixed(2)}s;${extra || ""}` }));
  });
  const box = el("div", { class: "art still", style: `aspect-ratio:${w}/${h}` }, inner);
  watch.observe(box);
  return box;
}
// figures only move while you can see them
const watch = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("still", !e.isIntersecting)), { rootMargin: "120px" });

// cut a nice picture around an area
function around(name, [, x, y, w, h], ratio) {
  const S = SCENES[name];
  let W = w * 1.12, H = h * 1.12;
  if (W / H < ratio) W = H * ratio; else H = W / ratio;
  const k = Math.min(1, S.w / W, S.h / H); W *= k; H *= k;
  const fit = (c, s, max) => Math.max(0, Math.min(max - s, c - s / 2));
  return [fit(x + w / 2, W, S.w), fit(y + h / 2, H, S.h), W, H];
}
function scene(tour, [name, day]) {
  const S = SCENES[name], a = art(name), inner = a.firstChild;
  for (const sp of S.spots) {
    const [key, x, y, w, h, lx, ly, small] = sp, b = tour + "." + key;
    if (!has(b)) continue;
    inner.append(el("button", { type: "button", class: "spot", "aria-label": small === 2 && tx(b, "title"), style: `left:${pc(x, S.w)};top:${pc(y, S.h)};width:${pc(w, S.w)};height:${pc(h, S.h)}`, onclick: () => openGallery(tour, b) },
      small !== 2 && el("b", { class: small ? "small" : key === "extras" ? "sign" : undefined, style: `left:${lx * 100}%;top:${ly * 100}%` }, tx(b, "sub") && el("small", {}, tx(b, "sub")), tx(b, "moon") && key === "moon" && moonIcon("half"), !small && foodOf(tour, key) && el("img", { src: `img/food-${foodOf(tour, key)[2] || "n-menu"}.webp`, alt: "" }), tx(b, "time") ? el("em", {}, tx(b, "time") + " ") : "", tx(b, "title"))));
  }
  if (day) a.append(el("h3", { class: "daytag out y" }, tx("words", day)));
  return a;
}

/* ---------- real photos from GitHub ---------- */
const parts = s => (s || "").toLowerCase().split("|").map(x => x.trim());   // two names: towing | tow
let PHOTOS = {};   // first part of the name -> links, for example hammocks -> [hammocks-1.jpeg, hammocks-2.jpeg]
function sortPhotos(files, link) {
  const names = [...new Set(Object.values(T).flatMap(b => parts(b.photo)).filter(Boolean))].sort((x, y) => y.length - x.length), out = {}, gal = tx("site", "gallery").toLowerCase();
  const plain = f => f.split("/").pop().toLowerCase().replace(/[\s_]+/g, "-");
  files.filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort((x, y) => plain(x).localeCompare(plain(y), "en", { numeric: true })).forEach(f => {
    const n = plain(f), p = names.find(p => n.startsWith(p) && !/[a-z]/.test(n[p.length]));   // longest name first
    if (p) (out[p] = out[p] || []).push(link(f));
    if (gal && n.includes(gal)) (out[" raft"] = out[" raft"] || []).push(link(f));
  });
  return out;
}
async function loadPhotos() {
  const repo = tx("site", "photos_repo"), branch = tx("site", "photos_branch") || "main"; if (!repo) return;
  const key = "photos " + repo + " " + branch; let old = null;
  try { old = JSON.parse(localStorage.getItem(key)); } catch (e) { /* private window */ }
  let files = old && old.files;
  if (!old || Date.now() - old.at > 6e5) try {   // ask GitHub again after 10 minutes
    const r = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`);
    if (r.ok) { files = (await r.json()).tree.filter(f => f.type === "blob").map(f => f.path); try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), files })); } catch (e) { /* full or private */ } }
  } catch (e) { /* no internet: use the last list, or the drawings */ }
  if (files) PHOTOS = sortPhotos(files, f => `https://raw.githubusercontent.com/${repo}/${branch}/${f.split("/").map(encodeURIComponent).join("/")}`);
}
// "first = tow-5" in texts.txt puts that photo in front
const photosOf = block => { const f = tx(block, "first").toLowerCase(), is = u => !!f && u.split("/").pop().toLowerCase().startsWith(f + "."); return parts(tx(block, "photo")).flatMap(p => PHOTOS[p] || []).sort((a, b) => is(b) - is(a)); };
// photos change by themselves, a tap shows the next one. The drawing stays until the first photo is there.
function slides(box, block) {
  const urls = photosOf(block); if (!urls.length) return null;
  let at = -1, timer = 0, on = false, busy = false;
  const dots = el("span", { class: "dots" }, urls.length > 1 ? urls.map(() => el("i")) : "");
  const view = el("div", { class: "photos", hidden: true }, dots);
  const wait = () => { clearTimeout(timer); if (on && urls.length > 1 && !calm.matches) timer = setTimeout(() => next(), 3800); };
  function next(by = 1) {
    if (busy) return; busy = true; clearTimeout(timer);
    const i = at < 0 ? 0 : (at + by + urls.length) % urls.length, im = el("img", { src: urls[i], alt: tx(block, "title"), decoding: "async" });
    const end = () => { busy = false; wait(); };
    im.addEventListener("error", () => { urls.splice(i, 1); dots.children[i] && dots.children[i].remove(); at = i - 1; busy = false; if (on && urls.length) next(); else if (play.changed) play.changed(at, urls.length); });
    im.addEventListener("load", () => {
      const last = view.querySelector(".pic.now"), pic = el("div", { class: "pic" }, im.cloneNode(), im); at = i;
      if (im.naturalHeight > im.naturalWidth) pic.classList.add("tall"); view.hidden = false; box.classList.add("real"); dots.before(pic); pic.offsetWidth; pic.classList.add("now"); if (last) { last.classList.remove("now"); setTimeout(() => last.remove(), 700); }
      [...dots.children].forEach((d, n) => d.classList.toggle("now", n === at)); if (play.changed) play.changed(at, urls.length); end();
    }, { once: true });
  }
  // tap or swipe left = next photo, swipe right = the one before
  let x0 = null, moved = false;
  view.addEventListener("pointerdown", e => { x0 = e.clientX; moved = false; });
  view.addEventListener("pointerup", e => { const dx = x0 === null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(dx) > 35 && urls.length > 1) { moved = true; next(dx < 0 ? 1 : -1); } });
  view.addEventListener("click", () => { if (moved) { moved = false; return; } if (urls.length > 1) next(); });
  box.append(view);
  const play = show => { if (show === on) return; on = show; if (!on) clearTimeout(timer); else if (at < 0) next(); else wait(); };
  play.step = by => { if (urls.length > 1) next(by); }; play.many = () => urls.length;
  return play;
}

/* ---------- the photo raft behind the boat ---------- */
// it sits in a box as big as the boat and has the same movement, so the rope always fits
const RAFT = [264.4, 104.4, 226.4, 95.2];
function raft(a) {
  const big = a.querySelector("[data-k=whale]"); if (big) big.remove();   // only half of him fits in the front picture
  const S = SCENES.coi1, [, x, y, w, h] = S.s.find(s => s[0] === "boat"), [rx, ry, rw, rh] = RAFT;
  a.firstChild.append(el("div", { class: "raft drive", style: `left:${pc(x, S.w)};top:${pc(y, S.h)};width:${pc(w, S.w)};height:${pc(h, S.h)}` },
    el("button", { type: "button", style: `left:${pc(rx - x, w)};top:${pc(ry - y, h)};width:${pc(rw, w)};height:${pc(rh, h)}`, onclick: openPhotos }, el("img", { src: "img/raft.webp", alt: "" }), el("b", {}, tx("words", "photos")))));
  return a;
}
function openPhotos() {
  // first lagoon and pool, then the others mixed, every time new
  const first = parts(tx("site", "gallery_first")).filter(Boolean), rank = u => { const i = first.findIndex(p => u.split("/").pop().toLowerCase().startsWith(p)); return i < 0 ? 99 : i; };
  const mix = Object.fromEntries((PHOTOS[" raft"] || []).map(u => [u, Math.random()]));
  const urls = PHOTOS[" raft"] ? [...PHOTOS[" raft"]].sort((a, b) => rank(a) - rank(b) || (rank(a) === 99 ? mix[a] - mix[b] : 0)) : [...new Set(Object.values(PHOTOS).flat())];   // no photo with -gal- yet: show the photos of the legends
  const cards = urls.map((u, i) => { const c = el("div", { class: "c" }); c.fill = () => { if (!c.firstChild) c.append(el("img", { class: "big", src: u, alt: `${tx("words", "photos")} ${i + 1}`, decoding: "async" })); }; return c; });
  if (!urls.length) cards.push(Object.assign(el("div", { class: "c" }, el("article", { class: "p" }, el("div", { class: "t" }, el("h2", {}, tx("words", "photos")), el("p", {}, tx("words", "no_photos"))))), { fill() {} }));
  openRow(cards, 0);
}

/* ---------- funny pictures between two tours ---------- */
// every part is [drawing, x, y, width, movement], the strip is 300 high
function strip(cls, tile, parts) {
  const at = ([n, x, y, w, m]) => el("img", { src: `img/sep-${n}.webp`, alt: "", class: m, style: `left:calc(var(--u) * ${x});top:calc(var(--u) * ${y});width:calc(var(--u) * ${w})` });
  const quake = c => el("div", { class: "crack " + c }, Array.from({ length: 6 }, () => el("img", { src: "img/sep-crack.webp", alt: "" })));
  const s = el("div", { class: "strip " + cls, "aria-hidden": "true" }, quake("up"), quake("low"), el("div", { class: "in2" }, el("div", { class: "tiles" }, Array.from({ length: 6 }, () => el("img", { src: `img/sep-${tile}.webp`, alt: "" }))), el("div", { class: "run" }, parts.map(at))));
  far.observe(s); return s;
}
const far = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("go", e.isIntersecting)), { rootMargin: "0px 0px -12% 0px" });
const SEPS = {
  cebaco: () => strip("wave", "wall", [["ride", 0, 1, 784.1, "ridebob"]]),
  coiba: () => strip("chase", "sea", [["boat", 14.5, 26.8, 1142.7, "tow"], ["shark", 745, 150, 190, "ram"], ["tuna", 1012, 136, 150, "panic"], ["dolphin", 520, 66, 128, "leap"], ["fly", 300, 52, 62, "flyfish"], ["fly", 412, 40, 56, "flyfish b"]])
};

/* ---------- moon calendar ---------- */
// time of a moon phase (Jean Meeus, Astronomical Algorithms). q: 0 new, .25 half, .5 full, .75 half. Right to a few minutes.
function moonTime(n, q) {
  const k = n + q, t = k / 1236.85, d = Math.PI / 180, E = 1 - .002516 * t;
  const M = (2.5534 + 29.1053567 * k) * d, N = (201.5643 + 385.81693528 * k) * d, F = (160.7108 + 390.67050284 * k) * d, s = Math.sin, c = Math.cos;
  let j = 2451550.09766 + 29.530588861 * k + .00015437 * t * t;
  if (q === 0 || q === .5) { const f = q ? [-.40614, .17302, .01614, .01043, .00734, -.00515, .00209] : [-.4072, .17241, .01608, .01039, .00739, -.00514, .00208];
    j += f[0] * s(N) + f[1] * E * s(M) + f[2] * s(2 * N) + f[3] * s(2 * F) + f[4] * E * s(N - M) + f[5] * E * s(N + M) + f[6] * E * E * s(2 * M); }
  else { j += -.62801 * s(N) + .17172 * E * s(M) - .01183 * E * s(N + M) + .00862 * s(2 * N) + .00804 * s(2 * F) + .00454 * E * s(N - M) + .00204 * E * E * s(2 * M) - .0018 * s(N - 2 * F);
    j += (q < .5 ? 1 : -1) * (.00306 - .00038 * E * c(M) + .00026 * c(N)); }
  return (j - 2440587.5) * 864e5 - 7e4;
}
// days in Panama (UTC-5) for the next 14 months
function moonList(kind) {
  // only days that can still be booked
  const today = iso(new Date(Date.now() + 864e5 * (+tx("booking", "notice_days") || 1))), n0 = Math.floor((Date.now() / 864e5 - 10957.26) / 29.530588861) - 1, out = [], wide = +tx("moon", "days_around") || 2;
  const want = kind.split(/\s+/).flatMap(k => ({ half: [.25, .75], new: [0], full: [.5] })[k] || []);
  for (let n = n0; n < n0 + 16; n++) for (const q of want) {
    const day = new Date(moonTime(n, q) - 18e6).toISOString().slice(0, 10), plus = x => new Date(Date.parse(day + "T12:00Z") + x * 864e5).toISOString().slice(0, 10);
    if (plus(wide) >= today) out.push({ day, from: plus(-wide), to: plus(wide), q });
  }
  return out.sort((x, y) => x.day < y.day ? -1 : 1);
}
function moonIcon(kind, q = .25) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = (d, fill, line) => { const e = document.createElementNS(s.namespaceURI, "path"); e.setAttribute("d", d); e.setAttribute("fill", fill); if (line) { e.setAttribute("stroke", "#2A1A14"); e.setAttribute("stroke-width", "3"); } s.append(e); };
  s.setAttribute("viewBox", "0 0 40 40"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "moon");
  const full = "M20 3a17 17 0 1 0 0 34a17 17 0 1 0 0-34Z"; p(full, kind === "full" ? "#FFE27A" : "#23303C");
  if (kind === "half") p(q < .5 ? "M20 3a17 17 0 0 1 0 34Z" : "M20 3a17 17 0 0 0 0 34Z", "#FFE27A");
  if (kind === "full") { p("M13 12a4 4 0 1 0 .1 0ZM26 22a3 3 0 1 0 .1 0ZM15 27a2.500 2.500 0 1 0 .1 0Z", "#E8BE4A"); }
  p(full, "none", true); return s;
}
const moonPic = () => el("div", { class: "art moonpic" }, Array.from({ length: 16 }, (_, i) => el("i", { style: `left:${(i * 37 + 9) % 97}%;top:${(i * 23 + 6) % 58}%` })), moonIcon("half"), el("img", { src: "img/sep-sea.webp", alt: "" }));
function moonDays(tour, kind, b) {
  const head = tx(b, "moon_title") || tx("moon", kind), note = tx(b, "moon_note") || tx("moon", "note " + kind);
  const list = moonList(kind), box = el("div", { class: "moonbox" }), loc = lang === "es" ? "es-PA" : "en-GB", fmt = (d, o) => new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...o }).format(new Date(d + "T12:00Z"));
  const soon = iso(new Date(Date.now() + 864e5 * (+tx("booking", "notice_days") || 1))), name = q => q === 0 ? "new" : q === .5 ? "full" : "half", top = tx(b, "moon_best"), part = q => q === .25 ? "first" : q === .75 ? "last" : name(q); let at = 0;
  const draw = () => {
    const b = (d, i, label) => el("button", { type: "button", "aria-label": tx("words", label), disabled: at + d < 0 || at + d > Math.max(0, list.length - 2), onclick: () => { at += d; draw(); } }, icon(i));
    box.replaceChildren(el("h3", {}, head), ...lines(note),
      el("div", { class: "mrow" }, b(-1, I.back, "back"), el("div", { class: "mdays" }, list.slice(at, at + 2).map(m => {
        const pick = m.day >= soon ? m.day : m.to >= soon ? soon : "";
        const best = top && top === part(m.q);   // "moon_best" in texts.txt: this phase gets the "Best" sticker
        return el("div", { class: best ? "mday best" : "mday" }, best && el("span", { class: "mbest" }, tx("moon", "best")), moonIcon(name(m.q), m.q), el("small", {}, tx("moon", "name " + (top ? part(m.q) : name(m.q)))), el("b", {}, fmt(m.day, { weekday: "short", day: "numeric", month: "short" })), el("small", {}, fmt(m.from, { day: "numeric", month: "short" }) + " – " + fmt(m.to, { day: "numeric", month: "short" }), m.day.slice(0, 4) !== String(new Date().getFullYear()) && " " + m.day.slice(0, 4)),
          el("button", { type: "button", class: "mbook", disabled: !pick, onclick: () => { keep.date = pick; setCurrent(tour); $("gallery").close(); openBooking(); } }, tx("moon", "book")));
      })), b(1, I.next, "next")));
  };
  draw(); return box;
}

/* ---------- page ---------- */
function bar() {
  const open = $("bar").classList.contains("open");
  const b = (id, img, name, extra) => el("button", { type: "button", "data-t": id, "aria-label": name, ...extra }, el("img", { src: `img/food-${img}.webp`, alt: "" }), el("span", { class: "n" }, name));
  $("bar").replaceChildren(
    ...Object.keys(TOURS).map(t => { const e = b(t, TOURS[t].icon, tx("tour." + t, "short"), { onclick: () => go(t) }); if (tx("tour." + t, "badge")) e.append(el("i", {}, tx("tour." + t, "badge"))); return e; }),
    b("", "n-menu", tx("words", "menu"), { class: "food", onclick: () => openMenu() }),
    el("button", { type: "button", class: "more", "aria-label": tx("words", "more"), "aria-expanded": String(open), onclick: e => { const o = $("bar").classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", o); } }, icon(I.down)),
    el("button", { type: "button", class: "lang", "aria-label": tx("words", "language"), onclick: () => setLang(lang === "en" ? "es" : "en") }, lang === "en" ? "ES" : "EN"));
}
function build() {
  document.documentElement.lang = lang; document.title = tx("site", "title");
  bar();
  const hero = el("section", { class: "hero" },
    el("div", { class: "top" }, el("h1", { class: "out y" }, tx("site", "title")), el("p", {}, tx("site", "intro")), tx("site", "try") && el("p", { class: "try" }, tx("site", "try"))),
    raft(art("coi1", [0, 26, 816, 180])),
    el("div", { class: "cards" }, Object.keys(TOURS).map(t => el("button", { type: "button", onclick: () => go(t) },
      art(TOURS[t].card[0], TOURS[t].card.slice(1)),
      el("span", { class: "t" }, el("h2", {}, tx("tour." + t, "title")), el("p", {}, tx("tour." + t, "text")), el("span", { class: "tag" }, tx("tour." + t, "length")), " ", tourPrice(t))))));
  const tours = Object.entries(TOURS).map(([t, o]) => {
    const s = el("section", { class: "tour", id: t }, SEPS[t] && SEPS[t](),
      el("div", { class: "head" }, el("h2", { class: "out y" }, tx("tour." + t, "title").split(": ").flatMap((x, i, a) => i < a.length - 1 ? [x + ":", el("br")] : [x])), el("p", {}, tx("tour." + t, "text")),
        el("span", { class: "tag" }, tx("tour." + t, "length")), " ", tourPrice(t),
        el("p", { class: "hint" }, tx("words", "tap"))));
    if (t === "day") {
      const pan = el("div", { class: "pan" }, el("div", { class: "stage", tabindex: "0" }, scene(t, o.scenes[0])), el("p", { class: "bubble" }, tx("words", "hint")));
      sideways(pan); s.append(pan);
    } else s.append(el("div", { class: "days" }, o.scenes.map(x => scene(t, x))));
    return s;
  });
  const mail = tx("booking", "email");
  $("main").replaceChildren(hero, ...tours, el("footer", {}, el("p", {}, tx("site", "footer")), mail && el("p", {}, el("a", { href: "mailto:" + mail }, mail))));
  const seen = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setCurrent(e.target.id)), { rootMargin: "-45% 0px -54% 0px" });
  document.querySelectorAll(".tour").forEach(s => seen.observe(s));
  setCurrent(current);
}
function setCurrent(t) {
  current = t;
  document.querySelectorAll("#bar [data-t]").forEach(b => b.dataset.t && b.setAttribute("aria-current", b.dataset.t === t));
  document.querySelector("#bar .food").setAttribute("aria-label", tx("words", "menu") + ": " + tx("tour." + t, "title"));
  $("book").replaceChildren(el("span", { class: "btn" }, tx("words", "book") + " " + shortName(t)));
}
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function go(t) {
  setCurrent(t);
  const far = Math.abs($(t).getBoundingClientRect().top) > innerHeight * 1.5;   // far away: jump, near: glide
  $(t).scrollIntoView({ behavior: far || calm.matches ? "instant" : "smooth" });
}
function setLang(l) {
  const y = scrollY; lang = l; try { localStorage.setItem("lang", l); } catch (e) { /* private window */ }
  const run = () => { build(); scrollTo({ top: y, behavior: "instant" }); };
  document.startViewTransition && !calm.matches ? document.startViewTransition(run) : run();
}
/* beach that is wider than the phone: it glides slowly left and right by itself, a swipe takes over */
function sideways(pan) {
  const stage = pan.firstChild; let pos = 0, dir = 1, last = 0, rest = 0, set = -1, seen = false, down = false;
  const pause = ms => { rest = performance.now() + ms; };
  const step = now => {
    if (!pan.isConnected || !seen) { last = 0; return; }
    const dt = last ? Math.min(60, now - last) / 1000 : 0, room = stage.scrollWidth - stage.clientWidth; last = now;
    if (Math.abs(stage.scrollLeft - set) > 2) { pos = stage.scrollLeft; }              // moved by the finger
    if (room > 4 && !down && !calm.matches && now > rest && !document.querySelector("dialog[open]")) {
      pos += dir * dt * Math.max(38, stage.clientWidth * .115);
      if (pos >= room) { pos = room; dir = -1; pause(1300); } else if (pos <= 0) { pos = 0; dir = 1; pause(1300); }
      stage.scrollLeft = pos;
    }
    set = stage.scrollLeft; requestAnimationFrame(step);
  };
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(step); }, { rootMargin: "60px 0px" }).observe(pan);
  let x = 0, y = 0, from = 0, drag = 0;
  const swiped = () => { pan.classList.add("moved"); };
  stage.addEventListener("touchstart", e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener("touchmove", e => { const dx = Math.abs(e.touches[0].clientX - x), dy = Math.abs(e.touches[0].clientY - y); if (dx > dy && dx > 8) { swiped(); drag = 1; down = true; } }, { passive: true });
  for (const n of ["touchend", "touchcancel"]) stage.addEventListener(n, () => { down = false; if (drag) pause(3000); drag = 0; }, { passive: true });
  stage.addEventListener("wheel", e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { swiped(); pause(3500); } }, { passive: true });
  stage.addEventListener("keydown", () => pause(3500));
  // mouse: pull the beach
  stage.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") { down = true; x = e.clientX; from = stage.scrollLeft; drag = 0; } });
  addEventListener("pointermove", e => { if (down && e.pointerType === "mouse") { drag = Math.max(drag, Math.abs(e.clientX - x)); if (drag > 6) { swiped(); stage.scrollLeft = from - (e.clientX - x); } } });
  addEventListener("pointerup", e => { if (down && e.pointerType === "mouse") { down = false; pause(drag > 6 ? 3500 : 600); } });
  stage.addEventListener("click", e => { if (drag > 6) { e.stopPropagation(); e.preventDefault(); } drag = 0; }, true);
  stage.addEventListener("dragstart", e => e.preventDefault());
}

/* ---------- gallery ---------- */
// dishes of a tour: [which menu, [dishes]], no dishes = all of them
const foodOf = (tour, key) => (TOURS[tour].food || {})[key];
function dishes(tour, which, only) {
  const [, pre, items] = TOURS[tour].menu[which], full = k => k.includes(".") ? k : pre + "." + k;
  return items.filter(([k]) => has(full(k)) && (!only || only.includes(k))).map(([k, img, eat], i) => el("div", { class: "it" },
    photosOf(full(k))[0] ? el("img", { class: "dish real", src: photosOf(full(k))[0], alt: "", loading: "lazy" }) : el("div", { class: "dish" + (eat ? " eat" : ""), style: `--w:${(i * 1.1 % 5).toFixed(1)}s` }, el("img", { src: `img/food-${img}.webp`, alt: "" }), !!eat && el("img", { class: "top", src: `img/food-${img}-top.webp`, alt: "" })),
    el("div", {}, el("h3", {}, tx(full(k), "title")), lines(tx(full(k), "text")))));
}
// the options that cost extra: blocks [extra.1], [extra.2] ... in texts.txt
let code = "";   // discount code that the guest typed, empty = normal prices
function extras(b) {
  const keys = extraKeys(), box = el("div", { class: "extras" });
  const draw = wrong => {
    const c = code && (T["code." + code] ? "code." + code : "code");
    const input = el("input", { id: "code", type: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: 30, onkeydown: e => e.stopPropagation(), oninput: () => { err.textContent = ""; } });
    const err = el("p", { class: "cerr", role: "alert" }, wrong ? tx(b, "code_wrong") : "");
    const apply = e => { e.preventDefault(); const v = input.value.trim().toLowerCase(); if (!v) return input.focus(); if (knows(v)) { setCode(v); draw(); } else { draw(true); const n = box.querySelector("input"); n.value = input.value; n.focus(); } };
    box.replaceChildren(
      code ? el("div", { class: "deal", role: "status" }, el("h3", {}, tx(c, "title")), el("p", {}, tx(c, "text")), el("button", { type: "button", onclick: () => { setCode(""); draw(); } }, `${tx(b, "code_remove")} ${code.toUpperCase()}`))
        : el("form", { class: "code", novalidate: true, onsubmit: apply }, el("label", { for: "code" }, tx(b, "code_label")), el("div", {}, input, el("button", { type: "submit" }, tx(b, "code_button"))), err),
      ...(code ? [] : lines(tx(b, "text"))),
      ...keys.map(k => { return el("div", { class: "ex" }, el("img", { src: (tx(b, "real_photos") === "yes" && photosOf(k)[0]) || `img/extra-${k.slice(6)}.webp`, alt: "", loading: "lazy" }), el("div", {}, el("h3", {}, word(k, "title")), el("p", {}, word(k, "text"))), P[k] && el("span", { class: pay(k) ? "tag" : "tag free" }, price(k))); }),
      ...lines((c && tx(c, "after")) || tx(b, "after")));
  };
  draw(); return box;
}
// one legend in the window. The arrows go through the photos of this legend
function openGallery(tour, block) {
  const o = TOURS[tour], list = [];
  o.scenes.forEach(([name]) => SCENES[name].spots.forEach(s => {
    const b = tour + "." + s[0]; if (!has(b) || b !== block || list.some(x => x[0] === b)) return;   // two fruit trees, one card
    list.push([b, s[0], () => s[0] === "moon" ? moonPic() : s[0] === "extras" ? el("div", { class: "art" }, el("img", { src: "img/extra-6.webp", alt: "", style: "width:100%" })) : art(name, around(name, s, 4 / 3))]);
  }));
  const cards = list.map(([b, key, pic]) => { const slot = el("div", { class: "slot" }), food = el("div", { class: "food" }), f = foodOf(tour, key), more = tx(b, "more"); const c = el("div", { class: "c" }, el("article", { class: "p" }, slot,
    el("div", { class: "t" }, el("h2", {}, tx(b, "title"), tx(b, "time") && el("span", { class: "tag" }, tx(b, "time")), P[b] && el("span", { class: "tag" }, pay(b) ? "+" : "", price(b))), key !== "extras" && lines(tx(b, "text")), more && el("ul", {}, more.split("|").map(x => el("li", {}, x.trim()))), food, key === "extras" && extras(b), tx(b, "moon") && moonDays(tour, tx(b, "moon"), b))));
    c.fill = () => { if (slot.firstChild) return; slot.append(pic()); c.play = slides(slot, b); if (f) food.append(...dishes(tour, ...f), f[1] ? el("button", { type: "button", class: "link", onclick: () => openMenu(tour) }, tx("words", "whole_menu")) : ""); };
    return c; });
  openRow(cards, 0);
}
// cards side by side, one on the screen. Used by the legends and by the photo raft
function openRow(cards, start) {
  const g = $("gallery"), count = el("span"), row = el("div", { class: "row", tabindex: "0" });
  row.append(...cards);
  let at = start;
  const back = el("button", { type: "button", "aria-label": tx("words", "back"), onclick: () => one ? one.step(-1) : to(at - 1) }, icon(I.back));
  const next = el("button", { type: "button", "aria-label": tx("words", "next"), onclick: () => one ? one.step(1) : to(at + 1) }, icon(I.next));
  const show = () => { if (cards.length > 1) { count.textContent = `${at + 1} / ${cards.length}`; back.disabled = at === 0; next.disabled = at === cards.length - 1; } for (let i = at - 1; i <= at + 1; i++) cards[i] && cards[i].fill(); cards.forEach((c, i) => c.play && c.play(i === at)); };
  const to = (i, how = calm.matches ? "instant" : "smooth") => { i = Math.max(0, Math.min(cards.length - 1, i)); cards[i].fill(); row.scrollTo({ left: i * row.clientWidth, behavior: how }); };
  row.addEventListener("scroll", () => { const i = Math.round(row.scrollLeft / row.clientWidth); if (i !== at) { at = i; show(); } }, { passive: true });
  g.onkeydown = (e => { if (e.key === "ArrowRight") { e.preventDefault(); one ? one.step(1) : to(at + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); one ? one.step(-1) : to(at - 1); } });
  let one = null;   // a single legend: its own photos
  if (cards.length === 1) {
    cards[0].fill && cards[0].fill(); one = cards[0].play;
    const set = (i, n) => { back.hidden = next.hidden = !(n > 1); back.disabled = next.disabled = false; count.textContent = n > 1 && i >= 0 ? `${i + 1} / ${n}` : ""; };
    set(-1, one && one.many ? one.many() : 0); if (one) one.changed = set;
  }
  g.replaceChildren(el("div", { class: "hd" }, count, closer(g)), row, el("div", { class: "ft" }, back, next));
  g.onclick = e => { if (e.target.classList.contains("c") || e.target === row) g.close(); };
  g.onclose = () => g.open || cards.forEach(c => c.play && c.play(false));
  show(); g.showModal(); to(start, "instant");
  // some phones forget the place while the window is still opening: put it back
  const put = n => requestAnimationFrame(() => { if (!row.isConnected || !g.open) return; if (at === start && Math.abs(row.scrollLeft - start * row.clientWidth) > 2) to(start, "instant"); if (n) put(n - 1); }); put(3);
}

/* ---------- food menu of the tour you are looking at ---------- */
function openMenu(tour = current) {
  const d = $("menu");
  d.replaceChildren(el("div", { class: "hd" }, el("h2", {}, tx("words", "menu") + ": " + shortName(tour)), closer(d)),
    el("div", { class: "bd" }, TOURS[tour].menu.map(([day], i) => [day && el("h3", { class: "d out o" }, tx("words", day)), dishes(tour, i)])));
  d.showModal(); d.scrollTop = 0;
}

/* ---------- booking ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const keep = { adults: "2", kids: "0" };   // what the guest typed, if the form is closed and opened again
function openBooking() {
  const d = $("booking"), B = k => tx("booking", k), max = +B("max_people") || 10;
  if (!window.PREVIEW && !B("script")) getKey().catch(() => { /* tried again when sending */ });
  const first = new Date(); first.setDate(first.getDate() + (+B("notice_days") || 1));
  const field = (k, type, extra = {}) => el("div", {}, el("label", { for: "f-" + k }, B(k)), el(type === "area" ? "textarea" : "input", { id: "f-" + k, type: type === "area" ? undefined : type, rows: type === "area" ? 2 : undefined, ...extra }));
  // one answer, or up to max. The value is always the English word, for our own email
  const choices = (k, max) => { const en = (T.booking[k + "_options.en"] || "").split("|"), f = el("fieldset", { class: "q yn" }, el("legend", {}, B(k)), el("div", {}, B(k + "_options").split("|").map((x, i) => el("label", {}, el("input", { type: max ? "checkbox" : "radio", name: "q-" + k, value: en[i], checked: (keep["q-" + k] || []).includes(en[i]) }), el("span", {}, x)))));
    const limit = () => { const on = [...f.querySelectorAll(":checked")]; keep["q-" + k] = on.map(i => i.value); if (max) f.querySelectorAll("input").forEach(i => { i.disabled = !i.checked && on.length >= max; }); };
    f.addEventListener("change", limit); limit(); return f; };
  const step = (k, min) => { const i = el("input", { id: "f-" + k, type: "number", inputmode: "numeric", min, max, required: true });
    const b = (s, n) => el("button", { type: "button", "aria-label": B(k) + " " + s, onclick: () => { i.value = Math.max(min, Math.min(max, (+i.value || 0) + n)); i.dispatchEvent(new Event("input", { bubbles: true })); } }, s);
    return el("div", {}, el("label", { for: "f-" + k }, B(k)), el("div", { class: "step" }, b("−", -1), i, b("+", 1))); };
  const err = el("p", { class: "err", role: "alert" }), out = el("div", { hidden: true }), sum = el("div", { class: "sum", role: "status" });
  const form = el("form", {},
    el("fieldset", {}, el("legend", {}, B("tour")), el("div", { class: "pick" }, Object.keys(TOURS).map(t => el("label", {}, el("input", { type: "radio", name: "pick", form: "not-sent", value: t, checked: t === current }), el("img", { src: `img/food-${TOURS[t].icon}.webp`, alt: "" }), shortName(t), el("small", {}, tx("tour." + t, "length")))))),
    field("date", "date", { min: iso(first), required: true }),
    el("div", { class: "two" }, step("adults", 1), step("kids", 0)),
    field("name", "text", { autocomplete: "name", required: true, maxlength: 80 }),
    field("mail", "email", { autocomplete: "email", required: true }),
    field("phone", "tel", { autocomplete: "tel", required: true, maxlength: 30 }),
    choices("likes", 2), choices("jungle"), choices("pace"),
    field("allergy", "text", { maxlength: 200 }),
    field("health", "text", { maxlength: 300 }), el("p", { class: "sm tight" }, B("health_note")),
    field("notes", "area", { maxlength: 600 }),
    el("div", {}, el("label", { for: "f-code" }, tx("code", "label")), el("input", { id: "f-code", type: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: 30 })),
    sum,
    el("input", { class: "hp", name: "_honey", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" }),
    out, err, el("button", { class: "btn", type: "submit", value: "mail" }, B("send")),
    B("whatsapp") && el("button", { class: "btn wa", type: "submit", value: "wa" }, B("whatsapp_button")),
    el("p", { class: "sm" }, B("note")));
  form.querySelectorAll("[id^=f-]").forEach(i => { const k = i.id.slice(2); if (keep[k]) i.value = keep[k]; i.addEventListener("input", () => { keep[k] = i.value; err.textContent = ""; }); });
  const picked = () => form.querySelector("[name=pick]:checked").value, typed = form.querySelector("#f-code");
  const total = late => {
    const t = picked(), k = "tour." + t, off = P[k] ? P[k].full - pay(k) : 0, strange = typed.value.trim() && !code && late;
    sum.hidden = !P[k] && !strange;
    sum.replaceChildren(...[P[k] && el("p", { class: "pr" }, tx("code", "price") + ": ", el("b", {}, price(k)), " " + tx("code", "per")),
      off > 0 && el("p", {}, el("span", { class: "tag free" }, tx("code", "off").replace("{off}", usd(off)).replace("{code}", code.toUpperCase()))),
      t === "day" && code && freeExtras().length > 0 && el("button", { type: "button", class: "fun", onclick: () => { openGallery("day", "day.extras"); $("gallery").addEventListener("close", () => { typed.value = keep.code || ""; total(true); }, { once: true }); } },
        el("span", {}, el("b", {}, tx("code", "fun")), el("small", {}, tx("code", "fun_text")), el("u", {}, tx("code", "which")))),
      strange && el("p", { class: "cerr" }, tx("code", "unknown"))].filter(Boolean));
  };
  let wait;   // "we do not know this code" comes after a short pause, so nothing moves while you tap Send
  typed.addEventListener("input", () => { const raw = typed.value, v = raw.trim().toLowerCase(); setCode(knows(v) ? v : ""); keep.code = raw; total(false); clearTimeout(wait); if (!code) wait = setTimeout(() => total(true), 700); });
  form.querySelectorAll("[name=pick]").forEach(i => i.addEventListener("change", () => total(true)));
  total(true);
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = k => form.querySelector("#f-" + k).value.trim(), t = picked(), k = "tour." + t, free = t === "day" && code ? freeExtras().length : 0;
    if (+v("adults") + +v("kids") > max) { err.textContent = B("too_many").replace("{max}", max); return; }
    const [Y, M, D] = v("date").split("-").map(Number);
    const info = { tour: tx("tour." + t, "title"), date: new Date(Y, M - 1, D).toLocaleDateString(lang === "es" ? "es-PA" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), name: v("name") };
    // for our own email: the code and the price that the guest saw
    const own = v("code") ? v("code").toUpperCase() + (code ? "" : " (not known)") : "";
    const money = P[k] ? usd(pay(k)) + (pay(k) < P[k].full ? ` (normal ${usd(P[k].full)}, ${usd(P[k].full - pay(k))} off)` : "") + (free ? `, ${free} extras free` : "") : "";
    const pickedOf = k => (keep["q-" + k] || []).join(", ");
    const rows = Object.entries({ Tour: info.tour, Arrival: `${info.date} (${v("date")})`, Adults: v("adults"), Kids: v("kids"), Name: info.name, Email: v("mail"), WhatsApp: v("phone"), "Discount code": own, Price: money, Priorities: pickedOf("likes"), Jungle: pickedOf("jungle"), Program: pickedOf("pace"), Allergies: v("allergy"), Health: v("health"), Notes: v("notes") }).filter(x => x[1]);
    const subject = `${B("subject")}: ${info.tour}, ${v("date")}, ${info.name}`, text = rows.map(x => x.join(": ")).join("\n");
    if (e.submitter && e.submitter.value === "wa") { open(`https://wa.me/${B("whatsapp").replace(/\D/g, "")}?text=${encodeURIComponent(B("subject") + "\n" + text)}`, "_blank", "noopener"); return; }
    if (window.PREVIEW) { done(B("title"), B("preview"), el("button", { type: "button", class: "btn", onclick: () => openFeedback("preview") }, tx("feedback", "preview_button"))); return; }
    if (form.elements._honey.value) { done(B("thanks_title"), B("thanks")); return; }
    const viaApp = () => mailApp(subject, text);
    const btn = form.querySelector(".btn"); btn.disabled = true; btn.textContent = B("sending"); err.textContent = "";
    try {
      if (B("script")) await post({ kind: "booking", lang, tour: t, date: v("date"), adults: +v("adults"), kids: +v("kids"), name: v("name"), email: v("mail"), phone: v("phone"), notes: rows.slice(rows.findIndex(x => x[0] === "Price") + 1).map(x => x.join(": ")).join("; "), code: own, price: money, _honey: "" });
      else await sendMail(subject, rows, v("mail"), calendarLink(rows, t, v("date"), `${shortName(t)}: ${info.name}, ${+v("adults") + +v("kids")} people`)).then(() => guestMail(t, info, v("mail")).catch(() => { /* our own email is the important one */ }));
      done(B("thanks_title"), B("thanks"));
    } catch (x) { err.replaceChildren(B("error"), el("button", { type: "button", class: "btn", onclick: viaApp }, B("app_button"))); btn.disabled = false; btn.textContent = B("send"); }
  });
  d.replaceChildren(el("div", { class: "hd" }, el("h2", {}, B("title")), closer(d)), el("div", { class: "bd" }, form));
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
// text/plain keeps it a simple request, this is what Google scripts accept
async function post(data) {
  const r = await fetch(tx("booking", "script"), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) });
  const a = await r.json(); if (!a.ok) throw new Error(a.error || "not sent");
}
// the same mail system as the Cebaco Bay app: straight to SMTP2GO, from and to our own address
let mailKey;
const getKey = () => mailKey ||= fetch(tx("booking", "mail_system"), { cache: "no-cache" }).then(r => r.ok ? r.text() : "").then(t => { const m = t.match(/SMTP2GO_API_KEY\s*=\s*['"]([^'"]+)/); if (!m) throw new Error("no mail key"); return m[1]; }).catch(e => { mailKey = null; throw e; });
// one tap puts the trip with all details into Google Calendar, as a whole-day event
function calendarLink(rows, tour, date, title) {
  const [y, m, d] = date.split("-").map(Number), day = n => iso(new Date(y, m - 1, d + n)).replace(/-/g, "");
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${day(0)}/${day(+tx("tour." + tour, "days") || 1)}`, location: "Caña Brava, Isla Cébaco, Panama", details: rows.map(x => x.join(": ")).join("\n") });
}
async function sendMail(subject, rows, replyTo, calendar) {
  const B = k => tx("booking", k), esc = x => String(x).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), me = B("email");
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px"><h2 style="margin:0 0 12px;color:#16243F">${esc(subject)}</h2><table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:8px 10px;border-bottom:1px solid #ddd;color:#666;vertical-align:top">${esc(k)}</td><td style="padding:8px 10px;border-bottom:1px solid #ddd;font-weight:bold;white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}</table>${!calendar ? "" : `<p style="margin:20px 0"><a href="${esc(calendar)}" style="display:inline-block;padding:13px 22px;background:#FF6A33;color:#fff;font-weight:bold;text-decoration:none;border-radius:12px">Add to Google Calendar</a></p>`}</div>`;
  const body = { to: [`Cebaco Bay <${me}>`], sender: `Cebaco Tours <${me}>`, subject, text_body: rows.map(x => x.join(": ")).join("\n") + (calendar ? "\n\nAdd to Google Calendar:\n" + calendar : ""), html_body: html, custom_headers: [{ header: "Reply-To", value: replyTo }] };
  if (B("copy_to")) body.cc = [B("copy_to")];
  await smtp(body);
}
async function smtp(body) {
  const r = await fetch("https://api.smtp2go.com/v3/email/send", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ api_key: await getKey(), ...body }) });
  const a = await r.json(); if (!r.ok || !(a.data && a.data.succeeded > 0)) throw new Error("not sent");
}
// what to know and bring, from the blocks [guest.1], [guest.2]... Only the first name of the guest goes in, no free text
async function guestMail(tour, info, to) {
  const G = k => tx("guest", k), me = tx("booking", "email"); if (!G("hello")) return;
  const name = (info.name.match(/^[\p{L}\p{M}'-]+/u) || [""])[0].slice(0, 30), water = tx("guest.7", "water " + tour) || tx("guest.7", "water");
  const fill = s => s.replace(/\{(\w+)\}/g, (m, k) => ({ name, tour: info.tour, date: info.date, water }[k] ?? m)).replace(/ !/g, "!"), esc = x => String(x).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const part = Object.keys(T).filter(k => /^guest\.\d+$/.test(k) && has(k) && (!tx(k, "only") || parts(tx(k, "only")).includes(tour))).sort((a, b) => a.slice(6) - b.slice(6)).map(k => [tx(k, "title"), fill(tx(k, "text")).split("|").map(x => x.trim())]);
  const hello = fill(G("hello")).split("|").filter(Boolean), phone = G("phone"), wa = "https://wa.me/" + phone.replace(/\D/g, "");
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#2A1A14;font-size:16px;line-height:1.5">${hello.map((x, i) => `<p style="margin:0 0 12px;${i ? "" : "font-size:20px;font-weight:bold;"}">${esc(x)}</p>`).join("")}${part.map(([h, l]) => `<div style="margin:14px 0;padding:12px 16px 14px;background:#FFF6DC;border:2px solid #2A1A14;border-radius:14px"><div style="font-size:18px;font-weight:bold;margin-bottom:6px;color:#C93A17">${esc(h)}</div>${l.length > 1 ? `<ul style="margin:0;padding-left:20px">${l.map(x => `<li style="margin-bottom:5px">${esc(x)}</li>`).join("")}</ul>` : esc(l[0])}</div>`).join("")}<p style="margin:20px 0"><a href="${wa}" style="display:inline-block;padding:13px 22px;background:#1FA855;color:#fff;font-weight:bold;text-decoration:none;border-radius:12px">${esc(G("phone_button"))}</a><br><span style="font-size:15px">${esc(phone)}</span></p><p>${esc(G("bye"))}<br>${esc(tx("site", "title"))}</p></div>`;
  const text = [...hello, ...part.map(([h, l]) => "\n" + h.toUpperCase() + "\n" + l.map(x => "- " + x).join("\n")), "\nWhatsApp: " + phone + "\n" + wa, "\n" + G("bye")].join("\n");
  await smtp({ to: [to], sender: `Cebaco Tours <${me}>`, subject: G("subject"), text_body: text, html_body: html, custom_headers: [{ header: "Reply-To", value: me }] });
}
// only if sending failed: the guest sends the request with his own email app
function mailApp(subject, text) {
  const B = k => tx("booking", k), to = B("email"), cc = B("copy_to");
  const link = `mailto:${to}?${cc ? "cc=" + encodeURIComponent(cc) + "&" : ""}subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}`;
  const box = el("textarea", { readonly: true, rows: 7, "aria-label": B("copy_button") }); box.value = text;
  const copy = el("button", { type: "button", class: "btn", onclick: async () => { try { await navigator.clipboard.writeText(text); } catch (e) { box.select(); document.execCommand("copy"); } copy.textContent = B("copied"); } }, B("copy_button"));
  done(B("app_title"), B("app_text"), el("div", {}, el("a", { class: "btn", href: link }, B("app_button")), el("p", { class: "sm" }, B("copy_text").replace("{email}", to)), box, copy));
  location.href = link;
}
function done(title, text, extra, head) {
  const d = $("booking");
  d.replaceChildren(el("div", { class: "hd" }, el("h2", {}, head || tx("booking", "title")), closer(d)), el("div", { class: "bd ok" }, el("img", { src: "img/food-n-coiba.webp", alt: "" }), el("h3", {}, title), el("p", {}, text), extra || ""));
  if (!d.open) d.showModal(); d.scrollTop = 0;
}

/* ---------- questions after the trip, opened by the link in the follow-up email ---------- */
function openFeedback(id, tour = "", day = "") {
  const d = $("booking"), F = k => tx("feedback", k), num = k => +k.split(".")[1], pilot = id === "pilot";
  // the form for pilot guests (?feedback=pilot) takes the lines "pilot_title" and "pilot_options" where a question has them
  const px = (k, name) => (pilot && tx(k, "pilot_" + name)) || tx(k, name), pen = (k, name) => (pilot && T[k]["pilot_" + name + ".en"]) || T[k][name + ".en"] || "";
  const qs = Object.keys(T).filter(k => /^feedback\.\d+$/.test(k) && has(k) && (!tour || !tx(k, "only") || parts(tx(k, "only")).includes(tour))).sort((a, b) => num(a) - num(b));
  const ask = (q, opts, cls, many) => el("fieldset", { class: "q " + cls }, el("legend", {}, px(q, "title")), el("div", {}, opts.map(([v, label]) => el("label", {}, el("input", { type: many ? "checkbox" : "radio", name: q, value: v }), el("span", {}, label)))));
  // the answers reach us in English, whatever the guest reads
  const options = q => { const en = (pen(q, "options") || T[q].options || "").split("|"); return px(q, "options").split("|").map((x, i) => { const [, only, label] = x.trim().match(/^(?:(\w+):\s*)?(.*)$/); return only && tour && only !== tour ? null : [(en[i] || x).trim().replace(/^\w+:\s*/, ""), label]; }).filter(Boolean); };
  const err = el("p", { class: "err", role: "alert" });
  const form = el("form", {}, qs.map(q => { const type = tx(q, "type");
    if (type === "stars") return ask(q, [1, 2, 3, 4, 5].map(n => [n, "★"]), "stars");
    if (type === "yesno") return ask(q, [["yes", F("yes")], ["no", F("no")]], "yn");
    if (type === "choice") return ask(q, options(q), "yn");
    if (type === "pick") { const f = ask(q, options(q), "yn pick3", true), max = +tx(q, "max") || 3; f.addEventListener("change", () => { const on = f.querySelectorAll(":checked").length; f.querySelectorAll("input").forEach(i => { i.disabled = !i.checked && on >= max; }); }); return f; }
    return el("div", {}, el("label", { for: q }, px(q, "title")), el("textarea", { id: q, name: q, rows: 2, maxlength: 1000, placeholder: px(q, "hint") })); }),
    err, el("button", { class: "btn", type: "submit" }, F("send")));
  form.addEventListener("submit", async e => {
    e.preventDefault(); const end = () => F("google") ? toGoogle(qs.filter(q => tx(q, "review") === "yes").map(all).filter(Boolean).join("\n\n"), +all("feedback.1")) : done(tx("booking", "thanks_title"), F("thanks"), "", F("title")), data = new FormData(form), all = k => data.getAll(k).map(x => x.trim()).filter(Boolean).join(", ");
    if (!qs.some(all)) { err.textContent = F("empty"); return; }
    if (id === "preview" || window.PREVIEW) return end();
    const btn = form.querySelector(".btn"); btn.disabled = true; btn.textContent = tx("booking", "sending"); err.textContent = "";
    try {
      if (tx("booking", "script")) await post({ kind: "feedback", id, answers: Object.fromEntries(qs.map(q => [q, all(q)])) });
      else {
        const trip = (T["tour." + tour] || {})["title.en"] || "", rows = [["Tour", trip], ["Arrival", day], ...qs.map(q => [pen(q, "title"), tx(q, "type") === "stars" && all(q) ? all(q) + " of 5" : all(q)])].filter(x => x[1]);
        await sendMail((pilot ? "Feedback PILOT: " : "Feedback: ") + [trip, day].filter(Boolean).join(", "), rows, tx("booking", "email"));
      }
      end();
    } catch (x) { err.textContent = tx("feedback", "error"); btn.disabled = false; btn.textContent = F("send"); }
  });
  d.replaceChildren(el("div", { class: "hd" }, el("h2", {}, F("title")), closer(d)), el("div", { class: "bd" }, form));
  if (!d.open) d.showModal(); d.scrollTop = 0;
}

// Google takes reviews only from the guest's own account and lets nobody fill in text or stars.
// So we copy the words, show the guest his own stars again, and open the right page.
function toGoogle(words, stars) {
  const F = k => tx("feedback", k), box = el("textarea", { id: "f-words", rows: 3 }), ok = el("p", { class: "copied", role: "status" }); box.value = words;
  // the old way first: it copies at once, before the phone jumps to Google (the new way can come too late on an iPhone)
  const copy = () => {
    if (!box.value.trim()) return;
    box.focus(); box.select(); box.setSelectionRange(0, box.value.length);
    let done = false; try { done = document.execCommand("copy"); } catch (e) { /* the new way below */ }
    if (!done && navigator.clipboard) navigator.clipboard.writeText(box.value).catch(() => {});
    box.blur(); ok.textContent = F("google_copied");
  };
  // Android: the Maps app first. iPhone and computer: the web page first
  const droid = !!F("google_app") && /android/i.test(navigator.userAgent);
  const go = (cls, app) => el("a", { class: cls, href: F(app ? "google_app" : "google"), target: "_blank", rel: "noopener", onclick: copy }, F((app ? "google_app_" : "google_") + (words ? "button" : "open")));
  const steps = F(words ? "google_steps" : "google_steps_empty").split("|").map(x => el("li", {}, x.trim()));
  done(F("google_title"), F("google_text"), el("div", { class: "goog" }, words && el("label", { for: "f-words" }, F("google_words")), words && box,
    el("ol", {}, steps), stars && el("p", { class: "mine" }, F("google_stars") + " ", el("b", {}, "★".repeat(stars) + "☆".repeat(5 - stars))),
    go("btn", droid), ok,
    F("google_app") && [el("p", { class: "sm" }, F(droid ? "google_web_text" : "google_app_text")), go("app", !droid)]), F("title"));
}

/* ---------- start ---------- */
(async () => {
  const q = new URLSearchParams(location.search);
  let saved = ""; try { saved = localStorage.getItem("lang") || ""; } catch (e) { /* private window */ }
  const want = q.get("lang") || saved || (navigator.language || "en").slice(0, 2);
  lang = want === "es" ? "es" : "en";
  try { T = await load(); } catch (e) { $("main").append(el("p", { style: "color:#fff;padding:40px 20px;text-align:center" }, "The file texts.txt could not be loaded. Open the page from a web server or GitHub Pages.")); return; }
  build();
  loadPhotos();
  $("book").addEventListener("click", openBooking);
  for (const id of ["menu", "booking"]) $(id).addEventListener("click", e => { if (e.target === $(id)) $(id).close(); });
  new ResizeObserver(() => document.documentElement.style.setProperty("--bar", $("bar").offsetHeight + "px")).observe($("bar"));
  const jump = () => TOURS[location.hash.slice(1)] && go(location.hash.slice(1));
  addEventListener("hashchange", jump); jump();
  if (q.get("feedback")) { const day = q.get("day") || ""; openFeedback(q.get("feedback"), TOURS[q.get("tour")] ? q.get("tour") : "", /^\d{4}-\d\d-\d\d$/.test(day) ? day : ""); }
})();
