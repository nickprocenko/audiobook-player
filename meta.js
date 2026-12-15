/* Reads tags and chapter marks from audio files on Drive without downloading them:
   only the bytes needed are fetched, in 64 KB ranges.
   MP3: ID3v2 tags (title, album, artist, genre, track) and CHAP chapter frames.
   M4B/M4A: iTunes tags (ilst), Nero chapters (chpl) and QuickTime chapter tracks. */
(function () {
  const BLK = 65536;

  // Random-access reader over one Drive file. fetchRange(a, b) resolves to bytes a..b inclusive.
  function reader(size, fetchRange) {
    const blocks = new Map();
    let reads = 0;
    async function block(i) {
      if (!blocks.has(i)) {
        if (++reads > 250) throw new Error("too many reads");
        const a = i * BLK, b = Math.min(size, a + BLK) - 1;
        blocks.set(i, fetchRange(a, b).then(buf => new Uint8Array(buf)));
      }
      return blocks.get(i);
    }
    return {
      size,
      // One request for a longer stretch (chapter names stored together), outside the block cache.
      async span(off, len) { if (++reads > 250) throw new Error("too many reads"); len = Math.max(0, Math.min(len, size - off)); return new Uint8Array(await fetchRange(off, off + len - 1)); },
      async read(off, len) {
        len = Math.max(0, Math.min(len, size - off));
        const out = new Uint8Array(len);
        // Ask for every block the read needs at once, not one after another.
        const first = Math.floor(off / BLK), last = Math.floor((off + Math.max(len, 1) - 1) / BLK);
        if (last > first) await Promise.all(Array.from({ length: last - first + 1 }, (_, k) => block(first + k)));
        let p = 0;
        while (p < len) {
          const at = off + p, i = Math.floor(at / BLK), b = await block(i);
          const s = at - i * BLK, n = Math.min(len - p, b.length - s);
          if (n <= 0) break;
          out.set(b.subarray(s, s + n), p);
          p += n;
        }
        return out;
      }
    };
  }

  const be32 = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
  const be64 = (b, o) => be32(b, o) * 4294967296 + be32(b, o + 4);
  const be16 = (b, o) => (b[o] << 8) + b[o + 1];
  const syncsafe = (b, o) => (b[o] & 127) * 2097152 + (b[o + 1] & 127) * 16384 + (b[o + 2] & 127) * 128 + (b[o + 3] & 127);
  const ascii = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));
  const clean = s => s.replace(/\u0000+$/g, "").replace(/\u0000/g, " ").trim();
  function decode(bytes, enc) {
    try {
      if (enc === 0) return clean(new TextDecoder("latin1").decode(bytes));
      if (enc === 1) {
        if (bytes[0] === 0xfe && bytes[1] === 0xff) return clean(new TextDecoder("utf-16be").decode(bytes.subarray(2)));
        return clean(new TextDecoder("utf-16le").decode(bytes[0] === 0xff ? bytes.subarray(2) : bytes));
      }
      if (enc === 2) return clean(new TextDecoder("utf-16be").decode(bytes));
      return clean(new TextDecoder("utf-8").decode(bytes));
    } catch (e) { return ""; }
  }

  /* ---------- MP3 / ID3v2 ---------- */
  const ID3 = { TIT2: "title", TALB: "album", TPE1: "artist", TPE2: "albumArtist", TCON: "genre", TRCK: "track", TPOS: "disc", TYER: "year", TDRC: "year",
    TT2: "title", TAL: "album", TP1: "artist", TP2: "albumArtist", TCO: "genre", TRK: "track", TYE: "year",
    TIT1: "grouping", TT1: "grouping", MVNM: "series", MVIN: "seriesPart", TXXX: "txxx" };
  // TXXX holds "description\0value"; audiobook taggers use SERIES and SERIES-PART.
  function txxx(d) {
    const enc = d[0], b = d.subarray(1);
    let z = -1;
    if (enc === 1 || enc === 2) { for (let i = 0; i + 1 < b.length; i += 2) if (!b[i] && !b[i + 1]) { z = i; break; } }
    else z = b.indexOf(0);
    if (z < 0) return null;
    const desc = decode(b.subarray(0, z), enc), val = decode(b.subarray(z + (enc === 1 || enc === 2 ? 2 : 1)), enc);
    return [desc, val];
  }
  const TXXX_KEY = k => /^(series|mvnm)$/i.test(k) ? "series" : /^(series[-_ ]?(part|index|number|no|#)|mvin)$/i.test(k) ? "seriesPart" : "";

  function frames(buf, start, end, v, onFrame) {
    const hl = v === 2 ? 6 : 10;
    let p = start;
    while (p + hl <= end) {
      if (buf[p] === 0) break;
      const id = ascii(buf, p, v === 2 ? 3 : 4);
      const sz = v === 2 ? (buf[p + 3] << 16) + (buf[p + 4] << 8) + buf[p + 5] : v === 4 ? syncsafe(buf, p + 4) : be32(buf, p + 4);
      if (!/^[A-Z0-9]{3,4}$/.test(id) || sz <= 0) break;
      onFrame(id, p + hl, sz);
      p += hl + sz;
    }
  }

  async function readId3(r) {
    const tags = {}, chapters = [];
    const h = await r.read(0, 10);
    if (ascii(h, 0, 3) !== "ID3") return { tags, chapters };
    const v = h[3], flags = h[5], end = Math.min(r.size, 10 + syncsafe(h, 6));
    let p = 10;
    if (flags & 0x40 && v > 2) {
      const e = await r.read(p, 4);
      p += v === 4 ? syncsafe(e, 0) : be32(e, 0) + 4;
    }
    const hl = v === 2 ? 6 : 10;
    while (p + hl <= end) {
      const fh = await r.read(p, hl);
      if (fh[0] === 0) break;
      const id = ascii(fh, 0, v === 2 ? 3 : 4);
      const sz = v === 2 ? (fh[3] << 16) + (fh[4] << 8) + fh[5] : v === 4 ? syncsafe(fh, 4) : be32(fh, 4);
      if (!/^[A-Z0-9]{3,4}$/.test(id) || sz <= 0 || p + hl + sz > end + 1) break;
      if ((ID3[id] || id === "CHAP") && sz < 262144) {
        const d = await r.read(p + hl, sz);
        if (id === "CHAP") {
          const z = d.indexOf(0);
          if (z >= 0 && z + 17 <= d.length) {
            const c = { t: be32(d, z + 1) / 1000, title: "" };
            frames(d, z + 17, d.length, v, (sid, o, n) => { if (sid === "TIT2" && !c.title) c.title = decode(d.subarray(o + 1, o + n), d[o]); });
            chapters.push(c);
          }
        } else if (id === "TXXX") {
          const kv = txxx(d), k = kv && TXXX_KEY(kv[0]);
          if (k && !tags[k] && kv[1]) tags[k] = kv[1];
        } else if (!tags[ID3[id]]) {
          tags[ID3[id]] = decode(d.subarray(1), d[0]);
        }
      }
      p += hl + sz;
    }
    chapters.sort((a, b) => a.t - b.t);
    return { tags, chapters };
  }

  /* ---------- MP4 / M4B ---------- */
  async function atoms(r, start, end) {
    const out = [];
    let p = start;
    while (p + 8 <= end) {
      const h = await r.read(p, 16);
      let sz = be32(h, 0), hl = 8;
      const type = ascii(h, 4, 4);
      if (sz === 1) { sz = be64(h, 8); hl = 16; } else if (sz === 0) sz = end - p;
      if (sz < hl) break;
      out.push({ type, start: p, body: p + hl, end: Math.min(end, p + sz) });
      p += sz;
    }
    return out;
  }
  const kid = (list, t) => list.find(a => a.type === t);

  const ILST = { "©nam": "title", "©alb": "album", "©ART": "artist", "aART": "albumArtist", "©gen": "genre", "©day": "year", "©wrt": "composer", "©grp": "grouping", "©mvn": "series" };

  async function readMp4(r) {
    const tags = {};
    let chapters = [];
    const top = await atoms(r, 0, r.size);
    const moov = kid(top, "moov");
    if (!moov) return { tags, chapters };
    const mk = await atoms(r, moov.body, moov.end);

    // iTunes-style tags and Nero chapters live in moov/udta.
    const udta = kid(mk, "udta");
    let nero = [];
    if (udta) {
      const uk = await atoms(r, udta.body, udta.end);
      const meta = kid(uk, "meta");
      if (meta) {
        const probe = await r.read(meta.body, 12);
        const off = ascii(probe, 4, 4) === "hdlr" ? 0 : 4;
        const ilst = kid(await atoms(r, meta.body + off, meta.end), "ilst");
        if (ilst) for (const it of await atoms(r, ilst.body, ilst.end)) {
          let key = ILST[it.type] || (it.type === "trkn" ? "track" : it.type === "©mvi" ? "seriesPart" : it.type === "----" ? "free" : "");
          if (!key || it.end - it.body > 65536) continue;
          const parts = await atoms(r, it.body, it.end), d = kid(parts, "data");
          if (!d) continue;
          if (key === "free") {
            // Freeform iTunes tag: ----:com.apple.iTunes:SERIES
            const nm = kid(parts, "name");
            key = nm ? TXXX_KEY(decode((await r.read(nm.body, nm.end - nm.body)).subarray(4), 3)) : "";
            if (!key || tags[key]) continue;
          }
          const b = await r.read(d.body, d.end - d.body);
          if (key === "track") { if (b.length >= 12) tags.track = String(be16(b, 10)); }
          else if (key === "seriesPart" && it.type === "©mvi") { if (b.length >= 10) tags.seriesPart = String(be16(b, 8)); }
          else tags[key] = decode(b.subarray(8), 3);
        }
      }
      const chpl = kid(uk, "chpl");
      if (chpl) {
        const b = await r.read(chpl.body, Math.min(chpl.end - chpl.body, 262144));
        let p = 4 + (b[0] ? 4 : 0);
        const n = b[p++];
        for (let i = 0; i < n && p + 9 <= b.length; i++) {
          const t = be64(b, p) / 1e7, len = b[p + 8];
          nero.push({ t, title: decode(b.subarray(p + 9, p + 9 + len), 3) });
          p += 9 + len;
        }
      }
    }

    // QuickTime chapter track: a text track that the audio track points at through tref/chap.
    const traks = [];
    for (const t of mk.filter(a => a.type === "trak")) {
      const tk = await atoms(r, t.body, t.end), info = { chap: [] };
      const tkhd = kid(tk, "tkhd");
      if (tkhd) { const b = await r.read(tkhd.body, 24); info.id = be32(b, b[0] ? 20 : 12); }
      const tref = kid(tk, "tref");
      if (tref) for (const c of await atoms(r, tref.body, tref.end)) if (c.type === "chap") {
        const b = await r.read(c.body, c.end - c.body);
        for (let i = 0; i + 4 <= b.length; i += 4) info.chap.push(be32(b, i));
      }
      info.mdia = kid(tk, "mdia");
      traks.push(info);
    }
    const chapIds = new Set(traks.flatMap(t => t.chap));
    const ct = nero.length > 1 ? null : traks.find(t => chapIds.has(t.id));
    if (ct && ct.mdia) {
      try { chapters = await textTrack(r, ct.mdia); } catch (e) { if (!/too many reads|undefined|null|Invalid/i.test(e.message)) throw e; chapters = []; }
    }
    if (!chapters.length) chapters = nero;
    chapters.sort((a, b) => a.t - b.t);
    return { tags, chapters };
  }

  async function textTrack(r, mdia) {
    const mk = await atoms(r, mdia.body, mdia.end);
    const mdhd = kid(mk, "mdhd");
    const hb = await r.read(mdhd.body, 32);
    const scale = be32(hb, hb[0] ? 20 : 12) || 1;
    const minf = kid(mk, "minf"), stbl = kid(await atoms(r, minf.body, minf.end), "stbl");
    const sk = await atoms(r, stbl.body, stbl.end);
    const tbl = async t => { const a = kid(sk, t); return a ? r.read(a.body, Math.min(a.end - a.body, 262144)) : null; };
    const stts = await tbl("stts"), stsz = await tbl("stsz"), stsc = await tbl("stsc");
    const stco = await tbl("stco"), co64 = stco ? null : await tbl("co64");
    // Sample start times.
    const times = [];
    let t = 0;
    for (let i = 0, n = be32(stts, 4); i < n; i++) {
      const c = be32(stts, 8 + i * 8), d = be32(stts, 12 + i * 8);
      for (let k = 0; k < c && times.length < 2000; k++) { times.push(t / scale); t += d; }
    }
    const count = times.length;
    const fixed = be32(stsz, 4), sizes = [];
    for (let i = 0; i < count; i++) sizes.push(fixed || be32(stsz, 12 + i * 4));
    const chunks = [];
    if (stco) for (let i = 0, n = be32(stco, 4); i < n; i++) chunks.push(be32(stco, 8 + i * 4));
    else for (let i = 0, n = be32(co64, 4); i < n; i++) chunks.push(be64(co64, 8 + i * 8));
    const runs = [];
    for (let i = 0, n = be32(stsc, 4); i < n; i++) runs.push({ first: be32(stsc, 8 + i * 12) - 1, per: be32(stsc, 12 + i * 12) });
    // Byte offset of each sample.
    const offs = [];
    let s = 0;
    for (let c = 0; c < chunks.length && s < count; c++) {
      let per = 1;
      for (const run of runs) if (run.first <= c) per = run.per;
      let o = chunks[c];
      for (let k = 0; k < per && s < count; k++, s++) { offs.push(o); o += sizes[s]; }
    }
    // Chapter names: one request when they sit close together, else a few at a time.
    const n = Math.min(offs.length, 400), lo = Math.min(...offs.slice(0, n)), hi = Math.max(...offs.slice(0, n).map((o, i) => o + Math.min(sizes[i], 1024)));
    let get;
    if (n && hi - lo <= 4 * 1048576) { const all = await r.span(lo, hi - lo); get = i => Promise.resolve(all.subarray(offs[i] - lo, offs[i] - lo + Math.min(sizes[i], 1024))); }
    else get = i => r.read(offs[i], Math.min(sizes[i], 1024));
    const out = [];
    for (let i = 0; i < n; i += 12) {
      const part = await Promise.all(Array.from({ length: Math.min(12, n - i) }, (_, k) => get(i + k)));
      part.forEach((b, k) => {
        const len = be16(b, 0), raw = b.subarray(2, 2 + len);
        out.push({ t: times[i + k], title: raw[0] === 0xfe && raw[1] === 0xff ? decode(raw, 1) : decode(raw, 3) });
      });
    }
    return out;
  }

  const isMp4 = f => /\.(m4b|m4a|mp4|aac)$/i.test(f.name) || /mp4/.test(f.mimeType || "");

  // Returns {tags:{title,album,artist,albumArtist,genre,track,disc,year}, chapters:[{t,title}]}
  async function readMeta(file, fetchRange) {
    const r = reader(+file.size || 0, fetchRange);
    if (!r.size) return { tags: {}, chapters: [] };
    return isMp4(file) ? readMp4(r) : readId3(r);
  }

  window.MediaMeta = { readMeta, isMp4 };
})();
