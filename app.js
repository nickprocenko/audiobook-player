(function () {
"use strict";
/* ================= Settings ================= */
const CLIENT_ID = "901612740006-v0v8p6717qvtiip7shukt1q0ndf2hs9u.apps.googleusercontent.com";
// All media folders live in one shared parent, "Media Library". Each type's folder is found there by name;
// the IDs below are used when it isn't (Audiobooks may still sit outside it).
const LIB_ROOT = "1sQQp9soYuAwgY_e9ZV51FanWo6f63kuy";
const LIB_NAMES = { audio: ["audiobooks", "audio books"], music: ["music"], sheet: ["sheet music", "scores"], movies: ["movies", "films"],
  shows: ["shows", "tv", "tv shows"], comics: ["comics"], ebooks: ["ebooks", "e-books", "books"] };
// Media types, one Drive folder each. Audiobooks and sheet music work now; the others list what's in their folder.
const SOURCES = [
  { type: "audio", label: "Audiobooks", root: "1Pi-5xCheXUYGYPjPNuwtAZCc4_AWLlsC" },
  { type: "music", label: "Music", root: "1c38lUhKO9zzs2th0K1t54VRcLXmHXgsp" },
  { type: "sheet", label: "Sheet music", root: "1vIJFwnsxFJnDtyIpCbasLkXYhDohCp4b" },
  { type: "movies", label: "Movies", root: "1YNAc9VXove4OwZPAuvBNHIWb735XxroR" },
  { type: "shows", label: "Shows", root: "1eUbASEg-Vgmq1orB3CNfDZnJWo4rk2jC" },
  { type: "comics", label: "Comics", root: "1crRj7HiTCNeGEv2EpDj7OX0XdevLeiug" },
  { type: "ebooks", label: "Ebooks", root: "1DTQI3PzfgNyJ_RP585BemwwyEEvZ7OSh" }
];
const ROOT = SOURCES[0].root;
const BOOKS_KEY = ""; // optional Google Books API key, for when the free lookup quota runs out
const RESCAN_H = 6;
const SCAN_V = 3; // bump when a scan learns something new about books (2: series, date added; 3: folder names beat tags)

const SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const API = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const G = { "Space Opera": "#5b5bd6", "Hard SF": "#1f8fbf", "Military SF": "#6b7a3a", "Cyberpunk": "#d1347a", "Dystopian": "#c0392b",
  "Post-Apocalyptic": "#8a5a2b", "First Contact": "#159a8c", "Classic SF": "#b8860b", "Literary SF": "#7a4fa0", "Pulp Adventure": "#e0672b",
  "Comic SF": "#2f9e44", "Science Fiction": "#2b7bb9", "Fantasy": "#3d6fd9", "Thriller": "#555e70", "Mystery": "#6d4c41", "Horror": "#8e2430",
  "Romance": "#c2577a", "Historical": "#9a7b2f", "Biography": "#4f7f6a", "History": "#7c6a4f", "Humour": "#2f9e44", "Young Adult": "#e08a2b",
  "Non-fiction": "#5f6b7a", "Fiction": "#6a5acd" };
// Genres and years from the hand-made Audiobook Library list, used before the online lookup.
const SEED = [["The Hitchhiker's Guide to the Galaxy","Comic SF",1979],["Ender's Game","Military SF",1985],["Dune","Space Opera",1965],["Foundation","Space Opera",1951],["1984","Dystopian",1949],["Stranger in a Strange Land","Literary SF",1961],["Fahrenheit 451","Dystopian",1953],["2001: A Space Odyssey","Hard SF",1968],["Starship Troopers","Military SF",1959],["I, Robot","Classic SF",1950],["Neuromancer","Cyberpunk",1984],["Do Androids Dream of Electric Sheep?","Cyberpunk",1968],["Ringworld","Hard SF",1970],["Rendezvous with Rama","Hard SF",1973],["Hyperion","Space Opera",1989],["Brave New World","Dystopian",1932],["The Time Machine","Classic SF",1895],["Childhood's End","First Contact",1953],["The Moon Is a Harsh Mistress","Hard SF",1966],["The War of the Worlds","First Contact",1898],["The Forever War","Military SF",1974],["The Martian Chronicles","Classic SF",1950],["Slaughterhouse-Five","Literary SF",1969],["Snow Crash","Cyberpunk",1992],["The Mote in God's Eye","First Contact",1974],["Ilium","Space Opera",2003],["The Invisible Man","Classic SF",1897],["Have Space Suit—Will Travel","Pulp Adventure",1958],["The Puppet Masters","First Contact",1951],["Out of the Silent Planet","Classic SF",1938],["A Princess of Mars","Pulp Adventure",1912],["The Lathe of Heaven","Literary SF",1971],["Use of Weapons","Space Opera",1990],["The Chrysalids","Post-Apocalyptic",1955],["Way Station","First Contact",1963],["Flatland","Classic SF",1884],["Altered Carbon","Cyberpunk",2002],["Old Man's War","Military SF",2005],["The Road","Post-Apocalyptic",2006],["The Postman","Post-Apocalyptic",1985],["VALIS","Literary SF",1981],["The Lost World","Pulp Adventure",1912],["The Many-Colored Land","Space Opera",1981],["Gray Lensman","Space Opera",1951],["The Uplift War","Space Opera",1987],["The Fellowship of the Ring","Fantasy",1954],["A Game of Thrones","Fantasy",1996]];

/* ================= Helpers ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const fmt = s => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
const norm = s => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set(["the", "a", "an", "of", "and", "unabridged", "audiobook", "edition", "book"]);
const toks = s => norm(s).split(" ").filter(w => w && !STOP.has(w));
function sim(a, b) {
  const A = new Set(toks(a)), B = new Set(toks(b));
  if (!A.size || !B.size) return 0;
  let n = 0; A.forEach(w => { if (B.has(w)) n++; });
  if (n === A.size || n === B.size) return Math.max(0.9, n / Math.max(A.size, B.size));
  return n / (A.size + B.size - n);
}
const lastName = a => { const t = norm(String(a || "").split(/ & | and |,/)[0]).split(" "); return t[t.length - 1] || ""; };
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const gcol = g => G[g] || `hsl(${hue(g || "x")} 45% 45%)`;
const isAudio = f => /^audio\//.test(f.mimeType) || /\.(mp3|m4a|m4b|aac|ogg|opus|wav|flac)$/i.test(f.name);
const isImage = f => /^image\/(jpeg|png|webp|gif)/.test(f.mimeType) || /\.(jpe?g|png|webp)$/i.test(f.name);
const stem = n => n.replace(/\.[^.]+$/, "");
const mimeOf = f => {
  const e = (f.name.match(/\.([^.]+)$/) || [])[1] || "";
  return { mp3: "audio/mpeg", m4b: "audio/mp4", m4a: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", flac: "audio/flac" }[e.toLowerCase()]
    || (/^audio\//.test(f.mimeType) ? f.mimeType : "audio/mpeg");
};
const seed = new Map(SEED.map(([t, g, y]) => [norm(t), { genre: g, year: y }]));

/* ================= Sign-in =================
   Google's browser sign-in lasts an hour and is kept between visits. Renewing it flashes Google's window,
   so it's only renewed when something needs Drive and the hour is nearly up: starting a book that isn't
   all on the phone, Refresh, opening sheet music. Downloaded books, browsing and settings never ask. */
let tok = ls.get("abp.tok", null), tc = null, pend = null, lastRenew = 0;
const user = () => ls.get("abp.user", null);
const live = (m = 60000) => !!(tok && tok.exp - Date.now() > m);
async function shareTok() { try { const c = await caches.open("abp-auth"); await c.put("tok", new Response(live(0) ? tok.t : "")); } catch (e) {} }
function initGis() {
  if (tc) return true;
  if (!(window.google && google.accounts && google.accounts.oauth2)) return false;
  tc = google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, include_granted_scopes: true,
    callback: r => { const p = pend; pend = null; if (!p) return; if (r.error) return p.rej(new Error(r.error_description || r.error));
      tok = { t: r.access_token, exp: Date.now() + (+r.expires_in || 3600) * 1000, sc: r.scope || SCOPE }; ls.set("abp.tok", tok); shareTok().then(p.res); },
    error_callback: e => { const p = pend; pend = null; if (p) p.rej(new Error(e.type === "popup_closed" ? "The sign-in window was closed." : (e.message || "Sign-in failed."))); } });
  return true;
}
// Must run straight from a tap: browsers only allow Google's window then.
function signIn(prompt, extra) {
  if (!initGis()) return Promise.reject(new Error("Google sign-in hasn't loaded yet. Try again in a moment."));
  return new Promise((res, rej) => { pend = { res, rej }; const u = user(), o = { prompt, login_hint: u && u.email || undefined };
    if (extra) { o.scope = SCOPE + " " + extra; o.include_granted_scopes = true; }
    tc.requestAccessToken(o); });
}
// Run go() with a sign-in good for at least `min` more milliseconds, renewing first (from the tap itself,
// which Google's window needs) only when it's short. Without a tap, or if renewing fails, go() runs anyway.
function withDrive(min, go) {
  const tap = navigator.userActivation ? navigator.userActivation.isActive : true;
  if (!tok || live(min) || !tap || Date.now() - lastRenew < 30000) return go();
  lastRenew = Date.now();
  signIn("").then(() => { $("renewBox").innerHTML = ""; schedSync(500); go(); }, () => go());
}

let swOk = false;
const swReady = ("serviceWorker" in navigator)
  ? navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready)
    .then(() => navigator.serviceWorker.controller ? 1 : new Promise(r => { navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }); setTimeout(r, 3000); }))
    .then(() => { swOk = !!navigator.serviceWorker.controller; }).catch(() => {})
  : Promise.resolve();

/* ---- Update banner ----
   The service worker fingerprints the code this page loaded; when the app comes back to the front (and every
   30 minutes) the live site's fingerprint is compared with it. A new version shows a banner; nothing reloads
   until it's tapped, so playback is never cut off. Downloads, places and settings are kept on the phone. */
let loadedStamp = null, lastCheck = 0;
function swAsk(type) {
  const c = "serviceWorker" in navigator && navigator.serviceWorker.controller; if (!c) return Promise.resolve(null);
  return new Promise(res => {
    const ch = new MessageChannel(), t = setTimeout(() => res(null), 15000);
    ch.port1.onmessage = e => { clearTimeout(t); res(e.data); };
    c.postMessage({ type, page: location.href }, [ch.port2]);
  });
}
async function checkUpdate(force) {
  if (!navigator.onLine || (!force && Date.now() - lastCheck < 60e3)) return;
  lastCheck = Date.now();
  try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) reg.update().catch(() => {}); } catch (e) {}
  if (!loadedStamp) return;
  const now = await swAsk("check");
  if (now && now !== loadedStamp) $("upd").hidden = false;
}
swReady.then(async () => { loadedStamp = await swAsk("stamp"); setInterval(() => checkUpdate(), 30 * 60e3); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkUpdate(); });
$("upd").onclick = () => { try { savePos(true); } catch (e) {} location.reload(); };
window.__upd = { check: () => checkUpdate(true), stamp: () => loadedStamp };

/* ================= Drive ================= */
async function drive(path, params) {
  const u = new URL(API + path);
  Object.entries(params || {}).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { Authorization: "Bearer " + (tok ? tok.t : "") } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error && j.error.message) || ("HTTP " + r.status)); e.code = r.status; throw e; }
  return j;
}
async function children(id) {
  let out = [], pt = "";
  do {
    const p = { q: `'${id}' in parents and trashed=false`, fields: "nextPageToken,files(id,name,mimeType,size,modifiedTime,createdTime)", pageSize: "1000" };
    if (pt) p.pageToken = pt;
    const j = await drive("/files", p);
    out = out.concat(j.files || []); pt = j.nextPageToken || "";
  } while (pt);
  return out;
}
const rangeOf = id => async (a, b) => {
  const r = await fetch(`${API}/files/${encodeURIComponent(id)}?alt=media`, { headers: { Authorization: "Bearer " + tok.t, Range: `bytes=${a}-${b}` } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.arrayBuffer();
};

/* ================= Scan and auto-sort =================
   Every audio file under the Audiobooks folder is matched to a book from its tags, its file name and
   the folders around it; separate books dropped loose in one folder each become their own book. */
const tagCache = ls.get("abp.tags", {});
let metaFails = 0;
async function metaFor(f) {
  const c = tagCache[f.id];
  if (c && c.m === f.modifiedTime && !(c.err && c.err < 3)) return c;
  let m;
  try { m = await MediaMeta.readMeta(f, rangeOf(f.id)); }
  catch (e) {
    // A failed read (connection dropped, app closed) is tried again on the next scan, up to three times.
    metaFails++;
    const out = { m: f.modifiedTime, tags: {}, ch: [], err: (c && c.m === f.modifiedTime ? c.err || 0 : 0) + 1 };
    tagCache[f.id] = out;
    return out;
  }
  const out = { m: f.modifiedTime, tags: m.tags, ch: (m.chapters || []).slice(0, 400).map(c => [Math.round(c.t * 10) / 10, c.title || ""]) };
  tagCache[f.id] = out;
  return out;
}

const NUM = /(?:\b(?:cd|disc|disk|part|pt|track|chapter|chap|ch|d|book|vol)\s*[-_.]?\s*)?\d+/gi;
function nameKey(name) {
  const base = stem(name), ms = [...base.matchAll(NUM)];
  if (!ms.length) return { key: norm(base), lead: false, text: base };
  const last = ms[ms.length - 1], before = base.slice(0, last.index);
  if (!/[a-z]/i.test(before)) {
    const rest = base.slice(last.index + last[0].length);
    if (/^(cd|disc|disk|part|pt|track|chapter|chap|ch)/i.test(last[0].trim()) || !/[a-z]/i.test(rest)) return { key: "", lead: false, text: "" };
    return { key: norm(rest), lead: true, text: rest };
  }
  return { key: norm(before), lead: false, text: before };
}
const DISC = /^(cd|disc|disk|part|pt)\s*[-_.]?\s*\d+$/i;
// "N - Title - Author - Year"; a dash inside a title ("Slaughterhouse-Five") has no space next to it.
const FOLDER_PAT = /^\s*\d+\s*-\s*(.+?)(?:\s+-\s*|\s*-\s+)(.+?)(?:\s+-\s*|\s*-\s+)(\d{4})\s*$/;
function fromText(text, hints) {
  const segs = String(text).split(/\s+-\s+|\s*_\s*|\s+–\s+/).map(s => s.replace(/[(\[].*?[)\]]/g, "").replace(/[-–\s]+$/, "").trim())
    .filter(s => s && !/^(book|vol|volume|part|disc|cd|d|pt)?\s*\d+$/i.test(s) && !/^[A-Z0-9]{2,8}$/.test(s));
  let author = "";
  const rest = segs.filter(s => { if (!author && hints.some(h => h && (sim(s, h) >= 0.5 || lastName(s) === lastName(h)) && toks(s).length <= 4)) { author = s; return false; } return true; });
  rest.sort((a, b) => b.length - a.length);
  return { title: rest[0] || "", author };
}

// "042 - Dune", "3- Foundation", "07. Neuromancer": a list number in front of a title is not part of it.
const listless = t => String(t || "").replace(/^\s*(?:\d{1,3}\s*[-–.)_]+|0\d{1,2}\s)\s*(?=[A-Za-z"'(])/, "").trim() || String(t || "");
// Series: "Title (Series, Book 1)", "Series Book 1 - Title", tags like "Series #1".
const SER_IN = /\s*[(\[]([^()\[\]]*?[a-z][^()\[\]]*?),?\s+(?:book|bk\.?|vol\.?|volume|part|#)\s*(\d+(?:\.\d+)?)[)\]]\s*$/i;
const SER_LEAD = /^(.*?[a-z].*?),?\s+(?:book|bk\.?|vol\.?|volume|#)\s*(\d+(?:\.\d+)?)\s*[-:–]\s*(.+)$/i;
const SER_TAG = /^(.*?[a-z].*?),?\s*(?:book|bk\.?|vol\.?|volume|#)?\s*(\d+(?:\.\d+)?)$/i;
const serName = s => s.replace(/^[\s\-–:,(\[]+|[\s\-–:,]+$/g, "");
function seriesInTitle(title) {
  let m = SER_IN.exec(title);
  if (m) return { title: title.slice(0, m.index).trim(), series: serName(m[1]), num: +m[2] };
  m = SER_LEAD.exec(title);
  if (m) return { title: m[3].trim(), series: serName(m[1]), num: +m[2] };
  return null;
}
function seriesOfTags(t) {
  if (t.series) {
    const m = SER_TAG.exec(t.series.trim()), n = parseFloat(String(t.seriesPart || "").replace(/^\D+/, ""));
    return m && !t.seriesPart ? { series: m[1].trim(), num: +m[2] } : { series: t.series.trim(), num: isFinite(n) ? n : 0 };
  }
  // Grouping is used for many things; only trust it when it carries a book number.
  const m = t.grouping && SER_TAG.exec(t.grouping.trim());
  return m && /\b(book|bk|vol|volume)\b|#/i.test(t.grouping) ? { series: serName(m[1]), num: +m[2] } : null;
}
const LEAD_NUM = /^\s*(?:book|bk\.?|vol\.?|volume|#)?\s*(\d+(?:\.\d+)?)(?!\d*\s*(?:st|nd|rd|th)\b)/i;

async function scan(progress, partial) {
  // 1. Walk the folder tree.
  const folders = new Map([[ROOT, { name: "", path: [], parent: null }]]);
  const files = [];
  let queue = [ROOT], seen = 0;
  while (queue.length) {
    const batch = queue.splice(0, 6);
    await Promise.all(batch.map(async id => {
      const kids = await children(id);
      seen++; progress(`Checking Drive: ${seen} folders, ${files.length} files`);
      const me = folders.get(id);
      for (const k of kids) {
        if (k.mimeType === FOLDER) { folders.set(k.id, { name: k.name, path: me.path.concat(k.name), parent: id }); queue.push(k.id); }
        else files.push(Object.assign(k, { parent: id }));
      }
    }));
  }
  // Disc folders (CD 1, Part 2…) belong to the folder above them.
  const bookFolder = id => { let f = folders.get(id); while (f && DISC.test(f.name) && f.parent) { id = f.parent; f = folders.get(id); } return id; };
  const audio = files.filter(isAudio), images = files.filter(isImage);
  audio.forEach(f => { f.bf = bookFolder(f.parent); });
  images.forEach(f => { f.bf = bookFolder(f.parent); });

  // 2. Within each folder, group files that look like one book.
  const byFolder = new Map();
  audio.forEach(f => { if (!byFolder.has(f.bf)) byFolder.set(f.bf, []); byFolder.get(f.bf).push(f); });
  const clusters = [];
  for (const [fid, list] of byFolder) {
    list.sort((a, b) => coll.compare((folders.get(a.parent).name || "") + "/" + a.name, (folders.get(b.parent).name || "") + "/" + b.name));
    const keys = list.map(f => nameKey(f.name));
    const sizes = list.map(f => +f.size || 0).sort((a, b) => a - b);
    const allLead = keys.every(k => k.lead), medium = sizes[Math.floor(sizes.length / 2)] < 150e6;
    const m = new Map();
    list.forEach((f, i) => { const k = allLead && medium ? "" : keys[i].key; if (!m.has(k)) m.set(k, { folder: fid, files: [], text: keys[i].text }); m.get(k).files.push(f); });
    clusters.push(...m.values());
  }
  // 3. Read tags (and chapter marks) from the first and last file of each group, six groups at a time;
  //    split or merge by album tag. Files read before are taken from the saved results.
  metaFails = 0;
  const total = clusters.length, final = [], pending = new Set(clusters);
  let done = 0, lastShow = 0;
  const peek = f => { const c = tagCache[f.id]; return c && c.m === f.modifiedTime ? c.tags : null; };
  const show = force => {
    if (!force && Date.now() - lastShow < 1500) return;
    lastShow = Date.now();
    ls.set("abp.tags", tagCache);
    if (partial) partial(assemble(final.concat([...pending].map(c => Object.assign({}, c, { tags: peek(c.files[0]) || undefined })))));
  };
  const one = async c => {
    const [first, last] = await Promise.all([metaFor(c.files[0]), c.files.length > 1 ? metaFor(c.files[c.files.length - 1]) : null]);
    c.tags = first.tags;
    if (last && first.tags.album && last.tags.album && norm(first.tags.album) !== norm(last.tags.album)) {
      const parts = new Map();
      const ts = await Promise.all(c.files.slice(0, 80).map(f => metaFor(f)));
      c.files.slice(0, 80).forEach((f, k) => {
        const t = ts[k].tags, key = norm(t.album) || "?";
        if (!parts.has(key)) parts.set(key, { folder: c.folder, files: [], text: c.text, tags: t });
        parts.get(key).files.push(f);
      });
      final.push(...parts.values());
    } else final.push(c);
    pending.delete(c);
    ls.set("abp.tags", tagCache); // saved per book, so closing the app loses nothing already read
    done++; progress(`Reading tags: ${done} of ${total} books`); show();
  };
  // Groups whose tags are already saved go first, so the shelf fills straight away.
  const todoQ = clusters.slice().sort((a, b) => (peek(a.files[0]) ? 0 : 1) - (peek(b.files[0]) ? 0 : 1));
  show(true); // books from file names straight away; tags refine them as they arrive
  await Promise.all(Array.from({ length: 6 }, async () => { while (todoQ.length) await one(todoQ.shift()); }));
  ls.set("abp.tags", tagCache);
  // A scan with failed reads counts as unfinished, so the next open tries those files again.
  return Object.assign(assemble(final), { at: metaFails ? 0 : Date.now(), fids: [...folders.keys()] });

  function assemble(groups) {
  // Same album tag in the same folder: one book.
  const merged = [];
  for (const c0 of groups) {
    const c = Object.assign({}, c0, { files: c0.files.slice() });
    const twin = c.tags && c.tags.album && merged.find(x => x.folder === c.folder && x.tags && norm(x.tags.album) === norm(c.tags.album));
    if (twin) twin.files.push(...c.files); else merged.push(c);
  }
  // 4. Title and author for each group.
  const books = new Map();
  for (const c of merged) {
    const fo = folders.get(c.folder) || { name: "", path: [] };
    const alone = merged.filter(x => x.folder === c.folder).length === 1;
    const t = c.tags || {};
    const pat = alone && FOLDER_PAT.exec(fo.name);
    const top = fo.path[0] || "";
    const hints = [t.albumArtist, t.artist, t.composer, pat && pat[2], top].filter(Boolean);
    const text = c.text || stem(c.files[0].name);
    // A book folder named after the book ("03 The Hero of Ages") is not a hint for the author.
    const named = fromText(text, hints.concat(alone && sim(fo.name, text) >= 0.5 ? [] : [fo.name]));
    // Folders named "N - Title - Author - Year" (or tags copying that) were sorted by hand: they beat the tags.
    const albumPat = FOLDER_PAT.exec(t.album || ""), curated = pat || albumPat;
    let title = (curated && curated[1]) || t.album || (c.files.length === 1 && t.title) || named.title || (alone && c.folder !== ROOT ? fo.name : "") || stem(c.files[0].name);
    title = listless(title);
    title = String(title).replace(/\s*\((unabridged|abridged)\)\s*$/i, "").trim();
    let ser = seriesOfTags(t);
    const inT = seriesInTitle(title);
    if (inT) { title = inT.title || title; if (!ser) ser = inT; }
    // An author folder at the top beats the artist tag (often the narrator or the uploader),
    // unless the tag is the same person written out in full ("J martin" vs "George R. R. Martin").
    const tagA = t.albumArtist || t.artist || "", topA = top && top !== fo.name ? top : "";
    const author = (curated && curated[2]) || (topA ? (tagA && lastName(tagA) === lastName(topA) && toks(tagA).length >= toks(topA).length ? tagA : topA) : "")
      || tagA || named.author || (alone && c.folder !== ROOT && fo.path.length === 1 ? fo.name : "") || "";
    const year = (curated && curated[3]) || (String(t.year || "").match(/\d{4}/) || [])[0] || "";
    if (!ser && alone) ser = seriesInTitle(fo.name);
    // Author/Series/01 Book: a numbered book folder next to other book folders, under a folder that isn't the author.
    const up = alone && fo.parent && fo.parent !== ROOT && folders.get(fo.parent), ln = LEAD_NUM.exec(fo.name);
    if (!ser && !pat && up && ln && !DISC.test(fo.name) && !(author && (sim(up.name, author) >= 0.5 || lastName(up.name) === lastName(author)))
      && merged.filter(x => x.folder !== c.folder && (folders.get(x.folder) || {}).parent === fo.parent).length >= 1) {
      ser = { series: up.name, num: +ln[1] };
      if (title === fo.name) title = fo.name.slice(ln[0].length).replace(/^\s*[-.):_–]?\s*/, "") || title;
    }
    const key = norm(title) + "|" + lastName(author);
    const imgs = images.filter(im => im.bf === c.folder);
    const cover = pickCover(imgs, title, c.files, alone);
    if (books.has(key)) { const b = books.get(key); b.files.push(...c.files.map(slim)); if (!b.cover && cover) b.cover = cover; continue; }
    books.set(key, { id: "b" + hash(key), key, title, author, hints: [...new Set(hints.concat(fo.name ? [fo.name] : []))].slice(0, 6), year, tagGenre: t.genre || "",
      folder: c.folder, files: c.files.map(slim), cover, series: ser ? ser.series : "", num: ser ? ser.num || 0 : 0 });
  }
  const list = [...books.values()];
  list.forEach(b => b.files.sort((x, y) => coll.compare(x.p + "/" + x.n, y.p + "/" + y.n)));
  return { at: 0, v: SCAN_V, books: list };
  }
  function slim(f) { const m = tagCache[f.id] || {}; return { id: f.id, n: f.name, s: +f.size || 0, c: Date.parse(f.createdTime || f.modifiedTime) || 0, mt: mimeOf(f), p: (folders.get(f.parent) || {}).name || "", ch: m.ch || [], mp4: MediaMeta.isMp4(f) }; }
}
function pickCover(imgs, title, files, alone) {
  if (!imgs.length) return null;
  const pref = im => /cover|folder|front|embedded/i.test(im.name) ? 1 : 0;
  let best = null;
  if (!alone) {
    const st = files.map(f => stem(f.name));
    best = imgs.find(im => st.some(s => norm(s) === norm(stem(im.name)))) || imgs.find(im => sim(stem(im.name), title) >= 0.6);
  } else best = imgs.slice().sort((a, b) => pref(b) - pref(a) || (+b.size || 0) - (+a.size || 0))[0];
  return best ? { id: best.id, mt: best.mimeType || "image/jpeg" } : null;
}

/* ================= Online lookup: canonical author and title, genre, cover ================= */
const LV = 2;
let look = ls.get("abp.look", {});
const GENRES = [[/dystop/, "Dystopian"], [/post.?apocalyp/, "Post-Apocalyptic"], [/cyberpunk/, "Cyberpunk"], [/space opera/, "Space Opera"],
  [/fantasy|magic|wizard|dragons/, "Fantasy"], [/science fiction|sci.?fi/, "Science Fiction"], [/horror/, "Horror"], [/thriller|suspense/, "Thriller"],
  [/mystery|detective|crime/, "Mystery"], [/romance|love stor/, "Romance"], [/historical fiction/, "Historical"], [/biograph|memoir|autobiograph/, "Biography"],
  [/humou?r|comic/, "Humour"], [/young adult|juvenile/, "Young Adult"], [/^history|world war/, "History"], [/non.?fiction|self.help|business/, "Non-fiction"]];
function genreOf(subjects) {
  const s = (subjects || []).slice(0, 40).map(x => String(x).toLowerCase());
  for (const [re, g] of GENRES) if (s.some(x => re.test(x))) return g;
  return s.some(x => /fiction/.test(x)) ? "Fiction" : "";
}
const okAuthor = (names, hints) => !hints.length || (names || []).some(n => hints.some(h => lastName(h) && (lastName(n) === lastName(h) || sim(n, h) >= 0.5)));
async function lookup(b) {
  const prev = look[b.key];
  if (prev && prev.v === LV && (!prev.none || Date.now() - prev.at < 7 * 864e5)) return prev;
  const hints = b.hints.filter(h => toks(h).length && toks(h).length <= 5);
  let res = null;
  try {
    const q = async (withAuthor) => {
      const u = new URL("https://openlibrary.org/search.json");
      u.searchParams.set("title", b.title);
      if (withAuthor && b.author) u.searchParams.set("author", lastName(b.author));
      u.searchParams.set("limit", "6");
      u.searchParams.set("fields", "title,author_name,subject,cover_i,first_publish_year,edition_count");
      const r = await fetch(u); if (!r.ok) return null;
      const docs = ((await r.json()).docs || []).map(d => ({ d, s: sim(d.title, b.title) + (okAuthor(d.author_name, hints) ? 0.3 : 0) + Math.log10(1 + (d.edition_count || 0)) / 20 }))
        .filter(x => sim(x.d.title, b.title) >= 0.5 && (okAuthor(x.d.author_name, hints) || (!withAuthor && !hints.length)))
        .sort((x, y) => y.s - x.s);
      return docs[0] ? docs[0].d : null;
    };
    const d = (b.author && await q(true)) || await q(false);
    if (d) res = { v: LV, title: d.title, author: (d.author_name || [])[0] || "", year: d.first_publish_year || "", genre: genreOf(d.subject),
      cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg?default=false` : "" };
  } catch (e) {}
  if (!res || !res.cover || !res.genre) {
    try {
      const u = new URL("https://www.googleapis.com/books/v1/volumes");
      u.searchParams.set("q", `intitle:${(res && res.title) || b.title}` + (b.author ? ` inauthor:${lastName((res && res.author) || b.author)}` : ""));
      u.searchParams.set("maxResults", "5"); u.searchParams.set("printType", "books");
      u.searchParams.set("fields", "items(volumeInfo(title,authors,categories,imageLinks/thumbnail,publishedDate))");
      if (BOOKS_KEY) u.searchParams.set("key", BOOKS_KEY);
      const r = await fetch(u);
      if (r.ok) {
        const v = ((await r.json()).items || []).map(i => i.volumeInfo).find(v => sim(v.title, b.title) >= 0.5 && okAuthor(v.authors, hints));
        if (v) {
          res = res || { v: LV, title: v.title, author: (v.authors || [])[0] || "", year: (v.publishedDate || "").slice(0, 4), genre: "", cover: "" };
          if (!res.cover && v.imageLinks && v.imageLinks.thumbnail) res.cover = v.imageLinks.thumbnail.replace(/^http:/, "https:");
          if (!res.genre) res.genre = genreOf(v.categories);
        }
      }
    } catch (e) {}
  }
  look[b.key] = res || { v: LV, none: true, at: Date.now() };
  ls.set("abp.look", look);
  return look[b.key];
}
let lookRunning = false;
async function lookupAll() {
  if (lookRunning || !scanData) return;
  lookRunning = true;
  const todo = scanData.books.filter(b => { const p = look[b.key]; return !p || p.v !== LV || (p.none && Date.now() - p.at > 7 * 864e5); });
  let n = 0;
  for (let i = 0; i < todo.length; i += 5) {
    await Promise.all(todo.slice(i, i + 5).map(lookup));
    n += 5; setStatus(`Looking up books online: ${Math.min(n, todo.length)} of ${todo.length}`);
    rebuild(); if (n % 9 === 0 || n >= todo.length) softRender();
  }
  lookRunning = false; setStatus(""); rebuild(); softRender();
}

/* ================= Library: scan + lookup + this phone's corrections ================= */
let scanData = ls.get("abp.scan", null);
let ed = ls.get("abp.edit", { b: {}, mv: {} });
let books = [], byId = new Map();
const pos = () => ls.get("abp.pos", {});
function unitsOf(b) {
  if (b.files.length > 1) return b.files.map((f, i) => ({ f: i, s: 0, e: null, label: `Chapter ${i + 1}` }));
  const ch = (b.files[0] && b.files[0].ch || []).filter((c, i, a) => i === 0 || c[0] > a[i - 1][0] + 0.5);
  if (ch.length > 1) return ch.map((c, i) => ({ f: 0, s: i === 0 ? 0 : c[0], e: i + 1 < ch.length ? ch[i + 1][0] : null, label: `Chapter ${i + 1}` }));
  return [{ f: 0, s: 0, e: null, label: "Full book", single: true }];
}
function rebuild() {
  if (!scanData) { books = []; byId = new Map(); buildAlbums(); return; }
  // Apply moves: a file can be put in another book or made its own book.
  const ed = effective();
  const raw = scanData.books.map(b => Object.assign({}, b, { files: b.files.slice() }));
  const rid = new Map(raw.map(b => [b.id, b]));
  const solo = [];
  for (const b of raw) {
    b.files = b.files.filter(f => {
      const to = ed.mv[f.id];
      if (!to || to === b.id) return true;
      if (to === "solo") { solo.push(Object.assign({}, b, { id: "s" + hash(f.id), key: "solo|" + f.id, title: stem(f.n), author: (look[b.key] && look[b.key].author) || (ed.b[b.id] || {}).author || b.author, files: [f], cover: null, solo: true })); return false; }
      if (rid.has(to)) { rid.get(to).files.push(f); return false; }
      return true;
    });
  }
  const P = pos();
  books = raw.concat(solo).filter(b => b.files.length).map(b => {
    b.files.sort((x, y) => coll.compare(x.p + "/" + x.n, y.p + "/" + y.n));
    const L = (!b.solo && look[b.key] && !look[b.key].none) ? look[b.key] : {};
    const E = ed.b[b.id] || {};
    let title = E.title || listless(L.title || b.title), series = E.series != null ? E.series : b.series || "", num = E.num != null ? +E.num || 0 : b.num || 0;
    const inT = !E.title && seriesInTitle(title);
    if (inT && inT.title) { title = inT.title; if (!series && E.series == null) { series = inT.series; num = inT.num; } }
    const cs = b.files.map(f => f.c || 0).filter(Boolean);
    const sd = seed.get(norm(title)) || seed.get(norm(b.title)) || {};
    const tagG = /^(audio ?book|speech|spoken|other|books?|\(\d+\))$/i.test(b.tagGenre) ? "" : b.tagGenre;
    const o = { id: b.id, key: b.key, raw: b, files: b.files, title, author: E.author || L.author || b.author || "Unknown author",
      genre: E.genre || sd.genre || L.genre || tagG || "Unsorted", year: +(sd.year || L.year || b.year) || 0,
      cover: b.cover ? `img/${encodeURIComponent(b.cover.id)}?mt=${encodeURIComponent(b.cover.mt)}` : (L.cover || ""), edited: !!ed.b[b.id],
      series, num, added: cs.length ? Math.min(...cs) : 0 };
    o.units = unitsOf(o);
    o.total = o.files.reduce((a, f) => a + f.s, 0) || 1;
    // Carry over a place saved by the earlier version of the player (keyed by folder).
    if (!P[o.id] && P[b.folder] && P[b.folder].i != null && b.files.length > 1) { P[o.id] = { f: P[b.folder].i, t: P[b.folder].t || 0, at: P[b.folder].at || 0 }; ls.set("abp.pos", P); }
    return o;
  });
  byId = new Map(books.map(b => [b.id, b]));
  buildAlbums();
}
function pct(b) {
  const p = pos()[b.id]; if (!p) return 0;
  const before = b.files.slice(0, p.f).reduce((a, f) => a + f.s, 0), f = b.files[p.f];
  return Math.min(100, Math.round((before + (f ? f.s * (p.d ? p.t / p.d : 0) : 0)) / b.total * 100));
}

/* ================= Views ================= */
let view = { tab: "audio", b: null, q: "", g: "", grp: "author", srt: "az" };
Object.assign(view, ls.get("abp.view", {}), { b: null });
if (view.tab === "downloads") view.tab = "audio";
view.g = ""; // the old one-genre filter; hiding is done in the filter panel now // Downloads used to be in the media menu
// Group by sets the shelves; sort by orders books on each shelf.
const GROUPS = [["genre", "Genre"], ["year", "Release date"], ["author", "Author"], ["series", "Series"], ["status", "Status"], ["none", "None"]];
const SORTS = [["az", "Title A to Z"], ["za", "Title Z to A"], ["recent", "Recently played"], ["added", "Recently added"]];
if (!GROUPS.some(g => g[0] === view.grp)) view.grp = "author";
if (!SORTS.some(x => x[0] === view.srt)) view.srt = "az";
const saveView = () => ls.set("abp.view", { q: view.q, g: view.g, grp: view.grp, srt: view.srt, tab: view.tab, fg: view.fg });
let status = "";
function setStatus(s) { status = s; const el = $("status"); if (el) el.textContent = s; }

// One media type menu instead of a row of tabs: Audiobooks always, other types once their folder has something in it.
let libHas = ls.get("abp.libHas", {});
function tabs() {
  const list = SOURCES; // every type is always on the menu; an empty one says so when opened
  return `<div class="libsw"><label><span class="vh">Media type</span><select id="mtype">${list.map(s => `<option value="${s.type}" ${view.tab === s.type ? "selected" : ""}>${esc(s.label)}</option>`).join("")}</select></label>
    <button class="ib" id="opts" aria-label="Settings" title="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg></button>
    ${dlButton()}</div>`;
}
// Downloads live behind a button in the top right corner; a ring fills while something is downloading.
let dlProg = null; // { done, total } bytes while downloading
function dlTotals() {
  const phone = onPhone(), smart = scanData ? plan().smartUsed : 0;
  return { phone: gbText(phone / GB), smart: `${gbText(smart / GB)} of ${gbText(LIMITS[dl.limit])}` };
}
function dlButton() {
  const t = dlTotals(), f = dlProg && dlProg.total ? dlProg.done / dlProg.total : 0;
  return `<button class="dlt${dlProg ? " busy" : ""}" id="dlBtn" title="Downloads" aria-label="Downloads: ${t.phone} downloaded, smart downloads ${t.smart}${dlProg ? `, downloading ${Math.floor(f * 100)}%` : ""}">
    <span class="dlt-a"><b id="dlPhone">${t.phone}</b> downloaded</span><span class="dlt-b">Smart <span id="dlSmart">${t.smart}</span></span>
    <span class="dlt-bar" aria-hidden="true"><i id="dlFill" style="width:${Math.round(f * 100)}%"></i></span></button>`;
}
let dlBtnAt = 0, dlLastT = null;
function drawDlBtn() {
  const b = $("dlBtn"); if (!b) return;
  const f = dlProg && dlProg.total ? dlProg.done / dlProg.total : 0;
  b.classList.toggle("busy", !!dlProg); $("dlFill").style.width = Math.round(f * 100) + "%";
  // The totals take a little work to add up, so they're recounted at most twice a second while downloading.
  if (!dlLastT || !dlProg || Date.now() - dlBtnAt >= 500) { dlBtnAt = Date.now(); dlLastT = dlTotals(); }
  const t = dlLastT; $("dlPhone").textContent = t.phone; $("dlSmart").textContent = t.smart;
  b.setAttribute("aria-label", `Downloads: ${t.phone} downloaded, smart downloads ${t.smart}${dlProg ? `, downloading ${Math.floor(f * 100)}%` : ""}`);
}
const ICON = {
  refresh: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/></svg>`,
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>`,
  filter: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>`
};
const qOf = () => view.tab === "music" ? view.mq : view.tab === "sheet" ? view.sq : view.q;
// Refresh, search and filter as icons; search and filter open the bar under the header.
function tools(rfId, rfTitle, withFilter) {
  const sOn = view.panel === "search" || !!qOf(), fOn = view.panel === "filter";
  return `<span class="tools"><button class="ib ti" id="${rfId}" title="${rfTitle}" aria-label="Refresh">${ICON.refresh}</button>
    <button class="ib ti${sOn ? " on" : ""}" id="srch" title="Search" aria-label="Search" aria-expanded="${sOn}">${ICON.search}</button>
    ${withFilter ? `<button class="ib ti${fOn ? " on" : ""}${hiddenCount() ? " dot" : ""}" id="filt" title="Group, sort and hide" aria-label="Group, sort and hide${hiddenCount() ? `, ${hiddenCount()} hidden` : ""}" aria-expanded="${fOn}">${ICON.filter}</button>` : ""}</span>`;
}
function setQ(v) { if (view.tab === "audio" && v !== view.q) sugIdx = 0; if (view.tab === "music") view.mq = v; else if (view.tab === "sheet") view.sq = v; else view.q = v; saveView(); }
document.addEventListener("click", e => {
  const sb = e.target.closest("#srch"), fb = e.target.closest("#filt"); if (!sb && !fb) return;
  if (sb) {
    // Closing search also clears it.
    if (view.panel === "search" || qOf()) { view.panel = ""; setQ(""); } else view.panel = "search";
  } else { view.panel = view.panel === "filter" ? "" : "filter"; fsel.clear(); }
  render();
  // Bring the search box or the filter panel into view if it opened out of sight.
  const sl = view.panel === "filter" ? $("fslot") : $("slot"), inp = document.querySelector("#slot input[type=search]");
  if (inp && view.panel === "search") inp.focus({ preventScroll: true });
  if (sl && view.panel) { const r = sl.getBoundingClientRect(); const d = r.top < 0 ? r.top - 8 : r.bottom > innerHeight ? r.bottom - innerHeight + 8 : 0; if (d) scrollBy({ top: d, behavior: calm() ? "auto" : "smooth" }); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && e.target.matches && e.target.matches("#slot input[type=search], #bar input[type=search]")) { view.panel = ""; setQ(""); render(); }
});
function openDownloads() { view.page = "downloads"; view.b = null; render(); scrollTo(0, 0); }
document.addEventListener("click", e => {
  if (e.target.closest("#dlBtn")) return openDownloads();
  if (e.target.closest("#opts")) { view.page = "settings"; render(); scrollTo(0, 0); }
});
document.addEventListener("change", e => {
  if (e.target.id !== "mtype") return;
  view.tab = e.target.value; view.b = null; view.page = ""; view.panel = ""; saveView(); render(); scrollTo(0, 0);
});
// Find each type's folder inside Media Library and check which ones have anything in them.
let libReady = null;
function probeLibrary() { return libReady = probeLib(); }
async function probeLib() {
  try {
    const kids = (await children(LIB_ROOT)).filter(k => k.mimeType === FOLDER);
    for (const s of SOURCES) {
      if (s.type === "audio") continue; // the Audiobooks folder keeps its ID wherever it sits
      const k = kids.find(k => LIB_NAMES[s.type].includes(norm(k.name)));
      if (k) s.root = k.id;
    }
    ls.set("abp.libRoots", Object.fromEntries(SOURCES.map(s => [s.type, s.root])));
  } catch (e) {}
  const has = {};
  await Promise.all(SOURCES.filter(s => s.type !== "audio").map(async s => {
    try { has[s.type] = !!(await drive("/files", { q: `'${s.root}' in parents and trashed=false`, pageSize: "1", fields: "files(id)" })).files.length; }
    catch (e) { has[s.type] = false; }
  }));
  libHas = has; ls.set("abp.libHas", has);
  if (!view.b && !view.page && !$("dlg").open) softRender();
}
Object.entries(ls.get("abp.libRoots", {})).forEach(([t, id]) => { const s = SOURCES.find(x => x.type === t); if (s && t !== "audio" && id) s.root = id; });
function shown() {
  const q = view.q.trim().toLowerCase();
  let r = books.filter(b => !isHidden(b) && (!q || (b.title + " " + b.author + " " + b.genre + " " + (b.series || "")).toLowerCase().includes(q)));
  return r.sort(sorter());
}
const sortTitle = t => String(t || "").trim().replace(/^(the|a|an)\s+(?=\S)/i, "");
function sorter() {
  const P = pos(), az = (x, y) => coll.compare(sortTitle(x.title), sortTitle(y.title)) || coll.compare(x.author, y.author);
  return {
    az, za: (x, y) => az(y, x),
    // Books never played keep A to Z order after the played ones.
    recent: (x, y) => ((P[y.id] || {}).at || 0) - ((P[x.id] || {}).at || 0) || az(x, y),
    added: (x, y) => (y.added || 0) - (x.added || 0) || az(x, y)
  }[view.srt] || az;
}
// The filter groups: what each book is filed under in each one.
const FGROUPS = [["genre", "Genre"], ["author", "Author"], ["series", "Series"], ["status", "Status"], ["year", "Decade"]];
const decadeOf = b => b.year ? `${Math.floor(b.year / 10) * 10}s` : "Unknown date";
const keyOf = (g, b) => g === "genre" ? b.genre : g === "author" ? b.author : g === "series" ? (b.series || "Not in a series") : g === "status" ? statusOf(b) : g === "year" ? decadeOf(b) : "";
// Colours follow the Group by: each genre, author, series, status or decade keeps its own colour.
const STATUS_COL = { "In progress": "#e0703a", "Not started": "#5b6f9a", "Finished": "#3a9a6a" };
function keyCol(g, k) {
  if (g === "status") return STATUS_COL[k] || "#6b7280";
  if (k === "Not in a series" || k === "Unknown date" || k === "Unknown author") return "#6b7280";
  // A full hash, so names that differ by one letter ("Author 1", "Author 2") still get clearly different colours.
  const h = parseInt(hash(g + ":" + k), 36);
  return g === "genre" ? gcol(k) : `hsl(${h % 360} ${42 + (h >>> 9) % 16}% ${38 + (h >>> 13) % 14}%)`;
}
const colOf = b => view.grp === "none" || !FGROUPS.some(([g]) => g === view.grp) ? gcol(b.genre) : keyCol(view.grp, keyOf(view.grp, b));
let hide = ls.get("abp.hide", {}); // group → { item: 1 } hidden from the shelf and from search
const hiddenCount = () => Object.values(hide).reduce((a, o) => a + Object.keys(o || {}).length, 0);
const isHidden = b => FGROUPS.some(([g]) => hide[g] && hide[g][keyOf(g, b)]);
function statusOf(b) { const P = pos(); return fin[b.id] ? "Finished" : P[b.id] ? "In progress" : "Not started"; }
// Shelves for the chosen grouping, in shelf order, each already sorted.
function shelves(r) {
  if (view.grp === "none") return [{ name: "All books", books: r }];
  const key = {
    genre: b => b.genre, author: b => b.author, status: statusOf,
    year: b => b.year ? `${Math.floor(b.year / 10) * 10}s` : "Unknown date",
    series: b => b.series || ""
  }[view.grp];
  const m = new Map(); r.forEach(b => { const k = key(b); if (!m.has(k)) m.set(k, []); m.get(k).push(b); });
  const last = { year: "Unknown date", series: "", author: "Unknown author", genre: "Unsorted" }[view.grp];
  const ST = ["In progress", "Not started", "Finished"];
  const order = {
    genre: (a, b) => m.get(b).length - m.get(a).length || a.localeCompare(b),
    author: (a, b) => coll.compare(lastName(a), lastName(b)) || coll.compare(a, b),
    year: (a, b) => coll.compare(b, a),
    series: (a, b) => coll.compare(sortTitle(a), sortTitle(b)),
    status: (a, b) => ST.indexOf(a) - ST.indexOf(b)
  }[view.grp];
  const ks = [...m.keys()].sort((a, b) => (a === last) - (b === last) || order(a, b));
  return ks.map(k => {
    let bs = m.get(k);
    // A series shelf reads in series order; books without a number go after, in the chosen order.
    if (view.grp === "series" && k) { const s = sorter(); bs = bs.slice().sort((x, y) => (x.num || 1e9) - (y.num || 1e9) || s(x, y)); }
    return { name: view.grp === "series" && !k ? "Not in a series" : k, books: bs };
  });
}
function coverImg(b, cls) {
  return b.cover ? `<img class="${cls || "cv"}" src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:this.className}))">` : `<span class="${cls || "cv"}"></span>`;
}
// The book list under the shelf: one small text row per book (no cover art).
function card(b) {
  const p = pos()[b.id], pc = pct(b), done = !!fin[b.id];
  const right = done ? "Finished" : p ? `${pc}%` : dlPct(b) === 100 ? "On phone" : "";
  return `<button class="card rowc" id="c${esc(b.id)}" data-b="${esc(b.id)}" style="--g:${colOf(b)}"><span class="st"></span><span class="bd">
    <b>${esc(b.title)}</b><span class="meta">${esc(b.author)}${b.series ? ` · ${esc(b.series)}${b.num ? " #" + b.num : ""}` : ""}</span>
    ${p && !done ? `<span class="prog"><i style="width:${pc}%"></i></span>` : ""}</span><span class="rt${done ? " done" : ""}">${right}</span></button>`;
}
/* ================= Suggestions =================
   Up to 10 books a day from the library that haven't been started, picked by simple rules from
   what's been listened to: the next book in a series, the same author, the same genre, and the season. */
let sugNo = ls.get("abp.sugNo", {}), sugIdx = 0, sugHeld = false, sugLast = Date.now();
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const MOODS = [
  [[9], /\b(horror|ghosts?|gothic|spook\w*|haunt\w*|vampires?|witch\w*|halloween|zombies?|dracula|frankenstein|monsters?|occult|supernatural|dark fantasy)\b/i, "Feeling spooky?"],
  [[11, 0], /\b(christmas|winter|snow\w*|frost\w*|ice|cozy|holidays?|carol)\b/i, "Something for a winter night?"],
  [[5, 6, 7], /\b(adventures?|pulp|summer|islands?|beach|treasure|voyages?|expedition)\b/i, "A summer adventure?"],
  [[2, 3, 4], /\b(spring|gardens?|bloom\w*)\b/i, "Something for spring?"]];
function sugCands() {
  const P = pos(), heard = books.filter(b => P[b.id] || fin[b.id]);
  const lastAt = b => (P[b.id] && P[b.id].at) || fin[b.id] || 0;
  // Finished books count most, then the ones played most recently.
  const ref = heard.slice().sort((a, b) => (!!fin[b.id] - !!fin[a.id]) || lastAt(b) - lastAt(a));
  const month = new Date().getMonth(), mood = MOODS.find(m => m[0].includes(month));
  const out = [];
  for (const b of books) {
    if (P[b.id] || fin[b.id] || sugNo[b.id] || b.kind === "music" || isHidden(b)) continue;
    let best = null;
    const take = (s, why) => { if (!best || s > best.s) best = { s, why }; };
    if (b.series) {
      const mine = heard.filter(h => h.series && norm(h.series) === norm(b.series));
      if (mine.length) {
        const top = Math.max(...mine.map(h => h.num || 0)), next = books.filter(x => x.series && norm(x.series) === norm(b.series) && !P[x.id] && !fin[x.id] && (x.num || 0) > top).sort((x, y) => (x.num || 0) - (y.num || 0))[0];
        if (next && next.id === b.id) take(100, `Next up in ${b.series}`);
        else if (!b.num || b.num > top) take(70, `More of ${b.series}`);
      }
    }
    const sa = ref.find(h => norm(h.author) === norm(b.author) && b.author !== "Unknown author");
    if (sa) take(fin[sa.id] ? 80 : 65, `Because you ${fin[sa.id] ? "finished" : "started"} ${sa.title}`);
    if (mood && mood[1].test(b.genre + " " + b.title + " " + (b.series || ""))) take(75, mood[2]);
    const sg = ref.find(h => h.genre === b.genre && b.genre !== "Unsorted");
    if (sg) take(fin[sg.id] ? 50 : 40, `Because you ${fin[sg.id] ? "finished" : "started"} ${sg.title}`);
    if (b.added && Date.now() - b.added < 30 * DAY) take(30, "New in your library");
    take(10, heard.length ? "Something different" : "Start something new");
    out.push({ b, s: best.s, why: best.why });
  }
  return out;
}
function sugPicks() {
  if (!books.length || !scanData) return [];
  const d = today(); let S = ls.get("abp.sug", null);
  if (!S || S.d !== d) {
    // Chosen once a day: the best reasons first, mixed a little by the day so equal scores rotate,
    // and no more than two books by one author.
    const c = sugCands().sort((x, y) => (y.s + (parseInt(hash(d + x.b.id), 36) % 9)) - (x.s + (parseInt(hash(d + y.b.id), 36) % 9)));
    const per = {}, picks = [];
    for (const x of c) { const a = norm(x.b.author); if ((per[a] || 0) >= 2) continue; per[a] = (per[a] || 0) + 1; picks.push({ id: x.b.id, why: x.why }); if (picks.length >= 10) break; }
    S = { d, p: picks }; ls.set("abp.sug", S); sugIdx = 0;
  }
  const P = pos();
  return S.p.filter(x => byId.has(x.id) && !P[x.id] && !fin[x.id] && !sugNo[x.id] && !isHidden(byId.get(x.id))).map(x => ({ b: byId.get(x.id), why: x.why }));
}
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
// What stands on top of the shelf: the book being listened to now ("Continue reading"), a few other
// part-done books ("Pick up where you left off"), then today's suggestions. Ten covers at most.
let sugList = [];
const PART_MAX = 4;
function sugItems() {
  if (!books.length || !scanData) return [];
  const P = pos(), part = books.filter(b => P[b.id] && !fin[b.id] && b.kind !== "music").sort((a, b) => P[b.id].at - P[a.id].at);
  const out = [];
  if (part[0]) out.push({ b: part[0], why: "Continue reading", k: "cont" });
  part.slice(1, 1 + PART_MAX).forEach(b => out.push({ b, why: "Pick up where you left off", k: "part" }));
  if (opts.sugg) sugPicks().slice(0, 10 - out.length).forEach(x => out.push({ b: x.b, why: x.why, k: "sug" }));
  return out;
}
const slideHTML = (b, i, n) => `<div class="sug-c" data-i="${i}" data-sb="${esc(b.id)}" style="--g:${colOf(b)}" role="group" aria-roledescription="slide" aria-label="${esc(b.title)}${n ? `, ${i + 1} of ${n}` : ""}">
      ${b.cover ? coverImg(b, "sug-cv") : `<span class="sug-cv ph"><b>${esc(b.title)}</b><small>${esc(b.author)}</small></span>`}</div>`;
const normalSlides = () => sugList.map(({ b }, i) => slideHTML(b, i, sugList.length)).join("");
function sugHTML(ps) {
  sugList = ps;
  if (!ps.length) return "";
  sugIdx = ((sugIdx % ps.length) + ps.length) % ps.length;
  return `<section class="sug" id="sug" aria-roledescription="carousel" aria-label="Books for you">
    <div class="sug-in" id="sugIn" aria-live="polite"></div>
    <div class="sug-track" id="sugT">${normalSlides()}</div></section>`;
}
const gTag = b => `<span class="sug-g" style="--g:${gcol(b.genre)}">${esc(b.genre)}</span>`;
function sugInfo() {
  const el = $("sugIn"); if (!el) return;
  let it = sugList[sugIdx];
  if (follow) {
    const b = byId.get(follow.ids[follow.idx]); if (!b) return;
    const p = pos()[b.id];
    const bits = [b.series ? `${b.series}${b.num ? " #" + b.num : ""}` : "", fin[b.id] ? finText(b.id) : p ? `${pct(b)}% heard` : "Not started", b.units.length > 1 ? `${b.units.length} chapters` : ""].filter(Boolean);
    it = { b, why: "On the shelf", k: "shelf", desc: bits.join(" · ") };
  }
  if (!it) return;
  const b = it.b, p = pos()[b.id];
  el.classList.toggle("res", it.k === "res");
  if (it.k === "res") el.innerHTML = `<b>${esc(b.title)}</b><span class="meta">${esc(b.author)} · ${esc(it.why)}</span>`; else
  el.innerHTML = `<span class="sug-why">${esc(it.why)}</span><b>${esc(b.title)}</b><span class="meta">${esc(b.author)}${b.year ? " · " + b.year : ""}</span>
    <span class="sug-sub">${gTag(b)}${it.desc ? `<span>${esc(it.desc)}</span>` : p && !fin[b.id] ? `<span>${pct(b)}% heard</span>` : ""}</span>
    ${follow ? `<span class="sug-acts"><button class="sug-back" id="sugBack">See suggestions</button></span>` : ""}`;
  // Play or Resume, and ✕ on suggestions, sit on the front cover itself.
  // Left alone when nothing changed, so a tap isn't lost to a button being swapped under the finger.
  const fc = document.querySelector("#sugT .sug-c.front"), key = `${b.id}|${p && !fin[b.id] ? 1 : 0}|${it.k}`;
  if (fc && fc.querySelector(":scope > .sug-ov") && fc.querySelector(":scope > .sug-ov").dataset.k === key) return;
  document.querySelectorAll("#sugT .sug-ov").forEach(o => o.remove());
  if (fc) fc.insertAdjacentHTML("beforeend", `<span class="sug-ov" data-k="${key}"><button class="sug-play" data-sp="${esc(b.id)}" aria-label="${p && !fin[b.id] ? "Resume" : "Play"} ${esc(b.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>${p && !fin[b.id] ? "Resume" : "Play"}</button>${it.k === "sug" ? `<button class="sug-x" data-sx="${esc(b.id)}" aria-label="Not interested in ${esc(b.title)}" title="Not interested">✕</button>` : ""}</span>`);
}
const STEP = 104; // px between covers standing on the shelf
function placeAt(c, x) {
  const a = Math.abs(x);
  c.style.transform = `translateX(calc(-50% + ${x * STEP - Math.sign(x) * Math.max(0, a - 1) * 30}px)) scale(${Math.max(0.62, 1 - Math.min(a, 1) * 0.26 - Math.max(0, a - 1) * 0.1)})`;
  c.style.opacity = a > 2.6 ? 0 : String(a < 0.5 ? 1 : Math.max(0.3, 0.75 - (a - 1) * 0.3));
  c.style.zIndex = String(10 - Math.round(a * 2));
  c.style.pointerEvents = a > 2.6 ? "none" : "";
  c.classList.toggle("front", Math.round(x) === 0 && a < 0.5);
}
function sugLayout(dx) {
  const T = $("sugT"); if (!T) return;
  if (follow) return followLayout();
  const cs = [...T.children], n = cs.length;
  cs.forEach((c, i) => {
    let o = i - sugIdx; if (n > 2) { if (o > n / 2) o -= n; if (o < -n / 2) o += n; }
    placeAt(c, o + (dx || 0) / STEP);
    c.classList.toggle("front", o === 0);
  });
  if (!dx) sugInfo();
}
/* ---- Following the shelf ----
   While the shelf of spines is being moved, the covers show the book in focus on the shelf and its
   neighbours. Five seconds after the shelf stops, they fade back to the usual covers. */
let follow = null, followT = 0, quietScroll = 0;
const FOLLOW_MS = 5000;
function shelfFocus() {
  const W = document.querySelector(".shelfwrap"); if (!W) return null;
  const c = W.getBoundingClientRect(), mid = c.left + c.width / 2;
  let best = null, bd = 1e9;
  W.querySelectorAll(".sp").forEach(sp => { const r = sp.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = sp; } });
  return best;
}
function followLayout() {
  const T = $("sugT"); if (!T || !follow) return;
  const want = new Map();
  for (let o = -3; o <= 3; o++) { const i = follow.idx + o; if (i >= 0 && i < follow.ids.length && byId.has(follow.ids[i])) want.set(follow.ids[i], o); }
  [...T.children].forEach(c => { if (!c.dataset.f || !want.has(c.dataset.sb)) c.remove(); });
  const have = new Map([...T.children].map(c => [c.dataset.sb, c]));
  for (const [id, o] of want) {
    let c = have.get(id);
    if (!c) {
      const t = document.createElement("div"); t.innerHTML = slideHTML(byId.get(id), follow.ids.indexOf(id)); c = t.firstElementChild; c.dataset.f = "1";
      c.classList.add("nt"); T.appendChild(c); placeAt(c, o + Math.sign(o || 1) * 0.6); c.style.opacity = 0; void c.offsetWidth; c.classList.remove("nt");
    }
    placeAt(c, o);
  }
  document.querySelectorAll(".shelf .sp.focus").forEach(x => x.classList.remove("focus"));
  const sp = document.querySelector(`.shelf .sp[data-b="${CSS.escape(follow.ids[follow.idx])}"]`); if (sp) sp.classList.add("focus");
  sugInfo();
}
function onShelfScroll() {
  if (Date.now() < quietScroll || !$("sug")) return;
  const sp = shelfFocus(); if (!sp) return;
  const ids = [...document.querySelectorAll(".shelf .sp")].map(x => x.dataset.b), idx = ids.indexOf(sp.dataset.b);
  const S = $("sug"), entering = !follow;
  follow = { ids, idx, until: Date.now() + FOLLOW_MS };
  if (entering) { S.classList.add("following"); $("sugT").innerHTML = ""; }
  followLayout();
  clearTimeout(followT); followT = setTimeout(followEnd, FOLLOW_MS);
}
function followEnd() {
  clearTimeout(followT);
  if (!follow) return;
  const S = $("sug"), T = $("sugT");
  const back = () => {
    follow = null; document.querySelectorAll(".shelf .sp.focus").forEach(x => x.classList.remove("focus"));
    if (!S || !S.isConnected) return;
    T.innerHTML = normalSlides(); S.classList.remove("following"); sugLast = Date.now(); sugLayout();
    requestAnimationFrame(() => S.classList.remove("fade"));
  };
  if (!S || calm()) return back();
  S.classList.add("fade"); setTimeout(back, 300);
}
// Swiping the covers while following moves the shelf by one book.
function shelfStep(d) {
  if (!follow) return;
  const i = Math.max(0, Math.min(follow.ids.length - 1, follow.idx + d)), sp = document.querySelector(`.shelf .sp[data-b="${CSS.escape(follow.ids[i])}"]`);
  const W = document.querySelector(".shelfwrap"); if (!sp || !W) return;
  const r = sp.getBoundingClientRect(), c = W.getBoundingClientRect();
  W.scrollBy({ left: r.left + r.width / 2 - (c.left + c.width / 2), behavior: calm() ? "auto" : "smooth" });
}
function sugGo(i, n) { sugIdx = ((i % n) + n) % n; sugLast = Date.now(); sugLayout(); }
// Auto-advance: one steady timer, so redraws of the library don't restart the count. It only counts
// while at least half the carousel is on screen, nobody is touching it, and motion is welcome.
setInterval(() => {
  const T = $("sugT"), n = T ? T.children.length : 0, r = T && T.getBoundingClientRect();
  const seen = r && r.height && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= r.height / 2;
  if (!seen || n < 2 || sugHeld || follow || view.q.trim() || calm() || document.visibilityState !== "visible" || $("dlg").open) { sugLast = Date.now(); return; }
  if (Date.now() - sugLast >= 8000) sugGo(sugIdx + 1, n);
}, 500);
function sugWire() {
  const S = $("sug"), T = $("sugT"); if (!S) return;
  const n = T.children.length; sugLayout();
  T.classList.toggle("calm", calm());
  let x0 = null, y0 = 0, dx = 0, moved = false, lock = null, t0 = 0;
  T.addEventListener("pointerdown", e => { sugHeld = true; t0 = Date.now(); x0 = e.clientX; y0 = e.clientY; dx = 0; moved = false; lock = null; T.classList.add("drag"); });
  T.addEventListener("pointermove", e => {
    if (x0 == null) return; const ddx = e.clientX - x0, ddy = e.clientY - y0;
    if (!lock && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) lock = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
    if (lock !== "x") return; moved = true; dx = ddx; if (!follow) sugLayout(dx);
  });
  const end = () => {
    if (x0 == null) return; T.classList.remove("drag");
    if (follow) { if (moved && Math.abs(dx) > 40) shelfStep(dx < 0 ? 1 : -1); }
    else if (moved && Math.abs(dx) > Math.min(60, T.clientWidth * 0.15)) sugGo(sugIdx + (dx < 0 ? 1 : -1), n); else if (moved) sugLayout();
    x0 = null; setTimeout(() => { sugHeld = false; }, 1200);
  };
  T.addEventListener("pointerup", end); T.addEventListener("pointercancel", end); T.addEventListener("pointerleave", end);
  T.addEventListener("click", e => {
    // A swipe, or a long press held to stop it moving, is not a tap.
    if (moved || Date.now() - t0 > 700) { moved = false; e.stopPropagation(); return; }
    const c = e.target.closest(".sug-c"); if (!c) return; e.stopPropagation();
    if (c.classList.contains("front") && sugBtn(e)) return;
    if (follow) { if (!c.classList.contains("front")) return shelfStep(follow.ids.indexOf(c.dataset.sb) - follow.idx); return go(c.dataset.sb); }
    if (!c.classList.contains("front")) return sugGo(+c.dataset.i, n);
    go(c.dataset.sb);
  });
  $("sugIn").addEventListener("click", e => { if (e.target.closest("#sugBack")) { e.stopPropagation(); followEnd(); } });
  const sugBtn = e => {
    const x = e.target.closest("[data-sx]"), pl = e.target.closest("[data-sp]"); if (!x && !pl) return false; e.stopPropagation();
    if (x) {
      const id = x.dataset.sx; sugNo[id] = Date.now(); ls.set("abp.sugNo", sugNo); libraryView();
      toast("Won't suggest that again.", () => { delete sugNo[id]; ls.set("abp.sugNo", sugNo); if (!view.b && !view.page && view.tab === "audio") libraryView(); });
      return true;
    }
    const id = pl.dataset.sp, b = byId.get(id), p = pos()[id];
    if (b && p) start(id, unitAt(b, p.f, p.t), p.t); else start(id, 0);
    go(id); return true;
  };
  S.addEventListener("keydown", e => { if (e.key === "ArrowRight") sugGo(sugIdx + 1, n); else if (e.key === "ArrowLeft") sugGo(sugIdx - 1, n); });
}
// A spine: the genre colour, a band of the book's own cover art near the top (or plain bands when
// there's no cover), and the title running up it.
function spine(b, i) {
  const h = 118 + ((b.title.length * 7 + i * 13) % 58), v = hue(b.id) % 3;
  return `<button class="sp" data-b="${esc(b.id)}" title="${esc(b.title + " — " + b.author)}" aria-label="${esc(b.title + ", " + b.author)}" style="height:${h}px;--g:${colOf(b)}">
    ${b.cover ? `<img class="sp-art v${v}" src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'sp-band'}))">` : `<i class="sp-band"></i>`}<span class="sp-t">${esc(b.title)}</span></button>`;
}
// Filter panel: the groups stacked down the left; the chosen group's items as one row of coloured chips
// that swipes sideways. Hold a chip to start selecting, tap more, then Hide (or Show) them together.
// A hidden chip is faint; tapping it shows it again.
let fsel = new Set(); // chips selected in the open group
function fItems(g) {
  const m = new Map(); books.forEach(b => { const k = keyOf(g, b); m.set(k, (m.get(k) || 0) + 1); });
  const ST = ["In progress", "Not started", "Finished"];
  const ks = [...m.keys()].sort((a, b) => g === "status" ? ST.indexOf(a) - ST.indexOf(b) : g === "year" ? coll.compare(b, a) : g === "author" ? coll.compare(lastName(a), lastName(b)) || coll.compare(a, b) : coll.compare(sortTitle(a), sortTitle(b)));
  return { m, ks };
}
function filterPanel() {
  const fg = FGROUPS.some(([g]) => g === view.fg) ? view.fg : "genre";
  const groups = FGROUPS.map(([g, label]) => {
    const { m } = fItems(g), nh = Object.keys(hide[g] || {}).filter(k => m.has(k)).length;
    return `<button class="fgb${g === fg ? " on" : ""}" data-fg="${g}" aria-pressed="${g === fg}"><b>${label}</b>${nh ? `<small>${nh} hidden</small>` : ""}</button>`;
  }).join("");
  const { m, ks } = fItems(fg), nh = Object.keys(hide[fg] || {}).filter(k => m.has(k)).length;
  const chips = ks.map(k => { const off = !!(hide[fg] && hide[fg][k]), sel = fsel.has(k);
    return `<button class="fchip${off ? " off" : ""}${sel ? " sel" : ""}" data-hg="${fg}" data-hk="${esc(k)}" style="--g:${keyCol(fg, k)}" aria-pressed="${sel}" aria-label="${esc(k)}, ${m.get(k)} ${m.get(k) > 1 ? "books" : "book"}${off ? ", hidden" : ""}">${esc(k)} <small>${m.get(k)}</small></button>`; }).join("");
  const label = FGROUPS.find(([g]) => g === fg)[1];
  const foot = fsel.size ? `<div class="fbar"><span>${fsel.size} selected</span><button class="fact pri" data-fact="hide">Hide</button><button class="fact" data-fact="show">Show</button><button class="fact" data-fact="cancel">Cancel</button></div>`
    : `<p class="fhelp">Hold a chip to select it. Faint chips are hidden: tap one to show it.</p>`;
  return `<div class="fpan" id="fpan"><div class="fgs">${groups}</div><div class="fmain">
    <div class="fhd"><b>${label}</b> <small>${ks.length} · ${nh ? `${nh} hidden` : "all shown"}</small><span class="fall"><button class="lnk" data-hall="${fg}" data-v="show">Show all</button><button class="lnk" data-hall="${fg}" data-v="hide">Hide all</button></span></div>
    <div class="fchips" id="fchips">${chips}</div>${foot}</div></div>`;
}
// Search opens a box laid over the details above the covers. Once something is typed, the box moves above
// them and the matches take the carousel's place (swipe through them; the shelf stays as it is).
// With the box empty the usual covers are back.
function libSlot() {
  const showS = view.panel === "search" || !!view.q;
  if (!showS) return "";
  return `<div class="slot ov${view.q.trim() ? " slim" : ""}" id="slot"><div class="row"><input type="search" id="q" placeholder="Search title, author, series or genre" aria-label="Search" value="${esc(view.q)}"></div></div>`;
}
// Filter and sort sit under the bookshelf and organise the list below it; the shelf keeps every book.
function filterBar() {
  const n = hiddenCount(), on = view.panel === "filter", G = (GROUPS.find(([v]) => v === view.grp) || [, ""])[1], S = (SORTS.find(([v]) => v === view.srt) || [, ""])[1];
  return `<div class="lbar"><button class="fbtn${on ? " on" : ""}${n ? " dot" : ""}" id="filt" aria-expanded="${on}" aria-label="Filter and sort the list${n ? `, ${n} hidden` : ""}">${ICON.filter}<span>Filter &amp; sort</span></button>
    <span class="lsum">${esc(G)} · ${esc(S)}</span></div>
    ${on ? `<div class="slot fslot" id="fslot"><div class="row frow"><label class="lab">Group by <select id="grp">${GROUPS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>
    <label class="lab">Sort by <select id="srt">${SORTS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label></div>${filterPanel()}</div>` : ""}`;
}
function libraryView() {
  const oldW = document.querySelector(".shelfwrap"), keepX = oldW ? oldW.scrollLeft : 0;
  const q = view.q.trim(), r = shown(), all = books.slice().sort(sorter()), authors = new Set(books.map(b => b.author)), genres = new Set(books.map(b => b.genre));
  $("hd").innerHTML = `${tabs()}<h1>Audiobooks</h1>
    <div class="stats"><div><b>${books.length}</b>books</div><div><b>${authors.size}</b>authors</div><div><b>${genres.size}</b>genres</div>
    <span class="status" id="status">${esc(status)}</span>${tools("rf", "Check Drive for new books", false)}</div>
    <div class="case">${q ? libSlot() + (r.length ? sugHTML(r.slice(0, 30).map((b, i, a) => ({ b, why: `Match ${i + 1} of ${r.length > 30 ? "30+" : a.length}`, k: "res" })))
      : `<div class="sug-ph nores"><p>No books match “${esc(q)}”${books.some(isHidden) ? "<br><small>Books hidden by your filters aren't searched.</small>" : ""}</p></div>`)
      : libSlot() + (sugHTML(sugItems()) || (view.panel === "search" ? `<div class="sug-ph"></div>` : ""))}<div class="plank top-board"></div>
    <div class="shelfwrap"><div class="shelf" aria-label="Bookshelf">${all.map((b, i) => spine(b, i)).join("")}</div></div>
    <div class="plank"></div></div>`;
  const W = document.querySelector(".shelfwrap");
  if (W) { if (keepX) { quietScroll = Date.now() + 200; W.scrollLeft = keepX; } W.addEventListener("scroll", onShelfScroll, { passive: true }); }
  $("bar").hidden = true; $("bar").innerHTML = "";
  if ($("q")) $("q").oninput = e => { if (e.target.value.trim() !== view.q.trim()) sugIdx = 0; view.q = e.target.value; saveView(); libraryView(); const el = $("q"); el.focus(); el.setSelectionRange(el.value.length, el.value.length); };
  $("rf").onclick = () => withDrive(5 * 60000, () => refresh(true));
  if (!books.length) { $("main").innerHTML = `<p class="msg">${scanData ? "No audiobooks found in the folder yet." : "Reading the Drive folder…"}</p>`; return; }
  const nh = books.length - books.filter(b => !isHidden(b)).length;
  const note = nh ? `<p class="small fnote">${nh} ${nh === 1 ? "book is" : "books are"} hidden by your filters. <button class="lnk" id="clrG">Show all</button></p>` : "";
  let h = "";
  {
    // The list under the shelf: filtered and grouped, and narrowed to the matches while searching.
    h = filterBar() + note;
    if (!r.length) h += `<p class="msg">${q ? `No books match “${esc(q)}”.` : "Every book is hidden by your filters."}</p>`;
    else h += shelves(r).map(({ name, books: bs }) => `<h2>${FGROUPS.some(([g]) => g === view.grp) ? `<i class="hdot" style="background:${keyCol(view.grp, keyOf(view.grp, bs[0]))}"></i>` : ""}${esc(name)} <small>${bs.length} ${bs.length > 1 ? "books" : "book"}</small></h2><div class="rows">${bs.map(card).join("")}</div>`).join("");
  }
  $("main").innerHTML = h;
  if ($("grp")) { $("grp").value = view.grp; $("srt").value = view.srt;
    $("grp").onchange = e => { view.grp = e.target.value; saveView(); keepPlace(libraryView); };
    $("srt").onchange = e => { view.srt = e.target.value; saveView(); keepPlace(libraryView); }; }
  if ($("clrG")) $("clrG").onclick = () => { hide = {}; ls.set("abp.hide", hide); keepPlace(libraryView); };
  sugWire();
  if (follow && $("sug")) { const id = follow.ids[follow.idx]; follow.ids = [...document.querySelectorAll(".shelf .sp")].map(x => x.dataset.b); follow.idx = Math.max(0, follow.ids.indexOf(id)); $("sug").classList.add("following"); $("sugT").innerHTML = ""; followLayout(); }
  else if (follow) follow = null;
}
const keepPlace = f => { const y = scrollY; f(); scrollTo(0, y); };
/* ================= Other media folders =================
   Each media type has its own Drive folder. Files are listed with their subfolder ("Bach/Cello Suites"). */
const mediaData = ls.get("abp.media", {}); // type → { at, items: [{ id, n, p, mt, s, mime }] } | { err }
const mediaBusy = {};
async function walkFolder(root) {
  const items = [], queue = [[root, ""]];
  while (queue.length) {
    const batch = queue.splice(0, 6);
    await Promise.all(batch.map(async ([id, path]) => {
      for (const k of await children(id)) {
        if (k.mimeType === FOLDER) queue.push([k.id, path ? path + "/" + k.name : k.name]);
        else items.push({ id: k.id, n: k.name, p: path, mt: k.modifiedTime, s: +k.size || 0, mime: k.mimeType });
      }
    }));
  }
  return items;
}
async function loadMedia(type, force) {
  const s = SOURCES.find(x => x.type === type), d = mediaData[type];
  if (mediaBusy[type] || !tok) return;
  mediaBusy[type] = true;
  // Wait for the Media Library lookup, which may point this type at another folder.
  if (libReady) await libReady.catch(() => {});
  const fresh = d && d.at && d.root === s.root && Date.now() - d.at < 10 * 60e3;
  if (fresh && !force) { mediaBusy[type] = false; return; }
  if (view.tab === type) softRender();
  try { mediaData[type] = { at: Date.now(), root: s.root, items: await walkFolder(s.root) }; }
  catch (e) { mediaData[type] = Object.assign({}, d, { err: e.code || e.message, at: Date.now(), root: s.root }); } // retried on Refresh or after 10 minutes
  mediaBusy[type] = false; ls.set("abp.media", mediaData);
  if (type === "music") { buildAlbums(); musicTags(); }
  if (view.tab === type && !view.b) softRender();
}
function mediaHead(s, count, noun) {
  const k = s.type === "music" ? "mq" : s.type === "sheet" ? "sq" : "", ph = s.type === "music" ? "Search albums, artists and songs" : "Search titles and folders";
  const slot = k && (view.panel === "search" || view[k]) ? `<div class="slot" id="slot"><div class="row"><input type="search" id="${k}" placeholder="${ph}" aria-label="Search ${esc(s.label.toLowerCase())}" value="${esc(view[k] || "")}"></div></div>` : "";
  return `${tabs()}<h1>${esc(s.label)}</h1>
    <div class="stats"><div><b>${count}</b>${noun}</div><span class="status">${mediaBusy[s.type] ? "Checking Drive…" : ""}</span>${s.type === "music" || s.type === "sheet" ? tools("mrf", "Check Drive for new files", false) : `<span class="tools"><button class="ib ti" id="mrf" title="Check Drive for new files" aria-label="Refresh">${ICON.refresh}</button></span>`}</div>${slot}<div style="height:22px"></div>`;
}
function mediaWire(s) { $("mrf").onclick = () => withDrive(5 * 60000, () => loadMedia(s.type, true)); }
function mediaError(s, d) {
  return d && d.err && !(d.items && d.items.length) ? `<div class="err"><b>Couldn't read the ${esc(s.label)} folder.</b><br>${d.err === 404 ? "This Google account can't see it yet. Ask Nick to share the Media Library folder with this account." : "Check your connection and tap Refresh."}</div>` : "";
}
// What an empty media type shows, with the Media Library folder to put files in.
const FOLDER_NAME = { audio: "Audiobooks", music: "Music", sheet: "Sheet Music", movies: "Movies", shows: "Shows", comics: "Comics", ebooks: "Ebooks" };
const emptyHTML = (s, what) => `<div class="soon empty"><p class="big">Looks empty in here...</p><p>Put ${what} in the <b>Media Library › ${esc(FOLDER_NAME[s.type] || s.label)}</b> folder in Google Drive, then tap Refresh.</p></div>`;
function soonView() {
  const s = SOURCES.find(x => x.type === view.tab), d = mediaData[s.type], n = d && d.items ? d.items.length : 0;
  loadMedia(s.type);
  $("hd").innerHTML = mediaHead(s, n, n === 1 ? "file" : "files");
  $("bar").hidden = true;
  $("main").innerHTML = mediaError(s, d) || `<div class="soon">${!d ? "<p>Reading the folder…</p>" : n
    ? `<p>${n} ${n === 1 ? "file is" : "files are"} in your ${esc(s.label)} folder. Playing ${esc(s.label.toLowerCase())} in the app comes in a later update.</p><ul class="files">${d.items.slice(0, 50).map(f => `<li>${esc((f.p ? f.p + "/" : "") + f.n)}</li>`).join("")}</ul>`
    : ""}</div>`;
  if (d && !mediaError(s, d) && !n) $("main").innerHTML = emptyHTML(s, esc(s.label.toLowerCase()));
  mediaWire(s);
}

/* ================= Music =================
   Albums come from folders (Artist/Album/01 Song.mp3, disc folders join their album) and tags.
   They play in the same player as audiobooks, one track after another. */
let albums = [];
const isTrack = f => /^audio\//.test(f.mime) || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.n);
const trackName = n => stem(n).replace(/^\s*(?:\d{1,2}[-.]\s*)?\d{1,3}\s*[-–._)]*\s*(?=\S)/, "").trim() || stem(n);
const mtag = f => { const c = tagCache[f.id]; return c && c.m === f.mt ? c.tags || {} : {}; };
function buildAlbums() {
  const d = mediaData.music;
  for (const a of albums) if (byId.get(a.id) === a) byId.delete(a.id);
  albums = [];
  if (!d || !d.items) return;
  const groups = new Map(), imgs = new Map();
  for (const f of d.items) {
    // "Artist/Album/CD 2/01 Song.mp3": the disc folder belongs to the album.
    const parts = f.p ? f.p.split("/") : [];
    while (parts.length && DISC.test(parts[parts.length - 1])) parts.pop();
    const k = parts.join("/");
    if (isTrack(f)) { if (!groups.has(k)) groups.set(k, { parts, files: [] }); groups.get(k).files.push(f); }
    else if (/\.(jpe?g|png|webp)$/i.test(f.n) || /^image\//.test(f.mime)) { if (!imgs.has(k)) imgs.set(k, []); imgs.get(k).push(f); }
  }
  for (const [k, g] of groups) {
    const t0 = mtag(g.files[0]);
    const fs = g.files.map(f => ({ f, t: mtag(f) })).sort((x, y) => (parseInt(x.t.disc) || 0) - (parseInt(y.t.disc) || 0) || (parseInt(x.t.track) || 0) - (parseInt(y.t.track) || 0) || coll.compare(x.f.p + "/" + x.f.n, y.f.p + "/" + y.f.n));
    const title = t0.album || g.parts[g.parts.length - 1] || "Singles";
    const artist = t0.albumArtist || t0.artist || (g.parts.length > 1 ? g.parts[g.parts.length - 2] : "") || "Unknown artist";
    const im = (imgs.get(k) || []).sort((a, b) => (/cover|folder|front/i.test(b.n) ? 1 : 0) - (/cover|folder|front/i.test(a.n) ? 1 : 0))[0];
    const a = { id: "m" + hash("music|" + k), kind: "music", title, author: artist, genre: "Music", year: +((String(t0.year || "").match(/\d{4}/) || [])[0]) || 0,
      files: fs.map(({ f }) => ({ id: f.id, n: f.n, s: f.s, mt: f.mt, p: f.p, ch: [], c: Date.parse(f.mt) || 0 })),
      units: fs.map(({ f, t }, i) => ({ f: i, s: 0, e: null, label: t.title || trackName(f.n), no: i + 1 })),
      cover: im ? `img/${encodeURIComponent(im.id)}?mt=${encodeURIComponent(im.mime || "image/jpeg")}` : "" };
    a.total = a.files.reduce((x, f) => x + f.s, 0) || 1;
    albums.push(a);
  }
  albums.forEach(a => { if (!byId.has(a.id)) byId.set(a.id, a); });
}
// Tags give proper track titles, order and artist; read in the background, a few files at a time, and kept.
let mtBusy = false;
async function musicTags() {
  if (mtBusy || !tok) return; mtBusy = true;
  const todo = ((mediaData.music || {}).items || []).filter(f => isTrack(f) && !/\.(flac|wav|ogg|opus)$/i.test(f.n)).filter(f => { const c = tagCache[f.id]; return !(c && c.m === f.mt && !(c.err && c.err < 3)); });
  let n = 0, last = Date.now();
  const work = async () => { while (todo.length) {
    const f = todo.shift(); await metaFor({ id: f.id, name: f.n, size: String(f.s), mimeType: f.mime, modifiedTime: f.mt }); n++;
    if (Date.now() - last > 1500) { last = Date.now(); ls.set("abp.tags", tagCache); buildAlbums(); if (view.tab === "music") softRender(); }
  } };
  try { await Promise.all([work(), work(), work(), work(), work(), work()]); } catch (e) {}
  mtBusy = false;
  if (n) { ls.set("abp.tags", tagCache); buildAlbums(); if (view.tab === "music") softRender(); }
}
function albumCard(a) {
  return `<button class="card" data-b="${esc(a.id)}" style="--g:hsl(${hue(a.author)} 40% 45%)"><span class="st"></span>${coverImg(a)}<span class="bd">
    <b>${esc(a.title)}</b><span class="meta">${esc(a.author)}${a.year ? " · " + a.year : ""}</span>
    <span class="tags"><span class="tag n">${a.units.length} ${a.units.length === 1 ? "track" : "tracks"}</span>${pins[a.id] && dlPct(a) === 100 ? `<span class="tag n">On phone</span>` : ""}</span></span></button>`;
}
function musicView() {
  const s = SOURCES.find(x => x.type === "music"), d = mediaData.music;
  loadMedia("music");
  $("hd").innerHTML = mediaHead(s, albums.length, albums.length === 1 ? "album" : "albums");
  $("bar").hidden = true;
  if ($("mq")) $("mq").oninput = e => { view.mq = e.target.value; musicList(); };
  mediaWire(s);
  musicList();
}
function musicList() {
  const s = SOURCES.find(x => x.type === "music"), d = mediaData.music, q = norm(view.mq || "");
  const err = mediaError(s, d); if (err) { $("main").innerHTML = err; return; }
  if (!d || !d.items) { $("main").innerHTML = `<p class="msg">Reading the Music folder…</p>`; return; }
  if (!albums.length) { $("main").innerHTML = emptyHTML(SOURCES.find(x => x.type === "music"), "albums, one folder per album (Artist / Album / songs works best),"); return; }
  const r = albums.filter(a => !q || norm(a.title + " " + a.author + " " + a.units.map(u => u.label).join(" ")).includes(q));
  if (!r.length) { $("main").innerHTML = `<p class="msg">No music matches “${esc(view.mq)}”.</p>`; return; }
  const m = new Map(); r.forEach(a => { if (!m.has(a.author)) m.set(a.author, []); m.get(a.author).push(a); });
  $("main").innerHTML = [...m].sort((x, y) => (x[0] === "Unknown artist") - (y[0] === "Unknown artist") || coll.compare(sortTitle(x[0]), sortTitle(y[0])))
    .map(([k, as]) => `<h2>${esc(k)} <small>${as.length} ${as.length === 1 ? "album" : "albums"}</small></h2><div class="grid">${as.sort((x, y) => (x.year || 9999) - (y.year || 9999) || coll.compare(sortTitle(x.title), sortTitle(y.title))).map(albumCard).join("")}</div>`).join("");
}
function albumView(a) {
  const playing = cur && cur.b === a.id;
  $("bar").hidden = true;
  $("hd").innerHTML = `<button class="back" id="bk">← Music</button>
    <div class="hero" style="--g:hsl(${hue(a.author)} 40% 45%)">${coverImg(a)}<div><h1>${esc(a.title)}</h1><p class="meta">${esc(a.author)}${a.year ? " · " + a.year : ""}</p>
    <div class="tags"><span class="tag n">${a.units.length} ${a.units.length === 1 ? "track" : "tracks"}</span></div></div></div>`;
  $("main").innerHTML = `<div class="row" style="margin-bottom:14px"><button class="btn pri" id="pl">${playing ? (au.paused ? "Resume" : "Playing") : "Play"}</button>
    <button class="btn" id="dl">${pins[a.id] ? (dlPct(a) < 100 ? `Downloading ${dlPct(a)}%` : "Downloaded ✓") : "Download"}</button></div>
    <ol class="chs">${a.units.map((u, i) => `<li><button data-u="${i}" class="${playing && i === cur.u ? "on" : ""}"><span><small style="display:inline;margin-right:8px">${u.no}</small>${esc(u.label)}</span><span class="z">${Math.max(1, Math.round(a.files[u.f].s / 1048576))} MB</span></button></li>`).join("")}</ol>`;
  $("bk").onclick = () => go(null);
  $("pl").onclick = () => { if (playing) { au.play().catch(() => {}); return; } start(a.id, 0); };
  $("dl").onclick = () => { if (pins[a.id]) delete pins[a.id]; else pins[a.id] = 1; ls.set("abp.pins", pins); albumView(a); schedSync(100);
    toast(pins[a.id] ? (netOk() ? "Downloading this album." : "Will download when you're on Wi-Fi.") : "Removed from downloads."); };
}

/* ================= Sheet music ================= */
const isPdf = f => f.mime === "application/pdf" || /\.pdf$/i.test(f.n);
let spos = ls.get("abp.sheetPos", {}); // id → { p: page, n: pages, at }
const scores = () => ((mediaData.sheet || {}).items || []).filter(isPdf);
function scoreCard(f) {
  const sp = spos[f.id], g = hue(f.p || "x");
  return `<button class="card" data-s="${esc(f.id)}" style="--g:hsl(${g} 40% 45%)"><span class="st"></span><span class="cv note" aria-hidden="true">♪</span><span class="bd">
    <b>${esc(stem(f.n))}</b><span class="meta">${esc(f.p || "Sheet Music")}</span>
    <span class="tags">${sp && sp.n ? `<span class="tag n">${sp.n} ${sp.n === 1 ? "page" : "pages"}</span>` : ""}${sp ? `<span class="tag n">Last on page ${sp.p}</span>` : ""}</span></span></button>`;
}
function sheetView() {
  const s = SOURCES.find(x => x.type === "sheet"), d = mediaData.sheet, all = scores();
  loadMedia("sheet");
  $("hd").innerHTML = mediaHead(s, all.length, all.length === 1 ? "score" : "scores");
  $("bar").hidden = true;
  if ($("sq")) $("sq").oninput = e => { view.sq = e.target.value; sheetList(); };
  mediaWire(s);
  sheetList();
}
function sheetList() {
  const s = SOURCES.find(x => x.type === "sheet"), d = mediaData.sheet, q = norm(view.sq || "");
  const err = mediaError(s, d); if (err) { $("main").innerHTML = err; return; }
  if (!d || !d.items) { $("main").innerHTML = `<p class="msg">Reading the Sheet Music folder…</p>`; return; }
  const all = scores();
  if (!all.length) { $("main").innerHTML = emptyHTML(SOURCES.find(x => x.type === "sheet"), "PDFs (subfolders are fine: they become sections)"); return; }
  const r = all.filter(f => !q || norm(f.p + " " + f.n).includes(q)).sort((a, b) => coll.compare(a.p, b.p) || coll.compare(stem(a.n), stem(b.n)));
  const recent = all.filter(f => spos[f.id]).sort((a, b) => spos[b.id].at - spos[a.id].at).slice(0, 4);
  let h = recent.length && !q ? `<h2>Recently opened</h2><div class="grid">${recent.map(scoreCard).join("")}</div>` : "";
  if (!r.length) h += `<p class="msg">No sheet music matches “${esc(view.sq)}”.</p>`;
  const m = new Map(); r.forEach(f => { const k = f.p || ""; if (!m.has(k)) m.set(k, []); m.get(k).push(f); });
  h += [...m].map(([k, fs]) => `<h2>${esc(k || "Sheet Music")} <small>${fs.length}</small></h2><div class="grid">${fs.map(scoreCard).join("")}</div>`).join("");
  $("main").innerHTML = h;
}

// Full-screen score viewer: one page (or two side by side when the screen is wide), turned by tap or a page-turner pedal.
let pdfjsP = null, sv = null, wake = null;
const loadPdfjs = () => pdfjsP || (pdfjsP = import(new URL("vendor/pdfjs/pdf.min.mjs", location.href).href).then(m => {
  m.GlobalWorkerOptions.workerSrc = new URL("vendor/pdfjs/pdf.worker.min.mjs", location.href).href; return m;
}).catch(e => { pdfjsP = null; throw e; }));
async function scoreBytes(f) {
  const c = await caches.open("abp-pdf"), key = new URL("pdf/" + f.id + "?m=" + encodeURIComponent(f.mt || ""), location.href).href;
  const hit = await c.match(key); if (hit) return hit.arrayBuffer();
  const r = await fetch(`${API}/files/${encodeURIComponent(f.id)}?alt=media`, { headers: { Authorization: "Bearer " + (tok ? tok.t : "") } });
  if (!r.ok) { const e = new Error("HTTP " + r.status); e.code = r.status; throw e; }
  const buf = await r.arrayBuffer();
  // Keep it for offline use; drop older copies of the same file.
  for (const k of await c.keys()) if (k.url.includes("/pdf/" + f.id + "?") && k.url !== key) c.delete(k);
  await c.put(key, new Response(buf.slice(0), { headers: { "Content-Type": "application/pdf" } }));
  return buf;
}
async function keepAwake() { try { if (navigator.wakeLock && sv && document.visibilityState === "visible") wake = await navigator.wakeLock.request("screen"); } catch (e) {} }
document.addEventListener("visibilitychange", () => { if (sv && document.visibilityState === "visible") keepAwake(); });
async function openScore(id) {
  const f = scores().find(x => x.id === id); if (!f) return;
  const el = $("sv");
  sv = { f, doc: null, page: (spos[id] || {}).p || 1, two: ls.get("abp.sheetTwo", "auto"), cache: new Map(), gen: 0 };
  el.hidden = false; document.body.classList.add("sv-on");
  $("svT").textContent = stem(f.n); $("svP").textContent = ""; $("svPages").innerHTML = `<p class="sv-msg">Opening…</p>`;
  try { await document.documentElement.requestFullscreen({ navigationUI: "hide" }); } catch (e) {}
  keepAwake(); el.focus();
  try {
    const [pdfjs, buf] = await Promise.all([loadPdfjs(), scoreBytes(f)]);
    if (!sv || sv.f !== f) return;
    sv.doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    sv.page = Math.min(Math.max(1, sv.page), sv.doc.numPages);
    showPages();
  } catch (e) {
    if (sv && sv.f === f) $("svPages").innerHTML = `<p class="sv-msg">Couldn't open this score. ${e.code === 401 ? "Sign-in needs renewing: close, tap anything, and try again." : e.code === 404 ? "This account can't see the file." : "Check your connection and try again."}</p>`;
  }
}
function closeScore() {
  if (!sv) return;
  sv = null; $("sv").hidden = true; document.body.classList.remove("sv-on"); $("svPages").innerHTML = "";
  if (wake) { wake.release().catch(() => {}); wake = null; }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (view.tab === "sheet" && !view.page) sheetList();
}
const perView = () => sv && (sv.two === "two" || (sv.two === "auto" && innerWidth > innerHeight && innerWidth >= 700)) ? 2 : 1;
async function renderPage(n, w, h) {
  const key = n + "@" + w + "x" + h; if (sv.cache.has(key)) return sv.cache.get(key);
  const p = (async () => {
    const pg = await sv.doc.getPage(n), v1 = pg.getViewport({ scale: 1 });
    const scale = Math.min(w / v1.width, h / v1.height), dpr = Math.min(devicePixelRatio || 1, 3);
    const v = pg.getViewport({ scale: scale * dpr }), c = document.createElement("canvas");
    c.width = Math.floor(v.width); c.height = Math.floor(v.height);
    c.style.width = Math.floor(v.width / dpr) + "px"; c.style.height = Math.floor(v.height / dpr) + "px";
    c.setAttribute("aria-label", "Page " + n); c.setAttribute("role", "img");
    await pg.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
    return c;
  })();
  sv.cache.set(key, p);
  if (sv.cache.size > 12) sv.cache.delete(sv.cache.keys().next().value);
  return p;
}
async function showPages() {
  if (!sv || !sv.doc) return;
  const k = perView(), N = sv.doc.numPages, box = $("svPages"), gen = ++sv.gen;
  const W = Math.floor(box.clientWidth / k) - (k > 1 ? 4 : 0), H = box.clientHeight;
  const ns = []; for (let i = 0; i < k && sv.page + i <= N; i++) ns.push(sv.page + i);
  const cs = await Promise.all(ns.map(n => renderPage(n, W, H)));
  if (!sv || gen !== sv.gen) return;
  box.replaceChildren(...cs);
  $("svP").textContent = ns.length > 1 ? `${ns[0]}–${ns[ns.length - 1]} / ${N}` : `${ns[0]} / ${N}`;
  spos[sv.f.id] = { p: sv.page, n: N, at: Date.now() }; ls.set("abp.sheetPos", spos);
  // Get the next turn ready so it's instant.
  for (let i = 0; i < k; i++) if (sv.page + k + i <= N) renderPage(sv.page + k + i, W, H).catch(() => {});
}
function turn(dir) {
  if (!sv || !sv.doc) return;
  const k = perView(), N = sv.doc.numPages, to = Math.min(Math.max(1, sv.page + dir * k), Math.max(1, N - (k > 1 && N > 1 ? 1 : 0)));
  if (to === sv.page) { flashEdge(dir); return; }
  sv.page = to; showPages();
}
function flashEdge(dir) { const b = $(dir > 0 ? "svNext" : "svPrev"); b.classList.remove("edge"); void b.offsetWidth; b.classList.add("edge"); }
$("svX").onclick = closeScore;
$("svPrev").onclick = () => turn(-1);
$("svNext").onclick = () => turn(1);
$("svTwo").onclick = () => { if (!sv) return; sv.two = { auto: "one", one: "two", two: "auto" }[sv.two]; ls.set("abp.sheetTwo", sv.two); $("svTwo").textContent = { auto: "Auto", one: "1 page", two: "2 pages" }[sv.two]; showPages(); };
$("svTwo").textContent = { auto: "Auto", one: "1 page", two: "2 pages" }[ls.get("abp.sheetTwo", "auto")];
// Page-turner pedals act as a keyboard: arrows, Page Up/Down, Space or Enter.
document.addEventListener("keydown", e => {
  if (!sv || e.altKey || e.ctrlKey || e.metaKey) return;
  const next = ["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key), prev = ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key);
  if (e.key === "Escape") { e.preventDefault(); return closeScore(); }
  if (!next && !prev) return;
  e.preventDefault(); if (e.repeat) return;
  turn(next ? 1 : -1);
});
addEventListener("resize", () => { if (sv && sv.doc) { clearTimeout(sv.rz); sv.rz = setTimeout(() => { if (sv) { sv.cache.clear(); showPages(); } }, 150); } });
document.addEventListener("fullscreenchange", () => { if (sv && !document.fullscreenElement) { /* still open as a full-window view */ } });
function bookView() {
  const b = byId.get(view.b); if (!b) { view.b = null; return render(); }
  if (b.kind === "music") return albumView(b);
  const p = pos()[b.id], playing = cur && cur.b === b.id;
  const cu = playing ? cur.u : p ? unitAt(b, p.f, p.t) : -1;
  $("bar").hidden = true;
  $("hd").innerHTML = `<button class="back" id="bk">← Library</button>
    <div class="hero" style="--g:${colOf(b)}">${coverImg(b)}<div><h1>${esc(b.title)}</h1><p class="meta">${esc(b.author)}${b.year ? " · " + b.year : ""}</p>
    <div class="tags"><span class="tag">${esc(b.genre)}</span>${b.series ? `<span class="tag n">${esc(b.series)}${b.num ? " #" + b.num : ""}</span>` : ""}<span class="tag n">${b.units.length > 1 ? b.units.length + " chapters" : "1 track"}</span>${fin[b.id] ? `<span class="tag n">${esc(finText(b.id))}</span>` : ""}</div></div></div>`;
  $("main").innerHTML = `<div class="row" style="margin-bottom:14px"><button class="btn pri" id="pl">${playing ? (au.paused ? "Resume" : "Playing") : fin[b.id] ? "Listen again" : p ? `Resume ${esc(b.units[cu] ? b.units[cu].label.toLowerCase() : "")} at ${fmt(p.t - (b.units[cu] ? b.units[cu].s : 0))}` : "Play from the start"}</button>
    ${p && !playing ? `<button class="btn" id="rs">Start over</button>` : ""}${p && !fin[b.id] ? `<button class="btn" id="mf">Mark finished</button>` : ""}<button class="btn" id="edit">Edit details</button><button class="btn" id="dl">${pins[b.id] ? (dlPct(b) < 100 ? `Downloading ${dlPct(b)}%` : "Downloaded ✓") : "Download"}</button></div>
    ${isArchived(b) ? `<p class="small">Archived: your place is kept, the audio isn't on this phone. Playing it puts it back at the top of smart downloads.</p>` : ""}
    ${!pins[b.id] && dlPct(b) > 0 ? `<p class="small">${dlPct(b)}% of this book is on the phone (smart download).</p>` : ""}
    ${b.units[0].single ? `<p class="small">This book is one long track with no chapter marks. Use the 30-second skips to move around.</p>` : ""}
    <ol class="chs">${b.units.map((u, i) => `<li><button data-u="${i}" class="${i === cu ? "on" : ""}"><span>${esc(u.label)}</span><span class="z">${u.e != null ? fmt(u.e - u.s) : b.files.length > 1 ? Math.round(b.files[u.f].s / 1048576) + " MB" : ""}</span></button></li>`).join("")}</ol>`;
  $("bk").onclick = () => go(null);
  $("pl").onclick = () => {
    if (playing) { au.play().catch(() => {}); return; }
    if (fin[b.id]) {
      if (!confirm("Listen again from the start?")) return;
      const P = pos(); delete P[b.id]; ls.set("abp.pos", P); delete fin[b.id]; saveDl();
      return start(b.id, 0);
    }
    p ? start(b.id, unitAt(b, p.f, p.t), p.t) : start(b.id, 0);
  };
  if ($("mf")) $("mf").onclick = () => {
    // "I'm done with it": stop it if it's the one loaded, so Play then offers to listen again.
    if (cur && cur.b === b.id) { savePos(); au.pause(); cur = null; $("deck").hidden = true; clearSession(); }
    markFinished(b.id); bookView();
    toast("Marked finished.", () => { delete fin[b.id]; if (finN[b.id]) finN[b.id]--; saveDl(); schedSync(500); bookView(); });
  };
  if ($("rs")) $("rs").onclick = () => start(b.id, 0);
  $("edit").onclick = () => editDialog(b);
  $("dl").onclick = () => { if (pins[b.id]) delete pins[b.id]; else pins[b.id] = 1; ls.set("abp.pins", pins); bookView(); schedSync(100);
    toast(pins[b.id] ? (netOk() ? "Downloading this book." : "Will download when you're on Wi-Fi.") : "Removed from downloads."); };
}
// Background updates skip the redraw while someone is typing or editing.
function softRender() { const a = document.activeElement; if ((a && a.id === "q") || $("dlg").open) return; render(); }
function render() {
  if (view.page === "settings") return settingsView();
  if (view.b) return bookView();
  if (view.page === "downloads") return downloadsView();
  if (view.tab === "sheet") return sheetView();
  if (view.tab === "music") return musicView();
  if (view.tab !== "audio") return soonView();
  libraryView();
}
// Tapping a spine takes the book off the shelf: it lifts up, tips towards you, and its page opens.
let pulling = false;
function pullOff(sp) {
  if (pulling) return; const id = sp.dataset.b;
  if (calm() || !sp.animate) return go(id);
  pulling = true; sp.classList.add("pulled");
  const a = sp.animate([
    { transform: "translateY(0) rotateY(0) scale(1)", opacity: 1 },
    { transform: "translateY(-34px) rotateY(0) scale(1)", opacity: 1, offset: 0.45 },
    { transform: "translateY(-34px) rotateY(-75deg) scale(1.5)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(.3,.7,.4,1)" });
  const done = () => { pulling = false; go(id); };
  a.onfinish = done; a.oncancel = done;
}
// Redraw after a filter change, keeping the page and the chip row where they were.
function redrawFilter(newGroup) {
  const y = scrollY, cx = newGroup ? 0 : ($("fchips") || {}).scrollLeft || 0;
  saveView(); libraryView(); if ($("fchips")) $("fchips").scrollLeft = cx; scrollTo(0, y);
}
// Hold a chip (half a second, without sliding the row) to start selecting.
let fHeld = false, fHold = null;
document.addEventListener("pointerdown", e => {
  const c = e.target.closest && e.target.closest(".fchip"); if (!c) return;
  fHeld = false; // a new press: the last hold's click has been and gone
  const x0 = e.clientX, y0 = e.clientY;
  const stop = () => { clearTimeout(fHold); document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", stop); document.removeEventListener("pointercancel", stop); };
  const mv = ev => { if (Math.abs(ev.clientX - x0) > 8 || Math.abs(ev.clientY - y0) > 8) stop(); };
  document.addEventListener("pointermove", mv); document.addEventListener("pointerup", stop); document.addEventListener("pointercancel", stop);
  clearTimeout(fHold);
  fHold = setTimeout(() => { stop(); fHeld = true; fsel.add(c.dataset.hk); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {} redrawFilter(); }, 500);
});
document.addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest(".fchip")) e.preventDefault(); });
function go(id) {
  view.b = id; view.page = "";
  try { history.replaceState(null, "", id ? "#" + id : location.pathname); } catch (e) {}
  render(); scrollTo(0, 0);
}
document.addEventListener("click", e => {
  const fgb = e.target.closest("[data-fg]");
  if (fgb) { view.fg = fgb.dataset.fg; fsel.clear(); return redrawFilter(true); }
  const hs = e.target.closest("[data-hg]");
  if (hs) {
    if (fHeld) { fHeld = false; return; } // the hold already selected it
    const g = hs.dataset.hg, k = hs.dataset.hk;
    if (fsel.size) { fsel.has(k) ? fsel.delete(k) : fsel.add(k); return redrawFilter(); }
    if (hide[g] && hide[g][k]) { delete hide[g][k]; if (!Object.keys(hide[g]).length) delete hide[g]; ls.set("abp.hide", hide); return redrawFilter(); }
    const h = document.querySelector("#fpan .fhelp"); if (h) { h.classList.remove("nudge"); void h.offsetWidth; h.classList.add("nudge"); }
    return;
  }
  const fa = e.target.closest("[data-fact]");
  if (fa) {
    const a = fa.dataset.fact, g = FGROUPS.some(([x]) => x === view.fg) ? view.fg : "genre";
    if (a !== "cancel") { hide[g] = hide[g] || {}; fsel.forEach(k => { if (a === "hide") hide[g][k] = 1; else delete hide[g][k]; }); if (!Object.keys(hide[g]).length) delete hide[g]; ls.set("abp.hide", hide); }
    fsel.clear(); return redrawFilter();
  }
  const ha = e.target.closest("[data-hall]");
  if (ha) { const g = ha.dataset.hall; if (ha.dataset.v === "show") delete hide[g]; else { hide[g] = {}; books.forEach(b => hide[g][keyOf(g, b)] = 1); } ls.set("abp.hide", hide); fsel.clear(); return redrawFilter(); }
  const sp = e.target.closest(".sp");
  if (sp) return pullOff(sp);
  const sc = e.target.closest(".card[data-s]"); if (sc) return withDrive(5 * 60000, () => openScore(sc.dataset.s));
  const c = e.target.closest(".card"); if (c) return go(c.dataset.b);
  const u = e.target.closest(".chs button");
  if (u && view.b) {
    const b = byId.get(view.b);
    if (b && b.kind !== "music" && fin[b.id] && !(cur && cur.b === b.id)) { if (!confirm(`Listen again from ${b.units[+u.dataset.u].label}?`)) return; delete fin[b.id]; saveDl(); }
    return start(view.b, +u.dataset.u);
  }
});

/* ---- Corrections ----
   Fixes made on the folder owner's phone are kept in a small file the app makes in the Audiobooks
   folder (library-corrections.json). Writing it needs Google's "files this app created" permission,
   asked for only on the first save. Everyone the folder is shared with reads the fixes with the
   read-only access they already have. Fixes made by anyone else stay on their own phone. */
function editDialog(b) {
  const d = $("dlg"), others = books.filter(x => x.id !== b.id).sort((x, y) => coll.compare(x.title, y.title));
  const genres = [...new Set(books.map(x => x.genre).concat(Object.keys(G)))].sort();
  const E = effective();
  d.innerHTML = `<form class="dlg" method="dialog" id="ef"><h3>Edit details</h3>
    <label>Title<input type="text" id="eT" value="${esc(b.title)}"></label>
    <label>Author<input type="text" id="eA" value="${esc(b.author)}"></label>
    <label>Genre<input type="text" id="eG" value="${esc(b.genre)}" list="gl"><datalist id="gl">${genres.map(g => `<option value="${esc(g)}">`).join("")}</datalist></label>
    <div class="row"><label style="flex:3">Series<input type="text" id="eS" value="${esc(b.series)}" list="sl" placeholder="Not in a series"><datalist id="sl">${[...new Set(books.map(x => x.series).filter(Boolean))].sort().map(x => `<option value="${esc(x)}">`).join("")}</datalist></label>
    <label style="flex:1">Book no.<input type="number" id="eN" min="0" step="any" inputmode="decimal" value="${b.num || ""}"></label></div>
    <h3 style="font-size:17px;margin-top:6px">Files in this book</h3>
    <ul class="files">${b.files.map(f => `<li><span>${esc(f.n)}</span><select data-f="${esc(f.id)}" aria-label="Book for ${esc(f.n)}"><option value="">Keep in this book</option><option value="solo">Make it its own book</option>${others.map(o => `<option value="${esc(o.id)}">Move to: ${esc(o.title)} (${esc(o.author)})</option>`).join("")}</select></li>`).join("")}</ul>
    <p class="small">${corr.canWrite ? "Fixes are saved to the shared list in your Drive folder, so everyone with the folder sees them. Your audio files are never changed." : "Fixes are saved on this phone only. The folder owner's fixes reach everyone."}</p>
    <div class="row"><button class="btn pri" value="save">Save</button><button class="btn" value="cancel" formnovalidate>Cancel</button>${E.b[b.id] || b.files.some(f => E.mv[f.id]) || b.raw.solo ? `<button class="btn" value="reset" type="submit">Reset to automatic</button>` : ""}</div></form>`;
  $("ef").onsubmit = e => {
    const v = e.submitter && e.submitter.value;
    if (v !== "save" && v !== "reset") return;
    const o = { title: $("eT").value.trim(), author: $("eA").value.trim(), genre: $("eG").value.trim(), series: $("eS").value.trim(), num: parseFloat($("eN").value) || 0 };
    const moves = [...d.querySelectorAll("select[data-f]")].filter(s => s.value).map(s => [s.dataset.f, s.value]);
    const mutate = t => {
      if (v === "save") {
        if (o.title !== b.title || o.author !== b.author || o.genre !== b.genre || o.series !== b.series || o.num !== b.num) t.b[b.id] = Object.assign({}, t.b[b.id], o);
        moves.forEach(([f, to]) => { t.mv[f] = to; });
      } else { delete t.b[b.id]; b.files.forEach(f => delete t.mv[f.id]); }
    };
    if (corr.canWrite) {
      mutate(shared); ls.set("abp.shared", shared);
      // A local copy would hide the shared one: clear this book from the phone-only list.
      delete ed.b[b.id]; b.files.forEach(f => delete ed.mv[f.id]); moves.forEach(([f]) => delete ed.mv[f]); ls.set("abp.edit", ed);
      ls.set("abp.corrDirty", true);
      const put = () => writeCorrections().then(() => toast("Saved to the shared list.")).catch(() => toast("Saved on this phone. It will be shared next time you're online."));
      // Asking for the write permission has to happen right here, in the tap.
      if (hasFileScope() && live()) put();
      else signIn("", FILE_SCOPE).then(() => hasFileScope() ? put() : toast("Saved on this phone only: the app wasn't allowed to save its file in Drive.")).catch(() => toast("Saved on this phone. Sharing needs your OK to let the app save its own file in Drive."));
    } else { mutate(ed); ls.set("abp.edit", ed); toast("Saved on this phone."); }
    rebuild();
    if (!byId.has(b.id)) view.b = null;
    render(); schedSync(1000);
  };
  d.showModal();
}
const FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const CORR_NAME = "library-corrections.json";
let shared = ls.get("abp.shared", { b: {}, mv: {} });
let corr = ls.get("abp.corr", { id: null, canWrite: false });
const hasFileScope = () => !!(tok && tok.sc && tok.sc.indexOf(FILE_SCOPE) >= 0);
function effective() { return { b: Object.assign({}, shared.b, ed.b), mv: Object.assign({}, shared.mv, ed.mv) }; }
async function fetchCorrections() {
  try {
    const root = await drive("/files/" + ROOT, { fields: "capabilities(canAddChildren)" });
    corr.canWrite = !!(root.capabilities && root.capabilities.canAddChildren);
    if (ls.get("abp.corrDirty", false)) {
      if (corr.canWrite && hasFileScope()) await writeCorrections().catch(() => {});
    } else {
      const j = await drive("/files", { q: `'${ROOT}' in parents and name='${CORR_NAME}' and trashed=false`, fields: "files(id,modifiedTime)", orderBy: "modifiedTime desc", pageSize: "5" });
      const f = (j.files || [])[0];
      if (f) {
        const r = await fetch(`${API}/files/${encodeURIComponent(f.id)}?alt=media`, { headers: { Authorization: "Bearer " + tok.t } });
        if (r.ok) { const d = await r.json(); shared = { b: d.b || {}, mv: d.mv || {} }; corr.id = f.id; ls.set("abp.shared", shared); }
      }
    }
    ls.set("abp.corr", corr);
  } catch (e) {}
}
async function writeCorrections() {
  const body = JSON.stringify({ v: 1, note: "Fixes made in the Library app. Change them in the app.", at: new Date().toISOString(), b: shared.b, mv: shared.mv });
  const H = { Authorization: "Bearer " + tok.t };
  if (corr.id) {
    const r = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(corr.id)}?uploadType=media`, { method: "PATCH", headers: Object.assign({ "Content-Type": "application/json" }, H), body });
    if (r.ok) { ls.set("abp.corrDirty", false); return; }
    if (r.status !== 403 && r.status !== 404) throw new Error("HTTP " + r.status);
  }
  const bd = "lib" + Date.now().toString(36);
  const meta = JSON.stringify({ name: CORR_NAME, parents: [ROOT], mimeType: "application/json" });
  const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST",
    headers: Object.assign({ "Content-Type": "multipart/related; boundary=" + bd }, H),
    body: `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${bd}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${bd}--` });
  if (!r.ok) throw new Error("HTTP " + r.status);
  corr.id = (await r.json()).id; ls.set("abp.corr", corr); ls.set("abp.corrDirty", false);
}
let toastT = 0;
function toast(m, undo) {
  const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT);
  if (undo) { const u = document.createElement("button"); u.className = "undo"; u.textContent = "Undo"; u.onclick = () => { t.hidden = true; undo(); }; t.append(" ", u); }
  toastT = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 4000);
}

/* ---- Downloads, like a music app's: smart downloads of books you've started, up to a size you pick,
   plus books you choose to keep. Over Wi-Fi only unless mobile data is allowed. ---- */
const GB = 1073741824, BLOCK = 2 * 1024 * 1024;
const LIMITS = [0.25, 0.5, 1, 2, 3, 5, 8, 12, 16, 24, 32];
let dl = Object.assign({ smart: true, limit: 2, mobile: false }, ls.get("abp.dl", {}));
// pins: kept on purpose ("download for later", outside the limit). fin: finished, with the date.
// arch: archived, keyed to the place's time then: the place is kept, the audio isn't, nothing downloads again until the book is played.
let pins = ls.get("abp.pins", {}), fin = ls.get("abp.fin", {}), arch = ls.get("abp.arch", ls.get("abp.skip", {}));
let finN = ls.get("abp.finN", {}), opts = Object.assign({ countFin: false, sugg: true }, ls.get("abp.opts", {}));
const DAY = 864e5, STALE = 60 * DAY;
const saveDl = () => { ls.set("abp.pins", pins); ls.set("abp.fin", fin); ls.set("abp.arch", arch); ls.set("abp.finN", finN); };
// Started, not finished, and either put away by hand, pushed past the limit, or not played for 60 days.
function isArchived(b, P) { const p = (P || pos())[b.id]; return !!(p && !fin[b.id] && ((arch[b.id] && arch[b.id] >= p.at) || Date.now() - p.at >= STALE)); }
// The smart downloads list: started, not finished, not archived, most recently played first.
function smartList() { const P = pos(); return books.filter(b => P[b.id] && !fin[b.id] && !isArchived(b, P)).sort((a, b) => P[b.id].at - P[a.id].at); }
function markFinished(id) {
  if (fin[id]) return;
  fin[id] = Date.now(); delete arch[id]; delete pins[id];
  if (opts.countFin) finN[id] = (finN[id] || 0) + 1;
  saveDl(); schedSync(1000);
}
function abandon(id) {
  const P = pos(), was = { p: P[id], a: arch[id], f: fin[id] };
  if (cur && cur.b === id) { au.pause(); cur = null; $("deck").hidden = true; clearSession(); }
  delete P[id]; ls.set("abp.pos", P); delete arch[id]; delete fin[id]; saveDl(); schedSync(500);
  const b = byId.get(id);
  toast(`Abandoned “${b ? b.title : "book"}”. It's back to Not started.`, () => {
    const Q = pos(); if (was.p) Q[id] = was.p; ls.set("abp.pos", Q);
    if (was.a) arch[id] = was.a; if (was.f) fin[id] = was.f; saveDl(); schedSync(500); render();
  });
  render();
}
const dayText = t => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const finText = id => `Finished ${dayText(fin[id])}${opts.countFin && finN[id] > 1 ? ` · ${finN[id]} times` : ""}`;
const have = new Map(); // fileId -> Set of block numbers on the phone
let dlMsg = "", dlGen = 0, dlTimer = 0;
const nb = f => Math.ceil(f.s / BLOCK);
const blkKey = (id, i) => new URL(`blk/${id}/${i}`, location.href).href;
const gbText = g => g * 1024 < 1 && g > 0 ? "under 1 MB" : g < 1 ? Math.round(g * 1024) + " MB" : (Math.round(g * 10) / 10) + " GB";
function netOk() { const c = navigator.connection; if (!navigator.onLine) return false; if (dl.mobile || !c || !c.type) return true; return c.type !== "cellular"; }
function bookHave(b) { let n = 0; b.files.forEach(f => { const s = have.get(f.id); if (s) s.forEach(k => { n += Math.min(BLOCK, f.s - k * BLOCK); }); }); return n; }
const dlPct = b => Math.floor(bookHave(b) / b.total * 100);
// commit: archive the books that don't fit (only when actually syncing, not when drawing a preview).
function plan(commit) {
  const P = pos(), out = [];
  const add = (b, f, k, exempt, why) => { if (b && !out.some(x => x.b === b)) out.push({ b, f, k, exempt, why }); };
  if (cur && byId.get(cur.b)) {
    const b = byId.get(cur.b), u = unit(), f = b.files[u.f], bps = au.duration ? f.s / au.duration : 16000;
    add(b, u.f, Math.floor((au.currentTime || u.s) * bps / BLOCK), true, "Playing now");
  }
  Object.keys(pins).forEach(id => add(byId.get(id), 0, 0, true, "Downloaded for later"));
  if (dl.smart) smartList().forEach(b => add(b, Math.min(P[b.id].f || 0, b.files.length - 1), 0, false, "Smart download"));
  const limit = LIMITS[dl.limit] * GB;
  let used = 0, total = 0, firstSmart = true, archived = false;
  const want = [];
  for (const e of out) {
    if (!e.exempt) {
      // A whole book (from the listener's place on) fits, or it's archived. Only the top book may come down in part.
      const rest = e.b.files.slice(e.f).reduce((a, f) => a + f.s, 0);
      if (used + rest > limit && !firstSmart) { e.over = true; e.want = 0; if (commit && P[e.b.id]) { arch[e.b.id] = P[e.b.id].at; archived = true; } continue; }
      firstSmart = false;
    }
    // From where the listener is to the end, then the part already heard.
    const fs = e.b.files, order = [];
    for (let i = e.f; i < fs.length; i++) for (let k = i === e.f ? Math.min(e.k, nb(fs[i]) - 1) : 0; k < nb(fs[i]); k++) order.push([fs[i], k]);
    for (let i = 0; i <= e.f; i++) for (let k = 0; k < (i === e.f ? Math.min(e.k, nb(fs[i])) : nb(fs[i])); k++) order.push([fs[i], k]);
    e.want = 0;
    for (const [f, k] of order) {
      const sz = Math.min(BLOCK, f.s - k * BLOCK);
      // Only smart downloads count towards the limit; the playing book and books kept for later don't.
      if (!e.exempt && used + sz > limit) break;
      if (!e.exempt) used += sz;
      total += sz; e.want += sz; want.push([f, k]);
    }
  }
  if (archived) saveDl();
  return { entries: out, want, used: total, smartUsed: used, limit };
}
function schedSync(ms) { clearTimeout(dlTimer); dlTimer = setTimeout(syncDownloads, ms == null ? 1500 : ms); }
function setDl(m) { dlMsg = m; const el = $("dlMsg"); if (el) el.textContent = m; }
let lastDraw = 0;
function drawDl(force) { if (!force && Date.now() - lastDraw < 1500) return; lastDraw = Date.now(); drawDlBtn(); if (view.page === "settings") dlList(); else if (view.page === "downloads" && !view.b) downloadsView(); else if (view.b && $("dl")) { const b = byId.get(view.b); if (b && pins[b.id]) $("dl").textContent = dlPct(b) < 100 ? `Downloading ${dlPct(b)}%` : "Downloaded ✓"; } }
async function syncDownloads() {
  if (!scanData || !("caches" in window)) return;
  const my = ++dlGen;
  const cache = await caches.open("abp-audio");
  const pl = plan(true), wanted = new Map(pl.want.map(([f, k]) => [blkKey(f.id, k), [f, k]]));
  have.clear();
  for (const r of await cache.keys()) {
    if (!wanted.has(r.url)) { await cache.delete(r); continue; }
    const [f, k] = wanted.get(r.url);
    if (!have.has(f.id)) have.set(f.id, new Set());
    have.get(f.id).add(k);
  }
  drawDl(true);
  const todo = [...wanted].filter(([, [f, k]]) => !(have.get(f.id) && have.get(f.id).has(k)));
  if (!todo.length) { dlProg = null; drawDlBtn(); setDl(pl.want.length ? "Downloads are up to date." : "Nothing to download yet."); return; }
  const tb = todo.reduce((a, [, [f, k]]) => a + Math.min(BLOCK, f.s - k * BLOCK), 0);
  dlProg = { done: 0, total: tb }; drawDlBtn();
  if (navigator.storage && navigator.storage.persist && !ls.get("abp.persistAsked", false)) { ls.set("abp.persistAsked", true); navigator.storage.persist().then(v => ls.set("abp.persist", v)).catch(() => {}); }
  let i = 0, done = 0;
  const worker = async () => {
    while (i < todo.length) {
      if (my !== dlGen) return;
      if (!navigator.onLine) { setDl("Offline. Downloads carry on when you're back online."); return; }
      if (!netOk()) { setDl("Waiting for Wi-Fi."); return; }
      if (!live(90000)) { setDl("Paused until the sign-in is renewed: play a book that isn't downloaded, or tap Refresh."); return; }
      const [key, [f, k]] = todo[i++];
      try {
        const buf = await rangeOf(f.id)(k * BLOCK, Math.min(f.s, (k + 1) * BLOCK) - 1);
        if (my !== dlGen) return;
        await cache.put(key, new Response(buf, { headers: { "Content-Type": "application/octet-stream" } }));
        if (!have.has(f.id)) have.set(f.id, new Set());
        have.get(f.id).add(k); done++; if (dlProg) { dlProg.done += buf.byteLength; drawDlBtn(); }
        setDl(`Downloading: ${gbText((pl.used - (todo.length - done) * BLOCK) / GB)} of ${gbText(pl.used / GB)}`); drawDl();
      } catch (e) { setDl("Downloads paused: " + (/QuotaExceeded/i.test(e.name) ? "the phone is out of space." : "couldn't reach Drive.")); i = todo.length; return; }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (my === dlGen) { dlProg = null; drawDlBtn(); if (done === todo.length) setDl("Downloads are up to date."); }
  drawDl(true);
}
addEventListener("online", () => schedSync(500));
if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener("change", () => schedSync(500));
setInterval(() => { if (!document.hidden || !au.paused) schedSync(0); }, 5 * 60000);

const onPhone = () => [...byId.values()].reduce((a, b) => a + bookHave(b), 0);
function dlList() {
  const el = $("dlUse"); if (!el) return;
  const pl = plan();
  el.textContent = `${gbText(onPhone() / GB)} on this phone. Smart downloads use ${gbText(pl.smartUsed / GB)} of ${gbText(LIMITS[dl.limit])}; the book playing and books downloaded for later don't count towards it.`;
}
function settingsView() {
  $("bar").hidden = true;
  $("hd").innerHTML = `<button class="back" id="bk">← Library</button><h1>Settings</h1><p>Downloads and sharing on this phone.</p><div style="height:22px"></div>`;
  const u = user();
  $("main").innerHTML = `<h2>Downloads</h2>
    <label class="tg"><input type="checkbox" id="oSmart" ${dl.smart ? "checked" : ""}><span><b>Smart downloads</b><small>Keeps the books you've started on this phone, most recent first, so replays and resumes don't use Drive.</small></span></label>
    <label class="tg col"><span><b>Space for smart downloads: <span id="oLimV">${gbText(LIMITS[dl.limit])}</span></b></span><input type="range" id="oLim" min="0" max="${LIMITS.length - 1}" step="1" value="${dl.limit}" aria-label="Space for smart downloads"></label>
    <label class="tg"><input type="checkbox" id="oMob" ${dl.mobile ? "checked" : ""}><span><b>Download over mobile data</b><small>Off: downloads wait for Wi-Fi. Playing always works.</small></span></label>
    <p class="small" id="dlMsg">${esc(dlMsg)}</p><p class="small" id="dlUse"></p>
    <p><button class="btn" id="goDl">See all downloads</button></p>
    <h2>Finished books</h2>
    <label class="tg"><input type="checkbox" id="oCount" ${opts.countFin ? "checked" : ""}><span><b>Count how many times I finish a book</b><small>Off: a finished book just shows “Finished” and the date.</small></span></label>
    <h2>Suggestions</h2>
    <label class="tg"><input type="checkbox" id="oSug" ${opts.sugg ? "checked" : ""}><span><b>Suggest books to start</b><small>Up to 10 a day at the top of Audiobooks, picked from books you haven't started.</small></span></label>
    ${Object.keys(sugNo).length ? `<p><button class="btn" id="sugReset">Bring back ${Object.keys(sugNo).length} dismissed ${Object.keys(sugNo).length > 1 ? "books" : "book"}</button></p>` : ""}
    <h2>Lock screen controls</h2><p class="small" id="msInfo">${!("mediaSession" in navigator) ? "This browser doesn't offer lock-screen controls. Try Chrome." : msLast ? `Last button pressed on the lock screen, notification or headphones: <b>${esc(MS_NAMES[msLast.a] || msLast.a)}</b>, ${esc(new Date(msLast.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}.` : "No lock-screen, notification or headphone button has reached the app yet. If the buttons there don't respond, play a book, press one, then check here."}</p>
    <h2>Fixes to titles and authors</h2><p class="small">${corr.canWrite ? `Your fixes are saved to a shared list in the Audiobooks folder (${esc(CORR_NAME)}), so everyone you share the folder with sees them.` : "Fixes from the folder owner reach everyone. Your own fixes stay on this phone."} ${Object.keys(shared.b).length + Object.keys(shared.mv).length} shared, ${Object.keys(ed.b).length + Object.keys(ed.mv).length} on this phone only.</p>
    <h2>Account</h2><p class="small">Signed in${u && u.email ? " as " + esc(u.email) : ""}. The app can read your Drive${hasFileScope() ? " and save its own fixes file" : ""}; it never changes your audio.</p>
    <p class="small">Downloads ${ls.get("abp.persist", false) ? "are protected from being cleared when the phone runs low on space." : "may be cleared by the browser if the phone runs very low on space."}</p>`;
  $("bk").onclick = () => { view.page = view.from === "downloads" ? "downloads" : ""; view.from = ""; render(); };
  const save = () => { ls.set("abp.dl", dl); schedSync(300); dlList(); };
  $("oSmart").onchange = e => { dl.smart = e.target.checked; save(); };
  $("oLim").oninput = e => { dl.limit = +e.target.value; $("oLimV").textContent = gbText(LIMITS[dl.limit]); dlList(); };
  $("oLim").onchange = save;
  $("oMob").onchange = e => { dl.mobile = e.target.checked; save(); };
  $("goDl").onclick = openDownloads;
  $("oCount").onchange = e => { opts.countFin = e.target.checked; ls.set("abp.opts", opts); };
  $("oSug").onchange = e => { opts.sugg = e.target.checked; ls.set("abp.opts", opts); };
  if ($("sugReset")) $("sugReset").onclick = () => { sugNo = {}; ls.set("abp.sugNo", sugNo); ls.set("abp.sug", null); settingsView(); toast("Dismissed books can be suggested again."); };
  dlList();
}

/* ---- All downloads: everything on this phone, the smart downloads list, books kept for later, and the archive. ---- */
function dlRow(b, why, acts) {
  const col = b.kind === "music" ? `hsl(${hue(b.author)} 40% 45%)` : gcol(b.genre), pc = dlPct(b);
  return `<li style="--g:${col}"><div><button class="lnk" data-open="${esc(b.id)}"><b>${esc(b.title)}</b></button><span class="small">${esc(b.author)} · ${why}</span>
    ${acts !== null ? `<span class="prog"><i style="width:${pc}%"></i></span>` : ""}</div><div class="acts">${acts || ""}</div></li>`;
}
const sizeText = b => `${gbText(bookHave(b) / GB)} of ${gbText(b.total / GB)}`;
function downloadsView() {
  $("bar").hidden = true;
  const pl = plan(), P = pos();
  const playing = pl.entries.find(e => e.why === "Playing now");
  const smart = pl.entries.filter(e => !e.exempt);
  const later = Object.keys(pins).map(id => byId.get(id)).filter(Boolean).sort((a, b) => coll.compare(sortTitle(a.title), sortTitle(b.title)));
  const archived = books.filter(b => isArchived(b, P)).sort((a, b) => P[b.id].at - P[a.id].at);
  const where = b => { const p = P[b.id], u = p && b.units[unitAt(b, p.f, p.t)]; return u ? `${u.label}${b.units.length > 1 ? " of " + b.units.length : ""}` : ""; };
  const status = b => fin[b.id] ? "Finished" : P[b.id] ? "In progress" : b.kind === "music" ? "Album" : "Not started";
  const back = (SOURCES.find(x => x.type === view.tab) || SOURCES[0]).label;
  $("hd").innerHTML = `<button class="back" id="bk">← ${esc(back)}</button><h1>Downloads</h1>
    <div class="stats"><div><b>${gbText(onPhone() / GB)}</b>on this phone</div><div><b>${gbText(pl.smartUsed / GB)}</b>of ${gbText(LIMITS[dl.limit])} smart</div>
    <span class="status" id="dlMsg">${esc(dlMsg)}</span><button class="btn" id="dset">Settings</button></div><div style="height:22px"></div>`;
  let h = "";
  if (playing) h += `<h2>Playing now</h2><ul class="dls">${dlRow(playing.b, `${status(playing.b)} · ${sizeText(playing.b)}`, "")}</ul>`;
  h += `<h2>Smart downloads</h2><p class="small help">Books you're listening to download automatically on Wi-Fi, most recent first, up to your storage limit. Finished books are removed. Books you haven't played in 60 days move to Archived, keeping your place.</p>`;
  h += !dl.smart ? `<p class="small">Smart downloads are off in Settings.</p>`
    : smart.length ? `<ul class="dls">${smart.map(e => dlRow(e.b, e.over ? "Doesn't fit the limit: moves to Archived" : `${where(e.b)} · ${sizeText(e.b)}`,
        `<button class="btn" data-arch="${esc(e.b.id)}">Remove</button><button class="btn" data-ab="${esc(e.b.id)}">Abandon</button>`)).join("")}</ul>`
    : `<p class="small">Books you start show up here and download automatically, up to ${gbText(LIMITS[dl.limit])}.</p>`;
  h += `<h2>Downloaded for later <small>outside the limit</small></h2>`;
  h += later.length ? `<ul class="dls">${later.map(b => dlRow(b, `${status(b)} · ${sizeText(b)}`, `<button class="btn" data-unpin="${esc(b.id)}">Remove</button>`)).join("")}</ul>`
    : `<p class="small">Tap Download on a book or album to keep it here.</p>`;
  h += `<h2>Archived <small>place kept, audio removed</small></h2>`;
  h += archived.length ? `<ul class="dls">${archived.map(b => dlRow(b, `${where(b)} · last played ${dayText(P[b.id].at)}`,
        `<button class="btn" data-res="${esc(b.id)}">Resume</button><button class="btn" data-ab="${esc(b.id)}">Abandon</button>`)).join("")}</ul>`
    : `<p class="small">Books you stop listening to for 60 days, remove by hand, or that no longer fit go here with their place kept.</p>`;
  $("main").innerHTML = h;
  $("bk").onclick = () => { view.page = ""; render(); scrollTo(0, 0); };
  $("dset").onclick = () => { view.page = "settings"; view.from = "downloads"; render(); scrollTo(0, 0); };
  $("main").onclick = e => {
    const t = e.target.closest("button"); if (!t) return;
    const d = t.dataset, id = d.open || d.arch || d.unpin || d.res || d.ab;
    if (d.open) return go(id);
    if (d.ab) return abandon(id);
    if (d.res) { const b = byId.get(id), p = pos()[id]; if (b && p) { start(id, unitAt(b, p.f, p.t), p.t); schedSync(500); downloadsView(); } return; }
    if (d.arch) {
      const p = pos()[id]; if (p) arch[id] = p.at; saveDl(); schedSync(0); downloadsView();
      return toast("Moved to Archived. Your place is kept.", () => { delete arch[id]; saveDl(); schedSync(0); downloadsView(); });
    }
    if (d.unpin) {
      // Removing by hand also takes a started book off the smart downloads list.
      const p = pos()[id], wasA = arch[id]; delete pins[id]; if (p && !fin[id]) arch[id] = p.at; saveDl(); schedSync(0); downloadsView();
      return toast("Removed from this phone.", () => { pins[id] = 1; if (wasA) arch[id] = wasA; else delete arch[id]; saveDl(); schedSync(0); downloadsView(); });
    }
  };
}

/* ================= Player ================= */
const au = $("au");
let cur = null, sleepAt = 0, sleepEnd = false, dragging = false;
const src = f => `stream/${encodeURIComponent(f.id)}?sz=${f.s}&mt=${encodeURIComponent(f.mt)}`;
function unitAt(b, f, t) { let k = 0; b.units.forEach((u, i) => { if (u.f < f || (u.f === f && u.s <= (t || 0) + 0.5)) k = i; }); return k; }
const unit = () => cur && byId.get(cur.b) && byId.get(cur.b).units[cur.u];
function labels() {
  const b = byId.get(cur.b), u = unit(), music = b.kind === "music";
  $("nowB").textContent = music ? u.label : b.title;
  $("nowC").textContent = music ? `${b.author} · ${b.title}` : b.units.length > 1 ? `${u.label} of ${b.units.length}` : b.author;
  const art = $("nowArt");
  if (b.cover && art.getAttribute("src") !== b.cover) art.outerHTML = `<img id="nowArt" src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">`;
  else if (!b.cover && art.tagName === "IMG") art.outerHTML = `<span id="nowArt" class="ph"></span>`;
  if ("mediaSession" in navigator) {
    try {
      // Lock screen and notification: book (and chapter) as the title, author underneath, chapter number as the album line.
      const icon = new URL("icon-512.png", location.href).href;
      navigator.mediaSession.metadata = new MediaMetadata({ title: music ? u.label : b.units.length > 1 ? `${b.title}: ${u.label}` : b.title, artist: b.author,
        album: music ? b.title : b.units.length > 1 ? `Chapter ${cur.u + 1} of ${b.units.length}` : b.title,
        artwork: b.cover ? [{ src: new URL(b.cover, location.href).href, sizes: "512x512" }, { src: icon, sizes: "512x512", type: "image/png" }] : [{ src: icon, sizes: "512x512", type: "image/png" }] });
    } catch (e) {}
  }
  if (view.b === cur.b) bookView();
}
// A book that isn't all on the phone streams from Drive: make sure the sign-in has 40 minutes left first,
// so the stream (and the download that follows it) isn't cut off soon after.
function start(bid, ui, tFile) {
  const b = byId.get(bid); if (!b || !b.units[ui]) return;
  if (dlPct(b) < 100) return withDrive(40 * 60000, () => startNow(bid, ui, tFile));
  startNow(bid, ui, tFile);
}
function startNow(bid, ui, tFile) {
  const b = byId.get(bid); if (!b || !b.units[ui]) return;
  const u = b.units[ui], f = b.files[u.f], t = tFile != null ? tFile : u.s;
  $("deck").hidden = false; $("renewBox").innerHTML = "";
  if (!swOk) { $("nowB").textContent = b.title; $("nowC").textContent = "This browser can't stream from Drive here. Try Chrome, or reload the page once."; return; }
  cur = { b: bid, u: ui };
  if (fin[bid]) { delete fin[bid]; ls.set("abp.fin", fin); }
  // Music always plays at normal speed; the speed setting is for books.
  const rate = () => b.kind === "music" ? 1 : +$("spd").value;
  au.playbackRate = rate();
  if (au.dataset.file !== f.id) {
    au.dataset.file = f.id; au.src = src(f);
    const seekTo = () => { au.removeEventListener("loadedmetadata", seekTo); if (t) au.currentTime = t; au.playbackRate = rate(); };
    au.addEventListener("loadedmetadata", seekTo);
  } else au.currentTime = t;
  au.play().catch(() => {});
  savePos(true, t); labels();
}
function step(d) { if (!cur) return; const b = byId.get(cur.b), n = cur.u + d; if (n >= 0 && n < b.units.length) start(cur.b, n); }
function savePos(force, t) {
  if (!cur) return;
  const b = byId.get(cur.b), u = unit(); if (!b || !u) return;
  const P = pos();
  P[cur.b] = { f: u.f, t: t != null ? t : au.currentTime || 0, d: au.duration || 0, at: Date.now() };
  ls.set("abp.pos", P);
}
au.addEventListener("timeupdate", () => {
  const u = unit(); if (!u) return;
  if (u.e != null && au.currentTime >= u.e - 0.05) {
    const b = byId.get(cur.b);
    if (sleepEnd) { au.pause(); sleepEnd = false; $("slp").value = "0"; sleepLabel(); }
    if (cur.u + 1 < b.units.length && b.units[cur.u + 1].f === u.f) { cur.u++; labels(); }
  }
  const uu = unit(), dur = (uu.e != null ? uu.e : au.duration) - uu.s, rel = au.currentTime - uu.s;
  if (!dragging && dur > 0) $("seek").value = Math.round(rel / dur * 1000);
  $("tCur").textContent = fmt(rel); $("tDur").textContent = fmt(dur);
  $("mbar").style.width = (dur > 0 ? Math.min(100, rel / dur * 100) : 0) + "%";
  if (Date.now() - (au._saved || 0) > 5000) { au._saved = Date.now(); savePos(); }
  if (sleepAt && Date.now() >= sleepAt) { au.pause(); sleepAt = 0; $("slp").value = "0"; }
  sleepLabel();
  if ("mediaSession" in navigator && navigator.mediaSession.setPositionState && dur > 0 && isFinite(dur)) {
    try { navigator.mediaSession.setPositionState({ duration: dur, position: Math.min(dur, Math.max(0, rel)), playbackRate: au.playbackRate }); } catch (e) {}
  }
});
// A book counts as finished in its last few minutes (closing credits), not only at the very end.
au.addEventListener("timeupdate", () => {
  if (!cur || !au.duration) return;
  const b = byId.get(cur.b), u = unit();
  if (!b || !u || b.kind === "music" || fin[b.id] || u.f !== b.files.length - 1) return;
  const left = (u.e != null ? Math.min(u.e, au.duration) : au.duration) - au.currentTime;
  if (b.units.indexOf(u) === b.units.length - 1 && left <= Math.min(150, au.duration * 0.1)) { markFinished(b.id); if (view.b === b.id) bookView(); }
});
au.addEventListener("ended", () => {
  if (!cur) return;
  const b = byId.get(cur.b);
  if (sleepEnd) { sleepEnd = false; $("slp").value = "0"; sleepLabel(); if (cur.u + 1 < b.units.length) { const nu = cur.u + 1, f = b.files[b.units[nu].f]; cur.u = nu; au.dataset.file = f.id; au.src = src(f); savePos(true, 0); labels(); } return; }
  if (cur.u + 1 < b.units.length) step(1);
  else if (b.kind === "music") {
    // End of the album: nothing to remember, and a downloaded album stays downloaded.
    const P = pos(); delete P[cur.b]; ls.set("abp.pos", P);
    $("nowC").textContent = "End of album"; cur = null; schedSync(1000);
  } else {
    // Finished: forget the place and let the book's downloads go.
    const id = cur.b, P = pos(); delete P[id]; ls.set("abp.pos", P);
    markFinished(id); cur = null; $("nowC").textContent = "Finished"; schedSync(1000);
    if (view.b === id) bookView();
  }
});
const ppIcon = () => {
  $("ppI").innerHTML = $("mppI").innerHTML = au.paused ? '<path d="M8 5v14l11-7z"/>' : '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>';
  $("pp").setAttribute("aria-label", au.paused ? "Play" : "Pause"); $("mpp").setAttribute("aria-label", au.paused ? "Play" : "Pause");
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = au.paused ? "paused" : "playing";
  if (view.b && cur && view.b === cur.b && $("pl")) $("pl").textContent = au.paused ? "Resume" : "Playing";
};
au.addEventListener("play", ppIcon);
au.addEventListener("playing", () => schedSync(2000));
au.addEventListener("pause", () => { ppIcon(); savePos(); });
au.addEventListener("error", () => {
  if (!cur || !au.getAttribute("src")) return;
  const at = { b: cur.b, u: cur.u, t: au.currentTime || (pos()[cur.b] || {}).t || 0 };
  // Still signed in (a dropped connection, not an expired sign-in): pick up again once, without asking.
  if (live() && Date.now() - (au._retry || 0) > 30000) { au._retry = Date.now(); au.dataset.file = ""; return startNow(at.b, at.u, at.t); }
  $("renewBox").innerHTML = `<button class="renew" id="renew">Sign-in needs renewing. Tap to keep listening</button>`;
  $("renew").onclick = () => signIn("").then(() => { au.dataset.file = ""; start(at.b, at.u, at.t); }).catch(e => { $("renewBox").textContent = e.message; });
});
// Nothing playing any more: take the controls off the lock screen.
function clearSession() { if ("mediaSession" in navigator) { try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = "none"; } catch (e) {} } }
const playPause = () => { if (!cur) return; au.paused ? au.play().catch(() => {}) : au.pause(); };
const skipBy = s => { const u = unit(); if (!u) return; const end = u.e != null ? u.e : (au.duration || 1e9); au.currentTime = Math.max(0, Math.min(end - 0.2, au.currentTime + s)); };
$("pp").onclick = playPause;
$("rew").onclick = () => skipBy(-30);
$("fwd").onclick = () => skipBy(30);
$("prev").onclick = () => { const u = unit(); if (!u) return; au.currentTime - u.s > 5 ? (au.currentTime = u.s) : step(-1); };
$("next").onclick = () => step(1);
$("nowT").onclick = () => cur && go(cur.b);
// Mini player: a slim bar (cover, title, play/pause) so the library can be browsed while a book plays.
let mini = ls.get("abp.mini", false);
function setMini(v) {
  mini = !!v; ls.set("abp.mini", mini);
  $("deck").classList.toggle("mini", mini); document.body.classList.toggle("mini-on", mini);
  $("fold").setAttribute("aria-label", mini ? "Expand player" : "Minimize player");
  $("nowT").title = mini ? "Expand player" : "Open this book";
}
setMini(mini);
$("fold").onclick = e => { e.stopPropagation(); setMini(!mini); };
$("mpp").onclick = e => { e.stopPropagation(); playPause(); };
// In the mini bar, a tap anywhere but play/pause opens the full player.
$("deck").addEventListener("click", e => { if (mini && !e.target.closest("#mpp,#fold")) { e.stopPropagation(); setMini(false); } }, true);
// Moving the page (scrolling, swiping the shelf or the covers) folds the full player down to the
// mini bar, so it never sits over what you're looking at. A tap on the bar opens it again.
let mvT = null;
const foldOnMove = () => { if (!mini && !$("deck").hidden) setMini(true); };
document.addEventListener("touchstart", e => { mvT = e.target.closest("#deck,.sv") ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true, capture: true });
document.addEventListener("touchmove", e => {
  if (!mvT) return; const t = e.touches[0];
  if (Math.hypot(t.clientX - mvT.x, t.clientY - mvT.y) > 24) { mvT = null; foldOnMove(); }
}, { passive: true, capture: true });
document.addEventListener("wheel", e => { if (!e.target.closest("#deck,.sv") && Math.abs(e.deltaY) + Math.abs(e.deltaX) > 4) foldOnMove(); }, { passive: true, capture: true });
// Swipe up to expand, swipe down on the top row to minimize.
let swY = null;
$("deck").addEventListener("touchstart", e => { swY = e.target.closest("#seek,select") ? null : e.touches[0].clientY; }, { passive: true });
$("deck").addEventListener("touchend", e => {
  if (swY == null) return; const dy = e.changedTouches[0].clientY - swY; swY = null;
  if (mini && dy < -30) setMini(false); else if (!mini && dy > 40) setMini(true);
}, { passive: true });
$("seek").addEventListener("input", () => { dragging = true; const u = unit(); if (u) { const dur = (u.e != null ? u.e : au.duration) - u.s; $("tCur").textContent = fmt($("seek").value / 1000 * dur); } });
$("seek").addEventListener("change", () => { dragging = false; const u = unit(); if (u) { const dur = (u.e != null ? u.e : au.duration) - u.s; if (dur > 0) au.currentTime = u.s + $("seek").value / 1000 * dur; } });
$("spd").value = String(ls.get("abp.spd", "1"));
$("spd").onchange = e => { const b = cur && byId.get(cur.b); if (!(b && b.kind === "music")) au.playbackRate = +e.target.value; ls.set("abp.spd", e.target.value); };
function sleepLabel() { $("sleepL").textContent = sleepEnd ? "Sleep: end of chapter" : sleepAt ? "Sleep in " + fmt((sleepAt - Date.now()) / 1000) : ""; }
$("slp").onchange = e => { const v = +e.target.value; sleepEnd = v === -1; sleepAt = v > 0 ? Date.now() + v * 60000 : 0; sleepLabel(); };
// Lock-screen, notification-shade and headphone controls.
// Each press is noted (Settings shows the last one), so a phone can show whether its buttons reach the app.
let msLast = ls.get("abp.msLast", null);
const MS_NAMES = { play: "Play", pause: "Pause", stop: "Stop", seekbackward: "Back", seekforward: "Forward", previoustrack: "Previous chapter", nexttrack: "Next chapter", seekto: "Scrub" };
const msNote = a => { msLast = { a, at: Date.now() }; ls.set("abp.msLast", msLast); };
const msState = v => { try { navigator.mediaSession.playbackState = v; } catch (e) {} };
// Play from the lock screen. If the stream broke while the phone was locked (a dropped connection),
// start it again from the same place rather than doing nothing.
function msPlay() {
  if (!cur) { const last = Object.entries(pos()).sort((x, y) => y[1].at - x[1].at)[0], b = last && byId.get(last[0]); if (b && !fin[b.id]) start(b.id, unitAt(b, last[1].f, last[1].t), last[1].t); return; }
  msState("playing");
  if (au.error || !au.getAttribute("src")) { const b = byId.get(cur.b), t = au.currentTime || (pos()[cur.b] || {}).t || 0; au.dataset.file = ""; return start(cur.b, b ? unitAt(b, (b.units[cur.u] || {}).f || 0, t) : cur.u, t); }
  au.play().catch(() => { msState("paused"); });
}
if ("mediaSession" in navigator) {
  const m = navigator.mediaSession;
  const wrap = (a, f) => d => { msNote(a); f(d); };
  [["play", msPlay], ["pause", () => { msState("paused"); au.pause(); }], ["stop", () => { msState("paused"); au.pause(); }],
   ["seekbackward", d => skipBy(-((d && d.seekOffset) || 30))], ["seekforward", d => skipBy((d && d.seekOffset) || 30)], ["previoustrack", () => $("prev").click()], ["nexttrack", () => step(1)],
   ["seekto", d => { const u = unit(); if (!u || d.seekTime == null) return; const t = u.s + d.seekTime; if (d.fastSeek && au.fastSeek) au.fastSeek(t); else au.currentTime = t; }]]
    .forEach(([a, f]) => { try { m.setActionHandler(a, wrap(a, f)); } catch (e) {} });
}
addEventListener("pagehide", () => savePos());
document.addEventListener("visibilitychange", () => { if (document.hidden) savePos(); });

/* ================= Start-up ================= */
function signInView(msg) {
  $("bar").hidden = true;
  $("hd").innerHTML = `${tabs()}<h1>Library</h1><p>Sign in with the Google account the Media Library folder is shared with.</p><div style="height:22px"></div>`;
  $("main").innerHTML = `${msg ? `<div class="err">${esc(msg)}</div>` : ""}<p style="margin-top:18px"><button class="btn pri" id="si">Sign in with Google</button></p>
    <p class="small">The library only asks to <b>read</b> your Drive, so it can't change or delete anything. Google may warn that the app isn't verified. It's a private app: choose Advanced, then continue.</p>`;
  $("si").onclick = () => signIn(user() ? "" : "select_account").then(() => refresh(!scanData)).catch(e => signInView(e.message));
}
let scanning = false;
async function refresh(force) {
  if (!live()) {
    if (!scanData) return signInView("");
    rebuild(); render(); schedSync(1000); return;
  }
  await shareTok(); await swReady;
  if (!user()) drive("/about", { fields: "user(emailAddress)" }).then(j => ls.set("abp.user", { email: j.user.emailAddress })).catch(() => {});
  if (scanData) fetchCorrections().then(() => { rebuild(); softRender(); });
  probeLibrary();
  rebuild(); render(); schedSync(2000);
  const stale = !scanData || scanData.v !== SCAN_V || Date.now() - scanData.at > RESCAN_H * 3600e3;
  if ((force || stale) && !scanning) {
    scanning = true;
    try {
      // Show books as they are found while there is no finished list yet; save them as we go,
      // so closing the app partway picks up where it left off (tags already read are kept).
      const firstTime = !scanData || !scanData.at;
      scanData = await scan(setStatus, firstTime ? d => { scanData = d; ls.set("abp.scan", d); rebuild(); softRender(); } : null);
      ls.set("abp.scan", scanData); setStatus(""); rebuild(); softRender();
      await fetchCorrections(); rebuild(); softRender();
    } catch (e) {
      setStatus("");
      if (e.code === 401) { tok = null; ls.set("abp.tok", null); scanning = false; return signInView("Your sign-in ran out. Sign in again."); }
      if (!scanData) {
        $("main").innerHTML = `<div class="err"><b>Couldn't read the Audiobooks folder.</b><br><code>${esc(e.message)}</code><br>${e.code === 404 ? "This Google account doesn't have access to the folder. Ask Nick to share the Media Library folder with this account." : "Check your connection and try again."}</div><p><button class="btn" id="again">Try again</button></p>`;
        $("again").onclick = () => refresh(true);
      } else setStatus("Couldn't check Drive just now.");
    }
    scanning = false;
  } else quickCheck();
  lookupAll(); schedSync(1000);
}
// Between full scans (every few hours), a quick look each time the app opens or comes back to the front:
// list the folders the last scan saw (about 40 to a request) and scan again if there's an audio file or a
// folder it didn't see, or a file that was replaced. A new book then shows up without tapping Refresh.
let lastQuick = 0;
async function quickCheck() {
  if (!scanData || !scanData.at || !scanData.fids || scanning || !live() || Date.now() - lastQuick < 120e3) return;
  lastQuick = Date.now();
  const known = new Set(), fset = new Set(scanData.fids);
  scanData.books.forEach(b => b.files.forEach(f => known.add(f.id)));
  try {
    for (let i = 0; i < scanData.fids.length; i += 40) {
      const ids = scanData.fids.slice(i, i + 40); let pt = "";
      do {
        const p = { q: `(${ids.map(id => `'${id}' in parents`).join(" or ")}) and trashed=false`, fields: "nextPageToken,files(id,name,mimeType,modifiedTime)", pageSize: "1000" };
        if (pt) p.pageToken = pt;
        const j = await drive("/files", p);
        const fresh = (j.files || []).find(f => f.mimeType === FOLDER ? !fset.has(f.id) : isAudio(f) && (!known.has(f.id) || (tagCache[f.id] && tagCache[f.id].m && tagCache[f.id].m !== f.modifiedTime)));
        if (fresh) { lastQuick = 0; return refresh(true); }
        pt = j.nextPageToken || "";
      } while (pt);
    }
  } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && view.tab === "audio") quickCheck(); });
try { localStorage.removeItem("abp.lib"); } catch (e) {}
const h = location.hash.slice(1);
rebuild();
if (h && byId.has(h)) view.b = h;
if (scanData || live()) refresh(false); else signInView("");
// Test hook: lets the automated tests reach internals. Harmless in normal use.
window.__lib = { sugGo: i => sugGo(i, sugList.length), get books() { return books; }, sug: () => sugList.map(x => x.b.title + " — " + x.why), shelves: () => shelves(shown()), view, get cur() { return cur; }, scan: () => scanData, unitsOf };
})();
