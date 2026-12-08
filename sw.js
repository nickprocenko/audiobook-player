/* Audiobook player service worker.
   The <audio> element asks for ./stream/<fileId>?sz=<bytes>&mt=<mime>.
   This worker forwards that to the Drive API with the signed-in person's token,
   passing the Range header through so seeking and streaming work. */
const API = "https://www.googleapis.com/drive/v3/files/";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

async function token() {
  const c = await caches.open("abp-auth");
  const m = await c.match("tok");
  return m ? m.text() : "";
}

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  const scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname + "stream/")) return;
  e.respondWith(stream(e.request, u, scope));
});

async function stream(req, u, scope) {
  const id = decodeURIComponent(u.pathname.slice((scope.pathname + "stream/").length));
  const size = +u.searchParams.get("sz") || 0;
  const mime = u.searchParams.get("mt") || "audio/mpeg";
  const t = await token();
  if (!t) return new Response("Not signed in", { status: 401 });

  const range = req.headers.get("range");
  const h = { Authorization: "Bearer " + t };
  if (range) h.Range = range;
  let r;
  try {
    r = await fetch(API + encodeURIComponent(id) + "?alt=media", { headers: h, mode: "cors" });
  } catch (err) {
    return new Response("Network error", { status: 504 });
  }
  if (!r.ok) return new Response(r.statusText || "Drive error", { status: r.status });

  // Rebuild the headers the media element needs: CORS hides Content-Range, so work it out from the known size.
  const out = new Headers({ "Content-Type": mime, "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (r.status === 206 && m && size) {
    const a = m[1] === "" ? Math.max(0, size - +m[2]) : +m[1];
    const b = m[1] !== "" && m[2] !== "" ? Math.min(+m[2], size - 1) : size - 1;
    out.set("Content-Range", `bytes ${a}-${b}/${size}`);
    out.set("Content-Length", String(b - a + 1));
    return new Response(r.body, { status: 206, headers: out });
  }
  if (size) out.set("Content-Length", String(size));
  return new Response(r.body, { status: 200, headers: out });
}
