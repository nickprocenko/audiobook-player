/* Media library service worker.
   - stream/<fileId>?sz=<bytes>&mt=<mime>: audio for the <audio> element, played from the phone's
     downloads (2 MB blocks the app keeps in the "abp-audio" cache). A block that isn't on the phone
     is fetched from the Drive API with the signed-in person's token and kept; the app decides which
     blocks stay (smart downloads up to the size limit, books kept on purpose, the book playing).
   - img/<fileId>?mt=<mime>: cover images from Drive, cached for good.
   - The app's own files: network first, cache when offline, so the app opens without a connection. */
const VERSION = "v4";
const API = "https://www.googleapis.com/drive/v3/files/";
const BLOCK = 2 * 1024 * 1024;
const SHELL = ["./", "index.html", "app.js", "meta.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "vendor/pdfjs/pdf.min.mjs", "vendor/pdfjs/pdf.worker.min.mjs"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open("shell-" + VERSION).then(c => c.addAll(SHELL)).catch(() => {}));
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("shell-") && k !== "shell-" + VERSION) await caches.delete(k);
  await self.clients.claim();
})()));

async function token() {
  const m = await (await caches.open("abp-auth")).match("tok");
  return m ? m.text() : "";
}

async function driveRange(id, a, b) {
  const t = await token();
  if (!t) return { status: 401 };
  let r;
  try {
    r = await fetch(API + encodeURIComponent(id) + "?alt=media", { headers: { Authorization: "Bearer " + t, Range: `bytes=${a}-${b}` } });
  } catch (e) { return { status: 504 }; }
  if (!r.ok) return { status: r.status };
  return { status: 200, buf: await r.arrayBuffer() };
}

const inflight = new Map();
async function getBlock(id, size, i) {
  const key = `blk/${id}/${i}`;
  const cache = await caches.open("abp-audio");
  const hit = await cache.match(key);
  if (hit) return { status: 200, buf: await hit.arrayBuffer() };
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    const a = i * BLOCK, b = Math.min(size, a + BLOCK) - 1;
    const r = await driveRange(id, a, b);
    if (r.status === 200) await cache.put(key, new Response(r.buf, { headers: { "Content-Type": "application/octet-stream" } }));
    return r;
  })();
  inflight.set(key, p);
  try { return await p; } finally { inflight.delete(key); }
}

async function stream(req, u, base) {
  const id = decodeURIComponent(u.pathname.slice(base.length));
  const size = +u.searchParams.get("sz") || 0;
  const mime = u.searchParams.get("mt") || "audio/mpeg";
  if (!size) return new Response("Unknown size", { status: 400 });
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  let a = 0, want = size - 1;
  if (m) {
    if (m[1] === "") a = Math.max(0, size - +m[2]);
    else { a = +m[1]; if (m[2] !== "") want = Math.min(+m[2], size - 1); }
  }
  if (a >= size) return new Response("", { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  // Answer with the rest of the block that holds the start; the player asks again for the next part.
  const i = Math.floor(a / BLOCK);
  const r = await getBlock(id, size, i);
  if (r.status !== 200) return new Response("Drive error", { status: r.status });
  const blockStart = i * BLOCK, b = Math.min(want, blockStart + r.buf.byteLength - 1);
  const body = r.buf.slice(a - blockStart, b - blockStart + 1);
  return new Response(body, { status: 206, headers: {
    "Content-Type": mime, "Accept-Ranges": "bytes", "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": String(body.byteLength) } });
}

async function image(u, base) {
  const id = decodeURIComponent(u.pathname.slice(base.length));
  const cache = await caches.open("abp-img");
  const key = "img/" + id;
  const hit = await cache.match(key);
  if (hit) return hit;
  const t = await token();
  if (!t) return new Response("", { status: 401 });
  let r;
  try { r = await fetch(API + encodeURIComponent(id) + "?alt=media", { headers: { Authorization: "Bearer " + t } }); }
  catch (e) { return new Response("", { status: 504 }); }
  if (!r.ok) return new Response("", { status: r.status });
  const res = new Response(await r.blob(), { headers: { "Content-Type": u.searchParams.get("mt") || "image/jpeg", "Cache-Control": "max-age=31536000" } });
  await cache.put(key, res.clone());
  return res;
}

async function shell(req) {
  const c = await caches.open("shell-" + VERSION);
  try {
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (e) {
    return (await c.match(req, { ignoreSearch: true })) || (await c.match("index.html")) || Response.error();
  }
}

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  const scope = new URL(self.registration.scope).pathname;
  if (u.origin !== location.origin || !u.pathname.startsWith(scope)) return;
  if (u.pathname.startsWith(scope + "stream/")) return e.respondWith(stream(e.request, u, scope + "stream/"));
  if (u.pathname.startsWith(scope + "img/")) return e.respondWith(image(u, scope + "img/"));
  if (e.request.method === "GET") e.respondWith(shell(e.request));
});
