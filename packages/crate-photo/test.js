/* packages/crate-photo/test.js — `node packages/crate-photo/test.js`: synthetic phone photos of a record on the
   photo sheets (v3 strip, any size; v2 7" A4) seen in perspective, run through analyse(); the hole must be found where
   it was drawn and the scale must be right. No image files: the scene is drawn in mm and projected per pixel. */
'use strict';
var CP = require('./crate-photo.js'), I = CP._internal;

function scene(o) {   // colour at (x, y) mm, sheet centre = origin, y down
  var greys = [0, 64, 128, 176, 216];
  return function (x, y) {
    var dx = x - o.cx, dy = y - o.cy, r = Math.hypot(dx, dy), shade = 1 - 0.12 * (x + y) / 300;   // uneven light
    function lit(c) { return c.map(function (v) { return Math.max(0, Math.min(255, v * shade)); }); }
    if (r < o.hole) { /* see through */ }
    else if (r < 48) return lit(dx > -30 && dx < 20 && dy > 15 && dy < 22 ? [30, 30, 30] : [210, 70, 50]);   // label + a line of "text"
    else if (r < o.R) return lit([22, 22, 24]);
    var onSheet = Math.abs(x) <= 105 && Math.abs(y) <= 148.5;
    if (!onSheet) return lit(o.table);
    if (o.sheet === 'v3') {
      for (var i = 0; i < 4; i++) if (Math.abs(x - CP.STRIP[i][0]) <= 3.5 && Math.abs(y - CP.STRIP[i][1]) <= 3.5) return lit([10, 10, 10]);
      if (y >= 118.5 && y <= 125.5 && x >= -59 && x <= 59) { var k = Math.floor((x + 59) / 20); if ((x + 59) - k * 20 <= 18 && k < 5) return lit([greys[k] + 12, greys[k] + 12, greys[k] + 12]); }
    } else {
      for (var j = 0; j < 4; j++) if (Math.abs(x - CP.MARKERS[j][0]) <= 3.5 && Math.abs(y - CP.MARKERS[j][1]) <= 3.5) return lit([10, 10, 10]);
    }
    return lit([236, 234, 228]);
  };
}
function photo(o) {
  var W = o.W, Hh = o.H, H = I.homography(o.from, o.to), Hi = I.homography(o.to, o.from), col = scene(o);
  var d = new Uint8ClampedArray(W * Hh * 4);
  for (var y = 0; y < Hh; y++) for (var x = 0; x < W; x++) {
    var r = 0, g = 0, b = 0;
    for (var s = 0; s < 4; s++) { var m = I.applyH(Hi, x + 0.25 + (s & 1) * 0.5, y + 0.25 + (s >> 1) * 0.5), c = col(m[0], m[1]); r += c[0]; g += c[1]; b += c[2]; }
    var i = (y * W + x) * 4; d[i] = r / 4; d[i + 1] = g / 4; d[i + 2] = b / 4; d[i + 3] = 255;
  }
  return { img: { width: W, height: Hh, data: d }, H: H };
}
function run(name, o) {
  var t0 = Date.now(), p = photo(o), t1 = Date.now(), an = CP.analyse(p.img, o.format), t2 = Date.now();
  if (!an) { console.log('FAIL', name, 'record not found'); return false; }
  var truth = I.applyH(p.H, o.cx, o.cy), got = an.toPx(0, 0), err = Math.hypot(got[0] - truth[0], got[1] - truth[1]);
  var a = I.applyH(p.H, o.cx - 10, o.cy), b = I.applyH(p.H, o.cx + 10, o.cy), ppm = Math.hypot(b[0] - a[0], b[1] - a[1]) / 20;
  var e = an.toPx(10, 0), dir = Math.atan2(e[1] - got[1], e[0] - got[0]) * 180 / Math.PI;
  var ok = an.sheet === o.expect && err < 1.5 && Math.abs(an.pxPerMm / ppm - 1) < 0.02 && Math.abs(dir) < 45 && !!an.hole;
  console.log((ok ? 'ok  ' : 'FAIL'), name, '· sheet', an.sheet, '· centre err', err.toFixed(2), 'px · scale', (an.pxPerMm / ppm).toFixed(4),
    '· x-axis', dir.toFixed(1) + '°', '· hole', an.hole && an.hole.r.toFixed(2), '· Ø', an.measured && an.measured.toFixed(1),
    '· offCentre', an.offCentre, '· draw', t1 - t0, 'ms · analyse', t2 - t1, 'ms');
  if (o.render) { var r = CP.render(p.img, an, 400, 0, 'phone'); console.log('     render', r.full.width, 'light', r.light, CP.checks(an, r.light).map(function (c) { return c.state[0] + ':' + c.text; }).join(' | ')); }
  return ok;
}
// photo corners (px) of a scene quad (mm), keystoned and turned
function view(W, H, quad, keyst, turn) {
  var c = [[0, 0], [W, 0], [W, H], [0, H]].map(function (p, i) {
    var x = p[0], y = p[1], k = (i < 2 ? keyst : -keyst) * W;                  // top edge narrower
    x += (i === 0 || i === 3 ? 1 : -1) * (i < 2 ? k : 0);
    var t = turn * Math.PI / 180, cx = W / 2, cy = H / 2;
    return [cx + (x - cx) * Math.cos(t) - (y - cy) * Math.sin(t), cy + (x - cx) * Math.sin(t) + (y - cy) * Math.cos(t)];
  });
  return { from: quad, to: c };
}
module.exports = { photo: photo, view: view, scene: scene };
if (require.main === module) main();
function main() {
var W = 1512, H = 2016, all = true, brown = [150, 112, 80];
function v3(name, fmt, R, cy, keyst, turn, extra) {
  var half = R + 25, top = cy - half, bottom = 150;                      // frame: the record and the strip
  var wide = (extra && extra.wide) || Math.max(half, (bottom - top) * 0.75 / 2), tall = wide * 2 / 0.75, mid = extra && extra.wide ? bottom - 4 - tall / 2 : (top + bottom) / 2;   // narrow frame: keep the strip in it
  var quad = [[-wide, mid - tall / 2], [wide, mid - tall / 2], [wide, mid + tall / 2], [-wide, mid + tall / 2]];
  var side = Math.abs(Math.round(turn / 90)) % 2 === 1, PW = side ? H : W, PH = side ? W : H;   // phone held sideways: landscape photo
  var v = view(W, H, quad, keyst, turn);
  v.to = v.to.map(function (p) { return [p[0] + (PW - W) / 2, p[1] + (PH - H) / 2]; });
  all = run(name, Object.assign({ W: PW, H: PH, from: v.from, to: v.to, cx: 4, cy: cy, R: R, hole: 3.62, table: brown, sheet: 'v3', expect: 'v3', format: fmt, render: true }, extra || {})) && all;
}
v3('v3 · 7"  · straight', '7', 87.5, -30, 0, 0);
v3('v3 · 10" · keystone + 8°', '10', 127, -45, 0.04, 8);
v3('v3 · 12" · keystone + 90° (phone sideways)', '12', 151, -60, 0.03, 90);
v3('v3 · 10" · dark table, -170°', '10', 127, -45, 0.02, -170, { table: [40, 34, 30] });
v3('v3 · 10" · wider than the photo (Gio 2026-12-15)', '10', 127, -45, 0.02, 2, { wide: 112 });
v3('v3 · 7"  · too close to the strip', '7', 87.5, 20, 0.02, 3);
// v2 (7" A4, markers around the record) must still work
var q2 = [[-110, -150], [110, -150], [110, 150], [-110, 150]], vv = view(W, H, q2, 0.03, 4);
all = run('v2 · 7"  · as before', { W: W, H: H, from: vv.from, to: vv.to, cx: 3, cy: -2, R: 87.5, hole: 3.62, table: brown, sheet: 'v2', expect: 'v2', format: '7', render: true }) && all;
console.log(all ? 'all passed' : 'SOME FAILED');
process.exit(all ? 0 : 1);
}
