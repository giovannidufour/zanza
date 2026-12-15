/* packages/crate-photo/crate-photo.js — admin → Take photo (decision 0200): from one phone photo of a 7" record to the
   two Scanner-style crops (decision 0153), both centred on the spindle hole:
     Full  180 mm square   → kept with the SKU, not shown in the shop (listings.original_keys, migration 0045)
     Label 96.52 mm (3.8") → photo 1 (Label A) or 2 (Label B) of the listing
   Any size since decision 0220 (7", 10", 12": FORMATS; Personal collection and Bargain crate): the Full crop follows
   the record, the Label stays 3.8".
   Steps (all automatic):
     1. perspective: the 4 black squares of the optional sheet → exact homography. Sheet v3 (photo-sheet-v3-any-size.pdf,
        0220): all in one strip at the bottom of an A4, the record above it, also off the sheet; sheet v2
        (crate-photo-sheet-7in-v2.pdf, 0200): markers around a 7". No sheet → the record outline is made a circle
     2. centre: the spindle hole (7.24 mm, or 38.2 mm for a large-hole 7"), else the record outline
     3. light: a plane per channel fitted on the paper around the record is divided out (paper → 240)
     4. the Scanner look: an affine colour transform per camera (live | phone) + softening for the phone camera
   The user turns both crops together (drag, 90°) around the hole: `crop(…, angle)`.
   Pure JavaScript on ImageData-like objects { width, height, data: RGBA }: no DOM, so Node can test it.
   Classic script (window.HighmuzikCratePhoto) and CommonJS. Ported from prototypes/crate-camera (2026-11-27). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HighmuzikCratePhoto = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // the sheet (crate-photo-sheet-7in.pdf): marker centres in mm from the sheet centre, portrait
  var MARKERS = [[-80, -120], [80, -120], [80, 120], [-80, 120]];
  var RECORD_R = 87.5;                     // 7" record radius (175 mm)
  var FULL_MM = 180, LABEL_MM = 96.52;     // decision 0153
  /* record sizes (decision 0220, Gio 2026-12-15: 10" acetates and 12" for the Personal collection). r = the record's
     radius in mm (used only without a sheet, to give the outline its size), full = the Full crop (record + a few mm),
     label = the Label crop (3.8" for every size until Gio says otherwise). */
  var FORMATS = {
    '7':  { r: 87.5, full: 180, label: 96.52 },
    '10': { r: 127,  full: 260, label: 96.52 },
    '12': { r: 151,  full: 310, label: 96.52 }
  };
  function formatOf(f) { return FORMATS[String(f || '7').replace(/["″]/g, '')] || FORMATS['7']; }
  /* sheet v3 (photo-sheet-v3-any-size.pdf, prototypes/crate-camera/sheet-v3.html, decision 0220): A4 portrait, every
     reference in one strip at the bottom; the record lies above it and may run off the sheet. Marker centres (mm from
     the sheet centre, y down), clockwise; the grey scale between the two rows, black → paper, left → right. */
  var STRIP = [[-92, 108], [92, 108], [92, 136], [-92, 136]];
  var STRIP_GREYS = [-50, -30, -10, 10, 30, 50], STRIP_GREY_Y = 122, STRIP_TOP = 104;   // nothing printed above y 104
  var OUT = 1600;                          // px, as every listing photo (backend.md → Storage)
  var PAPER = 240;                         // the paper ends up this white in every photo

  // ── small helpers ──────────────────────────────────────────────────────────
  function lumAt(d, i) { return d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; }

  // area-average downscale to width W (+ luminance and its Otsu threshold)
  function downscale(src, W) {
    var H = Math.max(1, Math.round(src.height * W / src.width));
    var d = new Uint8ClampedArray(W * H * 4), S = src.data, SW = src.width, kx = src.width / W, ky = src.height / H;
    for (var y = 0; y < H; y++) {
      var y0 = Math.floor(y * ky), y1 = Math.max(y0 + 1, Math.floor((y + 1) * ky));
      for (var x = 0; x < W; x++) {
        var x0 = Math.floor(x * kx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * kx));
        var r = 0, g = 0, b = 0, n = 0;
        // at most 4 × 4 samples per output pixel: enough for a mask, fast on 12 MP
        var sy = Math.max(1, Math.floor((y1 - y0) / 4)), sx = Math.max(1, Math.floor((x1 - x0) / 4));
        for (var yy = y0; yy < y1; yy += sy) for (var xx = x0; xx < x1; xx += sx) {
          var i = (yy * SW + xx) * 4; r += S[i]; g += S[i + 1]; b += S[i + 2]; n++;
        }
        var o = (y * W + x) * 4;
        d[o] = r / n; d[o + 1] = g / n; d[o + 2] = b / n; d[o + 3] = 255;
      }
    }
    var lum = new Uint8Array(W * H);
    for (var p = 0; p < W * H; p++) lum[p] = lumAt(d, p * 4) | 0;
    return { width: W, height: H, data: d, lum: lum, thr: otsu(lum) };
  }

  function otsu(lum) {
    var N = lum.length, hist = new Array(256).fill(0), t;
    for (var p = 0; p < N; p++) hist[lum[p]]++;
    var sum = 0; for (t = 0; t < 256; t++) sum += t * hist[t];
    var wB = 0, sB = 0, best = 0, thr = 60;
    for (t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue; var wF = N - wB; if (!wF) break;
      sB += t * hist[t]; var m = sB / wB - (sum - sB) / wF, v = wB * wF * m * m;
      if (v > best) { best = v; thr = t; }
    }
    return thr;
  }

  // 4-connected components of a mask: bounding box, centroid, row spans, touches the frame
  function components(mask, W, H, minN) {
    var N = W * H, lab = new Int32Array(N), out = [], stack = [], cur = 0;
    for (var p = 0; p < N; p++) {
      if (!mask[p] || lab[p]) continue;
      cur++; var n = 0, edge = false, x0 = W, x1 = 0, y0 = H, y1 = 0, sx = 0, sy = 0, rows = new Map();
      stack.push(p); lab[p] = cur;
      while (stack.length) {
        var q = stack.pop(); n++;
        var x = q % W, y = (q / W) | 0;
        sx += x; sy += y;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        var r = rows.get(y); if (!r) rows.set(y, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; }
        if (x > 0 && mask[q - 1] && !lab[q - 1]) { lab[q - 1] = cur; stack.push(q - 1); }
        if (x < W - 1 && mask[q + 1] && !lab[q + 1]) { lab[q + 1] = cur; stack.push(q + 1); }
        if (y > 0 && mask[q - W] && !lab[q - W]) { lab[q - W] = cur; stack.push(q - W); }
        if (y < H - 1 && mask[q + W] && !lab[q + W]) { lab[q + W] = cur; stack.push(q + W); }
      }
      if (n >= minN) out.push({ n: n, edge: edge, x0: x0, x1: x1, y0: y0, y1: y1, cx: sx / n, cy: sy / n, rows: rows });
    }
    return out;
  }

  function erode(mask, W, H, r) {
    var m = mask;
    for (var i = 0; i < r; i++) {
      var o = new Uint8Array(W * H);
      for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
        var p = y * W + x;
        o[p] = m[p] && m[p - 1] && m[p + 1] && m[p - W] && m[p + W] ? 1 : 0;
      }
      m = o;
    }
    return m;
  }

  // ellipse of the row-filled component (label and spindle hole filled) and how round it is
  function ellipseOf(c) {
    var m = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    c.rows.forEach(function (span, y) { for (var x = span[0]; x <= span[1]; x++) { m++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; } });
    var cx = sx / m, cy = sy / m;
    var vxx = sxx / m - cx * cx, vyy = syy / m - cy * cy, vxy = sxy / m - cx * cy;
    var tr = vxx + vyy, det = vxx * vyy - vxy * vxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    var a = 2 * Math.sqrt(tr / 2 + disc), b = 2 * Math.sqrt(Math.max(1e-6, tr / 2 - disc));
    var theta = 0.5 * Math.atan2(2 * vxy, vxx - vyy), co = Math.cos(theta), si = Math.sin(theta);
    var area = Math.PI * a * b, fillA = Math.min(m, area) / Math.max(m, area), outside = 0;
    c.rows.forEach(function (span, y) {
      [span[0], span[1]].forEach(function (x) {
        var u = ((x - cx) * co + (y - cy) * si) / a, v = (-(x - cx) * si + (y - cy) * co) / b;
        if (u * u + v * v > 1.12) outside++;
      });
    });
    return { n: m, cx: cx, cy: cy, a: a, b: b, theta: theta, fill: fillA * (1 - outside / (c.rows.size * 2)) };
  }

  // the best disc, whatever its colour: "darker than t" masks at several levels (black, grey, coloured vinyl…)
  // plus "differs from the frame border", each at a few erosion levels (a record touching a dark table comes loose)
  function detectEllipse(s) {
    var W = s.width, H = s.height, d = s.data, lum = s.lum, N = W * H, masks = [], p, t;
    var levels = [s.thr]; for (t = 32; t <= 224; t += 16) if (levels.indexOf(t) < 0) levels.push(t);
    levels.forEach(function (lv) { var m = new Uint8Array(N); for (var q = 0; q < N; q++) m[q] = lum[q] <= lv ? 1 : 0; masks.push(m); });
    var br = [], bg = [], bb = [];
    function push(x, y) { var i = (y * W + x) * 4; br.push(d[i]); bg.push(d[i + 1]); bb.push(d[i + 2]); }
    for (var x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
    for (var y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
    function med(a) { return a.sort(function (u, v) { return u - v; })[a.length >> 1]; }
    var R = med(br), G = med(bg), B = med(bb), diff = new Uint8Array(N);
    for (p = 0; p < N; p++) { var i = p * 4, e1 = d[i] - R, e2 = d[i + 1] - G, e3 = d[i + 2] - B; diff[p] = e1 * e1 + e2 * e2 + e3 * e3 > 45 * 45 ? 1 : 0; }
    masks.push(diff);
    var pick = null;
    masks.forEach(function (mask) {
      [0, 3, 6].forEach(function (er) {
        components(erode(mask, W, H, er), W, H, N * 0.03).forEach(function (c) {
          if (c.edge || c.n > N * 0.9) return;
          var f = ellipseOf(c);
          f.a += er; f.b += er;
          if (f.b / f.a < 0.6) return;          // more squashed than any photo from above
          f.score = f.fill * Math.min(1, f.n / (N * 0.08));
          if (!pick || f.score > pick.score) pick = f;
        });
      });
    });
    return pick && pick.score >= 0.5 ? pick : null;
  }

  // the sheet's four black squares: small, square, solid dark components; the outermost four win
  function findMarkers(s, sd) {
    var W = s.width, H = s.height, lum = s.lum, thr = s.thr, N = W * H;
    var dark = new Uint8Array(N); for (var p = 0; p < N; p++) dark[p] = lum[p] <= thr ? 1 : 0;
    var cand = components(dark, W, H, Math.max(12, N * 0.00015)).filter(function (c) {
      if (c.edge || c.n > N * 0.01) return false;
      var w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1;
      return w >= 4 && h >= 4 && w / h > 0.5 && w / h < 2 && c.n / (w * h) > 0.7;
    });
    if (cand.length < 4) return null;
    function pickBy(f) { return cand.reduce(function (a, c) { return f(c) > f(a) ? c : a; }); }
    var quad = [pickBy(function (c) { return -(c.cx + c.cy); }), pickBy(function (c) { return c.cx - c.cy; }),
                pickBy(function (c) { return c.cx + c.cy; }), pickBy(function (c) { return c.cy - c.cx; })];
    if (new Set(quad).size < 4) return null;
    var ns = quad.map(function (c) { return c.n; });
    if (Math.min.apply(null, ns) < Math.max.apply(null, ns) * 0.35) return null;
    var area = Math.abs(quad.reduce(function (a, c, i) { var n = quad[(i + 1) % 4]; return a + c.cx * n.cy - n.cx * c.cy; }, 0)) / 2;
    if (area < N * 0.15) return null;
    // the sheet is portrait (160 × 240 mm between markers): if the photo shows it sideways, turn the order
    function dist(a, b) { return Math.hypot(a.cx - b.cx, a.cy - b.cy); }
    if (dist(quad[0], quad[1]) > dist(quad[1], quad[2])) quad = [quad[3], quad[0], quad[1], quad[2]];
    var k = sd.width / W;
    return quad.map(function (c) { return refineMarker(c, sd, k, thr); });
  }

  /* sheet v3: the strip's 4 markers. Every set of 4 compact dark squares is tried; a set is kept when it is a long,
     thin convex quad whose short side is ~4 markers and long side ~26 markers, and when the 6 grey patches between
     its rows read black → paper in order (that also tells which way round the strip is: the wrong way reads paper →
     black). The best grey ramp wins. Returns the 4 marker centres in the order of STRIP, or null. */
  function findStrip(s, sd) {
    var W = s.width, H = s.height, lum = s.lum, thr = s.thr, N = W * H;
    var dark = new Uint8Array(N); for (var p = 0; p < N; p++) dark[p] = lum[p] <= thr ? 1 : 0;
    var cand = components(dark, W, H, Math.max(12, N * 0.00008)).filter(function (c) {
      if (c.edge || c.n > N * 0.01) return false;
      var w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1;
      return w >= 4 && h >= 4 && w / h > 0.5 && w / h < 2 && c.n / (w * h) > 0.7;
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, 30);
    if (cand.length < 4) return null;
    var k = sd.width / W, best = null;
    function dist(a, b) { return Math.hypot(a.cx - b.cx, a.cy - b.cy); }
    function greyRamp(pts) {
      var Hm = homography(STRIP, pts), v = [];
      for (var g = 0; g < STRIP_GREYS.length; g++) {
        var sum = 0, n = 0;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -6; dx <= 6; dx += 2) {
          var q = applyH(Hm, STRIP_GREYS[g] + dx, STRIP_GREY_Y + dy), X = q[0] | 0, Y = q[1] | 0;
          if (X < 0 || Y < 0 || X >= sd.width || Y >= sd.height) return -1;
          sum += lumAt(sd.data, (Y * sd.width + X) * 4); n++;
        }
        v.push(sum / n);
      }
      var step = Infinity; for (g = 1; g < v.length; g++) step = Math.min(step, v[g] - v[g - 1]);
      return v[v.length - 1] - v[0] > 60 ? step : -1;
    }
    for (var a = 0; a < cand.length; a++) for (var b = a + 1; b < cand.length; b++)
    for (var c = b + 1; c < cand.length; c++) for (var d = c + 1; d < cand.length; d++) {
      var q4 = [cand[a], cand[b], cand[c], cand[d]];
      var ns = q4.map(function (o) { return o.n; }), nMin = Math.min.apply(null, ns), nMax = Math.max.apply(null, ns);
      if (nMin < nMax * 0.35) continue;
      var mx = (q4[0].cx + q4[1].cx + q4[2].cx + q4[3].cx) / 4, my = (q4[0].cy + q4[1].cy + q4[2].cy + q4[3].cy) / 4;
      q4.sort(function (u, v) { return Math.atan2(u.cy - my, u.cx - mx) - Math.atan2(v.cy - my, v.cx - mx); });   // clockwise (y down)
      var convex = true;
      for (var i = 0; i < 4 && convex; i++) {
        var o0 = q4[i], o1 = q4[(i + 1) % 4], o2 = q4[(i + 2) % 4];
        if ((o1.cx - o0.cx) * (o2.cy - o1.cy) - (o1.cy - o0.cy) * (o2.cx - o1.cx) <= 0) convex = false;
      }
      if (!convex) continue;
      var side = Math.sqrt((nMin + nMax) / 2), s0 = dist(q4[0], q4[1]), s1 = dist(q4[1], q4[2]), s2 = dist(q4[2], q4[3]), s3 = dist(q4[3], q4[0]);
      var long0 = s0 + s2 > s1 + s3, L = long0 ? (s0 + s2) / 2 : (s1 + s3) / 2, S = long0 ? (s1 + s3) / 2 : (s0 + s2) / 2;
      if (S / side < 2.3 || S / side > 7 || L / side < 14 || L / side > 42 || L / S < 3 || L / S > 16) continue;
      var pts = q4.map(function (o) { return refineMarker(o, sd, k, thr); });
      var orders = long0 ? [[0, 1, 2, 3], [2, 3, 0, 1]] : [[1, 2, 3, 0], [3, 0, 1, 2]];
      orders.forEach(function (ord) {
        var o = ord.map(function (j) { return pts[j]; }), score = greyRamp(o);
        if (score > 3 && (!best || score > best.score)) best = { score: score, pts: o };
      });
    }
    return best ? best.pts : null;
  }
  // a marker's centre on the full photo: centroid of the dark pixels in its box
  function refineMarker(c, sd, k, thr) {
    var D = sd.data, SW = sd.width, pad = (c.x1 - c.x0 + 1) * 0.4;
    var X0 = Math.max(0, Math.floor((c.x0 - pad) * k)), X1 = Math.min(SW - 1, Math.ceil((c.x1 + 1 + pad) * k));
    var Y0 = Math.max(0, Math.floor((c.y0 - pad) * k)), Y1 = Math.min(sd.height - 1, Math.ceil((c.y1 + 1 + pad) * k));
    var n = 0, sx = 0, sy = 0;
    for (var y = Y0; y <= Y1; y++) for (var x = X0; x <= X1; x++) if (lumAt(D, (y * SW + x) * 4) <= thr) { n++; sx += x; sy += y; }
    return n ? [sx / n + 0.5, sy / n + 0.5] : [(c.cx + 0.5) * k, (c.cy + 0.5) * k];
  }

  // straighten the sheet at 2 px/mm (±105 × ±114 mm, inside the markers) and find the vinyl there
  // (v3: `box` = [x0, y0, x1, y1] mm and `ppm` px per mm: the plane above the strip, the record may run off the sheet
  // and off the photo. `cut`: the parts of the box outside the photo are painted as paper, not stretched from the
  // photo's edge, so a record cut by the frame stays a disc of its own (Gio 2026-12-15: a 10" wider than the photo
  // came out as a grey square); its circle is then fitted on the outline points that lie inside the photo.)
  function findRecordOnSheet(sd, sheetToPx, box, ppm, cut) {
    box = box || [-105, -114, 105, 114]; ppm = ppm || 2;
    var W = Math.round((box[2] - box[0]) * ppm), H = Math.round((box[3] - box[1]) * ppm);
    var d = new Uint8ClampedArray(W * H * 4), lum = new Uint8Array(W * H), out = new Uint8Array(W * H), x, y;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var q = sheetToPx(box[0] + (x + 0.5) / ppm, box[1] + (y + 0.5) / ppm);
      if (cut && !(q[0] >= 0 && q[1] >= 0 && q[0] < sd.width && q[1] < sd.height)) { out[y * W + x] = 1; continue; }
      var X = Math.min(sd.width - 1, Math.max(0, q[0] | 0)), Y = Math.min(sd.height - 1, Math.max(0, q[1] | 0));
      var i = (Y * sd.width + X) * 4, o = (y * W + x) * 4;
      d[o] = sd.data[i]; d[o + 1] = sd.data[i + 1]; d[o + 2] = sd.data[i + 2]; d[o + 3] = 255;
      lum[y * W + x] = lumAt(d, o) | 0;
    }
    if (cut) {   // paper = the 90th percentile of what the photo shows
      var seen = []; for (var p = 0; p < W * H; p += 7) if (!out[p]) seen.push(lum[p]);
      seen.sort(function (a, b) { return a - b; });
      var paper = seen.length ? seen[Math.floor(seen.length * 0.9)] : 230;
      for (p = 0; p < W * H; p++) if (out[p]) { var o2 = p * 4; d[o2] = d[o2 + 1] = d[o2 + 2] = paper; d[o2 + 3] = 255; lum[p] = paper; }
    }
    var f = detectEllipse({ width: W, height: H, data: d, lum: lum, thr: otsu(lum) });
    if (!f) return null;
    var c = { x: f.cx + 0.5, y: f.cy + 0.5, r: (f.a + f.b) / 2 };
    if (cut) c = fitOutline(lum, out, W, H, c) || c;
    return { x: box[0] + c.x / ppm, y: box[1] + c.y / ppm, r: c.r / ppm };
  }
  // the record's circle from its outline: along 240 rays from the centre, the step from dark (record) to light
  // (paper) near the radius; rays that meet the photo's edge first are left out; least-squares circle (Kåsa), twice
  function fitOutline(lum, out, W, H, c) {
    for (var it = 0; it < 2; it++) {
      var pts = [], inner = 0, outer = 0, n = 0;
      for (var t = 0; t < 240; t++) {
        var ca = Math.cos(t * Math.PI / 120), sa = Math.sin(t * Math.PI / 120), prev = null, hit = null, blocked = false;
        for (var r = c.r * 0.75; r <= c.r * 1.25; r += 0.5) {
          var X = Math.round(c.x + ca * r), Y = Math.round(c.y + sa * r);
          if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1 || out[Y * W + X]) { blocked = true; break; }
          var v = lum[Y * W + X];
          if (prev !== null && !hit && v - prev > 25) hit = [c.x + ca * (r - 0.25), c.y + sa * (r - 0.25)];
          prev = v;
        }
        if (hit && !blocked) pts.push(hit);
      }
      if (pts.length < 40) return null;   // too little outline in the photo: keep the blob's own circle
      // Kåsa: x² + y² + D x + E y + F = 0
      var A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
      pts.forEach(function (p) {
        var row = [p[0], p[1], 1], z = -(p[0] * p[0] + p[1] * p[1]);
        for (var i = 0; i < 3; i++) { for (var j = 0; j < 3; j++) A[i][j] += row[i] * row[j]; b[i] += row[i] * z; }
      });
      var s = solve(A, b), cx = -s[0] / 2, cy = -s[1] / 2, rr = Math.sqrt(Math.max(0, cx * cx + cy * cy - s[2]));
      if (!(rr > 0) || Math.abs(rr - c.r) > c.r * 0.3) return null;
      c = { x: cx, y: cy, r: rr };
    }
    return c;
  }

  // Hough circle search for the hole within ±10 mm of the outline centre, on a straightened patch at 8 px/mm,
  // for the two standard hole sizes; then a check on the image (share of the circle with a strong radial edge)
  function findHole(sd, toPx) {
    var PX = 8, HALF = 30, S = HALF * 2 * PX, D = sd.data, SW = sd.width, SH = sd.height, x, y, p;
    var lum = new Float32Array(S * S);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var q = toPx((x + 0.5) / PX - HALF, (y + 0.5) / PX - HALF);
      var X = Math.min(SW - 1, Math.max(0, q[0] | 0)), Y = Math.min(SH - 1, Math.max(0, q[1] | 0));
      lum[y * S + x] = lumAt(D, (Y * SW + X) * 4);
    }
    var gx = new Float32Array(S * S), gy = new Float32Array(S * S), mag = new Float32Array((S - 2) * (S - 2)), mi = 0;
    for (y = 1; y < S - 1; y++) for (x = 1; x < S - 1; x++) {
      p = y * S + x;
      var a = lum[p - S - 1], b = lum[p - S], c = lum[p - S + 1], d = lum[p - 1], f = lum[p + 1], g = lum[p + S - 1], h = lum[p + S], k = lum[p + S + 1];
      gx[p] = (c + 2 * f + k) - (a + 2 * d + g); gy[p] = (g + 2 * h + k) - (a + 2 * b + c);
      mag[mi++] = Math.hypot(gx[p], gy[p]);
    }
    var sorted = mag.slice().sort(), thr = Math.max(20, sorted[Math.floor(sorted.length * 0.88)]);
    function check(cx, cy, r) {
      var hit = 0, n = 180;
      for (var t = 0; t < n; t++) {
        var ca = Math.cos(t * 2 * Math.PI / n), sa = Math.sin(t * 2 * Math.PI / n);
        for (var dr = -1; dr <= 1; dr++) {
          var xx = Math.round(cx + ca * (r + dr)), yy = Math.round(cy + sa * (r + dr));
          if (xx < 1 || yy < 1 || xx >= S - 1 || yy >= S - 1) continue;
          var pp = yy * S + xx, m = Math.hypot(gx[pp], gy[pp]);
          if (m >= thr && Math.abs((gx[pp] * ca + gy[pp] * sa) / m) > 0.8) { hit++; break; }
        }
      }
      return hit / n;
    }
    var best = null;
    [3.62, 19.1].forEach(function (R) {
      var acc = new Float32Array(S * S), radii = [];
      for (var r = R - 0.6; r <= R + 0.61; r += 0.2) radii.push(r * PX);
      for (var yy = 1; yy < S - 1; yy++) for (var xx = 1; xx < S - 1; xx++) {
        var pp = yy * S + xx, m = Math.hypot(gx[pp], gy[pp]);
        if (m < thr) continue;
        var ux = gx[pp] / m, uy = gy[pp] / m;
        radii.forEach(function (rr) {
          [1, -1].forEach(function (sgn) {
            var cx = Math.round(xx + sgn * ux * rr), cy = Math.round(yy + sgn * uy * rr);
            if (cx >= 0 && cy >= 0 && cx < S && cy < S) acc[cy * S + cx] += 1 / radii.length;
          });
        });
      }
      var lim = 10 * PX, c0 = S / 2, peak = null;
      for (var py = c0 - lim; py <= c0 + lim; py++) for (var px = c0 - lim; px <= c0 + lim; px++) {
        var v = 0; for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) v += acc[(py + j) * S + px + i];
        if (!peak || v > peak.v) peak = { x: px, y: py, v: v };
      }
      var top = 0, cand = [];
      radii.forEach(function (rr) {
        for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
          var s = check(peak.x + dx, peak.y + dy, rr);
          if (s > top + 1e-9) { top = s; cand = [[peak.x + dx, peak.y + dy, rr]]; }
          else if (Math.abs(s - top) < 1e-9) cand.push([peak.x + dx, peak.y + dy, rr]);
        }
      });
      function mean(k) { return cand.reduce(function (a, c) { return a + c[k]; }, 0) / cand.length; }
      if (!best || top > best.score) best = { x: (mean(0) + 0.5) / PX - HALF, y: (mean(1) + 0.5) / PX - HALF, r: mean(2) / PX, score: top };
    });
    return best && best.score > 0.5 ? best : null;
  }

  // homography from 4 point pairs (DLT, h33 = 1)
  function homography(from, to) {
    var A = [], b = [];
    for (var i = 0; i < 4; i++) {
      var x = from[i][0], y = from[i][1], u = to[i][0], v = to[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    var h = solve(A, b); h.push(1);
    return h;
  }
  function applyH(h, x, y) {
    var w = h[6] * x + h[7] * y + h[8];
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
  }
  function solve(A, b) {
    var n = b.length, m = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var i = 0; i < n; i++) {
      var p = i; for (var r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
      var tmp = m[i]; m[i] = m[p]; m[p] = tmp;
      for (r = 0; r < n; r++) if (r !== i) { var f = m[r][i] / m[i][i]; for (var q = i; q <= n; q++) m[r][q] -= f * m[i][q]; }
    }
    return m.map(function (r, i) { return r[n] / r[i]; });
  }

  /* ── analyse: one photo (ImageData-like) of a record of `format` ('7' default | '10' | '12', decision 0220) ──────
     Returns null when no record is found, else { toPx(x mm, y mm) → [px, py] centred on the hole (or the outline),
     sheet: false | 'v2' | 'v3', hole: { r mm } | null, offCentre: 'vertical'|'side'|'strip'|null, pxPerMm, format,
     fullMm, labelMm, measured: the record's diameter in mm when a sheet gives the scale (else null) }.
     Order: sheet v3 (strip, any size) → sheet v2 (7" A4, markers around the record) → the record outline alone. */
  function analyse(sd, format) {
    var fmt = formatOf(format), small = downscale(sd, 800);
    // a place is believable only inside the photo: the centre and most of the Label circle (Gio 2026-12-15: a 10" side
    // came out as a grey square, the record "found" off the photo). Each method that fails this gives way to the next.
    function inPhoto(toPx) {
      var c = toPx(0, 0), m = 2, n = 0, R = fmt.label / 2;
      if (!(c[0] >= m && c[1] >= m && c[0] < sd.width - m && c[1] < sd.height - m)) return false;
      for (var i = 0; i < 16; i++) {
        var q = toPx(R * Math.cos(i * Math.PI / 8), R * Math.sin(i * Math.PI / 8));
        if (q[0] >= 0 && q[1] >= 0 && q[0] < sd.width && q[1] < sd.height) n++;
      }
      return n >= 12;
    }
    function plausible(r) { return r > 60 && r < 170; }   // mm: between a small 7" and a large 12"
    var tries = [
      function () {   // sheet v3: the strip
        var strip = findStrip(small, sd);
        if (!strip) return null;
        var Hs = homography(STRIP, strip);
        var stripToPx = function (x, y) { return applyH(Hs, x, y); };
        // the plane above the strip at 1 px/mm: room for a 12" anywhere above it, also off the sheet
        var found = findRecordOnSheet(sd, stripToPx, [-330, -420, 330, STRIP_TOP - 4], 1, true);
        if (!found || !plausible(found.r)) return null;
        // the crops' "up" = the photo's up: turn the sheet's axes by the quarter turn closest to the photo's
        var p0 = stripToPx(found.x, found.y), p1 = stripToPx(found.x + 10, found.y);
        var q = Math.round(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) / (Math.PI / 2));
        var co = Math.round(Math.cos(-q * Math.PI / 2)), si = Math.round(Math.sin(-q * Math.PI / 2));
        // the Full crop (at 0°) must not reach the strip
        var cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { var u = c[0] * fmt.full / 2, v = c[1] * fmt.full / 2; return found.y + u * si + v * co; });
        return { sheet: 'v3', measured: found.r * 2, offCentre: Math.max.apply(null, cs) > STRIP_TOP ? 'strip' : null,
                 toPx: function (x, y) { return stripToPx(found.x + x * co - y * si, found.y + x * si + y * co); } };
      },
      function () {   // sheet v2: markers around a 7"
        var marks = findMarkers(small, sd);
        if (!marks) return null;
        var H = homography(MARKERS, marks);
        var sheetToPx = function (x, y) { return applyH(H, x, y); };
        var det = findRecordOnSheet(sd, sheetToPx);
        if (!det || !plausible(det.r)) return null;
        return { sheet: 'v2', measured: det.r * 2,
                 offCentre: Math.abs(det.y) + fmt.full / 2 > 116.5 ? 'vertical'      // a marker falls inside the Full crop
                          : Math.abs(det.x) + fmt.full / 2 > 105 ? 'side' : null,    // the sheet edge falls inside it
                 toPx: function (x, y) { return sheetToPx(x + det.x, y + det.y); } };
      },
      function () {   // no sheet: the record outline made a circle of the chosen size
        var s4 = downscale(sd, 400);          // the outline search runs many masks: 400 px is plenty
        var f = detectEllipse(s4);
        if (!f) return null;
        var k = sd.width / s4.width, cx = f.cx * k, cy = f.cy * k;
        var sa = f.a * k / fmt.r, sb = f.b * k / fmt.r, c2 = Math.cos(f.theta), s2 = Math.sin(f.theta);
        return { sheet: false, measured: null, offCentre: null,
                 toPx: function (x, y) {               // circle (mm) → ellipse (px)
                   var u = x * c2 + y * s2, v = -x * s2 + y * c2, U = u * sa, V = v * sb;
                   return [cx + U * c2 - V * s2, cy + U * s2 + V * c2];
                 } };
      }
    ];
    var got = null;
    for (var t = 0; t < tries.length && !got; t++) { var g = tries[t](); if (g && inPhoto(g.toPx)) got = g; }
    if (!got) return null;
    var toPx = got.toPx, hole = findHole(sd, toPx);
    if (hole) { var base = toPx; toPx = function (x, y) { return base(x + hole.x, y + hole.y); }; }
    var a = toPx(-10, 0), b = toPx(10, 0), cut = false;
    for (var e = 0; e < 32; e++) {   // the record's edge leaves the photo: the Full crop shows grey there
      var q = toPx(fmt.r * Math.cos(e * Math.PI / 16), fmt.r * Math.sin(e * Math.PI / 16));
      if (q[0] < 0 || q[1] < 0 || q[0] >= sd.width || q[1] >= sd.height) cut = true;
    }
    return { toPx: toPx, sheet: got.sheet, hole: hole ? { r: hole.r } : null, offCentre: got.offCentre, cut: cut,
             pxPerMm: Math.hypot(b[0] - a[0], b[1] - a[1]) / 20,
             format: String(format || '7').replace(/["″]/g, ''), fullMm: fmt.full, labelMm: fmt.label, recordR: fmt.r, measured: got.measured };
  }


  // a square crop of `mm` millimetres centred on the hole, turned by `angle` degrees (clockwise), bilinear
  function crop(sd, an, mm, size, angle) {
    var rr = -(angle || 0) * Math.PI / 180, rc = Math.cos(rr), rs = Math.sin(rr), toPx = an.toPx;
    var o = new Uint8ClampedArray(size * size * 4), D = sd.data, SW = sd.width, SH = sd.height;
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var u = ((x + 0.5) / size - 0.5) * mm, v = ((y + 0.5) / size - 0.5) * mm;
      var q = toPx(u * rc - v * rs, u * rs + v * rc);
      var fx = q[0] - 0.5, fy = q[1] - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
      var j = (y * size + x) * 4;
      o[j + 3] = 255;
      if (x0 < 0 || y0 < 0 || x0 + 1 >= SW || y0 + 1 >= SH) { o[j] = o[j + 1] = o[j + 2] = 128; continue; }
      var i00 = (y0 * SW + x0) * 4, i10 = i00 + 4, i01 = i00 + SW * 4, i11 = i01 + 4;
      for (var c = 0; c < 3; c++) o[j + c] = (D[i00 + c] * (1 - ax) + D[i10 + c] * ax) * (1 - ay) + (D[i01 + c] * (1 - ax) + D[i11 + c] * ax) * ay;
    }
    return { width: size, height: size, data: o };
  }

  // the paper around the record (outside 89 mm) on the Full crop, near the median brightness only (skips shadows,
  // the table): one plane per channel. null = no paper there (dark table): the light stays as shot.
  function fitPaper(img, fullMm, recordR, pct) {
    fullMm = fullMm || FULL_MM; var edge = (recordR || RECORD_R) + 1.5;
    var S = img.width, d = img.data, samples = [];
    function toMM(v) { return (v / S - 0.5) * fullMm; }
    var step = Math.max(1, Math.round(S / 266));
    for (var y = 0; y < S; y += step) for (var x = 0; x < S; x += step) {
      var u = toMM(x), v = toMM(y);
      if (u * u + v * v < edge * edge) continue;
      var i = (y * S + x) * 4;
      samples.push([u, v, d[i], d[i + 1], d[i + 2]]);
    }
    if (samples.length < 200) return null;   // (a 10" / 12" Full has paper only in its corners: still ~5000 samples)
    var Ls = samples.map(function (s) { return s[2] + s[3] + s[4]; }).sort(function (a, b) { return a - b; }), med = Ls[Math.floor(Ls.length * (pct || 0.5))];
    if (med < 3 * 110) return null;
    var A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bv = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], n = 0;
    samples.forEach(function (s) {
      if (Math.abs(s[2] + s[3] + s[4] - med) > med * 0.15) return;
      var f = [1, s[0] / 100, s[1] / 100];
      for (var i = 0; i < 3; i++) { for (var j = 0; j < 3; j++) A[i][j] += f[i] * f[j]; for (var ch = 0; ch < 3; ch++) bv[ch][i] += f[i] * s[2 + ch]; }
      n++;
    });
    if (n < 100) return null;
    return bv.map(function (b) { return solve(A.map(function (r) { return r.slice(); }), b); });
  }
  function evenOut(img, mm, planes) {
    var S = img.width, d = img.data;
    for (var y = 0; y < S; y++) {
      var v = ((y + 0.5) / S - 0.5) * mm / 100;
      for (var x = 0; x < S; x++) {
        var u = ((x + 0.5) / S - 0.5) * mm / 100, i = (y * S + x) * 4;
        for (var c = 0; c < 3; c++) { var p = planes[c]; d[i + c] = d[i + c] * PAPER / Math.max(8, p[0] + p[1] * u + p[2] * v); }
      }
    }
  }

  /* 4. the Scanner look (Gio 2026-11-27: phone photos too bright, too contrasty, too saturated, too sharp). A colour
     transform per camera, fitted on 8 phone/Scanner pairs of the same records (Label crops aligned to the pixel,
     label + vinyl, hole left out). Each output channel = m · [r, g, b, r², g², b², r³, g³, b³, 1], in 0–1: the cubic
     terms bend the tone curve (paper to the Scanner's grey-white, black lifted to the Scanner's dark grey) without
     dulling saturated inks the way a plain matrix does. Median ΔE76 to the scan on records left out of the fit:
     phone 3.6 (from 10–16), live 2.7 (from 11–19). `phone` = the phone's own camera (Create bargain → Phone camera),
     fitted on photos as they come out of the camera; at full resolution it is sharper than the Scanner, so it is
     softened with a Gaussian of `soften` × (1 − 7.4 / photo px per mm) mm: 0 for a photo of ~7 px/mm (already as soft
     as a scan), 0.048 mm (0.8 px of a 1600 px Label) at ~15 px/mm, the iPhone's 12 MP. `live` = the page's camera.
     `post` (phone, Gio 2026-11-27: "still a bit too saturated, the yellows above all"): photos taken through the admin
     come out brighter and more saturated than the ones the first fit was made on, so a second cubic of the same form,
     fitted on 14 admin Phone-camera photos and their scans, runs after `m`. Median ΔE76 left out: 3.7; Studio One
     yellow 5.1 (from 15.9), DSL red 6.5 (from 15.0). */
  var LOOK = {
    phone: { m: [[0.7168, 0.9052, -0.7160, 0.0640, -1.5219, 1.1866, 0.0354, 0.7319, -0.6287, 0.1136], [0.3211, 1.2937, -0.7068, -1.0385, -0.2916, 1.1391, 0.6345, -0.0018, -0.5738, 0.1082], [0.7032, 0.4512, -0.3691, -1.4189, -1.4905, 3.0967, 0.7430, 1.0362, -1.9898, 0.1307]],
             post: [[0.6476, -0.1736, 0.1955, 0.7950, 0.0164, 0.2086, -0.6168, 0.2033, -0.3727, 0.0165], [0.2522, 0.0553, 0.5399, 0.1326, 0.8557, -0.4557, -0.3183, -0.1450, 0.0380, -0.0074], [-0.0829, -0.7113, 1.6940, 0.2800, 1.2224, -0.9575, -0.1324, -0.5769, 0.2164, -0.0191]],
             soften: 0.096 },
    live:  { m: [[0.3518, 0.4871, -0.5573, 1.0418, -1.0953, 1.0452, -0.6220, 0.6663, -0.5625, 0.1347], [-0.0247, 0.9775, -0.6808, 0.1300, -0.4037, 1.2711, -0.1649, 0.3147, -0.6682, 0.1295], [-0.0974, 0.3638, 0.1786, 0.0306, -0.7906, 1.4769, 0.0414, 0.5383, -0.9508, 0.1287]], soften: 0 }
  };
  function scannerLook(img, mm, look, pxPerMm) {
    [look.m].concat(look.post ? [look.post] : []).forEach(function (m) { cubic(img, m); });
    var sigma = look.soften * Math.max(0, 1 - 7.4 / pxPerMm) * img.width / mm;   // mm → px of this crop
    if (sigma >= 0.25) blur(img, sigma);
  }
  function cubic(img, m) {
    // the terms are per input channel, so each output channel = 3 lookup tables (r, g, b) + the constant
    var lut = [], d = img.data;
    for (var c = 0; c < 3; c++) for (var ch = 0; ch < 3; ch++) {
      var t = new Float32Array(256);
      for (var n = 0; n < 256; n++) { var x = n / 255; t[n] = 255 * (m[c][ch] * x + m[c][ch + 3] * x * x + m[c][ch + 6] * x * x * x); }
      lut.push(t);
    }
    var k0 = 255 * m[0][9], k1 = 255 * m[1][9], k2 = 255 * m[2][9];
    for (var i = 0; i < d.length; i += 4) {
      var r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = k0 + lut[0][r] + lut[1][g] + lut[2][b];          // Uint8Clamped clamps
      d[i + 1] = k1 + lut[3][r] + lut[4][g] + lut[5][b];
      d[i + 2] = k2 + lut[6][r] + lut[7][g] + lut[8][b];
    }
  }
  function blur(img, sigma) {      // separable Gaussian, RGB only
    var W = img.width, H = img.height, d = img.data, r = Math.ceil(sigma * 3), k = [], sum = 0;
    for (var t = -r; t <= r; t++) { var w = Math.exp(-t * t / (2 * sigma * sigma)); k.push(w); sum += w; }
    k = k.map(function (w) { return w / sum; });
    var tmp = new Float32Array(W * H * 3);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) for (var c = 0; c < 3; c++) {
      var a = 0; for (var j = -r; j <= r; j++) { var xx = Math.min(W - 1, Math.max(0, x + j)); a += k[j + r] * d[(y * W + xx) * 4 + c]; }
      tmp[(y * W + x) * 3 + c] = a;
    }
    for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) for (var c2 = 0; c2 < 3; c2++) {
      var a2 = 0; for (var j2 = -r; j2 <= r; j2++) { var yy = Math.min(H - 1, Math.max(0, y2 + j2)); a2 += k[j2 + r] * tmp[(yy * W + x2) * 3 + c2]; }
      d[(y2 * W + x2) * 4 + c2] = a2;
    }
  }

  /* 5. the hole's shadow (Gio 2026-11-27): the phone's light casts a dark crescent from the label edge onto what is under
     the hole; the Scanner's flat light barely does. Inside the hole every pixel darker than the hole's own fill (from
     its inner 80 %, 75th percentile) keeps only `HOLE_KEEP` of its darkness: the shadow stays, softer, however far it
     reaches (a lamp far away casts a long one). From 0.5 mm to 0.05 mm before the edge the effect fades out, so the thin
     dark line of the edge itself stays. Then the hole is toned to `HOLE_GREY`, the Scanner's lid seen through the hole
     (median of 8 scans, Gio: "the Scanner's centre is a touch darker"), with the same fade, and given the lid's grain
     (Gio: "the grey looks flat, unnatural"; the phone's white there is clipped, no texture left): measured on the scans,
     σ 0.75 per pixel at 1600 px of Label plus σ 0.4 over ~1 mm; seeded, so every render of a photo is the same. Last,
     the Scanner's soft shade along the inside of the edge (median of 8 scans: −3 at 2 mm from the edge, −8 at 1.25 mm,
     −16 at 0.75 mm ≈ 32·e^(−d / 0.9 mm) of 217), on the hole's light neutral pixels only (not on label paper).
     Runs after the look. */
  var HOLE_KEEP = 0.15, HOLE_GREY = [216, 217, 217], HOLE_GRAIN = 0.75, HOLE_MOTTLE = 0.4, HOLE_SHADE = 32 / 217;
  function seeded(seed) {                 // mulberry32 → normal (Box–Muller)
    var a = seed >>> 0;
    function u() { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296; }
    return function () { return Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()); };
  }
  function softenHole(img, mm, holeR) {
    var W = img.width, d = img.data, ppm = W / mm, c = W / 2, R = holeR * ppm, inner = 0.8 * R;
    var r0 = Math.max(0, R - 0.5 * ppm), r1 = R - 0.05 * ppm;     // full effect inside r0, none from r1 out
    var x0 = Math.max(0, Math.floor(c - R)), x1 = Math.min(W - 1, Math.ceil(c + R)), x, y, i, ch;
    var fill = [0, 0, 0], vals = [[], [], []];
    for (y = x0; y <= x1; y += 2) for (x = x0; x <= x1; x += 2) {
      if (Math.hypot(x + 0.5 - c, y + 0.5 - c) > inner) continue;
      i = (y * W + x) * 4; for (ch = 0; ch < 3; ch++) vals[ch].push(d[i + ch]);
    }
    if (!vals[0].length) return;
    for (ch = 0; ch < 3; ch++) { var v = vals[ch].sort(function (a, b) { return a - b; }); fill[ch] = v[Math.floor(v.length * 0.75)]; }
    var rnd = seeded(7243), grain = HOLE_GRAIN * Math.min(2, ppm / 16.58);    // finer pixels see more of the grain
    var G = Math.ceil(2 * R / ppm) + 2, mot = new Float32Array(G * G);      // 1 mm grid, bilinear
    for (var g = 0; g < mot.length; g++) mot[g] = rnd() * HOLE_MOTTLE;
    for (y = x0; y <= x1; y++) for (x = x0; x <= x1; x++) {
      var r = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (r >= r1) { rnd(); continue; }
      var w = r <= r0 ? 1 : (r1 - r) / (r1 - r0);
      i = (y * W + x) * 4;
      for (ch = 0; ch < 3; ch++) {
        var v2 = d[i + ch];
        if (v2 < fill[ch]) v2 += (fill[ch] - v2) * (1 - HOLE_KEEP);
        v2 *= HOLE_GREY[ch] / Math.max(1, fill[ch]);
        d[i + ch] += (v2 - d[i + ch]) * w;
      }
      var gx = (x - x0) / ppm, gy = (y - x0) / ppm, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy;
      var m = mot[iy * G + ix] * (1 - fx) * (1 - fy) + mot[iy * G + ix + 1] * fx * (1 - fy)
            + mot[(iy + 1) * G + ix] * (1 - fx) * fy + mot[(iy + 1) * G + ix + 1] * fx * fy;
      var n = (m + rnd() * grain) * w;                                       // the lid's grain is grey: same on R, G, B
      var R0 = d[i], G0 = d[i + 1], B0 = d[i + 2];
      var lum = (R0 + G0 + B0) / 3, sat = Math.max(R0, G0, B0) - Math.min(R0, G0, B0);
      var hole = Math.min(1, Math.max(0, (lum - 150) / 40)) * Math.min(1, Math.max(0, 1 - (sat - 8) / 20));
      var k = 1 - HOLE_SHADE * Math.exp(-(R - r) / (0.9 * ppm)) * hole;
      d[i] = (R0 + n) * k; d[i + 1] = (G0 + n) * k; d[i + 2] = (B0 + n) * k;
    }
  }

  // both crops at `size` px, turned by `angle`, light evened out (planes fitted on the Full crop, applied to both),
  // then the Scanner look of the camera that took the photo (`camera`: 'live' default | 'phone' | 'none') and, with a
  // look, the hole's shadow softened and the hole toned like the Scanner's
  function render(sd, an, size, angle, camera) {
    var FM = an.fullMm || FULL_MM, LM = an.labelMm || LABEL_MM;
    var full = crop(sd, an, FM, size, angle), label = crop(sd, an, LM, size, angle);
    var planes = fitPaper(full, FM, an.recordR);
    // a 10" / 12" overhangs the sheet: the Full's corners may be table. Then the paper is looked for in a wider square
    // (Full + 120 mm, low resolution): the sheet between the record and the strip, and its sides
    // (there the table may be most of the square: the paper is the brightest 15 %, so the reference is the 85th percentile)
    if (!planes && FM > FULL_MM) planes = fitPaper(crop(sd, an, FM + 120, 360, angle), FM + 120, an.recordR, 0.85);
    if (planes) { evenOut(full, FM, planes); evenOut(label, LM, planes); }
    var look = LOOK[camera || 'live'];
    if (look) {
      var a = an.toPx(-10, 0), b = an.toPx(10, 0), pxPerMm = Math.hypot(b[0] - a[0], b[1] - a[1]) / 20;
      scannerLook(full, FM, look, pxPerMm); scannerLook(label, LM, look, pxPerMm);
      if (an.hole) { softenHole(full, FM, an.hole.r); softenHole(label, LM, an.hole.r); }
    }
    return { full: full, label: label, light: !!planes };
  }

  /* the check lines of the page (Figma `check line`, state done | warning), in order: tilt, centre, light, resolution */
  function checks(an, light) {
    var out = [];
    out.push(an.sheet ? { state: 'done', text: 'Sheet found: tilt fixed exactly' }
                      : { state: 'warning', text: 'No sheet: tilt guessed from the record outline' });
    if (an.offCentre) out.push({ state: 'warning', text: an.offCentre === 'strip' ? 'Record too close to the strip: the strip shows in Full'
                                                       : an.offCentre === 'vertical' ? 'Record too far up or down on the sheet: a marker shows in Full'
                                                                                      : 'Record too far to the side: the sheet edge shows in Full' });
    if (an.cut) out.push({ state: 'warning', text: 'Record runs off the photo: Full is incomplete (the Label is fine)' });
    // the sheet measures the record: a size far from the chosen one is probably the wrong format (or the label alone)
    if (an.measured && an.recordR && Math.abs(an.measured / 2 - an.recordR) > an.recordR * 0.12)
      out.push({ state: 'warning', text: 'Record measures Ø ' + Math.round(an.measured) + ' mm: is the format right (' + an.format + '″)?' });
    out.push(an.hole ? { state: 'done', text: 'Centred on the ' + (an.hole.r > 10 ? 'large' : 'small') + ' hole (Ø ' + (an.hole.r * 2).toFixed(1) + ' mm)' }
                     : { state: 'warning', text: 'Hole not found: centred on the record edge' });
    out.push(light ? { state: 'done', text: 'Light evened out on the paper' }
                   : { state: 'warning', text: 'No paper around the record: light as shot' });
    // a 10" / 12" with the strip fills the frame: its label cannot be shot closer, only a much smaller one is flagged
    var labelPx = Math.round((an.labelMm || LABEL_MM) * an.pxPerMm);
    if (labelPx < OUT * (an.format && an.format !== '7' ? 0.6 : 0.9)) out.push({ state: 'warning', text: 'Label enlarged ' + Math.round(OUT / labelPx * 100 - 100) + ' %: shoot a little closer' });
    return out;
  }

  // the live status of the camera: are the sheet's 4 markers in this (small) frame?
  function sheetIn(frame) { var s = downscale(frame, frame.width); return !!(findStrip(s, frame) || findMarkers(s, frame)); }

  // the angle as the turn bar shows it: −180…+180, one decimal, sign
  function angleText(d) { var v = (((d % 360) + 540) % 360) - 180; v = Math.round(v * 10) / 10; return (v > 0 ? '+' : '') + v.toFixed(1) + '°'; }

  return { FULL_MM: FULL_MM, LABEL_MM: LABEL_MM, OUT: OUT, MARKERS: MARKERS, RECORD_R: RECORD_R, FORMATS: FORMATS, STRIP: STRIP,
           analyse: analyse, render: render, LOOK: LOOK, sheetIn: sheetIn, checks: checks, angleText: angleText,
           _internal: { findStrip: findStrip, downscale: downscale, homography: homography, applyH: applyH, findHole: findHole, detectEllipse: detectEllipse } };
});
