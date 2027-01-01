/* apps/admin/admin.js — the admin single-page app (React via createElement, no build step).
   Screens: sign-in (email link) · listings (Figma BACKEND → Listings: bulk actions, archive, delete) · create / edit listing (Figma BACKEND → Create)
   · attributes: artists, labels, genres, tags (Figma BACKEND → Attributes) · shipping (Figma BACKEND → Shipping)
   Data: Supabase with the signed-in user's session (RLS: only public.admins can write).
   Save = one call to public.admin_save_listing (one transaction). Files go straight to R2 through
   short-lived upload URLs from the Edge Function sign-upload; the database keeps only the keys. */
(function () {
  'use strict';
  var React = window.React, h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  var Z = window.Highmuzik, CFG = window.ADMIN_CONFIG;
  var sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' } });

  // ── vocabularies ──────────────────────────────────────────────────────────
  var GRADES = ['M', 'NM', 'NM-', 'EX+', 'EX', 'EX-', 'VG+', 'VG', 'VG-', 'G+', 'G', 'G-', 'F'];   // Q8, table public.grades
  /* decision 0207: side A can be "Unset" (graded later). Not a grade: a published copy with condition_media null.
     The form keeps it as this value so that an empty select still asks for a choice on publish. */
  var UNSET = 'unset';
  // the listing model shared with the Scanner's Edge Function scanner-draft (packages/listing-draft, decision 0145)
  var LD = window.HighmuzikListingDraft;
  var FORMATS = LD.FORMATS, MACRO_GENRES = LD.MACRO_GENRES, COUNTRIES = LD.COUNTRIES;
  var textToCents = LD.textToCents, discogsId = LD.discogsId, newLine = LD.newLine, namesOf = LD.namesOf, findEntity = LD.findEntity,
      differs = LD.differs, emptyForm = function () { return Object.assign(LD.emptyForm(), { paid: '' }); },   // + Paid (0206), admin only: the shared model and the Edge Functions don't carry it
      formatOf = LD.formatOf, positionsOf = LD.positionsOf,
      patchFromDiscogs = LD.patchFromDiscogs, parseYear = LD.parseYear, yearText = LD.yearText, payloadOf = LD.payloadOf, priceModeOf = LD.priceModeOf;
  var STATUS_LABEL = { draft: 'Draft', available: 'Available', reserved: 'Reserved', sold: 'Sold', traded: 'Traded', archived: 'Archived' };
  var STATUS_DONE = { draft: 'Unpublished.', available: 'Available again.', reserved: 'Reserved until you release it.', sold: 'Marked as sold.', traded: 'Marked as traded.' };
  var SLEEVES = [['original', 'Original'], ['generic', 'Generic'], ['none', 'None']];

  function mediaUrl(key) {
    if (!key) return '';
    if (/^https?:\/\//.test(key) || key.charAt(0) === '/') return key;
    return CFG.mediaBaseUrl ? CFG.mediaBaseUrl.replace(/\/$/, '') + '/' + key : '';
  }
  function fileNameOf(key) { return String(key || '').split('/').pop(); }
  // a done action whose rows left the view: packages/ui toast.js (decision 0049); the region is rendered at the end of this file
  function toast(message, onUndo) {
    if (!window.HighmuzikToast) return;
    window.HighmuzikToast.show({ message: message, actionLabel: onUndo ? 'Undo' : null, onAction: onUndo || null });
  }
  var uid = 0;
  function nextId() { return 'u' + (++uid); }
  // the mobile breakpoint, from tokens.json → breakpoint (build.js puts it in config.js): the one place it is decided (0004)
  var MOBILE_QUERY = (CFG.media && CFG.media.mobile) || '(max-width: 767px)';
  function useIsMobile() {
    var mq = window.matchMedia ? window.matchMedia(MOBILE_QUERY) : null;
    var st = useState(mq ? mq.matches : false), on = st[0], setOn = st[1];
    useEffect(function () {
      if (!mq) return;
      function ch() { setOn(mq.matches); }
      mq.addEventListener ? mq.addEventListener('change', ch) : mq.addListener(ch);
      return function () { mq.removeEventListener ? mq.removeEventListener('change', ch) : mq.removeListener(ch); };
    }, []);
    return on;
  }
  function opts(list) {
    return list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return h('option', { key: v, value: v }, l); });
  }
  function centsToText(c) { return c === null || c === undefined ? '' : (c / 100).toFixed(2).replace(/\.00$/, ''); }
  // a checkout hold that has expired counts as available (public.effective_status, migration 0004)
  function effectiveStatus(row) {
    return row.status === 'reserved' && row.reserved_until && new Date(row.reserved_until) <= new Date() ? 'available' : row.status;
  }
  // a draft, or a draft moved to Archived (0035): what it lacks is still to fill in, not "Unset" (decision 0207)
  function isDraftRow(row) { return row.status === 'draft' || (row.status === 'archived' && row.archived_from === 'draft'); }
  function checkoutUntil(row) {
    return effectiveStatus(row) === 'reserved' && row.stripe_session_id && row.reserved_until ? new Date(row.reserved_until) : null;
  }

  // ── uploads ───────────────────────────────────────────────────────────────
  // images: resized in the browser to webp, long side 1600 (backend.md → Storage), plus the smaller copies the shop
  // shows in cards, bag and player (packages/images/images.js, decision 0108)
  var IMG = window.HighmuzikImages;
  function loadImage(src, crossOrigin) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      if (crossOrigin) img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('unreadable')); };
      img.src = src;
    });
  }
  // one webp, long side `long` px at most (never enlarged)
  function webpOf(img, long, name) {
    var scale = Math.min(1, long / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale)); c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    return webpBlob(c, 0.86).then(function (b) { return { blob: b, canvas: c }; }, function () { throw new Error('Could not convert ' + name + '.'); });
  }
  // a canvas as WebP. Safari (Mac, iPhone) cannot make WebP from a canvas: toBlob hands back a PNG ten times heavier,
  // which has no smaller copies either (decision 0237). Then the libwebp encoder in WebAssembly does it
  // (vendor/webp, ~280 KB, loaded only the first time it is needed). Chrome and Firefox never load it.
  var webpEncoder = null;
  function loadWebpEncoder() {
    if (!webpEncoder) webpEncoder = import(new URL('webp/webp_enc.js', document.baseURI).href)
      .then(function (mod) { return mod.default({ noInitialRun: true }); })
      .catch(function (e) { webpEncoder = null; throw e; });
    return webpEncoder;
  }
  var WEBP_OPTIONS = { target_size: 0, target_PSNR: 0, method: 4, sns_strength: 50, filter_strength: 60, filter_sharpness: 0,
    filter_type: 1, partitions: 0, segments: 4, pass: 1, show_compressed: 0, preprocessing: 0, autofilter: 0, partition_limit: 0,
    alpha_compression: 1, alpha_filtering: 1, alpha_quality: 100, lossless: 0, exact: 0, image_hint: 0, emulate_jpeg_size: 0,
    thread_level: 0, low_memory: 0, near_lossless: 100, use_delta_palette: 0, use_sharp_yuv: 0 };
  function webpBlob(canvas, quality) {
    return new Promise(function (resolve) { canvas.toBlob(resolve, 'image/webp', quality); }).then(async function (b) {
      if (b && b.type === 'image/webp') return b;
      var data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      var enc = await loadWebpEncoder();
      var out = enc.encode(data.data, canvas.width, canvas.height, Object.assign({ quality: Math.round(quality * 100) }, WEBP_OPTIONS));
      if (!out) throw new Error('WebP encoding failed');
      return new Blob([out], { type: 'image/webp' });
    });
  }
  // the smaller copies of one photo, from `img` (the 1600 canvas, or the photo read back from storage)
  async function sizedCopies(img, name) {
    var out = [];
    for (var i = 0; i < IMG.WIDTHS.length; i++) out.push({ width: IMG.WIDTHS[i], blob: (await webpOf(img, IMG.WIDTHS[i], name)).blob });
    return out;
  }
  async function toWebp(file) {
    var url = URL.createObjectURL(file), img;
    try { img = await loadImage(url); }
    catch (e) { throw new Error(file.name + ' is not a readable image.'); }
    finally { URL.revokeObjectURL(url); }
    var full = await webpOf(img, IMG.FULL, file.name);
    return { blob: full.blob, sizes: await sizedCopies(full.canvas, file.name) };
  }
  // the copies go up smallest first, after their photo: the last one existing means they all do (images.js → lastKey)
  async function uploadSizes(key, sizes) {
    for (var i = 0; i < sizes.length; i++) await upload('photo', sizes[i].blob, { of: key, width: sizes[i].width });
  }
  async function uploadPhoto(file, onProgress) {
    var photo = await toWebp(file);
    var key = await upload('photo', photo.blob, null, onProgress);
    // a copy that fails does not lose the photo: the shop then shows the full photo there, Settings → Photo sizes makes it later
    try { await uploadSizes(key, photo.sizes); } catch (e) { console.warn('photo sizes not uploaded for ' + key + ': ' + e.message); }
    return key;
  }

  // samples: an mp3 above ~160 kbps (a 320) is encoded again at 128 kbps in the browser (Gio 2026-11-17, decision 0108),
  // with lamejs (LGPL, loaded only when needed), at the shop's level (0192). A 128 already at that level stays as it
  // is: encoding it again would only lose quality.
  var SAMPLE_KBPS = 128, SAMPLE_MAX_KBPS = 160;
  var LAME_SRC = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';
  var LAME_SRI = 'sha384-xuasJXVcyv3hZq0eYpelEkBC8l4yufatZXDsKuyCU2rqfhDCb+ftuE/mSfZAteiK';
  var lameLoading = null;
  function loadLame() {
    if (window.lamejs) return Promise.resolve(window.lamejs);
    if (!lameLoading) lameLoading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = LAME_SRC; s.integrity = LAME_SRI; s.crossOrigin = 'anonymous';
      s.onload = function () { window.lamejs ? resolve(window.lamejs) : reject(new Error('mp3 encoder missing')); };
      s.onerror = function () { lameLoading = null; reject(new Error('Could not load the mp3 encoder')); };
      document.head.appendChild(s);
    });
    return lameLoading;
  }
  // ── a square video of a sample (Gio 2026-11-24, decision 0180): the chosen photo, still, full frame, with the sample,
  // H.264 (one frame a second on a 30 fps grid) + AAC in one of VIDEO_FORMATS (0251), rendered here with WebCodecs and packed by mp4-muxer (MIT, loaded only when needed).
  // Works for any listing (draft, live, sold), from the files already on R2.
  var MUXER_SRC = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.1/build/mp4-muxer.js';
  var MUXER_SRI = 'sha384-wr0AQH9RBAKio/g7bHM5245MBCU5B/b0Y9u42cTxRYQQJXKEijZvWEJKL9JG26hs';
  var VIDEO_FPS = 30, VIDEO_RATE = 48000;
  // decision 0235: a video lasts at least 3:01, so YouTube never files it as a Short (square + 3:00 or less = Short);
  // a shorter sample is followed by silence with the last photo still on screen. Same rule in .github/scripts/render-video.sh
  var VIDEO_MIN_SECONDS = 181;
  // decision 0251 (Gio 2026-12-23): three formats. 1:1 = the photo full frame (YouTube, 0235's 3:01 minimum);
  // 3:4 and 9:16 = the photo at 1368 px (95 % of the 1440 px that Instagram's 3:4 profile grid shows) centred on grooves,
  // sides cut, exactly as long as the samples (Instagram does not recommend reels over 3 minutes).
  // grooves (Gio 2026-12-23): around the label, the record's grooves instead of black, from the whole-record scan of the
  // chosen photo (original_keys, same position as photo_keys) at the label's scale (grooveScale); black when there is none.
  // suffix = the end of the file name, which is how the server (.github/scripts/render-video.sh) and the job list tell them apart.
  // Same table in the Scanner (apps/scanner/Sources/VideoExport.swift).
  var VIDEO_FORMATS = {
    '1:1': { width: 1080, height: 1080, photo: 1080, minSeconds: VIDEO_MIN_SECONDS, suffix: '', label: '1:1 (YouTube)' },
    '3:4': { width: 1080, height: 1440, photo: 1368, minSeconds: 0, suffix: '_3x4', label: '3:4 (Instagram grid)', grooves: true },
    '9:16': { width: 1080, height: 1920, photo: 1368, minSeconds: 0, suffix: '_9x16', label: '9:16 (Reels, Stories)', grooves: true },
    // 0327 (Gio 2026-12-28): landscape, the label as tall as the frame, its grooves to the left and right
    '4:3': { width: 1440, height: 1080, photo: 1080, minSeconds: 0, suffix: '_4x3', label: '4:3 (landscape)', grooves: true },
    // 0330: 16:9 as 4:3, wider (the label as tall as the frame, grooves left and right)
    '16:9': { width: 1920, height: 1080, photo: 1080, minSeconds: 0, suffix: '_16x9', label: '16:9 (widescreen)', grooves: true }
  };
  // label side ÷ whole-record side of the scans we make: 3.8" label in the 180 mm square of a 7" (Scanner and Take photo),
  // 4" in the 216 mm of a 10" / 12" on the Scanner (0153), 3.8" in Take photo's 260 / 310 mm (0220). Both photos are
  // stored at the same size, so the scale is found by comparing the label with the centre of the whole record.
  // Same list in .github/scripts/render-video.sh.
  var GROOVE_RATIOS = [96.52 / 180, 101.6 / 216, 96.52 / 260, 96.52 / 310];
  function grooveScale(label, whole) {
    var N = 48;
    function gray(img, sx, sy, sw) {
      var cv = document.createElement('canvas'); cv.width = cv.height = N;
      var cx = cv.getContext('2d'); cx.drawImage(img, sx, sy, sw, sw, 0, 0, N, N);
      var d = cx.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
      for (var i = 0; i < out.length; i++) out[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
      return out;
    }
    var ls = Math.min(label.width, label.height), a = gray(label, (label.width - ls) / 2, (label.height - ls) / 2, ls);
    var ws = Math.min(whole.width, whole.height), best = GROOVE_RATIOS[0], bestDiff = Infinity;
    GROOVE_RATIOS.forEach(function (r) {
      var side = ws * r, b = gray(whole, (whole.width - side) / 2, (whole.height - side) / 2, side), diff = 0;
      for (var i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
      if (diff < bestDiff) { bestDiff = diff; best = r; }
    });
    return best;
  }
  function videoFormatOfName(name) {
    var m = /_(3x4|9x16|4x3|16x9)\.mp4$/.exec(String(name || ''));
    return m ? m[1].replace('x', ':') : '1:1';
  }
  var muxerLoading = null;
  function loadMuxer() {
    if (window.Mp4Muxer) return Promise.resolve(window.Mp4Muxer);
    if (!muxerLoading) muxerLoading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = MUXER_SRC; s.integrity = MUXER_SRI; s.crossOrigin = 'anonymous';
      s.onload = function () { window.Mp4Muxer ? resolve(window.Mp4Muxer) : reject(new Error('video packer missing')); };
      s.onerror = function () { muxerLoading = null; reject(new Error('Could not load the video packer')); };
      document.head.appendChild(s);
    });
    return muxerLoading;
  }
  // parts: [{ audioUrl, imageUrl }] played one after the other. More than one = the A+B video (Gio 2026-11-25, decision 0191):
  // each part's photo stays on screen for exactly its sample, then a hard cut (no fade, no gap) to the next one.
  // format: a key of VIDEO_FORMATS (0251); a part's wholeUrl = the whole-record scan, for the grooves around the label
  async function makeVideo(parts, format, onProgress) {
    if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') throw new Error('this browser cannot make videos: use Chrome');
    var fmt = VIDEO_FORMATS[format] || VIDEO_FORMATS['1:1'];
    var videoConfig = { codec: 'avc1.640028', width: fmt.width, height: fmt.height, bitrate: 4e6, framerate: 1, avc: { format: 'avc' } };
    var Mux = await loadMuxer();
    var res = await Promise.all(parts.map(function (p) { return Promise.all([fetch(p.audioUrl), fetch(p.imageUrl)]); }));
    if (res.some(function (r) { return !r[0].ok || !r[1].ok; })) throw new Error('could not read the sample or the photo');
    var ctx = new AudioContext({ sampleRate: VIDEO_RATE }), decoded = [];
    try { for (var d = 0; d < res.length; d++) decoded.push(await ctx.decodeAudioData(await res[d][0].arrayBuffer())); } finally { ctx.close(); }
    var channels = Math.min(2, Math.max.apply(null, decoded.map(function (b) { return b.numberOfChannels; })));
    // the samples end to end, sample-exact: a mono part is copied to both channels
    // 1:1 padded with silence up to VIDEO_MIN_SECONDS (0235): the planes start at zero and the last photo stays to the end
    var length = Math.max(decoded.reduce(function (n, b) { return n + b.length; }, 0), fmt.minSeconds * VIDEO_RATE), planes = [], starts = [];
    for (var ch = 0; ch < channels; ch++) planes.push(new Float32Array(length));
    for (var q = 0, at0 = 0; q < decoded.length; q++) {
      starts.push(at0 / VIDEO_RATE);
      for (var c = 0; c < channels; c++) planes[c].set(decoded[q].getChannelData(Math.min(c, decoded[q].numberOfChannels - 1)), at0);
      at0 += decoded[q].length;
    }
    var duration = length / VIDEO_RATE;
    var audioConfig = { codec: 'mp4a.40.2', sampleRate: VIDEO_RATE, numberOfChannels: channels, bitrate: 192000, aac: { format: 'aac' } };
    var vs = await VideoEncoder.isConfigSupported(videoConfig), as = await AudioEncoder.isConfigSupported(audioConfig);
    if (!vs.supported || !as.supported) throw new Error('this browser cannot encode MP4 (H.264 + AAC): use Chrome');
    // each photo, centre square, fmt.photo px wide, centred on black (1:1: full frame)
    var canvases = [];
    for (var m = 0; m < res.length; m++) {
      var bitmap = await createImageBitmap(await res[m][1].blob());
      var canvas = document.createElement('canvas'); canvas.width = fmt.width; canvas.height = fmt.height;
      var c2 = canvas.getContext('2d'), side = Math.min(bitmap.width, bitmap.height);
      c2.fillStyle = '#000'; c2.fillRect(0, 0, fmt.width, fmt.height);
      c2.imageSmoothingQuality = 'high';
      if (fmt.grooves && parts[m].wholeUrl) {   // the whole record behind, scaled so that its label lies under the photo
        var wr = await fetch(parts[m].wholeUrl);
        if (wr.ok) {
          var whole = await createImageBitmap(await wr.blob()), ws = Math.min(whole.width, whole.height);
          var big = fmt.photo / grooveScale(bitmap, whole);
          c2.drawImage(whole, (whole.width - ws) / 2, (whole.height - ws) / 2, ws, ws, (fmt.width - big) / 2, (fmt.height - big) / 2, big, big);
          whole.close();
        }
      }
      c2.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
        (fmt.width - fmt.photo) / 2, (fmt.height - fmt.photo) / 2, fmt.photo, fmt.photo);
      bitmap.close();
      canvases.push(canvas);
    }
    // the frame where each part starts (the cut lands on the frame nearest to the end of the previous sample)
    var cutFrames = starts.map(function (t) { return Math.round(t * VIDEO_FPS); });

    var muxer = new Mux.Muxer({ target: new Mux.ArrayBufferTarget(), fastStart: 'in-memory',
      video: { codec: 'avc', width: fmt.width, height: fmt.height, frameRate: VIDEO_FPS },
      audio: { codec: 'aac', sampleRate: VIDEO_RATE, numberOfChannels: channels } });
    var failed = null, aacFrames = 0;
    var venc = new VideoEncoder({ output: function (chunk, meta) {
      try { muxer.addVideoChunk(chunk, meta); } catch (e) { failed = failed || e; }
    }, error: function (e) { failed = e; } });
    // Safari (iPhone, Mac) hands back AAC chunks that Chrome does not: no duration, a timestamp shifted by the encoder
    // delay, sometimes an ADTS header and a decoderConfig without description. mp4-muxer refuses such a chunk by
    // throwing inside this callback, where nobody sees it, so the MP4 came out with an empty audio track (Gio 2026-11-26).
    // Every AAC-LC frame is 1024 samples: we place each one ourselves and keep the muxer's own AudioSpecificConfig.
    var AAC_US = 1024 * 1e6 / VIDEO_RATE;
    var aenc = new AudioEncoder({ output: function (chunk, meta) {
      try {
        var bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes);
        if (bytes.length > 7 && bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) bytes = bytes.subarray(bytes[1] & 1 ? 7 : 9);
        var m = meta && meta.decoderConfig && meta.decoderConfig.description && meta.decoderConfig.description.byteLength ? meta : undefined;
        muxer.addAudioChunkRaw(bytes, 'key', aacFrames * AAC_US, AAC_US, m);
        aacFrames++;
      } catch (e) { failed = failed || e; }
    }, error: function (e) { failed = e; } });
    venc.configure(videoConfig); aenc.configure(audioConfig);

    // The picture is still, so one frame a second is enough (Gio 2026-11-26: 30 identical frames a second made it very
    // slow on iPhone): each frame lasts until the next one, on the 1/30 s grid, plus one frame exactly on each cut.
    // The photo is read from its canvas once per part; every frame is a cheap copy of it with its own time.
    var stills = canvases.map(function (cv) { return new VideoFrame(cv, { timestamp: 0 }); });
    var frames = Math.max(1, Math.ceil(duration * VIDEO_FPS)), ticks = [];
    for (var t = 0; t < frames; t++) if (t % VIDEO_FPS === 0 || cutFrames.indexOf(t) > 0) ticks.push(t);
    var STEP = 1024, total = ticks.length + Math.ceil(length / STEP);
    for (var j = 0, part = 0; j < ticks.length; j++) {
      if (failed) throw failed;
      var i = ticks[j], next = j + 1 < ticks.length ? ticks[j + 1] : frames;
      while (part + 1 < cutFrames.length && i >= cutFrames[part + 1]) part++;
      var frame = new VideoFrame(stills[part], { timestamp: Math.round(i * 1e6 / VIDEO_FPS), duration: Math.round((next - i) * 1e6 / VIDEO_FPS) });
      venc.encode(frame, { keyFrame: cutFrames.indexOf(i) > 0 || j % 2 === 0 });
      frame.close();
      if (venc.encodeQueueSize > 20) await new Promise(function (r) { setTimeout(r, 5); });
      onProgress(Math.round(j / total * 90));
    }
    for (var at = 0, n = 0; at < length; at += STEP, n++) {
      if (failed) throw failed;
      var len = Math.min(STEP, length - at), data = new Float32Array(len * channels);
      for (var k = 0; k < channels; k++) data.set(planes[k].subarray(at, at + len), k * len);
      var ad = new AudioData({ format: 'f32-planar', sampleRate: VIDEO_RATE, numberOfFrames: len, numberOfChannels: channels,
        timestamp: Math.round(at * 1e6 / VIDEO_RATE), data: data });
      aenc.encode(ad); ad.close();
      if (aenc.encodeQueueSize > 50) await new Promise(function (r) { setTimeout(r, 5); });
      if (n % 100 === 0) onProgress(Math.round((ticks.length + n) / total * 90));
    }
    stills.forEach(function (st) { st.close(); });
    await venc.flush(); await aenc.flush();
    venc.close(); aenc.close();
    if (failed) throw failed;
    if (!aacFrames) throw new Error('the browser made no audio for the video');
    muxer.finalize();
    onProgress(100);
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  }
  // On a phone a video goes to the share sheet ("Save Video" puts it in Photos, where Instagram picks it up), not to Files.
  // The share needs the tap itself, so the server's videos are fetched before the tap (readyVideos).
  var readyVideos = {};   // video URL → Blob once fetched (or the fetch going on)
  var isPhone = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  function videoFile(blob, name) { return typeof File === 'function' ? new File([blob], name, { type: 'video/mp4' }) : null; }
  function canShareVideo(blob, name) {
    var file = isPhone && blob && videoFile(blob, name);
    return !!(file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] }));
  }
  function saveFile(blob, name) {
    if (/\.mp4$/i.test(name) && canShareVideo(blob, name)) {
      navigator.share({ files: [videoFile(blob, name)] }).catch(function (e) {
        if (e && e.name !== 'AbortError') downloadFile(blob, name);   // no tap left (a video made in the browser): plain download
      });
      return;
    }
    downloadFile(blob, name);
  }
  function downloadFile(blob, name) {
    var a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function toInt16(f32) {
    var out = new Int16Array(f32.length);
    for (var i = 0; i < f32.length; i++) { var v = Math.max(-1, Math.min(1, f32[i])); out[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
    return out;
  }
  // → { blob, converted, note }: note says why a high-bitrate file goes up as it is (shown to Gio, never silent)
  // onConvert(0–1) while encoding
  async function toSampleMp3(file, onConvert) {
    var same = function (note) { return { blob: file, converted: false, note: note || null }; };
    var Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Ctx) return same('this browser cannot convert audio');
    var audio;
    // decoded at 44.1 kHz whatever the file has, so the encoder always gets a rate it supports
    try { audio = await new Ctx(2, 1, 44100).decodeAudioData(await file.arrayBuffer()); }
    catch (e) { return same('the browser could not read it to convert it'); }
    var kbps = file.size * 8 / audio.duration / 1000;
    var levelled = levelForWeb(audio, audio.length);
    if (!levelled && !(kbps > SAMPLE_MAX_KBPS)) return same();   // a 128 already at the shop's level stays as it is
    var out;
    try { out = await encodeMp3(audio, audio.length, 0, onConvert); } catch (e) { return same('the mp3 encoder did not load'); }
    return levelled || out.size < file.size ? { blob: out, converted: true, note: null } : same();
  }
  // decision 0192: the shop's copy plays at one level (packages/audio/web-level.js), the same as the Scanner's Push to
  // admin. Changes the first `frames` of the decoded AudioBuffer in place; true when it changed them.
  function levelForWeb(audio, frames) {
    if (!window.HighmuzikWebLevel) return false;
    var chans = [];
    for (var c = 0; c < Math.min(2, audio.numberOfChannels); c++) chans.push(audio.getChannelData(c).subarray(0, Math.min(frames, audio.length)));
    return window.HighmuzikWebLevel.level(chans, audio.sampleRate).changed;
  }
  // the first `frames` of a decoded AudioBuffer → mp3 128 kbps; fadeOut = seconds of fade at the end (a clip, 0 = none)
  async function encodeMp3(audio, frames, fadeOut, onProgress) {
    var lame = await loadLame();
    var channels = Math.min(2, audio.numberOfChannels), n = Math.min(frames, audio.length);
    var fade = Math.min(n, Math.round(fadeOut * audio.sampleRate));
    function pcm(ch) {
      var f32 = audio.getChannelData(ch).subarray(0, n);
      if (!fade) return toInt16(f32);
      var g = new Float32Array(f32);
      for (var i = 0; i < fade; i++) g[n - fade + i] *= 1 - i / fade;
      return toInt16(g);
    }
    var left = pcm(0), right = channels > 1 ? pcm(1) : null;
    var enc = new lame.Mp3Encoder(channels, audio.sampleRate, SAMPLE_KBPS), parts = [], STEP = 1152;
    for (var i = 0; i < left.length; i += STEP) {
      var b = right ? enc.encodeBuffer(left.subarray(i, i + STEP), right.subarray(i, i + STEP)) : enc.encodeBuffer(left.subarray(i, i + STEP));
      if (b.length) parts.push(new Uint8Array(b));
      if (i % (STEP * 400) === 0) {   // keep the page responsive, report progress
        if (onProgress) onProgress(i / left.length);
        await new Promise(function (r) { setTimeout(r, 0); });
      }
    }
    var end = enc.flush();
    if (end.length) parts.push(new Uint8Array(end));
    return new Blob(parts, { type: 'audio/mpeg' });
  }
  // a clip of a sample (Gio 2026-11-17, decision 0110): its first `seconds`, a hard cut (no fade-in nor fade-out, Gio), 128 kbps.
  // source = the File Gio dropped (best quality) or the URL of the file already in storage. onState as uploadFile.
  var CLIP_FADE_OUT = 0, CLIP_LENGTHS = [30, 60, 90];   // the Length options (Gio 2026-11-17: no free field)
  async function clipSample(source, seconds, onState) {
    var report = onState || function () {};
    report({ phase: 'cutting', value: 0 });
    var data = source instanceof Blob ? await source.arrayBuffer() : await (await fetch(source)).arrayBuffer();
    var Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var audio = await new Ctx(2, 1, 44100).decodeAudioData(data);
    levelForWeb(audio, Math.round(seconds * audio.sampleRate));   // 0192: the clip itself at the shop's level
    var blob = await encodeMp3(audio, Math.round(seconds * audio.sampleRate), CLIP_FADE_OUT, function (f) { report({ phase: 'cutting', value: Math.round(f * 60) }); });
    report({ phase: 'uploading', value: 60 });
    var key = await upload('sample', blob, null, function (f) { report({ phase: 'uploading', value: Math.round(60 + f * 40) }); });
    return { key: key, blob: blob, duration: Math.min(seconds, audio.duration) };
  }
  // one file of the form → its storage key. onState({ phase: 'converting' | 'uploading', value: 0–100 })
  // drives the file's ProgressBar: a sample that is converted counts 0–60 converting, 60–100 uploading; anything else
  // 0–100 uploading. onNote(text) when a high-bitrate sample goes up as it is.
  function uploadFile(kind, file, onState, onNote) {
    var report = onState || function () {};
    report({ phase: kind === 'sample' ? 'converting' : 'uploading', value: 0 });
    if (kind === 'photo') return uploadPhoto(file, function (f) { report({ phase: 'uploading', value: Math.round(f * 100) }); });
    return toSampleMp3(file, function (f) { report({ phase: 'converting', value: Math.round(f * 60) }); }).then(function (r) {
      if (r.note && onNote) onNote(file.name + ' stays at its original bitrate (not 128 kbps): ' + r.note + '.');
      var base = r.converted ? 60 : 0;
      report({ phase: 'uploading', value: base });
      return upload('sample', r.blob, null, function (f) { report({ phase: 'uploading', value: Math.round(base + f * (100 - base)) }); });
    });
  }
  var PHASE_TEXT = { converting: 'converting to 128 kbps…', cutting: 'cutting…', uploading: 'uploading…' };
  function mmss(sec) { var t = Math.round(sec); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }
  // calls an Edge Function; its own { error } text wins over the generic "non-2xx" message
  async function invoke(name, body) {
    var res = await sb.functions.invoke(name, { body: body });
    if (res.error) {
      var msg = res.error.message;
      try { var j = await res.error.context.json(); if (j && j.error) msg = j.error; } catch (e) { /* keep the generic message */ }
      throw new Error(msg);
    }
    return res.data;
  }
  // PUT with upload progress (fetch has none): onProgress(0–1)
  function putWithProgress(url, blob, onProgress) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('PUT', url);
      x.setRequestHeader('Content-Type', blob.type);
      if (onProgress) x.upload.onprogress = function (e) { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      x.onload = function () { resolve({ ok: x.status >= 200 && x.status < 300, status: x.status }); };
      x.onerror = function () { reject(new Error('network')); };
      x.send(blob);
    });
  }
  // sized = { of: photo key, width } for a smaller copy of that photo (decision 0108); onProgress(0–1) of this file
  async function upload(kind, blob, sized, onProgress) {
    var signed = await invoke('sign-upload', Object.assign({ kind: kind, contentType: blob.type, size: blob.size }, sized || {}));
    // a sign-upload older than 0108 ignores { of, width } and signs a random key: upload nothing then
    if (sized && signed.key !== IMG.sizedKey(sized.of, sized.width)) throw new Error('Photo sizes need the new sign-upload function (decision 0108).');
    var put;
    try { put = await putWithProgress(signed.uploadUrl, blob, onProgress); }
    catch (e) { throw new Error('Storage refused the upload without details (R2 sends no CORS headers on errors): check the R2 keys and the bucket CORS policy.'); }
    if (!put.ok) throw new Error('Upload refused by storage (' + put.status + ').');
    return signed.key;
  }

  // ── artists, labels, genres and tags are entities (migrations 0006, 0007, 0011, 0014) ─────
  // Each field is a chip field (Z.EntityField, decision 0020): a chip = an entity { id, name } (id null = new,
  // created on save). Artist and Label also have "Different spelling" → the name AS PRINTED on this record
  // (credit); the database learns it as an alias of the official name. Binding on save: id → Discogs id →
  // official name or alias → new entity.
  function chip(e) { return { id: e.id || null, name: e.name, discogsId: e.discogsId || null }; }
  // entities = { artists | labels | genres | tags: [{ id, name, aliases: [] }] }, loaded once per form
  function loadEntities() {
    function one(table, aliases) {
      return sb.from(table).select('id,name' + (aliases ? ',' + aliases + '(name)' : '')).order('name').then(function (res) {
        if (res.error) throw new Error(res.error.message);
        return res.data.map(function (e) { return { id: e.id, name: e.name, aliases: aliases ? (e[aliases] || []).map(function (a) { return a.name; }) : [] }; });
      });
    }
    return Promise.all([one('artists', 'artist_aliases'), one('labels', 'label_aliases'), one('genres'), one('tags')])
      .then(function (r) { return { artists: r[0], labels: r[1], genres: r[2], tags: r[3] }; });
  }

  function formFromRow(row) {
    var f = emptyForm(), r = row.release || {};
    var lines = (r.lines || []).slice().sort(function (a, b) { return a.position - b.position; });
    var lineIdToPos = {};
    lines.forEach(function (l) { lineIdToPos[l.id] = l.position; });
    f.listingId = row.id; f.sku = row.sku; f.status = effectiveStatus(row); f.slug = row.slug;
    f.checkoutUntil = checkoutUntil(row); f.soldAt = row.sold_at; f.publishedAt = row.published_at; f.createdAt = row.created_at;
    f.customTitle = row.custom_title || ''; f.titleLinks = null; f.discogs = r.discogs_release_id ? String(r.discogs_release_id) : '';
    f.catNo = r.cat_no || '';
    // the field shows the official name; the stored text is the credit (Different spelling when it differs)
    f.lines = lines.length ? lines.map(function (l) {
      var artists = (l.credits || []).slice().sort(function (a, b) { return a.position - b.position; })
        .map(function (c) { return chip(c.artist); });
      // a line without entity rows (older data) keeps its text as one new chip
      if (!artists.length && l.artist) artists = [{ id: null, name: l.artist }];
      var spelled = artists.length > 0 && differs(l.artist, namesOf(artists));
      return newLine({ artists: artists, artistCredit: spelled ? l.artist : '', artistSpelled: spelled, title: l.title || '' });
    }) : f.lines;
    // custom title links (0147): saved ranges; a title saved before 0147 shows the links the shop derived from it
    f.titleLinks = Array.isArray(row.custom_title_links)
      ? row.custom_title_links.map(function (l) { return { start: l.start, end: l.end, artist: { id: l.artist_id || null, name: l.name } }; })
      : (f.customTitle ? autoTitleLinks(f.customTitle, f.lines) : []);
    var le = r.label_entity;
    f.label = le ? [chip(le)] : r.label ? [{ id: null, name: r.label }] : [];
    f.preRelease = !!r.pre_release;
    f.labelSpelled = !!le && differs(r.label, le.name); f.labelCredit = f.labelSpelled ? r.label : ''; f.country = r.country || ''; f.year = yearText(r.year, r.year_precision); f.format = r.format || '';
    f.section = row.section; f.priceMode = row.price_mode || 'fixed'; f.price = centsToText(row.price_cents);
    f.bargain = !!row.bargain;   // Bargain crate (migration 0046, decision 0201)
    f.paid = centsToText(row.cost ? row.cost.paid_cents : null);   // Paid (migration 0048, decision 0206): admin-only table
    var byPos = function (a, b) { return a.position - b.position; };
    var genreRows = (r.genre_rows || []).slice().sort(byPos);
    f.genres = genreRows.length ? genreRows.map(function (t) { return chip(t.genre); }) : (r.genres || []).map(function (n) { return { id: null, name: n }; });
    f.tags = (r.tag_rows || []).slice().sort(byPos).map(function (t) { return chip(t.tag); });
    f.macroGenre = (r.macro_genre || [])[0] || '';
    f.condition = row.condition_media || (isDraftRow(row) ? '' : UNSET); f.conditionB = row.condition_media_b || ''; f.conditionNotes = row.condition_notes || '';
    f.sleeveType = row.sleeve_type || 'original'; f.sleeveCondition = row.condition_sleeve || '';
    f.notes = row.notes || '';
    f.images = (row.photo_keys || []).map(function (k) { return { id: nextId(), key: k, name: fileNameOf(k), url: mediaUrl(k) }; });
    f.originals = (row.original_keys || []).slice();   // Full photos of Take photo (0200, migration 0045): kept, not shown
    f.samples = (r.samples || []).slice().sort(function (a, b) { return a.sort - b.sort; }).map(function (s) {
      return { id: nextId(), key: s.audio_key, name: fileNameOf(s.audio_key), title: s.title, url: mediaUrl(s.audio_key), line: s.line_id ? lineIdToPos[s.line_id] || null : null };
    });
    return f;
  }

  // Discogs → form, year field, payload: packages/listing-draft (decision 0145)

  // ── validation: what the database needs (format, condition, line 1, price for sale) ──
  // A draft needs only the line titles (decision 0107: bulk drafts are born incomplete); the rest is asked on publish.
  function validate(f, status) {
    var e = {}, publish = status !== 'draft';
    if (publish && !f.lines[0].artists.length) e['artist-0'] = 'Pick or create the artist.';
    f.lines.forEach(function (l, i) { if (!l.title.trim()) e['title-' + i] = 'Enter the title.'; });
    if (publish && !f.format) e.format = 'Choose a format.';
    if (publish && !f.condition) e.condition = 'Choose the condition of side A, or Unset to grade it later.';
    var cents = textToCents(f.price);
    // decision 0207: an Unset copy may go live without a price (no price and no Add to bag in the shop)
    if (publish && f.section === 'sale' && priceModeOf(f) === 'fixed' && cents === null && f.condition !== UNSET) e.price = 'Enter a price, or set side A to Unset.';
    else if (Number.isNaN(cents)) e.price = 'Use a number, e.g. 12 or 12.50.';
    if (Number.isNaN(textToCents(f.paid))) e.paid = 'Use a number, e.g. 5 or 4.50.';
    if (f.year.trim() && !parseYear(f.year)) e.year = 'Use a year (1983) or a decade (1990s).';
    if (f.discogs && discogsId(f.discogs) === null) e.discogs = 'Pick a release from the list, paste its link or number, or empty the field.';
    if (f.images.some(function (x) { return x.uploading; }) || f.samples.some(function (x) { return x.uploading; }) || f.originalsPending) e.uploads = 'Wait for the uploads to finish.';
    return e;
  }

  // ── shop preview: form → the storefront's text (same mapping as apps/storefront/pages/shell.js and data/products.js) ──
  // the shop shows the credit when it differs (Different spelling), as the database stores it
  function lineArtistText(l) { return l.artistSpelled && l.artistCredit.trim() ? l.artistCredit.trim() : namesOf(l.artists); }
  // Custom title links (decision 0147): ranges of the title linked to an artist, [{ start, end, artist: { id, name } }].
  // The record's artists (and the printed credit of a one-artist line), for the link menu and a click on a name.
  function titleArtists(lines) {
    var seen = {}, artists = [], names = [];
    lines.forEach(function (l) {
      l.artists.forEach(function (a) {
        var k = a.id || a.name.toLowerCase();
        if (!seen[k]) { seen[k] = true; artists.push(a); names.push(a.name); }
      });
      if (l.artists.length === 1 && l.artistSpelled && l.artistCredit.trim()) names.push(l.artistCredit.trim());
    });
    return { artists: artists, names: names };
  }
  // the links the shop derived before 0147 (0111): each artist of the lines found in the title, by name or printed credit
  function autoTitleLinks(title, lines) {
    var out = [];
    lines.forEach(function (l) {
      l.artists.forEach(function (a) {
        var cands = [a.name];
        if (l.artists.length === 1 && l.artistSpelled && l.artistCredit.trim()) cands.push(l.artistCredit.trim());
        if (out.some(function (x) { return (x.artist.id || x.artist.name) === (a.id || a.name); })) return;
        for (var i = 0; i < cands.length; i++) {
          var at = Z.LinkedInput.find(title, cands[i]), end = at + cands[i].length;
          if (at >= 0 && !out.some(function (x) { return at < x.end && end > x.start; })) { out.push({ start: at, end: end, artist: { id: a.id || null, name: a.name } }); break; }
        }
      });
    });
    return Z.LinkedInput.tidy(out);
  }
  // what is saved: the title is trimmed on save (admin_save_listing), the links follow it
  function titleLinksRow(title, links) {
    var lead = title.length - title.replace(/^\s+/, '').length, len = title.trim().length;
    if (!len) return [];
    return links.map(function (l) { return { start: Math.max(0, l.start - lead), end: Math.min(len, l.end - lead), artist_id: l.artist.id || null, name: l.artist.name }; })
      .filter(function (l) { return l.end > l.start; });
  }
  // "Artist - Title 1 / Title 2", or "Artist 1 - Title 1 / Artist 2 - Title 2" when a later line has its own artist;
  // tolerant of half-filled lines (the preview fills in while typing)
  function previewName(f) {
    if (f.customTitle.trim()) return f.customTitle.trim();
    var ls = f.lines.map(function (l) { return { artist: lineArtistText(l), title: l.title.trim() }; });
    var first = ls[0].artist;
    function join(a, t) { return [a, t].filter(Boolean).join(' - '); }
    var own = ls.slice(1).some(function (l) { return l.artist && l.artist !== first; });
    if (!own) return join(first, ls.map(function (l) { return l.title; }).filter(Boolean).join(' / '));
    return ls.map(function (l) { return join(l.artist || first, l.title); }).filter(Boolean).join(' / ');
  }
  function previewReleaseInfo(f) {
    var label = f.labelSpelled && f.labelCredit.trim() ? f.labelCredit.trim() : (f.label[0] || {}).name;
    return [label, label && f.preRelease ? 'Pre' : null, f.format, f.country ? '(' + f.country + ')' : null].filter(Boolean).join(' ');
  }
  var OFFERS_PRICE = 'Best offer';   // the shop's text for a listing without a price (decision 0158, pages/shell.js)
  function listPrice(r) { return r.price_mode === 'offers' ? OFFERS_PRICE : r.price_cents === null || r.price_cents === undefined ? null : centsToText(r.price_cents) + ' €'; }
  function previewPrice(f) {
    if (priceModeOf(f) === 'offers') return OFFERS_PRICE;
    var c = f.section === 'sale' ? textToCents(f.price) : null;
    return c === null || c === undefined || isNaN(c) ? null : (c % 100 === 0 ? c / 100 : (c / 100).toFixed(2)) + '€';
  }
  // PDP: one tag group, genres then tags
  // genres first, then the shop's tags, each with its kind (the tag's colour, decision 0278)
  function previewTags(f) {
    return (f.genres || []).map(function (t) { return { name: t.name, kind: 'genre' }; })
      .concat((f.tags || []).map(function (t) { return { name: t.name, kind: 'tag' }; }));
  }

  // ── Create / edit listing ─────────────────────────────────────────────────
  // Create / Edit listing sections, in form order: [id, heading] (Gio 2026-11-17)
  /* decision 0118: what the form would save, to tell "Unsaved changes". Leaves out what the database sets (status, SKU,
     dates) and what only the page needs (local ids, preview URLs, upload progress). */
  var META_KEYS = { listingId: 1, sku: 1, status: 1, slug: 1, checkoutUntil: 1, soldAt: 1, publishedAt: 1, createdAt: 1 };
  var VOLATILE_KEYS = { id: 1, url: 1, uploading: 1, progress: 1, phase: 1, duration: 1, videoImage: 1, videoFormat: 1, videoProgress: 1, originalsPending: 1 };   // video of a sample (0180): never saved
  function formSnapshot(f) {
    var o = {};
    Object.keys(f).forEach(function (k) { if (!META_KEYS[k]) o[k] = f[k]; });
    return JSON.stringify(o, function (k, v) { return VOLATILE_KEYS[k] ? undefined : v; });
  }
  function whenText(t) {
    return new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function dayText(t) { return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function timeText(t) { return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  var SHOP_UPDATE_MS = 150000;   // the shop rebuilds about 2 minutes after a change (_context/backend.md → Pubblicazione)
  var FORM_SECTIONS = [['discogs', 'Discogs'], ['images', 'Images'], ['lines', 'Artist & title'], ['label', 'Label'], ['price', 'Price'],
    ['genres', 'Genres & tags'], ['conditions', 'Conditions'], ['description', 'Description'], ['samples', 'Samples']];
  var FORM_SECTION_LABEL = {};
  FORM_SECTIONS.forEach(function (s) { FORM_SECTION_LABEL[s[0]] = s[1]; });
  /* ── Take photo (decision 0200, Figma BACKEND → Crate photo) ─────────────────────────────────────────────────────
     From Create / Edit listing → Images → Take photo. A phone photo of a 7" record (live camera, or From library) made
     into the Scanner's two crops (0153) by packages/crate-photo: perspective from the optional A4 sheet or the record
     outline, centred on the spindle hole, light evened out on the paper. Drag either crop to turn both; 90°, Reset.
     Add to listing: the Label → photo 1 (Label A) or 2 (Label B), the Full → kept with the SKU, not shown (0045). */
  var CP = window.HighmuzikCratePhoto;
  function cratePixels(source, w, hgt) {
    var c = document.createElement('canvas'); c.width = w; c.height = hgt;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(source, 0, 0, w, hgt);
    return g.getImageData(0, 0, w, hgt);
  }
  function paint(canvas, img) {
    if (!canvas) return;
    if (canvas.width !== img.width) { canvas.width = img.width; canvas.height = img.height; }
    canvas.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  }
  function canvasBlob(canvas) {
    return webpBlob(canvas, 0.9).catch(function () { throw new Error('Could not make the photo.'); });
  }
  // the live camera (back camera, full resolution: 3024 × 4032 on an iPhone 13 mini). Started once per page and kept on
  // between shots, so the browser asks for it once (Gio 2026-11-27). status = the viewer pill: the sheet's 4 markers in
  // view or not (a small frame, twice a second); flash(text) shows a message there for 4 s instead.
  function useCrateCamera(videoRef, on) {
    var st = useState(null), status = st[0], setStatus = st[1];
    var streamRef = useRef(null), flashRef = useRef({ text: null, until: 0 });
    var fl = useState(0), setFlashTick = fl[1];
    useEffect(function () {
      if (on === false) { setStatus(null); return; }   // Create bargain: the live camera is not used
      var stopped = false, timer = null;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setStatus('No camera here: use From library'); return; }
      setStatus('Starting the camera…');
      navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 4032 }, height: { ideal: 3024 } } })
        .then(function (stream) {
          if (stopped) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
          streamRef.current = stream;
          var v = videoRef.current; v.srcObject = stream;
          return v.play().then(function () {
            function look() {
              if (stopped) return;
              timer = setTimeout(look, 500);
              if (!v.videoWidth || v.offsetParent === null) return;   // hidden (result screen): nothing to say
              var w = 320, hh = Math.round(v.videoHeight * w / v.videoWidth);
              var text = CP.sheetIn(cratePixels(v, w, hh)) ? 'Sheet found' : 'No sheet: fill the circle';
              setStatus(function (old) { return old === text ? old : text; });
            }
            look();
          });
        })
        .catch(function (e) { if (!stopped) setStatus(e && e.name === 'NotAllowedError' ? 'Camera not allowed: use From library' : 'Camera not available: use From library'); });
      return function () {
        stopped = true; clearTimeout(timer);
        if (streamRef.current) { streamRef.current.getTracks().forEach(function (t) { t.stop(); }); streamRef.current = null; }
      };
    }, [on]);
    function flash(text) {
      flashRef.current = { text: text, until: Date.now() + 4000 };
      setFlashTick(function (n) { return n + 1; });
      setTimeout(function () { setFlashTick(function (n) { return n + 1; }); }, 4050);
    }
    var f = flashRef.current;
    var flashing = f.text && Date.now() < f.until ? f.text : null;
    return { status: flashing || status, flashing: flashing, streamRef: streamRef, flash: flash };
  }
  function CratePhoto(props) {
    var sd = useState('A'), side = sd[0], setSide = sd[1];
    var ph = useState('camera'), phase = ph[0], setPhase = ph[1];          // camera | working | result
    var ck = useState([]), checks = ck[0], setChecks = ck[1];
    var an = useState(0), angle = an[0], setAngle = an[1];
    var ul = useState(true), useLabel = ul[0], setUseLabel = ul[1];
    var uf = useState(true), useFull = uf[0], setUseFull = uf[1];
    var bz = useState(false), busy = bz[0], setBusy = bz[1];
    var videoRef = useRef(null), fileRef = useRef(null);
    var fullRef = useRef(null), labelRef = useRef(null);
    var shot = useRef(null);       // { sd: ImageData of the photo, an: CP.analyse result, camera: 'live' | 'phone' }
    var angleRef = useRef(0); angleRef.current = angle;

    var cam = useCrateCamera(videoRef), camStatus = cam.status, streamRef = cam.streamRef;

    function draw(size) {
      var s = shot.current;
      if (!s) return null;
      var r = CP.render(s.sd, s.an, size, angleRef.current, s.camera);
      paint(fullRef.current, r.full); paint(labelRef.current, r.label);
      return r;
    }
    // after the shot: find the record, then the two crops at 1600
    function process(pixels, camera) {
      setPhase('working'); setAngle(0); angleRef.current = 0;
      setTimeout(function () {    // let "Working…" paint first: the analysis takes a second or two on a phone
        var a = CP.analyse(pixels);
        if (!a) { shot.current = null; setPhase('camera'); cam.flash('Record not found: lay it on the sheet'); return; }
        shot.current = { sd: pixels, an: a, camera: camera };
        setPhase('result');
      }, 30);
    }
    useEffect(function () {   // the result screen is mounted: draw the crops
      if (phase !== 'result' || !shot.current) return;
      var r = draw(CP.OUT);
      setChecks(CP.checks(shot.current.an, r.light));
    }, [phase]);
    function takePhoto() {
      var v = videoRef.current;
      if (!v || !v.videoWidth) return;
      process(cratePixels(v, v.videoWidth, v.videoHeight), 'live');
    }
    function fromLibrary(e) {
      var file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) { process(cratePixels(bmp, bmp.width, bmp.height), 'phone'); },
        function () { toast(file.name + ' is not a readable image.'); });
    }
    // turn: drag on either crop (both turn together, live at 400 px, 1600 on release), 90°, Reset
    var drag = useRef(null), raf = useRef(0);
    function pointerAngle(el, e) { var r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; }
    function turnTo(deg, live) {
      angleRef.current = deg; setAngle(deg);
      if (live) { if (!raf.current) raf.current = requestAnimationFrame(function () { raf.current = 0; draw(400); }); }
      else setTimeout(function () { draw(CP.OUT); }, 0);
    }
    function dragProps() {
      return {
        onPointerDown: function (e) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { start: pointerAngle(e.currentTarget, e), from: angleRef.current }; },
        onPointerMove: function (e) {
          if (!drag.current) return;
          var d = pointerAngle(e.currentTarget, e) - drag.current.start;
          if (d > 180) d -= 360; if (d < -180) d += 360;
          turnTo(Math.round((drag.current.from + d) * 10) / 10, true);
        },
        onPointerUp: endDrag, onPointerCancel: endDrag,
        // keyboard: ← → turn by 1°, Shift by 10°
        tabIndex: 0, 'aria-label': 'Turn the photos: drag, or use the arrow keys',
        onKeyDown: function (e) {
          var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!k) return;
          e.preventDefault(); turnTo(Math.round((angleRef.current + k * (e.shiftKey ? 10 : 1)) * 10) / 10, false);
        }
      };
    }
    function endDrag() { if (!drag.current) return; drag.current = null; cancelAnimationFrame(raf.current); raf.current = 0; turnTo(angleRef.current, false); }

    async function add() {
      setBusy(true);
      try {
        var name = (props.sku ? props.sku + '_' : '') + (side === 'A' ? '1' : '2') + '_label.webp';
        var label = useLabel ? new File([await canvasBlob(labelRef.current)], name, { type: 'image/webp' }) : null;
        var full = useFull ? await canvasBlob(fullRef.current) : null;
        await props.onAdd({ side: side, label: label, full: full });
      } catch (e) { toast(e.message); setBusy(false); }
    }

    var result = phase === 'result';
    var head = h(Z.CratePhotoHead, { title: props.title || 'Take photo', listing: props.listing });
    var sideSwitch = h(Z.SideSwitch, { value: side, onChange: setSide, 'aria-label': 'Label side' });
    var body = result
      ? h(React.Fragment, null,
          h('div', { className: 'admin-crate__crops' },
            h(Z.CropPreview, { caption: 'Full, 180 mm' }, h('canvas', Object.assign({ ref: fullRef, className: 'admin-crate__turn' }, dragProps()))),
            h(Z.CropPreview, { caption: 'Label, 3.8″, 96.52 mm' }, h('canvas', Object.assign({ ref: labelRef, className: 'admin-crate__turn' }, dragProps())))),
          h(Z.TurnBar, { angle: CP.angleText(angle), onTurn: function () { turnTo(angleRef.current + 90, false); }, onReset: function () { turnTo(0, false); } }),
          checks.length ? h('div', { className: 'admin-crate__checks' }, checks.map(function (c, i) { return h(Z.CheckLine, { key: i, state: c.state }, c.text); })) : null,
          h('div', { className: 'admin-crate__keep' },
            h(Z.Checkbox, { checked: useLabel, onChange: function (e) { setUseLabel(e.target.checked); }, label: 'Label → photo ' + (side === 'A' ? '1 (Label A)' : '2 (Label B)') }),
            h(Z.Checkbox, { checked: useFull, onChange: function (e) { setUseFull(e.target.checked); }, label: 'Full record → kept with the SKU, not shown' })))
      : null;
    // the camera stays mounted (hidden on the result) so it is asked for once, not at every Retake (Gio 2026-11-27)
    var viewer = h('div', { className: 'admin-crate__frame', hidden: result },   // the whole viewfinder fits the screen, no scrolling
      h(Z.CameraViewer, { status: phase === 'working' ? 'Working…' : camStatus },
        h('video', { ref: videoRef, playsInline: true, muted: true, autoPlay: true })));
    var actions = result
      ? [h(Z.Button, { key: 'add', hierarchy: 'primary', disabled: busy || (!useLabel && !useFull), onClick: add }, props.addLabel || 'Add to listing'),
         h(Z.Button, { key: 'retake', hierarchy: 'secondary', disabled: busy, onClick: function () { shot.current = null; setChecks([]); setPhase('camera'); } }, 'Retake')]
      : [h(Z.Button, { key: 'take', hierarchy: 'primary', disabled: phase !== 'camera' || !streamRef.current, onClick: takePhoto }, 'Take photo'),
         h(Z.Button, { key: 'library', hierarchy: 'secondary', disabled: phase !== 'camera', onClick: function () { fileRef.current.click(); } }, 'From library')];
    return h('div', { className: 'admin-crate' + (result ? '' : ' admin-crate--camera') },
      h('div', { className: 'admin-crate__body' }, head, sideSwitch, viewer, body),
      h('input', { ref: fileRef, type: 'file', accept: 'image/*', hidden: true, tabIndex: -1, onChange: fromLibrary }),
      h(Z.ActionBar, null, actions));
  }

  /* Create bargain (decisions 0203, 0204; Figma `Crate photo` → Create bargain screens): admin mobile Menu → Create
     bargain (#bargain). One record = side A, then side B (or No side B), then one check where each label is turned on
     its own; Save & next moves to the next record at once while the record is saved in the background:
     a draft that already has its SKU, flagged Bargain crate (0201), line 1 "Untitled bargain", 7", For sale,
     Label A → photo 1, Label B → photo 2, both Fulls → original_keys (0045). Photos come from the phone's own camera
     (Open camera) or the library; no live viewer (0205). No toasts: the line above the slots and the note under them
     say what happens (Gio 2026-11-27).
     Take photos (decision 0220, Gio 2026-12-15; was Create bargain, #bargain still opens it): before a record, two
     switches choose where it goes (Bargain crate | Personal collection) and its size (7″ | 10″ | 12″), both remembered
     on the device. Personal collection (0221, migration 0051) = the same draft in section 'personal', never for sale.
     The size sets the crops (packages/crate-photo FORMATS). */
  var BARGAIN_TITLE = 'Untitled bargain';
  var PERSONAL_TITLE = 'Untitled record';   // decision 0221
  var PHOTO_DESTS = [['bargain', 'Bargain crate'], ['collection', 'Personal collection']];
  var PHOTO_DEST_BUTTONS = [['bargain', 'Bargain crate'], ['collection', 'Personal']];   // short: both fit 343 (Figma)
  var PHOTO_FORMATS = [['7', '7″'], ['10', '10″'], ['12', '12″']];
  function storedChoice(key, list) {
    try { var v = localStorage.getItem(key); return list.some(function (x) { return x[0] === v; }) ? v : list[0][0]; } catch (e) { return list[0][0]; }
  }
  function storeChoice(key, v) { try { localStorage.setItem(key, v); } catch (e) { /* private mode: not remembered */ } }
  var PREVIEW = 600;   // px of the check-screen canvases (the saved photos are CP.OUT = 1600)
  function BargainCapture() {
    var videoRef = useRef(null), fileRef = useRef(null), canvasRefs = { A: useRef(null), B: useRef(null) }, thumbRef = useRef(null);
    // the phone's own camera app only (Gio 2026-11-27: with the sheet the guides are not needed, it focuses and steadies
    // better; "I only ever want to use that one": the Live viewer is gone). The hook is kept for its flash messages.
    var cam = useCrateCamera(videoRef, false);
    var nativeRef = useRef(null);
    var nr = useState(1), recordNo = nr[0], setRecordNo = nr[1];
    var sp = useState('A'), step = sp[0], setStep = sp[1];                 // A | B | review
    var sh = useState({ A: null, B: null }), shots = sh[0], setShots = sh[1];   // side → { sd, an, angle, camera } | 'skip' (B only)
    var wk = useState(false), working = wk[0], setWorking = wk[1];
    var nt = useState(null), note = nt[0], setNote = nt[1];
    var ck = useState([]), checks = ck[0], setChecks = ck[1];
    var shotsRef = useRef(shots); shotsRef.current = shots;
    var queue = useRef(Promise.resolve());
    var ds = useState(function () { return storedChoice('hm-photos-dest', PHOTO_DESTS); }), dest = ds[0], setDestState = ds[1];
    var fm = useState(function () { return storedChoice('hm-photos-format', PHOTO_FORMATS); }), format = fm[0], setFormatState = fm[1];
    function setDest(v) { setDestState(v); storeChoice('hm-photos-dest', v); }
    function setFormat(v) { setFormatState(v); storeChoice('hm-photos-format', v); }
    var formatRef = useRef(format); formatRef.current = format;

    function nextStep(s) { return !s.A ? 'A' : !s.B ? 'B' : 'review'; }
    function process(pixels, camera) {   // camera: 'phone' (Open camera, From library): its colour fix
      setWorking(true);
      setTimeout(function () {    // let "Working…" paint first: the analysis takes a second or two on a phone
        var a = CP.analyse(pixels, formatRef.current);
        setWorking(false);
        if (!a) { cam.flash('Record not found: lay it above the sheet\u2019s strip'); return; }
        var s = Object.assign({}, shotsRef.current); s[step] = { sd: pixels, an: a, angle: 0, camera: camera };
        setShots(s); setStep(nextStep(s));
      }, 30);
    }
    function fromLibrary(e) {
      var file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) { process(cratePixels(bmp, bmp.width, bmp.height), 'phone'); },
        function () { cam.flash(file.name + ' is not a readable image'); });
    }
    function retake(side) { var s = Object.assign({}, shotsRef.current); s[side] = null; setShots(s); setStep(side); }
    function noSideB() { var s = Object.assign({}, shotsRef.current, { B: 'skip' }); setShots(s); setStep(nextStep(s)); }

    // the check screen: both labels, each turned on its own (drag live at 300 px, then PREVIEW)
    function drawSide(side, size) {
      var s = shotsRef.current[side], c = canvasRefs[side].current;
      if (!s || s === 'skip' || !c) return null;
      var r = CP.render(s.sd, s.an, size, s.angle, s.camera);
      paint(c, r.label);
      return r;
    }
    useEffect(function () {
      if (step !== 'review') return;
      var lines = [];
      ['A', 'B'].forEach(function (side) {
        var r = drawSide(side, PREVIEW);
        if (!r) return;
        CP.checks(shotsRef.current[side].an, r.light).filter(function (c) { return c.state === 'warning'; })
          .forEach(function (c) { lines.push({ state: 'warning', text: 'Label ' + side + ': ' + c.text }); });
      });
      setChecks(lines);
    }, [step]);
    useEffect(function () {   // side B: the thumb of side A
      var s = shots.A, c = thumbRef.current;
      if (step === 'review' || !s || !c) return;
      paint(c, CP.render(s.sd, s.an, 80, s.angle, s.camera).label);
    }, [step, shots.A]);
    function turnSide(side, deg, live) {
      var s = Object.assign({}, shotsRef.current), one = Object.assign({}, s[side], { angle: deg });
      s[side] = one; shotsRef.current = s; setShots(s);
      if (live) { if (!raf.current) raf.current = requestAnimationFrame(function () { raf.current = 0; drawSide(side, 300); }); }
      else drawSide(side, PREVIEW);
    }
    var drag = useRef(null), raf = useRef(0);
    function pointerAngle(el, e) { var r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; }
    function dragProps(side) {
      function end() { if (!drag.current) return; drag.current = null; cancelAnimationFrame(raf.current); raf.current = 0; turnSide(side, shotsRef.current[side].angle, false); }
      return {
        className: 'admin-crate__turn', tabIndex: 0, 'aria-label': 'Turn label ' + side + ': drag, or use the arrow keys',
        onPointerDown: function (e) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { start: pointerAngle(e.currentTarget, e), from: shotsRef.current[side].angle }; },
        onPointerMove: function (e) {
          if (!drag.current) return;
          var d = pointerAngle(e.currentTarget, e) - drag.current.start;
          if (d > 180) d -= 360; if (d < -180) d += 360;
          turnSide(side, Math.round((drag.current.from + d) * 10) / 10, true);
        },
        onPointerUp: end, onPointerCancel: end,
        onKeyDown: function (e) {
          var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!k) return;
          e.preventDefault(); turnSide(side, Math.round((shotsRef.current[side].angle + k * (e.shiftKey ? 10 : 1)) * 10) / 10, false);
        }
      };
    }

    // Save & next: the photos are made now (1600), the uploads and the draft run in the background, one record at a time
    async function saveRecord(no, made, where, size) {
      // Personal collection (0221): the same draft as the Bargain crate, in section 'personal' (never for sale)
      var personal = where === 'collection';
      var keys = [], originals = [];
      for (var i = 0; i < made.length; i++) {
        var m = made[i];   // keys kept on the record: a retry uploads only what is missing
        if (!m.labelKey) m.labelKey = await uploadFile('photo', new File([m.label], no + '_' + m.side.toLowerCase() + '_label.webp', { type: 'image/webp' }));
        if (!m.fullKey) m.fullKey = await upload('original', m.full, null);
        keys.push(m.labelKey); originals.push(m.fullKey);
      }
      var f = emptyForm();
      f.lines[0].title = personal ? PERSONAL_TITLE : BARGAIN_TITLE; f.format = size + '"'; f.section = personal ? 'personal' : 'sale';
      f.images = keys.map(function (k) { return { key: k }; });
      var res = await sb.rpc('admin_save_listing', { payload: payloadOf(f, 'draft') });
      if (res.error) throw new Error(res.error.message);
      var up = await sb.from('listings').update(personal ? { original_keys: originals } : { bargain: true, original_keys: originals }).eq('id', res.data.listing_id);
      return { sku: res.data.sku, personal: personal, flagError: up.error ? up.error.message : null };
    }
    async function saveAndNext() {
      var no = recordNo, s = shotsRef.current, made = [], where = dest, size = format;
      setWorking(true);
      await new Promise(function (r) { setTimeout(r, 30); });
      try {
        for (var side of ['A', 'B']) {
          var one = s[side];
          if (!one || one === 'skip') continue;
          var r = CP.render(one.sd, one.an, CP.OUT, one.angle, one.camera);
          var lc = document.createElement('canvas'), fc = document.createElement('canvas');
          paint(lc, r.label); paint(fc, r.full);
          made.push({ side: side, label: await canvasBlob(lc), full: await canvasBlob(fc) });
        }
      } catch (e) { setWorking(false); cam.flash(e.message); return; }
      setWorking(false);
      setShots({ A: null, B: null }); setChecks([]); setStep('A'); setRecordNo(no + 1);
      setNote('Saving record ' + no + '…');
      queue.current = queue.current.then(async function () {
        for (var attempt = 1; ; attempt++) {
          try {
            var out = await saveRecord(no, made, where, size);
            setNote(out.flagError ? 'Record ' + no + ' saved, SKU ' + out.sku + (out.personal ? ', but its Full photos are not saved: ' : ', but not flagged Bargain crate: ') + out.flagError
              : out.personal ? 'Record ' + no + ' saved, SKU ' + out.sku + ', in Personal collection'
              : 'Record ' + no + ' saved, SKU ' + out.sku + ', in Drafts');
            return;
          } catch (e) {
            if (attempt >= 5) { setNote('Record ' + no + ' not saved: ' + e.message); return; }
            setNote('Record ' + no + ' not saved yet: trying again');
            await new Promise(function (r) { setTimeout(r, 3000 * attempt); });
          }
        }
      });
    }
    function discard() { setShots({ A: null, B: null }); setChecks([]); setStep('A'); }

    var review = step === 'review';
    function slot(side) {
      var v = shots[side], state = v === 'skip' ? 'skipped' : v ? 'taken' : step === side ? 'now' : 'next';
      return h(Z.CaptureSlot, { key: side, side: 'Label ' + side, state: state, onClick: v && v !== 'skip' ? function () { retake(side); } : undefined,
        'aria-label': v && v !== 'skip' ? 'Label ' + side + ' taken: retake it' : undefined },
        side === 'A' && state === 'taken' ? h('canvas', { ref: thumbRef }) : null);
    }
    var destName = PHOTO_DESTS.filter(function (x) { return x[0] === dest; })[0][1];
    var head = h(Z.CratePhotoHead, { title: 'Take photos', listing: 'Record ' + recordNo + ', ' + destName + ', ' + format + '″, ' + (review ? 'check and save' : 'side ' + step) });
    // where the record goes and its size: chosen before a record starts (the size sets the crops of both sides)
    var choose = !review && !shots.A && !working ? h('div', { className: 'admin-crate__choose' },
      h(Z.SideSwitch, { sides: PHOTO_DEST_BUTTONS, value: dest, onChange: setDest, 'aria-label': 'Where the record goes' }),
      h(Z.SideSwitch, { sides: PHOTO_FORMATS, value: format, onChange: setFormat, 'aria-label': 'Record size' })) : null;
    var body = review
      ? h(React.Fragment, null,
          h('div', { className: 'admin-crate__crops' }, ['A', 'B'].map(function (side) {
            var v = shots[side];
            if (v === 'skip') return h(Z.CropPreview, { key: side, caption: 'Label ' + side + ', none' });
            return h(Z.LabelReview, { key: side, caption: 'Label ' + side + ', ' + CP.angleText(v ? v.angle : 0), disabled: working,
              onTurn: function () { turnSide(side, shotsRef.current[side].angle + 90, false); }, onRetake: function () { retake(side); } },
              h('canvas', Object.assign({ ref: canvasRefs[side] }, dragProps(side))));
          })),
          h('p', { className: 'admin-crate__hint body-small' }, 'Drag a label to turn it'),
          checks.length ? h('div', { className: 'admin-crate__checks' }, checks.map(function (c, i) { return h(Z.CheckLine, { key: i, state: c.state }, c.text); })) : null)
      : h(React.Fragment, null,
          working || cam.flashing ? h(Z.CheckLine, { state: 'warning' }, working ? 'Working…' : cam.flashing) : null,
          h(Z.CaptureProgress, { note: note }, slot('A'), slot('B')));
    var actions = review
      ? [h(Z.Button, { key: 'save', hierarchy: 'primary', disabled: working, onClick: saveAndNext }, 'Save & next'),
         h(Z.Button, { key: 'discard', hierarchy: 'secondary', disabled: working, onClick: discard }, 'Discard')]
      : [h(Z.Button, { key: 'open', hierarchy: 'primary', disabled: working, onClick: function () { nativeRef.current.click(); } }, 'Open camera'),
         step === 'B'
           ? h(Z.Button, { key: 'skip', hierarchy: 'secondary', disabled: working, onClick: noSideB }, 'No side B')
           : h(Z.Button, { key: 'library', hierarchy: 'secondary', disabled: working, onClick: function () { fileRef.current.click(); } }, 'From library')];
    return h('div', { className: 'admin-crate' },
      h('div', { className: 'admin-crate__body' }, head, choose, body),
      h('input', { ref: fileRef, type: 'file', accept: 'image/*', hidden: true, tabIndex: -1, onChange: fromLibrary }),
      h('input', { ref: nativeRef, type: 'file', accept: 'image/*', capture: 'environment', hidden: true, tabIndex: -1, onChange: fromLibrary }),
      h(Z.ActionBar, null, actions));
  }

  function ListingForm(props) {
    var mobile = useIsMobile();
    var tradeOn = useTradeEnabled();   // trade off (Settings, decision 0102): "For trade" only for a listing that already is one
    var st = useState(props.initial), f = st[0], setF = st[1];
    var er = useState({}), errors = er[0], setErrors = er[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var sv = useState(false), saving = sv[0], setSaving = sv[1];
    var discogsSearch = useDiscogsSearch('discogs');   // decision 0156: Discogs match searches while typing
    // decision 0118: the last saved form (Unsaved changes), when it was saved in this visit, when the shop was asked to update
    var baseline = useRef(null); if (baseline.current === null) baseline.current = formSnapshot(props.initial);
    var sa = useState(null), savedAt = sa[0], setSavedAt = sa[1];
    var sh = useState(null), shopAt = sh[0], setShopAt = sh[1];
    useEffect(function () {
      if (!shopAt) return;
      var t = setTimeout(function () { setShopAt(null); }, Math.max(0, shopAt + SHOP_UPDATE_MS - Date.now()));
      return function () { clearTimeout(t); };
    }, [shopAt]);
    var pl = useState(null), playing = pl[0], setPlaying = pl[1];
    // the shop's Player docked at the bottom (Gio 2026-11-17): opens on the first play, its native audio element plays
    var op = useState(null), openId = op[0], setOpenId = op[1];
    var audioRef = useRef(null), openRef = useRef(null), loadedUrl = useRef(null), playerRef = useRef(null);
    openRef.current = openId;
    function stopAudio() { if (audioRef.current) audioRef.current.pause(); }
    useEffect(function () {   // the play buttons follow the audio element, also when it is paused from its own controls
      var a = audioRef.current;
      if (!a) return;
      function on() { setPlaying(openRef.current); }
      function off() { setPlaying(null); }
      a.addEventListener('play', on); a.addEventListener('pause', off); a.addEventListener('ended', off);
      return function () { a.removeEventListener('play', on); a.removeEventListener('pause', off); a.removeEventListener('ended', off); stopAudio(); };
    }, []);
    useEffect(function () {   // while it is open, the page and the mobile ActionBar keep clear of it
      var root = document.documentElement;
      if (!openId || !playerRef.current) { root.style.removeProperty('--admin-player-height'); document.body.removeAttribute('data-player-open'); return; }
      root.style.setProperty('--admin-player-height', playerRef.current.offsetHeight + 'px');
      document.body.setAttribute('data-player-open', '');
    }, [openId, mobile]);
    useEffect(function () { return function () { document.documentElement.style.removeProperty('--admin-player-height'); document.body.removeAttribute('data-player-open'); }; }, []);
    var fRef = useRef(f); fRef.current = f;
    var cm = useState(false), camera = cm[0], setCamera = cm[1];   // Take photo (decision 0200) open over the form
    useEffect(function () {   // the phone's Back closes Take photo and returns to the form, unsaved edits kept
      function onPop() { setCamera(false); }
      window.addEventListener('popstate', onPop);
      return function () { window.removeEventListener('popstate', onPop); };
    }, []);
    var fd = useState(false), fetching = fd[0], setFetching = fd[1];
    var pf = useState(null), photoFound = pf[0], setPhotoFound = pf[1];   // releases from a photo of the label (0092)
    var en = useState(null), entities = en[0], setEntities = en[1];
    useEffect(function () {
      loadEntities().then(setEntities).catch(function (err) { setMessage({ error: true, text: 'Suggestions not loaded: ' + err.message }); });
    }, []);
    function set(patch) { setF(function (cur) { return Object.assign({}, cur, typeof patch === 'function' ? patch(cur) : patch); }); }
    function bind(name) {
      return { value: f[name], onChange: function (e) { var p = {}; p[name] = e.target.value; set(p); }, error: errors[name] };
    }
    function setLine(i, key, value) {
      set(function (cur) { var lines = cur.lines.slice(); lines[i] = Object.assign({}, lines[i]); lines[i][key] = value; return { lines: lines }; });
    }
    function addLine() { set(function (cur) { return { lines: cur.lines.concat([newLine()]) }; }); }
    // chips changed; an alias picked becomes the official chip with the alias as Different spelling
    // (only for a single artist: a printed "A & B" is one credit for the whole line)
    function setLineArtists(i, chips, info) {
      set(function (cur) {
        var lines = cur.lines.slice(), patch = { artists: chips };
        if (info && info.alias && chips.length === 1) { patch.artistSpelled = true; patch.artistCredit = lines[i].artistCredit || info.alias; }
        lines[i] = Object.assign({}, lines[i], patch);
        return { lines: lines };
      });
    }
    function setLabel(chips, info) {
      set(function (cur) {
        var patch = { label: chips };
        if (info && info.alias) { patch.labelSpelled = true; patch.labelCredit = cur.labelCredit || info.alias; }
        return patch;
      });
    }
    function removeLine(i) {
      // the line's samples are kept as "additional" samples (line null); later lines move up by one
      set(function (cur) {
        var lines = cur.lines.filter(function (_, j) { return j !== i; });
        var samples = cur.samples.map(function (s) {
          if (s.line === i + 1) return Object.assign({}, s, { line: null });
          if (s.line > i + 1) return Object.assign({}, s, { line: s.line - 1 });
          return s;
        });
        return { lines: lines, samples: samples };
      });
    }
    function moveIn(listName) {
      return function (from, to) { set(function (cur) { var n = cur[listName].slice(); n.splice(to, 0, n.splice(from, 1)[0]); var p = {}; p[listName] = n; return p; }); };
    }
    function removeFrom(listName, id) {
      return function () {
        if (openId === id) closePlayer();
        set(function (cur) { var p = {}; p[listName] = cur[listName].filter(function (x) { return x.id !== id; }); return p; });
      };
    }
    function patchItem(listName, id, patch) {
      set(function (cur) { var p = {}; p[listName] = cur[listName].map(function (x) { return x.id === id ? Object.assign({}, x, patch) : x; }); return p; });
    }
    function playable() { return f.samples.filter(function (x) { return x.url && !x.uploading; }); }
    function togglePlay(s) {
      var a = audioRef.current;
      if (!s || !s.url || !a) return;
      if (openId === s.id && !a.paused) { a.pause(); return; }
      if (loadedUrl.current !== s.url) { a.src = s.url; loadedUrl.current = s.url; }
      openRef.current = s.id; setOpenId(s.id);
      a.play().catch(function () {});
    }
    function closePlayer() {
      stopAudio(); setOpenId(null); setPlaying(null);
      if (audioRef.current) { audioRef.current.removeAttribute('src'); audioRef.current.load(); }
      loadedUrl.current = null;
    }
    function addFiles(kind, line) {
      return function (files) {
        var wanted = files.filter(function (file) { return kind === 'photo' ? /^image\//.test(file.type) : file.type === 'audio/mpeg'; });
        if (wanted.length < files.length) setMessage({ error: true, text: (files.length - wanted.length) + ' file(s) skipped: ' + (kind === 'photo' ? 'images only (jpg, png, webp).' : 'samples must be mp3.') });
        // one sample per line (Gio, 2026-11-10): more go in the samples overview as additional samples
        if (kind === 'sample' && line && wanted.length > 1) {
          setMessage({ error: true, text: 'One sample per line: ' + (wanted.length - 1) + ' file(s) skipped. Add more in Samples overview.' });
          wanted = wanted.slice(0, 1);
        }
        wanted.forEach(function (file) {
          var item = { id: nextId(), key: null, name: file.name, url: URL.createObjectURL(file), uploading: true, line: line === undefined ? null : line,
                       file: kind === 'sample' ? file : undefined };   // a sample keeps its original: a clip is cut from it (0110)
          var listName = kind === 'photo' ? 'images' : 'samples';
          set(function (cur) { var p = {}; p[listName] = cur[listName].concat([item]); return p; });
          uploadFile(kind, file, function (st) { patchItem(listName, item.id, { phase: st.phase, progress: st.value }); },
            function (note) { setMessage({ error: true, text: note }); })
            .then(function (key) { patchItem(listName, item.id, { key: key, uploading: false, phase: null, progress: null }); })
            .catch(function (err) {
              set(function (cur) { var p = {}; p[listName] = cur[listName].filter(function (x) { return x.id !== item.id; }); return p; });
              setMessage({ error: true, text: file.name + ': ' + err.message });
            });
        });
      };
    }
    // Take photo (decision 0200): one entry in history, so Back returns to the form
    function openCamera() { history.pushState({ cratePhoto: true }, '', location.href); setCamera(true); window.scrollTo(0, 0); }
    function closeCamera() { if (history.state && history.state.cratePhoto) history.back(); else setCamera(false); }
    /* the two crops of Take photo: the Label becomes photo 1 (Label A) or 2 (Label B), the photos already there move down
       one place; the Full goes up to originals/ and into original_keys (migration 0045): kept with the SKU, not shown */
    function addTaken(taken) {
      if (taken.label) {
        var file = taken.label, item = { id: nextId(), key: null, name: file.name, url: URL.createObjectURL(file), uploading: true, line: null };
        set(function (cur) { var n = cur.images.slice(); n.splice(taken.side === 'B' ? Math.min(1, n.length) : 0, 0, item); return { images: n }; });
        uploadFile('photo', file, function (st) { patchItem('images', item.id, { phase: st.phase, progress: st.value }); })
          .then(function (key) { patchItem('images', item.id, { key: key, uploading: false, phase: null, progress: null }); })
          .catch(function (err) {
            set(function (cur) { return { images: cur.images.filter(function (x) { return x.id !== item.id; }) }; });
            setMessage({ error: true, text: 'Label ' + taken.side + ': ' + err.message });
          });
      }
      if (taken.full) {
        set(function (cur) { return { originalsPending: (cur.originalsPending || 0) + 1 }; });
        upload('original', taken.full, null)
          .then(function (key) { set(function (cur) { return { originals: (cur.originals || []).concat([key]), originalsPending: cur.originalsPending - 1 }; }); })
          .catch(function (err) {
            set(function (cur) { return { originalsPending: cur.originalsPending - 1 }; });
            setMessage({ error: true, text: 'Full photo not kept: ' + err.message });
          });
      }
      var n = (taken.label ? 1 : 0) + (taken.full ? 1 : 0);
      closeCamera();
      toast(n === 1 ? (taken.label ? 'Label ' + taken.side + ' added' : 'Full photo added') + ': save the listing to keep it.'
                    : n + ' photos added: save the listing to keep them.');
    }
    // andNew (decision 0155): Save draft and new, after the save a blank Create listing opens, to make drafts back to back
    async function save(status, andNew) {
      var cur = fRef.current, e = validate(cur, status);
      setErrors(e);
      if (Object.keys(e).length) {
        setMessage({ error: true, text: e.uploads || 'Check the highlighted fields.' });
        return;
      }
      setSaving(true); setMessage(null);
      var payload = payloadOf(cur, status);
      var res = await sb.rpc('admin_save_listing', { payload: payload });
      if (!res.error) {
        // 0148: the Discogs credits read with Fetch Discogs go with the release; a failure does not undo the save
        var creditsError = await LD.saveCredits(sb.rpc.bind(sb), res.data, payload);
        if (creditsError) console.warn('Credits not saved: ' + creditsError);
      }
      setSaving(false);
      if (res.error) { setMessage({ error: true, text: (status === 'available' ? 'Not published: ' : 'Not saved: ') + res.error.message }); return; }
      var d = res.data, now = Date.now(), wasPublic = cur.status !== 'draft';
      // custom title links (0147): a column of their own, written right after the listing (same row, same rebuild)
      var extra = { custom_title_links: titleLinksRow(cur.customTitle, cur.titleLinks || []) };
      if (cur.originals) extra.original_keys = cur.originals;   // Take photo (0200): the Full photos, kept with the SKU
      // Bargain crate (0201): only a fixed-price sale copy can be in it
      extra.bargain = cur.section === 'sale' && priceModeOf(cur) === 'fixed' && !!cur.bargain;
      var tl = await sb.from('listings').update(extra).eq('id', d.listing_id);
      if (tl.error) toast('Title links, Bargain crate or Full photos not saved: ' + tl.error.message);
      // Paid (decision 0206): private, in listing_costs (migration 0048), out of reach of the publishable key; empty = no row
      var paidCents = textToCents(cur.paid);
      var pc = paidCents === null ? await sb.from('listing_costs').delete().eq('listing_id', d.listing_id)
        : await sb.from('listing_costs').upsert({ listing_id: d.listing_id, paid_cents: paidCents, updated_at: new Date(now).toISOString() });
      if (pc.error) toast('Paid not saved: ' + pc.error.message);
      baseline.current = formSnapshot(cur);
      setSavedAt(now);
      set(function (x) { return { listingId: d.listing_id, sku: d.sku, status: d.status, slug: d.slug,
        publishedAt: x.publishedAt || (d.status === 'available' ? new Date(now).toISOString() : null),
        createdAt: x.createdAt || new Date(now).toISOString() }; });
      if (d.status !== 'draft' || wasPublic) setShopAt(now);
      // decision 0118: the result in a toast; the status block at the top of the side column says the new state
      toast(d.status === 'available' ? (wasPublic ? 'Updated' : 'Published') + ', SKU ' + d.sku + '. The shop updates in about 2 minutes.'
        : cur.section === 'personal' ? 'Saved, SKU ' + d.sku + '.' : d.status === 'draft' ? 'Draft saved, SKU ' + d.sku + '.' + (andNew ? ' Next one: a new listing.' : '') : 'Saved, SKU ' + d.sku + '.');
      if (!cur.listingId) history.replaceState(null, '', '#edit-' + d.listing_id);
      // a new history entry, so Back returns to the draft just saved; the hash changes, so the form remounts blank
      if (andNew) { location.hash = cur.section === 'personal' ? '#new-personal' : '#new'; window.scrollTo(0, 0); }
    }

    /* decision 0171 (Memo removed, a draft is the reminder): when the photo finds no pressing, the words read become
       the title of line 1 if it is empty, as a free-text memo did, so Save draft works right away */
    function onPhotoFound(found) {
      var titled = !found.results.length && !!found.query && !fRef.current.lines[0].title.trim();
      if (titled) setLine(0, 'title', found.query);
      setPhotoFound({ results: found.results, titled: titled });
    }
    // a pressing picked from the Discogs match search (0156): its link in the field, then Fetch Discogs
    function pickRelease(r) { set({ discogs: 'https://www.discogs.com/release/' + r.id }); fetchDiscogs(r.id); }
    // Fetch Discogs: reads the release in "Discogs match" and fills the release fields
    async function fetchDiscogs(picked) {
      if (fetching) return;
      var id = typeof picked === 'number' ? picked : discogsId(fRef.current.discogs);
      if (id === null) {
        setErrors(function (cur) { return Object.assign({}, cur, { discogs: 'Paste a Discogs release URL or its number.' }); });
        return;
      }
      setErrors(function (cur) { var n = Object.assign({}, cur); delete n.discogs; return n; });
      setFetching(true); setMessage({ error: false, text: 'Reading Discogs…' });
      try {
        var d = await invoke('discogs-lookup', { releaseId: id });
        var r = patchFromDiscogs(fRef.current, d, entities);
        set(r.patch);
        setMessage({ error: false, text: 'Filled from Discogs: check the fields before saving.' + (r.skipped.length ? ' Not filled: ' + r.skipped.join('; ') + '.' : '') });
      } catch (err) {
        setMessage({ error: true, text: 'Discogs: ' + err.message });
      }
      setFetching(false);
    }

    // From Discogs (0111): Custom title = the release as Discogs titles it, "Artist - Title" (the artist as printed).
    // Only the title (and its links, 0147: the artists of the lines found in it) changes.
    var tt = useState(false), titling = tt[0], setTitling = tt[1];
    async function titleFromDiscogs() {
      var id = discogsId(fRef.current.discogs);
      if (id === null || titling) return;
      setTitling(true);
      try {
        var d = await invoke('discogs-lookup', { releaseId: id });
        var title = [d.artistCredit || d.artist, d.title].filter(Boolean).join(' - ');
        if (!title) throw new Error('the release has no title');
        set({ customTitle: title, titleLinks: autoTitleLinks(title, fRef.current.lines) });
        setMessage({ error: false, text: 'Custom title from Discogs: ' + title + '.' });
      } catch (err) {
        setMessage({ error: true, text: 'Discogs: ' + err.message });
      }
      setTitling(false);
    }

    // manual status changes (admin_set_status): sold elsewhere, held for someone, unpublished, undo
    var nt = useState(''), statusNote = nt[0], setStatusNote = nt[1];
    var cv = useState({}), combined = cv[0], setCombined = cv[1];   // A+B video (0191): { first, then, progress }, never saved
    // ── videos made on the server (decision 0195, migration 0042): Make video asks render-video, GitHub Actions renders
    // it with ffmpeg while the admin may be closed, and the row gets a Download button. A video belongs to its files
    // (audio keys + photo keys, in play order): change the photo and the row offers Make video again.
    // Until render-video is set up (or when it cannot be reached) the video is made here in the browser (0180, 0194).
    var vj = useState([]), jobs = vj[0], setJobs = vj[1];
    var serverVideos = useRef(true);
    var sampleKeys = f.samples.map(function (x) { return x.key; }).filter(Boolean), keysSig = sampleKeys.join(',');
    function loadJobs() {
      if (!sampleKeys.length) return;
      sb.from('video_jobs').select('*').overlaps('audio_keys', sampleKeys).order('created_at', { ascending: false }).limit(50)
        .then(function (res) { if (!res.error) setJobs(res.data || []); });
    }
    useEffect(loadJobs, [keysSig]);
    // a job left queued for 30 minutes never started (GitHub down, workflow off): the row offers Make video again
    function jobBusy(j) { return !!j && (j.status === 'queued' || j.status === 'rendering') && Date.now() - Date.parse(j.created_at) < 30 * 60000; }
    var anyBusy = jobs.some(jobBusy);
    useEffect(function () {   // while a video is being made, its row (status, progress) is read again every 3 s (and when the tab comes back)
      if (!anyBusy) return;
      var t = setInterval(loadJobs, 3000);
      function onShow() { if (!document.hidden) loadJobs(); }
      document.addEventListener('visibilitychange', onShow);
      return function () { clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
    }, [anyBusy, keysSig]);
    function sameKeys(a, b) { return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); }
    // format (0251): a job's format is the end of its file name
    function jobFor(parts, format) {
      var audio = parts.map(function (p) { return p.audioKey; }), images = parts.map(function (p) { return p.imageKey; });
      return jobs.filter(function (j) { return sameKeys(j.audio_keys, audio) && sameKeys(j.image_keys, images) && videoFormatOfName(j.name) === format; })[0] || null;
    }
    // the format a row was set to, else the last one used (kept in this browser)
    function lastVideoFormat() { try { var v = localStorage.getItem('videoFormat'); return VIDEO_FORMATS[v] ? v : '1:1'; } catch (e) { return '1:1'; } }
    function rememberVideoFormat(v) { try { localStorage.setItem('videoFormat', v); } catch (e) { /* private mode */ } }
    function formatSelect(id, value, disabled, onChange) {
      return h(Z.Input, { variant: 'select', id: id, label: 'Format', value: value, disabled: disabled,
        onChange: function (e) { rememberVideoFormat(e.target.value); onChange(e.target.value); } },
        Object.keys(VIDEO_FORMATS).map(function (k) { return h('option', { key: k, value: k }, VIDEO_FORMATS[k].label); }));
    }
    // parts: [{ audioKey, imageKey, audioUrl, imageUrl }]; inBrowser() = the 0180 path, used when the server is not there
    async function requestVideo(parts, name, inBrowser) {
      name = name.replace(/[^A-Za-z0-9._-]+/g, '-');
      if (serverVideos.current) {
        try {
          var r = await invoke('render-video', { audio_keys: parts.map(function (p) { return p.audioKey; }),
            image_keys: parts.map(function (p) { return p.imageKey; }), name: name, listing_id: f.listingId || null });
          setJobs(function (js) { return [r.job].concat(js); });
          return;
        } catch (e) {
          if (!/not set up|not found|non-2xx|failed to send|failed to fetch|load failed/i.test(e.message)) {
            setMessage({ error: true, text: name + ': no video (' + e.message + ').' }); loadJobs(); return;
          }
          serverVideos.current = false;
        }
      }
      inBrowser();
    }
    function fetchJob(j) {
      var url = mediaUrl(j.video_key);
      if (!readyVideos[url]) readyVideos[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(); return r.blob(); })
        .then(function (b) { readyVideos[url] = b; return b; }, function (e) { delete readyVideos[url]; throw e; });
      return Promise.resolve(readyVideos[url]);
    }
    function downloadJob(j) {
      var url = mediaUrl(j.video_key), ready = readyVideos[url];
      if (ready instanceof Blob) { saveFile(ready, j.name); return; }   // phone: fetched already, the tap opens the share sheet
      fetchJob(j).then(function (b) { saveFile(b, j.name); toast('Video downloaded: ' + j.name); },
              function () { window.open(url, '_blank'); });
    }
    // Make video (+ Download once the server made it), and why the last try failed
    function videoButtons(job, localProgress, disabled, label, onMake) {
      var serverBusy = jobBusy(job), busy = localProgress != null || serverBusy;
      if (isPhone && job && job.status === 'done' && !serverBusy) fetchJob(job).catch(function () {});
      return [
        h(Z.Button, { key: 'make', hierarchy: 'secondary', disabled: disabled || busy, onClick: onMake },
          localProgress != null ? 'Making video… ' + localProgress + '%'
            : serverBusy ? (job.status === 'queued' ? 'Starting…' : 'Making video… ' + (job.progress || 0) + '%') : label),
        job && job.status === 'done' && !serverBusy ? h(Z.Button, { key: 'download', hierarchy: 'primary', onClick: function () { downloadJob(job); } }, 'Download') : null,
        job && job.status === 'failed' ? h('p', { key: 'error', className: 'body-small admin-status--error admin-sample-video__error' }, 'Last video failed: ' + (job.error || 'unknown error') + '.') : null,
      ];
    }
    async function setStatus(status) {
      setSaving(true); setMessage(null);
      var res = await sb.rpc('admin_set_status', { p_listing_id: f.listingId, p_status: status, p_note: statusNote || null });
      setSaving(false);
      if (res.error) { setMessage({ error: true, text: 'Status not changed: ' + res.error.message }); return; }
      set(function (x) { return { status: res.data.status, soldAt: res.data.sold_at, checkoutUntil: null,
        publishedAt: x.publishedAt || (res.data.status === 'available' ? new Date().toISOString() : null) }; });
      setStatusNote(''); setShopAt(Date.now());
      toast(STATUS_DONE[res.data.status] + ' The shop updates in about 2 minutes.');
    }
    // archived copies come back only through admin_bulk_status (0009), to the status they had
    async function restore() {
      setSaving(true); setMessage(null);
      var res = await sb.rpc('admin_bulk_status', { p_ids: [f.listingId], p_action: 'restore', p_note: statusNote || null });
      setSaving(false);
      var done = !res.error && res.data.done[0];
      if (!done) { setMessage({ error: true, text: 'Not restored: ' + (res.error ? res.error.message : 'it is no longer archived.') }); return; }
      set({ status: done.to });
      setStatusNote(''); setShopAt(Date.now());
      toast('Restored as ' + (STATUS_LABEL[done.to] || done.to).toLowerCase() + '.');
    }

    // while it uploads (or converts, samples): the phase after the name and a ProgressBar under the row (Gio 2026-11-17,
    // decision 0108). Real progress: encoding frames, then bytes sent.
    function fileItem(listName, x, extra, children) {
      var bar = x.uploading ? h(Z.ProgressBar, { key: 'progress', value: x.progress || 0,
        'aria-label': (x.phase === 'converting' ? 'Converting ' : 'Uploading ') + x.name }) : null;
      return h(Z.FileItem, Object.assign({
        key: x.id, name: x.uploading ? x.name + ', ' + (PHASE_TEXT[x.phase] || PHASE_TEXT.uploading) : x.name,
        onRemove: removeFrom(listName, x.id)
      }, extra), children || bar ? h(React.Fragment, null, children || null, bar) : null);
    }
    function sampleItem(s) {
      return fileItem('samples', s, { playing: playing === s.id, onTogglePlay: function () { togglePlay(s); } });
    }
    // samples overview (Figma 2095:20507): the title shown next to the play button in the shop.
    // Prefilled with the line title until Gio types one; empty for additional samples.
    function sampleTitleOf(s) {
      if (s.title != null) return s.title;
      var l = s.line ? f.lines[s.line - 1] : null;
      return l ? l.title || '' : '';
    }
    // ── clip a sample (Gio 2026-11-17, decision 0110) ──
    // Length Full = the file as uploaded; Clip = its first N seconds (default 45), cut here as soon as it is chosen, with
    // no fade (Gio), and uploaded as a new file (the play button then plays the clip). Back to Full restores the file it
    // was cut from. The database keeps only the file in use; a replaced one goes to the media trash on save.
    useEffect(function () {   // how long each sample is, for the row and the Clip check
      f.samples.forEach(function (x) {
        if (x.duration != null || !x.url || x.uploading) return;
        var a = new Audio(); a.preload = 'metadata';
        a.onloadedmetadata = function () { patchItem('samples', x.id, { duration: a.duration }); };
        a.onerror = function () { patchItem('samples', x.id, { duration: 0 }); };
        a.src = x.url;
      });
    }, [f.samples.map(function (x) { return x.id + (x.url || '') + (x.uploading ? 1 : 0); }).join()]);
    function applyClip(x, seconds) {
      var full = x.full || { key: x.key, url: x.url, duration: x.duration, file: x.file };
      if (!(seconds > 0)) { setMessage({ error: true, text: x.name + ': the clip length is a number of seconds, like 45.' }); return; }
      if (full.duration && seconds >= full.duration) { setMessage({ error: true, text: x.name + ' is ' + mmss(full.duration) + ' long: nothing to cut at ' + seconds + ' s.' }); return; }
      if (openId === x.id) stopAudio();
      patchItem('samples', x.id, { full: full, length: 'clip', clipSeconds: seconds, uploading: true, phase: 'cutting', progress: 0 });
      clipSample(full.file || full.url, seconds, function (st) { patchItem('samples', x.id, { phase: st.phase, progress: st.value }); })
        .then(function (r) {
          patchItem('samples', x.id, { key: r.key, url: URL.createObjectURL(r.blob), duration: r.duration, clippedTo: seconds, uploading: false, phase: null, progress: null });
        }, function (err) {
          patchItem('samples', x.id, { key: full.key, url: full.url, duration: full.duration, length: 'full', uploading: false, phase: null, progress: null });
          setMessage({ error: true, text: x.name + ': not cut (' + err.message + ').' });
        });
    }
    // Length: Full, or Clip 30 / 60 / 90 s (Gio 2026-11-17: ready values, no Duration field)
    function setLength(x, value) {
      var n = parseInt(value, 10);
      if (n > 0) { if (n !== x.clippedTo) applyClip(x, n); return; }
      if (openId === x.id) stopAudio();
      var full = x.full;
      patchItem('samples', x.id, full ? { key: full.key, url: full.url, duration: full.duration, length: 'full', clippedTo: null } : { length: 'full' });
    }
    // ── video of a sample (0180): the photo of the sample's side (file names of 0136: a… → Label A = <sku>_1_…, b… → Label B
    // = <sku>_2_…; else line 2 → photo 2), changeable in "Video image"; rendered and downloaded here, nothing is saved
    function sampleRole(s) { return (String(s.name || '').split('_')[1] || '').toLowerCase(); }   // a1, b, …
    function sampleSide(s) {   // 1 = side A, 2 = side B
      var role = sampleRole(s);
      return role.charAt(0) === 'b' ? 2 : role.charAt(0) === 'a' ? 1 : s.line === 2 ? 2 : 1;
    }
    function defaultVideoImage(s) {
      var imgs = f.images.filter(function (x) { return x.url && !x.uploading; });
      if (!imgs.length) return null;
      var side = sampleSide(s);
      var named = imgs.filter(function (x) { return String(x.name).split('_')[1] === String(side); })[0];
      return (named || imgs[Math.min(side, imgs.length) - 1]).id;
    }
    function videoImageOf(s) {
      var ok = s.videoImage && f.images.some(function (x) { return x.id === s.videoImage; });
      return ok ? s.videoImage : defaultVideoImage(s);
    }
    // a video's file name says what is in it (Gio 2026-11-26), with the rule of 0136: <sku>_<role>_<artist-title>.mp4.
    // A sample already named that way (Scanner) keeps its name; one saved earlier is only a storage key (uuid), so the
    // name is built from the listing: role = the side (a, b; line 3 → l3), slug = the line's artist + the sample's title.
    function fileSlug(t) {
      var x = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      if (x.length > 60) { x = x.slice(0, 60); var cut = x.lastIndexOf('-'); if (cut > 30) x = x.slice(0, cut); x = x.replace(/-+$/, ''); }
      return x;
    }
    function videoNameBits(s) {
      var own = String(s.name || '').replace(/\.[a-z0-9]+$/i, '').split('_');
      if (own.length > 2 && /^\d{5}$/.test(own[0]) && own[1]) return { sku: own[0], role: own[1], slug: own.slice(2).join('_') };
      var line = s.line ? f.lines[s.line - 1] : null, first = f.lines[0];
      var artist = (line && lineArtistText(line)) || (first && lineArtistText(first)) || '';
      return { sku: f.sku ? String(f.sku) : '', role: sampleRole(s) || (s.line === 1 ? 'a' : s.line === 2 ? 'b' : s.line ? 'l' + s.line : ''),
        slug: fileSlug(artist + ' ' + (sampleTitleOf(s) || (line && line.title) || '')) || 'sample' };
    }
    // 0251: <sku>_<role>_<slug>.mp4 for 1:1, + _3x4 / _9x16 for the other formats
    function videoName(samples, format) {
      var b = samples.map(videoNameBits), roles = b.map(function (x) { return x.role; }).filter(Boolean).join('-');
      return [b[0].sku, roles, b[0].slug].filter(Boolean).join('_') + (VIDEO_FORMATS[format] || VIDEO_FORMATS['1:1']).suffix + '.mp4';
    }
    // the whole-record scan of a photo (original_keys, same position as photo_keys), for the grooves (0251); null when there is none
    function wholeRecordKey(img) {
      var i = f.images.indexOf(img), originals = f.originals || [];
      return i >= 0 && originals.length === f.images.length && originals[i] ? originals[i] : null;
    }
    function samplePart(s, format) {
      var img = f.images.filter(function (x) { return x.id === videoImageOf(s); })[0];
      if (!(img && img.key && s.key && s.url)) return null;
      var whole = (VIDEO_FORMATS[format] || {}).grooves ? wholeRecordKey(img) : null;
      return { s: s, audioKey: s.key, imageKey: img.key, audioUrl: s.url, imageUrl: img.url, wholeUrl: whole ? mediaUrl(whole) : null };
    }
    function sampleFormat(s) { return VIDEO_FORMATS[s.videoFormat] ? s.videoFormat : lastVideoFormat(); }
    function downloadVideo(s) {
      var format = sampleFormat(s), part = samplePart(s, format);
      if (!part) return;
      var name = videoName([s], format);
      requestVideo([part], name, function () {
        patchItem('samples', s.id, { videoProgress: 0 });
        makeVideo([part], format, function (v) { patchItem('samples', s.id, { videoProgress: v }); })
          .then(function (blob) { saveFile(blob, name); toast('Video downloaded: ' + name); },
                function (err) { setMessage({ error: true, text: s.name + ': no video (' + err.message + ').' }); })
          .then(function () { patchItem('samples', s.id, { videoProgress: null }); });
      });
    }
    function videoRow(s) {
      var imgs = f.images.filter(function (x) { return x.url && !x.uploading; }), format = sampleFormat(s), part = samplePart(s, format), job = part && jobFor([part], format);
      var busy = s.videoProgress != null || jobBusy(job);
      return h('div', { className: 'admin-sample-video' },
        h(Z.Input, { variant: 'select', id: 'sample-video-image-' + s.id, label: 'Video image', value: videoImageOf(s) || '',
          disabled: !imgs.length || busy, supportText: !imgs.length ? 'Add a photo of the label first.' : null,
          onChange: function (e) { patchItem('samples', s.id, { videoImage: e.target.value }); } },
          imgs.length ? imgs.map(function (x, i) {
            var r = String(x.name).split('_')[1], tag = r === '1' ? 'Label A' : r === '2' ? 'Label B' : 'Photo ' + (i + 1);
            return h('option', { key: x.id, value: x.id }, tag + (tag.indexOf('Photo') ? ' (photo ' + (i + 1) + ')' : ''));
          }) : [h('option', { key: 'none', value: '' }, 'No photos')]),
        formatSelect('sample-video-format-' + s.id, format, busy, function (v) { patchItem('samples', s.id, { videoFormat: v }); }),
        videoButtons(job, s.videoProgress, !imgs.length || !part || s.uploading, 'Make video', function () { downloadVideo(s); }));
    }
    // ── A+B video (Gio 2026-11-25, decision 0191; Figma `combined video`): one video with the First sample on its Video
    // image, then, with a hard cut, the Then sample on its own. Default: the first sample of side A, then the first of side B
    // (typically vocal, then version). Only with two samples or more; downloaded, nothing is saved.
    function combinedPick() {
      var ready = f.samples.filter(function (x) { return x.url && !x.uploading; });
      var has = function (id) { return ready.some(function (x) { return x.id === id; }); };
      var a = ready.filter(function (x) { return sampleSide(x) === 1; })[0] || ready[0];
      var first = has(combined.first) ? combined.first : a && a.id;
      var b = ready.filter(function (x) { return sampleSide(x) === 2 && x.id !== first; })[0] || ready.filter(function (x) { return x.id !== first; })[0];
      var then = has(combined.then) ? combined.then : b && b.id;
      return { first: first, then: then };
    }
    function combinedParts(format) {
      var pick = combinedPick();
      if (!pick.first || !pick.then || pick.first === pick.then) return null;
      var parts = [pick.first, pick.then].map(function (id) {
        var s = f.samples.filter(function (x) { return x.id === id; })[0];
        return s ? samplePart(s, format) : null;
      });
      return parts[0] && parts[1] ? parts : null;
    }
    function combinedFormat() { return VIDEO_FORMATS[combined.format] ? combined.format : lastVideoFormat(); }
    function downloadCombinedVideo() {
      var format = combinedFormat(), parts = combinedParts(format);
      if (!parts) return;
      // <sku>_a1_<slug> + <sku>_b1_<slug> → <sku>_a1-b1_<slug of the first>.mp4
      var name = videoName([parts[0].s, parts[1].s], format);
      requestVideo(parts, name, function () {
        setCombined(function (c) { return Object.assign({}, c, { progress: 0 }); });
        makeVideo(parts, format, function (v) { setCombined(function (c) { return Object.assign({}, c, { progress: v }); }); })
          .then(function (blob) { saveFile(blob, name); toast('Video downloaded: ' + name); },
                function (err) { setMessage({ error: true, text: 'A+B video not made (' + err.message + ').' }); })
          .then(function () { setCombined(function (c) { return Object.assign({}, c, { progress: null }); }); });
      });
    }
    function combinedVideoRow() {
      var ready = f.samples.filter(function (x) { return x.url && !x.uploading; });
      if (ready.length < 2) return null;
      var pick = combinedPick(), format = combinedFormat(), parts = combinedParts(format), job = parts && jobFor(parts, format);
      var busy = combined.progress != null || jobBusy(job);
      var hasImgs = f.images.some(function (x) { return x.url && !x.uploading; });
      var options = ready.map(function (x, i) {
        var role = sampleRole(x), title = sampleTitleOf(x);
        return h('option', { key: x.id, value: x.id }, (role ? role.toUpperCase() : String(i + 1)) + ', ' + (title || x.name));
      });
      function select(key, label) {
        return h(Z.Input, { variant: 'select', id: 'combined-video-' + key, label: label, value: pick[key] || '', disabled: busy,
          onChange: function (e) { var v = e.target.value; setCombined(function (c) { var n = Object.assign({}, c); n[key] = v; return n; }); } }, options);
      }
      return h('div', { className: 'admin-combined-video' },
        select('first', 'First'), select('then', 'Then'),
        formatSelect('combined-video-format', format, busy, function (v) { setCombined(function (c) { return Object.assign({}, c, { format: v }); }); }),
        videoButtons(job, combined.progress, !hasImgs || !parts, 'Make A+B video', downloadCombinedVideo));
    }
    function overviewSampleItem(s) {
      var clip = s.length === 'clip', long = (s.full && s.full.duration) || s.duration;
      return fileItem('samples', Object.assign({}, s, { name: s.duration ? s.name + ', ' + mmss(s.duration) : s.name }),
        { playing: playing === s.id, onTogglePlay: function () { togglePlay(s); } },
        h(React.Fragment, null,
          h(Z.Input, { id: 'sample-title-' + s.id, 'aria-label': 'Title of ' + s.name, value: sampleTitleOf(s),
            onChange: function (e) { patchItem('samples', s.id, { title: e.target.value }); } }),
          h('div', { className: 'admin-sample-clip' },
            h(Z.Input, { variant: 'select', id: 'sample-length-' + s.id, label: 'Length', value: clip ? String(s.clipSeconds) : 'full',
              disabled: s.uploading || locked, supportText: clip ? 'The first ' + s.clipSeconds + ' s, no fade.' : null,
              onChange: function (e) { setLength(s, e.target.value); } },
              [h('option', { key: 'full', value: 'full' }, 'Full')].concat(CLIP_LENGTHS.map(function (n) {
                // a clip as long as the file (or longer) would cut nothing
                return h('option', { key: n, value: String(n), disabled: long ? n >= long : undefined }, 'Clip ' + n + 's');
              })))),
          videoRow(s)));
    }
    // samples of a line keep the overview order; reorder happens in the overview
    function lineSamples(i) { return f.samples.filter(function (s) { return s.line === i + 1; }); }

    // every block is a section with a FormSectionHead (Gio 2026-11-17, decision 0113; the section nav was removed, 0117)
    function sectionProps(id) { return { id: 'section-' + id, className: 'admin-section', 'aria-labelledby': 'section-' + id + '-title' }; }

    var isNew = !f.listingId;
    // decision 0221: a Personal collection record (section 'personal'): the same form, never published, no shop price
    var personal = f.section === 'personal';
    var locked = f.status === 'reserved' || f.status === 'sold' || f.status === 'traded' || f.status === 'archived';

    /* decision 0118 (Figma `listing status`, Create / Edit side · states): the listing at a glance, at the top of the side
       column (mobile: under the page title). Status · when + SKU · Unsaved changes · the shop update after a change. */
    var dirty = !locked && formSnapshot(f) !== baseline.current;
    var sku = f.sku ? 'SKU ' + f.sku : null;
    var details = isNew ? 'The SKU is assigned on the first save.'
      : personal ? [savedAt ? 'Saved ' + whenText(savedAt) : f.createdAt ? 'Created ' + whenText(f.createdAt) : null, sku, 'Never for sale']
      : f.status === 'draft' ? [savedAt ? 'Saved ' + whenText(savedAt) : f.createdAt ? 'Created ' + whenText(f.createdAt) : null, sku]
      : f.status === 'available' ? [f.publishedAt ? 'Published ' + whenText(f.publishedAt) : null, savedAt ? 'Updated ' + timeText(savedAt) : null, sku]
      : f.status === 'reserved' ? [f.checkoutUntil ? 'Checkout in progress until ' + timeText(f.checkoutUntil) : 'Held until you release it', sku]
      : f.status === 'sold' || f.status === 'traded' ? [f.soldAt ? dayText(f.soldAt) : null, sku, 'No longer editable']
      : [sku, 'Restore it to edit'];
    // Figma Create → `discogs link` (0150): the matched release on Discogs, in every status, while the field holds one
    var discogsLink = discogsId(f.discogs) !== null ? h(Z.DiscogsLink, { href: 'https://www.discogs.com/release/' + discogsId(f.discogs) }) : null;
    var listingStatus = h(Z.ListingStatus, {
      status: isNew ? 'Not saved yet' : personal ? 'Personal collection' : f.status === 'available' ? 'Published' : STATUS_LABEL[f.status] || f.status,
      details: typeof details === 'string' ? details : details.filter(Boolean).join(', '),
      unsaved: !isNew && dirty,
      shopUpdate: !!shopAt
    });

    // Back to the Listings tab that holds this listing (Gio 2026-11-23): Live, Drafts, Sold or Archived
    var backTab = isNew ? null : f.status === 'draft' ? ['draft', 'Drafts']
      : f.status === 'sold' || f.status === 'traded' ? ['sold', 'Sold']
      : f.status === 'archived' ? ['archived', 'Archived'] : ['live', 'Live'];
    // decision 0199 (Figma `listing nav`): Back is a Button with the leading chevron; Jump to (not on Create listing)
    // opens the other listings of the same tab
    if (personal) backTab = isNew ? null : ['personal', 'Personal collection'];
    var back = h(Z.ListingNav, { back: personal ? { href: '#personal', label: 'Personal collection' }
        : { href: backTab && backTab[0] !== 'live' ? '#listings/' + backTab[0] : '#listings', label: backTab ? backTab[1] : 'Listings' },
      jumpTo: backTab ? h(ListingJump, { tab: backTab, currentId: f.listingId }) : null });
    var main = h('div', { className: 'admin-main' },
      back,
      h('h1', { className: 'label-extra-large' }, personal ? (isNew ? 'Create record' : 'Edit record') : isNew ? 'Create listing' : 'Edit listing'),
      mobile ? listingStatus : null,

      // Gio 2026-11-17 (Figma Create → `form section head`): every block has a heading; Discogs match first, then the
      // images (Fetch from label reads them)
      h('section', sectionProps('discogs'),
        h(Z.FormSectionHead, { id: 'section-discogs-title' }, FORM_SECTION_LABEL['discogs']),
        // decision 0156: typing searches Discogs (Figma Create → `discogs match` · searching); picking a pressing puts its
        // link in the field and fetches it, as a pick from the photo does. A link or a number still goes by Fetch Discogs.
        h('div', { className: 'admin-picker' },
          h(Z.Input, Object.assign({ id: 'discogs', label: 'Discogs match', optional: true, variant: 'search',
            placeholder: 'Artist – title, or release link',
            clearLabel: locked ? undefined : 'Clear Discogs match', onClear: function () { set({ discogs: '' }); discogsSearch.close(); var el = document.getElementById('discogs'); if (el) el.focus(); },
            supportText: errors.discogs ? undefined : 'Type to search Discogs, or paste the release link, then Fetch Discogs.' },
            bind('discogs'), locked ? null : discogsSearch.inputProps(pickRelease),
            { onChange: function (e) { set({ discogs: e.target.value }); if (!locked) discogsSearch.search(e.target.value); } })),
          locked ? null : discogsSearch.list(pickRelease)),
        // Figma Create → `discogs link` (0150); desktop: in the side column under the status instead, so it stays in view while the form scrolls (Gio 2026-11-23)
        mobile ? discogsLink : null,
        // Figma Create → `discogs actions` (0092): Fetch Discogs + Photo of the label + Fetch from label (only with
        // images, Gio 2026-11-17); picking a release found from a photo puts its link in Discogs match and fetches it
        h(PhotoField, { disabled: locked, images: f.images.filter(function (x) { return x.url; }).map(function (x) { return x.url; }), pickHint: 'Pick the pressing to fetch it.', onFound: onPhotoFound,
          actions: h(Z.Button, { hierarchy: 'secondary', disabled: locked, 'aria-busy': fetching || undefined, onClick: function () { fetchDiscogs(); } }, 'Fetch Discogs') }),
        photoFound ? h(Z.ReleaseList, { listId: 'photo-releases', label: 'Releases on Discogs',
            message: photoFound.results.length ? undefined : photoFound.titled
              ? 'No match on Discogs for what the photo shows. The words read are now the title of line 1: save the draft and find the pressing later.'
              : 'No match on Discogs for what the photo shows. Paste the release link instead.' },
          photoFound.results.map(function (r, i) {
            function pick() { setPhotoFound(null); set({ discogs: 'https://www.discogs.com/release/' + r.id }); fetchDiscogs(r.id); }
            return h(Z.ReleaseOption, { key: r.id, id: 'photo-release-' + i, title: r.title, meta: r.meta, thumb: r.thumb, tabIndex: 0,
              onClick: pick, onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } } });
          })) : null),
      h('section', sectionProps('images'),
        h(Z.FormSectionHead, { id: 'section-images-title' }, FORM_SECTION_LABEL['images']),
        f.images.length ? h(Z.FileList, { onMove: moveIn('images') }, f.images.map(function (x, i) {
          return fileItem('images', x, { image: { src: x.url }, featured: i === 0 });
        })) : null,
        h(Z.DropZone, { label: 'Browse image', accept: 'image/jpeg,image/png,image/webp', multiple: true, onFiles: addFiles('photo'), onTakePhoto: openCamera }),
        // decision 0221: a personal record shows its Full photos (Take photos, originals/), full size in a new tab to save them
        personal && (f.originals || []).length ? h('div', { className: 'admin-personal__photos' }, f.originals.map(function (k, i) {
          return h(Z.CropPreview, { key: k, caption: 'Full ' + (i + 1) },
            h('a', { href: mediaUrl(k), target: '_blank', rel: 'noopener' }, h('img', { src: mediaUrl(k), alt: 'Full photo ' + (i + 1), loading: 'lazy' })));
        })) : null),
      h(Z.Divider),

      h('section', sectionProps('lines'),
        h(Z.FormSectionHead, { id: 'section-lines-title' }, FORM_SECTION_LABEL['lines']),
        // Figma Create → `custom title` (0111): From Discogs under the field, only while Discogs match holds a release
        h('div', { className: 'admin-custom-title' },
          // 0147: select characters or click a name → Link artist; links are character ranges, saved apart from the text
          h(Z.LinkedInput, { id: 'custom-title', label: 'Custom title', optional: true, value: f.customTitle, links: f.titleLinks || [],
            error: errors.customTitle, readOnly: locked, options: entities && entities.artists,
            suggested: titleArtists(f.lines).artists, names: titleArtists(f.lines).names,
            onChange: function (v, links) { set({ customTitle: v, titleLinks: links }); } }),
          discogsId(f.discogs) !== null ? h(Z.Button, { hierarchy: 'secondary', disabled: locked || titling,
            'aria-busy': titling || undefined, onClick: titleFromDiscogs }, 'From Discogs') : null),
        h('div', { className: 'admin-stack' },
          f.lines.map(function (l, i) {
            var samples = lineSamples(i);
            // Figma `listing line`: removable = line 2+ (onRemove); the sample is a FileList or a DropZone (0022)
            return h(Z.ListingLine, { key: l.id, marker: String(i + 1),
              onRemove: i > 0 ? function () { removeLine(i); } : undefined, removeLabel: 'Remove line ' + (i + 1),
              artist: h(Z.EntityField, { id: 'artist-' + i, label: 'Artist ' + (i + 1), optional: i > 0,
                placeholder: l.artists.length ? 'Add artist' : (i > 0 ? 'Same as line 1' : 'Search or create'),
                options: entities && entities.artists, value: l.artists, error: errors['artist-' + i],
                onChange: function (chips, info) { setLineArtists(i, chips, info); } }),
              title: h(Z.Input, { id: 'title-' + i, label: 'Title ' + (i + 1),
                value: l.title, error: errors['title-' + i], onChange: function (e) { setLine(i, 'title', e.target.value); } }),
              spelling: h(Z.Checkbox, { label: 'Different spelling', checked: l.artistSpelled,
                onChange: function (e) { setLine(i, 'artistSpelled', e.target.checked); } }),
              credit: l.artistSpelled ? h(Z.Input, { id: 'artist-credit-' + i, label: 'Artist name on label',
                value: l.artistCredit, onChange: function (e) { setLine(i, 'artistCredit', e.target.value); } }) : null
            },
              // one sample per line: the drop zone goes away once the line has one (back if it is removed)
              samples.length ? h(Z.FileList, null, samples.map(sampleItem))
                : h(Z.DropZone, { label: 'Browse sample', accept: 'audio/mpeg', multiple: false, onFiles: addFiles('sample', i + 1) }));
          })),
        h('div', null, h(Z.Button, { hierarchy: 'secondary', onClick: addLine }, 'Add line'))),
      h(Z.Divider),

      h('section', sectionProps('label'),
        h(Z.FormSectionHead, { id: 'section-label-title' }, FORM_SECTION_LABEL['label']),
        h('div', { className: 'admin-row admin-row--tight' },
          h(Z.EntityField, { className: 'span-4', id: 'label', label: 'Label', multiple: false, placeholder: 'Search or create',
            options: entities && entities.labels, value: f.label, error: errors.label, onChange: setLabel }),
          h(Z.Input, Object.assign({ className: 'span-2', id: 'country', label: 'Country', variant: 'select', placeholder: '' }, bind('country')), opts(COUNTRIES)),
          h(Z.Input, Object.assign({ className: 'span-2', id: 'year', label: 'Year', optional: true, placeholder: '1983 or 1990s', maxLength: 5 }, bind('year'))),
          // Figma 2104:21454: a pre-release ("blank") of the same label → the shop shows "Pre" next to the label
          h(Z.Checkbox, { className: 'span-4 row-start', label: 'Pre-release', checked: f.preRelease,
            onChange: function (e) { set({ preRelease: e.target.checked }); } }),
          h(Z.Checkbox, { className: 'span-4 row-start', label: 'Different spelling', checked: f.labelSpelled,
            onChange: function (e) { set({ labelSpelled: e.target.checked }); } }),
          f.labelSpelled ? h(Z.Input, Object.assign({ className: 'span-4', id: 'label-credit', label: 'Label spelled on record' }, bind('labelCredit'))) : null),
        h('div', { className: 'admin-row' },
          h(Z.Input, Object.assign({ className: 'span-2', id: 'format', label: 'Format', variant: 'select', placeholder: '' }, bind('format')), opts(FORMATS)))),
      h(Z.Divider),

      // Gio 2026-11-17: Price is a block of its own, with a "€€" Marker (Figma Create → `price fields`)
      h('section', sectionProps('price'),
        h(Z.FormSectionHead, { id: 'section-price-title' }, personal ? 'Paid' : FORM_SECTION_LABEL['price']),
        personal ? h(Z.PriceFields, { paid: h(Z.Input, Object.assign({ id: 'paid', label: 'Paid', suffix: '€', inputMode: 'decimal', optional: true }, bind('paid'))) }) : h(Z.PriceFields, {
          // Best offer (decision 0158) = a sale listing with price_mode 'offers': no price, buyers send offers (#offers)
          saleType: h(Z.Input, { id: 'section', label: 'Sale type', variant: 'select', value: priceModeOf(f) === 'offers' ? 'offers' : f.section, error: errors.section,
            onChange: function (e) { var v = e.target.value; set(v === 'offers' ? { section: 'sale', priceMode: 'offers' } : { section: v, priceMode: 'fixed' }); } },
            opts([['sale', 'For sale'], ['offers', 'Best offer']].concat(tradeOn !== false || f.section === 'trade' ? [['trade', 'For trade']] : []))),
          note: priceModeOf(f) === 'offers' ? 'No fixed price: buyers send offers, you accept or decline them in Offers.' : null,
          price: h(Z.Input, Object.assign({ id: 'price', label: 'Price', suffix: '€', inputMode: 'decimal', optional: f.section === 'trade' }, bind('price'))),
          // Paid (Gio 2026-11-27, decision 0206; Figma `price fields` boolean `paid`): what Gio paid, never shown in the shop
          paid: h(Z.Input, Object.assign({ id: 'paid', label: 'Paid', suffix: '€', inputMode: 'decimal', optional: true }, bind('paid'))),
          // Bargain crate (Gio 2026-11-27, decision 0201; Figma `price fields` boolean `bargain crate`): fixed-price sale only
          bargain: f.section === 'sale' && priceModeOf(f) === 'fixed' ? h(Z.Checkbox, { label: 'Bargain crate', checked: !!f.bargain,
            onChange: function (e) { set({ bargain: e.target.checked }); } }) : null
        })),
      h(Z.Divider),

      h('section', sectionProps('genres'),
        h(Z.FormSectionHead, { id: 'section-genres-title' }, FORM_SECTION_LABEL['genres']),
        // Figma 2126:1404: Macro genre + Genres (Discogs styles, 0048), then the shop's own Tags on their own row
        h('div', { className: 'admin-row' },
          h(Z.Input, Object.assign({ className: 'span-4', id: 'macro-genre', label: 'Macro genre', variant: 'select', placeholder: '' }, bind('macroGenre')), opts(MACRO_GENRES)),
          h(Z.EntityField, { className: 'span-4', id: 'genres', label: 'Genres', optional: true, placeholder: 'Add genre',
            options: entities && entities.genres, value: f.genres, onChange: function (chips) { set({ genres: chips }); } })),
        h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-4', id: 'tags', label: 'Tags', optional: true, placeholder: 'Add tag',
            options: entities && entities.tags, value: f.tags, onChange: function (chips) { set({ tags: chips }); } }))),
      h(Z.Divider),

      h('section', sectionProps('conditions'),
        h(Z.FormSectionHead, { id: 'section-conditions-title' }, FORM_SECTION_LABEL['conditions']),
        // Figma 2095:20560: media graded per side (side B optional, migration 0013), comment on its own row
        h('div', { className: 'admin-row' },
          h(Z.Input, Object.assign({ className: 'span-4', id: 'condition', label: 'Side A conditions', variant: 'select', placeholder: '' }, bind('condition')), opts([[UNSET, 'Unset']].concat(GRADES))),
          h(Z.Input, Object.assign({ className: 'span-4', id: 'condition-b', label: 'Side B conditions', optional: true, variant: 'select', placeholder: '' }, bind('conditionB')), opts(GRADES))),
        h('div', { className: 'admin-row' },
          h(Z.Input, Object.assign({ className: 'span-8', id: 'condition-notes', label: 'Conditions comment', optional: true }, bind('conditionNotes')))),
        h('div', { className: 'admin-row' },
          h(Z.Input, Object.assign({ className: 'span-4', id: 'sleeve-type', label: 'Cover', variant: 'select' }, bind('sleeveType')), opts(SLEEVES)),
          f.sleeveType !== 'none' ? h(Z.Input, Object.assign({ className: 'span-4', id: 'sleeve-condition', label: 'Cover conditions', optional: true, variant: 'select', placeholder: '' }, bind('sleeveCondition')), opts(GRADES)) : null)),
      h(Z.Divider),

      h('section', sectionProps('description'),
        h(Z.FormSectionHead, { id: 'section-description-title' }, FORM_SECTION_LABEL['description']),
        h(Z.Input, Object.assign({ id: 'notes', variant: 'text-area', label: 'Description / comment', optional: true }, bind('notes')))),
      h(Z.Divider),

      h('section', sectionProps('samples'),
        h(Z.FormSectionHead, { id: 'section-samples-title' }, FORM_SECTION_LABEL['samples']),
        f.samples.length ? h(Z.FileList, { className: 'admin-samples', onMove: moveIn('samples') }, f.samples.map(overviewSampleItem)) : null,
        combinedVideoRow(),
        h(Z.DropZone, { label: 'Browse sample', accept: 'audio/mpeg', multiple: true, onFiles: addFiles('sample', null) })));

    var shopUrl = f.slug && f.status !== 'draft' && f.status !== 'archived' && CFG.storefrontUrl ? CFG.storefrontUrl.replace(/\/$/, '') + '/products/' + f.slug + '/' : null;
    var published = f.status === 'available';
    // decision 0118: Update only when something changed; a published copy leaves Save draft (Unpublish is under Change status);
    // a reserved, sold, traded or archived copy has no save at all
    var publishBtn = locked ? null : personal ? h(Z.Button, { key: 'publish', hierarchy: 'primary', disabled: saving, onClick: function () { save('draft'); } }, 'Save')
      : h(Z.Button, { key: 'publish', hierarchy: 'primary', disabled: saving || (published && !dirty), onClick: function () { save('available'); } }, published ? 'Update' : 'Publish now');
    var draftBtn = locked || published || personal ? null : h(Z.Button, { key: 'draft', hierarchy: 'secondary', disabled: saving, onClick: function () { save('draft'); } }, 'Save draft');
    // decision 0155 (Figma `action panel` → secondary 2 on Create and drafts): save, then a blank Create listing
    var nextBtn = locked || published ? null : h(Z.Button, { key: 'next', hierarchy: 'secondary', disabled: saving, onClick: function () { save('draft', true); } }, personal ? 'Save and new' : 'Save draft and new');
    var shopBtn = shopUrl ? h(Z.Button, { key: 'shop', hierarchy: 'secondary', href: shopUrl, target: '_blank', rel: 'noopener' }, 'View in store') : null;
    // errors stay in an Alert under the buttons until the next save; other notes (Discogs) in a line of text
    var note = message ? (message.error ? h(Z.Alert, { role: 'alert' }, message.text) : h('p', { className: 'admin-status body-small', role: 'status' }, message.text)) : null;
    var panelButtons = [publishBtn, draftBtn, nextBtn, shopBtn].filter(Boolean);
    // mobile (decision 0089): Publish / Save draft in the ActionBar at the bottom of the viewport, with the note above
    // them; the status under the title; View in store and Change status in the side content, which follows the form
    var side = h('aside', { className: 'admin-side' },
      mobile ? null : listingStatus,
      mobile ? null : discogsLink,
      mobile ? shopBtn : panelButtons.length ? h(Z.ActionPanel, null, panelButtons) : null,
      mobile ? null : note,
      isNew || personal ? null : statusPanel(),
      personal ? h('p', { className: 'body-small' }, 'Only you see this record: it is never in the shop. Copy it to the shop, or move it to the shop or the Bargain crate, from the Personal collection list.') : shopPreview());

    function shopPreview() {
      var title = previewName(f), tags = previewTags(f);
      var previewCover = f.sleeveType !== 'none' && f.sleeveCondition ? 'Cover: ' + f.sleeveCondition : null;
      var previewNote = f.conditionNotes.trim() ? '(' + f.conditionNotes.trim() + ')' : null;
      var images = f.images.map(function (x, i) { return { src: x.url, alt: i === 0 ? title : '' }; });
      return h('section', { className: 'admin-section admin-preview', 'aria-labelledby': 'admin-preview-title' },
        h('h2', { id: 'admin-preview-title', className: 'label-medium' }, 'Preview'),
        h('div', { className: 'admin-preview__shop', 'data-theme': 'frontend' },
          images.length ? h(Z.Gallery, { device: 'mobile', images: images }) : null,
          h(Z.ProductInfo, {
            device: 'mobile', headingLevel: 3,
            title: title,
            price: previewPrice(f),
            releaseInfo: previewReleaseInfo(f) || null,
            tags: tags.length ? h(Z.TagGroup, null, tags.map(function (t, i) { return h(Z.Tag, { key: i, size: 'large', kind: t.kind }, t.name); })) : null,
            description: f.notes.trim() || null,
            // same lines as the shop (gradingProps in apps/storefront/pages/shell.js, decision 0042)
            grading: f.condition && f.condition !== UNSET ? 'Record: ' + [f.condition, f.conditionB].filter(Boolean).join(' / ') + (previewNote && !previewCover ? ' ' + previewNote : '') : null,
            cover: previewCover,
            conditions: previewCover ? previewNote : null,
            samples: f.samples.length ? f.samples.map(function (s, i) {
              var t = sampleTitleOf(s);
              return h(Z.PlayerButton, { key: s.id, playing: playing === s.id, onClick: function () { togglePlay(s); },
                'aria-label': t ? undefined : (title || 'Listing') + ', sample ' + (i + 1) }, t || null);
            }) : null
          })));
    }

    function again() {
      if (saving) return;
      setSaving(true); setMessage(null);
      sellAgain(f.listingId).then(function (twin) {
        setSaving(false);
        location.hash = '#edit-' + twin.id;
        toast('New listing, SKU ' + twin.sku + ': a draft of the same record. Check condition, price and photos, then publish.');
      }, function (err) { setSaving(false); setMessage({ error: true, text: 'Not created: ' + err.message }); });
    }
    // Figma `change status` (decision 0118): the manual status changes for the current status, with an optional note
    function statusPanel() {
      var closing = f.section === 'sale' ? 'sold' : 'traded';
      var actions = {
        draft: [],
        available: [[closing, f.section === 'sale' ? 'Mark as sold' : 'Mark as traded'], ['reserved', 'Reserve'], ['draft', 'Unpublish']],
        reserved: [[closing, f.section === 'sale' ? 'Mark as sold' : 'Mark as traded'], ['available', 'Release']],
        sold: [['available', 'Make available again']],
        traded: [['available', 'Make available again']],
        archived: [['restore', 'Restore']]
      }[f.status] || [];
      var closed = f.status === 'sold' || f.status === 'traded';
      if (!actions.length && !closed) return null;
      return h('section', { className: 'admin-section admin-change-status', 'aria-labelledby': 'change-status-title' },
        h(Z.FormSectionHead, { id: 'change-status-title' }, 'Change status'),
        actions.length ? h(Z.Input, { id: 'status-note', label: 'Status note', optional: true, value: statusNote, placeholder: 'e.g. sold at the fair',
          supportText: 'Kept in the history of this listing.', onChange: function (e) { setStatusNote(e.target.value); } }) : null,
        actions.map(function (a) {
          return h(Z.Button, { key: a[0], hierarchy: 'secondary', disabled: saving || !!f.checkoutUntil, onClick: function () { a[0] === 'restore' ? restore() : setStatus(a[0]); } }, a[1]);
        }),
        // decision 0100: a twin of a sold copy (new SKU, same record), as a draft
        closed ? h(Z.Button, { key: 'again', hierarchy: 'secondary', disabled: saving, onClick: again }, 'Sell again') : null,
        closed ? h('p', { className: 'body-small' }, 'Sell again: a new draft listing of the same record (new SKU, same details, photos and samples). This one stays ' + f.status + '.') : null);
    }

    // the Player as in the shop: cover, sample title, "Artist - Title", previous / next through the samples
    var queue = playable(), cur = openId ? f.samples.filter(function (x) { return x.id === openId; })[0] : null;
    var at = cur ? queue.indexOf(cur) : -1, cover = f.images[0];
    var player = h('div', { className: 'admin-player', ref: playerRef, 'data-open': cur ? '' : undefined, 'aria-hidden': cur ? undefined : 'true' },
      h(Z.Player, {
        image: cover && cover.url ? { src: cover.url } : undefined,
        sampleTitle: cur ? sampleTitleOf(cur) || cur.name : '',
        productName: previewName(f) || 'Untitled',
        index: Math.max(at + 1, 1), total: queue.length, playing: !!cur && playing === cur.id, audioRef: audioRef,
        onPrevious: function () { togglePlay(queue[at - 1]); },
        onNext: function () { togglePlay(queue[at + 1]); },
        onTogglePlay: function () { if (cur) togglePlay(cur); },
        onClose: closePlayer
      }));

    // Take photo (0200) covers the form; the form stays mounted (hidden), so its edits, uploads and player go on
    var page = h('div', { className: 'admin-page admin-page--edit', style: camera ? { display: 'none' } : undefined }, main, side,
      // mobile: the status block scrolls away with the form, so the bar repeats Unsaved changes above the buttons
      mobile && (publishBtn || draftBtn) ? h(Z.ActionBar, { status: note || (!isNew && dirty ? h(Z.Alert, null, 'Unsaved changes') : null) }, publishBtn, draftBtn) : null, player);
    return h(React.Fragment, null, camera ? h(CratePhoto, { sku: f.sku, listing: [f.sku, previewName(f)].filter(Boolean).join(', ') || 'New listing', onAdd: addTaken }) : null, page);
  }

  // ── Listings ──────────────────────────────────────────────────────────────
  // the record's first photo for the list rows (decision 0123): the 200 px copy (0108) for a 40 px square; no photo → {}
  // (the empty square). Keys without copies (older test content, outside URLs) use the photo itself.
  function thumbOf(row) {
    var url = mediaUrl((row.photo_keys || [])[0]);
    if (!url && row.section === 'personal') { url = mediaUrl((row.original_keys || [])[0]); return url ? { src: url } : {}; }   // 0221: records moved from 0050 have only originals (no smaller copies)
    return url ? { src: IMG.smallest(url, 80) } : {};
  }
  function nameOf(row) {
    if (row.custom_title) return row.custom_title;
    var lines = ((row.release || {}).lines || []).slice().sort(function (a, b) { return a.position - b.position; });
    if (!lines.length) return row.slug;
    var multi = lines.some(function (l, i) { return i > 0 && l.artist; });
    function join(a, t) { return a ? a + ' - ' + t : t; }   // a bulk draft may have no artist yet (0107)
    return multi ? lines.map(function (l) { return join(l.artist || lines[0].artist, l.title); }).join(' / ')
                 : join(lines[0].artist, lines.map(function (l) { return l.title; }).join(' / '));
  }
  /* a draft that cannot be published yet (bulk create, decision 0107): what the shop needs and the draft lacks.
     The database checks the same on publish (trigger listings_publish_check, migration 0026). */
  function missingOf(row) {
    var r = row.release || {}, line1 = (r.lines || []).filter(function (l) { return l.position === 1; })[0];
    var m = [];
    if (!line1 || !line1.artist) m.push('artist');
    if (!r.format) m.push('format');
    if (!row.condition_media) m.push('grading');
    if (row.section === 'sale' && row.price_mode !== 'offers' && (row.price_cents === null || row.price_cents === undefined)) m.push('price');
    return m;
  }
  function incomplete(row) { return effectiveStatus(row) === 'draft' && missingOf(row).length > 0; }
  function statusText(row) { var s = STATUS_LABEL[effectiveStatus(row)] || row.status; return incomplete(row) ? s + ', Incomplete' : s; }
  /* Figma BACKEND → Listings (2026-11-10, decisions 0024, 0025): status tabs, a bulk bar that is always there (fixed
     height: no layout shift), a table whose first column selects. Every action asks first in a Dialog; Publish /
     Unpublish / Archive then offer Undo. Each action moves only the rows it is allowed for. */
  // the home's "New in" shelf shows this many sale records (apps/storefront/pages/home.js → SHELF_COUNT, decision 0232)
  var HOME_NEW_IN = 12;
  // decision 0128: no All tab; Live first and default (reserved is still in the shop, so Live; traded closes like sold)
  var TABS = [
    ['live', 'Live', function (s) { return s === 'available' || s === 'reserved'; }],
    ['draft', 'Drafts', function (s) { return s === 'draft'; }],
    ['sold', 'Sold', function (s) { return s === 'sold' || s === 'traded'; }],
    ['archived', 'Archived', function (s) { return s === 'archived'; }]
  ];
  /* decision 0128: the search matches SKU, the record's name (custom title, artists, titles) and the label, ignoring
     case and accents; every word must match somewhere */
  function fold(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function haystack(r) {
    var rel = r.release || {};
    return fold([r.sku, nameOf(r), (rel.label_entity || {}).name, gradingOf(r) === 'Unset' ? 'unset' : ''].concat((rel.lines || []).map(function (l) { return l.artist; })).join(' '));
  }
  function matches(r, words) { if (!words.length) return true; var hs = haystack(r); return words.every(function (w) { return hs.indexOf(w) >= 0; }); }
  /* decision 0162: the Drafts filter column (Figma BACKEND → Listings → `drafts filters`). Facets of what a draft
     still needs before it can go live; OR inside a block, AND between blocks (as the shop, 0028); a count is what
     ticking the option would show given the other blocks; an option at 0 hides unless ticked, an empty block hides. */
  function samplesOf(r) { var s = (r.release || {}).samples; return s && s[0] ? s[0].count : 0; }
  var DRAFT_FACETS = [
    ['status', 'Status', function (r) { return [incomplete(r) ? 'incomplete' : 'ready']; }, [['ready', 'Ready to publish'], ['incomplete', 'Incomplete']]],
    ['missing', 'Missing', function (r) { return missingOf(r); }, [['artist', 'Artist'], ['format', 'Format'], ['grading', 'Grading'], ['price', 'Price']]],
    ['photos', 'Photos', function (r) { return [(r.photo_keys || []).length ? 'with' : 'none']; }, [['with', 'With photos'], ['none', 'No photos']]],
    ['samples', 'Samples', function (r) { return [samplesOf(r) ? 'with' : 'none']; }, [['with', 'With samples'], ['none', 'No samples']]],
    ['section', 'Section', function (r) { return [r.section]; }, [['sale', 'Sale'], ['trade', 'Trade']]],
    ['format', 'Format', function (r) { return (r.release || {}).format ? [r.release.format] : []; }, FORMATS.map(function (f) { return [f, f]; })],
    // Gio 2026-11-23: genres and tags too; their options come from the drafts (most used first)
    ['genre', 'Genre', function (r) { return (r.release || {}).genres || []; }, null],
    ['tag', 'Tags', function (r) { return ((r.release || {}).tag_rows || []).map(function (t) { return (t.tag || {}).name; }).filter(Boolean); }, null]
  ];
  function facetOptions(f, rows) {
    if (f[3]) return f[3];
    var n = {};
    rows.forEach(function (r) { f[2](r).forEach(function (v) { n[v] = (n[v] || 0) + 1; }); });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || a.localeCompare(b); }).map(function (v) { return [v, v]; });
  }
  function facetOk(r, f, picked) { var on = picked[f[0]] || []; if (!on.length) return true; var v = f[2](r); return on.some(function (x) { return v.indexOf(x) >= 0; }); }
  function passes(r, picked, skip) { return DRAFT_FACETS.every(function (f) { return f[0] === skip || facetOk(r, f, picked); }); }
  function pickedCount(picked) { return Object.keys(picked).reduce(function (n, k) { return n + picked[k].length; }, 0); }
  var BULK = [['publish', 'Publish'], ['unpublish', 'Unpublish'], ['archive', 'Archive'], ['personal', 'Move to Personal collection'], ['delete', 'Delete']];
  var UNDO = { publish: 'unpublish', unpublish: 'publish', archive: 'restore' };
  var DONE_VERB = { publish: 'published', unpublish: 'unpublished', archive: 'archived', restore: 'restored', delete: 'deleted', bargain: 'moved to the Bargain crate', sale: 'moved to the shop', copy: 'copied to the shop', personal: 'moved to the Personal collection' };
  var purgeAsked = false;
  var TEST_RECORDS_KEY = 'test.records';   // Settings → Test records (decision 0326)
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  // a live Stripe checkout holds the copy (reserved with an expiry; a manual hold has none)
  function inCheckout(r) { return r.eff === 'reserved' && !!r.reserved_until; }
  function ordered(r) { return !!(r.orders && r.orders[0] && r.orders[0].count); }
  /* Gio 2026-11-10 (decision 0025): every bulk action asks first. Which selected rows it applies to (the database
     applies the same rules) and what the dialog says about them. */
  var ACTION = {
    publish:   { ok: function (r) { return r.eff === 'draft' && !incomplete(r); },
                 one: 'goes live in the shop in about 2 minutes.', many: 'go live in the shop in about 2 minutes.' },
    unpublish: { ok: function (r) { return r.eff === 'available'; },
                 one: 'leaves the shop and goes back to drafts.', many: 'leave the shop and go back to drafts.' },
    archive:   { ok: function (r) { return r.eff !== 'archived' && !inCheckout(r); },
                 one: 'leaves the shop: you find it under Archived and can restore it.', many: 'leave the shop: you find them under Archived and can restore them.' },
    delete:    { ok: function (r) { return !ordered(r) && !inCheckout(r); },
                 one: 'is removed with its photos and samples, and its page leaves the shop. This cannot be undone.',
                 many: 'are removed with their photos and samples, and their pages leave the shop. This cannot be undone.' },
    // decision 0221: Personal collection → a Bargain crate draft (section sale + bargain), priced and published from Drafts
    bargain:   { ok: function (r) { return r.eff === 'draft'; },
                 one: 'moves to the Bargain crate as a draft: give it a price, then publish it from Drafts.',
                 many: 'move to the Bargain crate as drafts: give them a price, then publish them from Drafts.' },
    // decision 0224: between the Personal collection and the shop, drafts only (a personal record is never public)
    sale:      { ok: function (r) { return r.eff === 'draft'; },
                 one: 'moves to the shop as a draft: give it a price, then publish it from Drafts.',
                 many: 'move to the shop as drafts: give them a price, then publish them from Drafts.' },
    // decision 0239: a shop draft made from a personal record, which stays in the Personal collection
    copy:      { ok: function () { return true; },
                 one: 'stays in the Personal collection. A new shop draft gets its photos, Full photos, samples, videos and Paid: give it a price, then publish it from Drafts.',
                 many: 'stay in the Personal collection. New shop drafts get their photos, Full photos, samples, videos and Paid: give them a price, then publish them from Drafts.' },
    personal:  { ok: function (r) { return r.eff === 'draft'; },
                 one: 'moves to the Personal collection: never for sale, its price stays saved.',
                 many: 'move to the Personal collection: never for sale, their prices stay saved.' }
  };
  var MOVE_TO = { bargain: 'the Bargain crate', sale: 'the shop', personal: 'the Personal collection' };
  var PERSONAL_DELETE = { one: 'is removed with its photos and samples. This cannot be undone.',
                          many: 'are removed with their photos and samples. This cannot be undone.' };

  /* decision 0221: Personal collection = the Listings page on section 'personal' (records Gio keeps, never for sale):
     no status tabs, no shop order, no price; bulk actions Move to Bargain crate and Delete */
  var PERSONAL_BULK = [['copy', 'Copy to Shop'], ['sale', 'Move to Shop'], ['bargain', 'Move to Bargain crate'], ['delete', 'Delete']];
  function Listings(props) {
    var mobile = useIsMobile();
    var personal = !!props.personal, bulkActions = personal ? PERSONAL_BULK : BULK;
    var st = useState(null), rows = st[0], setRows = st[1];
    var er = useState(null), error = er[0], setError = er[1];
    var tb = useState(props.tab || 'live'), tab = tb[0], setTab = tb[1];
    var qs = useState(''), query = qs[0], setQuery = qs[1];
    var fs = useState({}), facets = fs[0], setFacets = fs[1];   // Drafts filter column (0162): { facet: [values] }
    var fo = useState(''), optQuery = fo[0], setOptQuery = fo[1];   // the field above it narrows its options (0162)
    var se = useState([]), selected = se[0], setSelected = se[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var cf = useState(null), confirm = cf[0], setConfirm = cf[1];
    var focusAfter = useRef(null);
    var ss = useState(function () { try { return localStorage.getItem('hm-listings-show-sold') === '1'; } catch (e) { return false; } }), showSold = ss[0], setShowSold = ss[1];
    function pickShowSold(e) {
      var on = e.target.checked;
      setShowSold(on); setSelected([]);
      try { localStorage.setItem('hm-listings-show-sold', on ? '1' : '0'); } catch (err) {}
    }
    // decision 0371: Live hides the Bargain crate unless "Show bargain crate" is ticked (like the shop's PLPs, 0201)
    var sbc = useState(function () { try { return localStorage.getItem('hm-listings-show-bargain') === '1'; } catch (e) { return false; } }), showBargain = sbc[0], setShowBargain = sbc[1];
    function pickShowBargain(e) {
      var on = e.target.checked;
      setShowBargain(on); setSelected([]);
      try { localStorage.setItem('hm-listings-show-bargain', on ? '1' : '0'); } catch (err) {}
    }

    function load() {
      // Settings → Test records off (decision 0326): the Test import records are left out here too
      var hidden = sb.from('site_texts').select('value').eq('key', TEST_RECORDS_KEY).maybeSingle();
      return Promise.all([sb.from('listings').select('id,sku,slug,status,reserved_until,published_at,section,price_mode,price_cents,condition_media,archived_from,sleeve_type,condition_sleeve,custom_title,photo_keys,original_keys,bargain,notes,created_at,sort_order,import_source,orders:order_items(count),release:releases(discogs_release_id,format,year,year_precision,genres,tag_rows:release_tags(tag:tags(name)),samples(count),label_entity:labels(name),lines:release_lines(position,artist,title))')
        [personal ? 'eq' : 'neq']('section', 'personal')
        // decision 0129: one global order, Gio's (sort_order, lower = first); each tab shows it filtered
        .order('sort_order', { ascending: true }).order('created_at', { ascending: false })
        , hidden]).then(function (all) {
          var res = all[0], v = !all[1].error && all[1].data && all[1].data.value, hide = !!(v && v.hidden === true);
          if (res.error) setError(res.error.message);
          else setRows(hide ? res.data.filter(function (r) { return !(r.import_source && r.import_source.tool === 'test-import'); }) : res.data);
        });
    }
    useEffect(function () {
      load();
      // files of deleted copies leave R2 after 7 days (Edge Function purge-media, 0009); once per visit, best effort
      if (!purgeAsked) { purgeAsked = true; sb.functions.invoke('purge-media').catch(function () {}); }
    }, []);
    // after a delete, focus the row that took the place of the first deleted one (never lost to <body>)
    useEffect(function () {
      if (!focusAfter.current || !rows) return;
      var el = document.getElementById(focusAfter.current.id) || document.getElementById('select-all');
      focusAfter.current = null;
      if (el) el.focus();
    }, [rows]);

    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the listings: ' + error);
    if (!rows) return h('p', { className: 'body-medium' }, 'Loading…');

    var words = fold(query).split(/\s+/).filter(Boolean);
    var all = rows.map(function (r) { return Object.assign({ eff: effectiveStatus(r) }, r); });
    // decision 0233: on Live, the place of each record on the home's "New in" shelf (1 … HOME_NEW_IN), counted on every
    // listing, not only the search results: the home takes the sale records (no Bargain crate) in this order (0232)
    var homeRank = null;
    if (tab === 'live' && !personal) {
      homeRank = {};
      // sold records count too: the home shows them in their place (decision 0337)
      all.filter(function (r) { return r.section === 'sale' && !r.bargain && (r.eff === 'available' || r.eff === 'reserved' || r.eff === 'sold'); })
        .slice(0, HOME_NEW_IN).forEach(function (r, i) { homeRank[r.id] = i + 1; });
    }
    // the search narrows every tab, and the tab counts follow it (where the matches are)
    var withStatus = all.filter(function (r) { return matches(r, words); });
    var current = TABS.filter(function (t) { return t[0] === tab; })[0];
    // decision 0335: Live can show the sold records too, in their place, so Gio keeps ordering the shop (sold records
    // stay mixed in the shop's lists, 0334). Traded stays out (not in the sale lists).
    var withSold = tab === 'live' && !personal && showSold;
    var hideBargain = tab === 'live' && !personal && !showBargain;
    var inTab = personal ? withStatus : withStatus.filter(function (r) { return (current[2](r.eff) || (withSold && r.eff === 'sold')) && !(hideBargain && r.bargain); });
    // decision 0162: the filter column is on Drafts only (desktop; mobile parked in design/open.md)
    var filtering = tab === 'draft' && !mobile && !personal;
    var visible = filtering ? inTab.filter(function (r) { return passes(r, facets); }) : inTab;
    var filtered = filtering && pickedCount(facets) > 0;
    var picked = visible.filter(function (r) { return selected.indexOf(r.id) >= 0; });
    var allOn = visible.length > 0 && picked.length === visible.length;
    var someOn = picked.length > 0 && !allOn;
    var byId = {}; all.forEach(function (r) { byId[r.id] = r; });

    function toggle(id, on) {
      setSelected(function (cur) { return on ? cur.concat([id]) : cur.filter(function (x) { return x !== id; }); });
    }
    function toggleAll() { setSelected(allOn ? [] : visible.map(function (r) { return r.id; })); }
    function pickTab(v) { setTab(v); setSelected([]); tabToUrl('#listings', v, 'live'); }
    function summary(n, action, skipped) {
      var text = plural(n, 'listing') + ' ' + DONE_VERB[action] + '.';
      if (n === 1) text = '“' + nameOf(byId[arguments[3]] || {}) + '” ' + DONE_VERB[action] + '.';
      if (skipped.length) {
        var why = {};
        skipped.forEach(function (x) { var k = STATUS_LABEL[x.status] ? STATUS_LABEL[x.status].toLowerCase() : 'not found'; why[k] = (why[k] || 0) + 1; });
        text += ' ' + skipped.length + ' skipped (' + Object.keys(why).map(function (k) { return why[k] + ' ' + k; }).join(', ') + ').';
      }
      return text;
    }
    async function run(action, ids, isUndo) {
      setBusy(true);
      var res = await sb.rpc('admin_bulk_status', { p_ids: ids, p_action: action });
      setBusy(false);
      // the message line is hidden while rows are selected: clear the selection so the reason shows (Gio 2026-11-23)
      if (res.error) { setSelected([]); setMessage({ error: true, text: 'Nothing changed: ' + res.error.message }); return; }
      var done = res.data.done, skipped = res.data.skipped;
      setSelected([]);
      await load();
      var text = done.length ? summary(done.length, action, skipped, done[0].id)
                             : 'Nothing ' + DONE_VERB[action] + ': ' + plural(skipped.length, 'listing') + ' cannot be ' + DONE_VERB[action] + ' from ' + (skipped.length === 1 ? 'its' : 'their') + ' status.';
      if (done.length && done.some(function (d) { return d.from !== 'draft' || d.to !== 'draft'; })) text += ' The shop updates in about 2 minutes.';
      if (!done.length) { setMessage({ error: true, text: text }); return; }   // nothing happened: inline, like errors
      // done: the rows left this tab, so the result and its Undo are a toast (decision 0049)
      setMessage(null);
      var undo = isUndo ? null : { action: UNDO[action], ids: done.map(function (d) { return d.id; }) };
      toast(isUndo ? 'Undone: ' + text : text, undo ? function () { run(undo.action, undo.ids, true); } : null);
    }
    function ask(action) {
      var ok = picked.filter(ACTION[action].ok), rest = picked.filter(function (r) { return !ACTION[action].ok(r); });
      if (!ok.length) {
        var gaps = action === 'publish' && picked.some(incomplete);
        setMessage({ error: true, text: 'None of the selected listings can be ' + DONE_VERB[action] + (gaps
          ? ': incomplete drafts need ' + missingOf(picked.filter(incomplete)[0]).join(', ') + ' first (open the draft).'
          : ' from ' + (picked.length === 1 ? 'its' : 'their') + ' status.') });
        setSelected([]);
        return;
      }
      setConfirm({ action: action, ok: ok, rest: rest });
    }
    async function doDelete(ok) {
      var ids = ok.map(function (r) { return r.id; });
      setBusy(true);
      var res = await sb.rpc('admin_delete_listings', { p_ids: ids });
      setBusy(false);
      setConfirm(null);
      if (res.error) { setMessage({ error: true, text: 'Nothing deleted: ' + res.error.message }); return; }
      var gone = res.data.deleted, kept = res.data.skipped.length;
      var firstIdx = visible.findIndex(function (r) { return gone.indexOf(r.id) >= 0; });
      var next = visible.slice(firstIdx + 1).filter(function (r) { return gone.indexOf(r.id) < 0; })[0];
      focusAfter.current = { id: next ? 'select-' + next.id : 'select-all' };
      setSelected([]);
      await load();
      var text = gone.length === 1 ? '“' + nameOf(ok.filter(function (r) { return r.id === gone[0]; })[0] || {}) + '” deleted.' : plural(gone.length, personal ? 'record' : 'listing') + ' deleted.';
      if (kept) text += ' ' + plural(kept, 'listing') + ' kept (an order or a checkout holds ' + (kept === 1 ? 'it' : 'them') + ').';
      setMessage(null);
      toast(text);   // the rows are gone: a toast, no Undo (delete is final, 0025)
    }
    // decisions 0221, 0224: Personal collection → shop or Bargain crate, shop draft → Personal collection (and back,
    // from the toast's Undo); always a draft. to = 'sale' | 'bargain' | 'personal'; back = where Undo returns them
    async function moveSection(ids, to, isUndo, back) {
      setBusy(true);
      var patch = to === 'personal' ? { section: 'personal', bargain: false } : { section: 'sale', bargain: to === 'bargain' };
      var res = await sb.from('listings').update(patch).in('id', ids).eq('status', 'draft')
        [to === 'personal' ? 'neq' : 'eq']('section', 'personal').select('id');
      setBusy(false);
      setConfirm(null);
      setSelected([]);
      if (res.error) { setMessage({ error: true, text: 'Nothing moved: ' + res.error.message }); return; }
      var moved = res.data.map(function (r) { return r.id; });
      await load();
      var text = (moved.length === 1 && byId[moved[0]] ? '“' + nameOf(byId[moved[0]]) + '”' : plural(moved.length, 'record')) +
        (to === 'bargain' ? ' moved to the Bargain crate, in Drafts.' : to === 'sale' ? ' moved to the shop, in Drafts.' : ' moved to the Personal collection.');
      setMessage(null);
      var undoTo = back || (to === 'personal' ? 'sale' : 'personal');
      toast(isUndo ? 'Undone: ' + text : text, isUndo || !moved.length ? null : function () { moveSection(moved, undoTo, true); });
    }
    // decision 0239: Personal collection → Copy to Shop. Each record gets a new shop draft (new SKU, section sale) with
    // the same media, which stay where they are in storage (a key in use by any listing or sample is never purged):
    // photos and Full photos (same keys), samples (same release when it has a Discogs id, 0024; else the same audio keys
    // on a release of its own), videos (video_jobs rows copied onto the draft), Paid and title links. Undo deletes the drafts.
    async function copyToShop(ok) {
      setBusy(true);
      var made = [], failed = [];
      for (var i = 0; i < ok.length; i++) {
        try { made.push(await copyOne(ok[i].id)); }
        catch (e) { failed.push('“' + nameOf(ok[i]) + '”: ' + e.message); }
      }
      setBusy(false);
      setConfirm(null);
      setSelected([]);
      await load();
      if (failed.length) setMessage({ error: true, text: 'Not copied: ' + failed.join(', ') });
      else setMessage(null);
      if (!made.length) return;
      var text = (made.length === 1 ? '“' + nameOf(ok.filter(function (r) { return r.id === made[0].from; })[0] || {}) + '” copied to the shop, SKU ' + made[0].sku
        : plural(made.length, 'record') + ' copied to the shop') + ', in Drafts.';
      toast(text, function () {
        sb.rpc('admin_delete_listings', { p_ids: made.map(function (m) { return m.id; }) }).then(function (res) {
          toast(res.error ? 'Copies not removed: ' + res.error.message : 'Undone: the shop drafts are removed.');
          load();
        });
      });
    }
    async function copyOne(id) {
      var got = await sb.from('listings').select(LISTING_FULL).eq('id', id).single();
      if (got.error) throw new Error(got.error.message);
      var row = got.data, f = formFromRow(row);
      Object.assign(f, { listingId: null, sku: null, slug: null, status: 'draft', section: 'sale', bargain: false, priceMode: 'fixed' });
      var payload = payloadOf(f, 'draft');
      // a Discogs release is shared by its copies (0024): sending no samples keeps the release's own
      if (payload.release.discogs_release_id) payload.samples = [];
      var res = await sb.rpc('admin_save_listing', { payload: payload });
      if (res.error) throw new Error(res.error.message);
      var d = res.data, problems = [];
      var up = await sb.from('listings').update({ original_keys: row.original_keys || [], custom_title_links: row.custom_title_links || null, bargain: false })
        .eq('id', d.listing_id);
      if (up.error) problems.push('Full photos: ' + up.error.message);
      if (row.cost && row.cost.paid_cents !== null && row.cost.paid_cents !== undefined) {
        var pc = await sb.from('listing_costs').upsert({ listing_id: d.listing_id, paid_cents: row.cost.paid_cents, updated_at: new Date().toISOString() });
        if (pc.error) problems.push('Paid: ' + pc.error.message);
      }
      var jobs = await sb.from('video_jobs').select('audio_keys,image_keys,name,status,video_key').eq('listing_id', id).eq('status', 'done');
      if (jobs.error) problems.push('Videos: ' + jobs.error.message);
      else if (jobs.data.length) {
        var vj = await sb.from('video_jobs').insert(jobs.data.map(function (j) { return Object.assign({}, j, { listing_id: d.listing_id }); }));
        if (vj.error) problems.push('Videos: ' + vj.error.message);
      }
      if (problems.length) toast('SKU ' + d.sku + ' made, but not copied: ' + problems.join(', '));
      return { id: d.listing_id, sku: d.sku, from: id };
    }
    function confirmed() {
      var c = confirm;
      if (c.action === 'delete') { doDelete(c.ok); return; }
      if (c.action === 'copy') { copyToShop(c.ok); return; }
      if (c.action === 'bargain' || c.action === 'sale' || c.action === 'personal') {
        // Undo of a shop draft that was in the Bargain crate puts it back there
        var wasBargain = c.action === 'personal' && c.ok.every(function (r) { return r.bargain; });
        moveSection(c.ok.map(function (r) { return r.id; }), c.action, false, wasBargain ? 'bargain' : null); return;
      }
      setConfirm(null);
      run(c.action, c.ok.map(function (r) { return r.id; }));
    }

    /* decision 0129: drag & drop (or ↑ ↓ on the handle) puts the row between its new visible neighbours; the
       database (admin_move_listing) works out the place in the global order. Off while searching (hidden rows sit
       between the results) and in Archived (not in the shop). */
    var canOrder = !personal && !words.length && !filtered && tab !== 'archived';   // filters hide rows too (0162)
    function moveRow(from, to) {
      var ids = visible.map(function (r) { return r.id; });
      var id = ids.splice(from, 1)[0];
      ids.splice(to, 0, id);
      var after = to > 0 ? ids[to - 1] : null, before = to < ids.length - 1 ? ids[to + 1] : null;
      var a = after ? Number(byId[after].sort_order) : null, b = before ? Number(byId[before].sort_order) : null;
      var guess = a !== null && b !== null ? (a + b) / 2 : a !== null ? a + 1 : b - 1;
      setRows(function (cur) {   // at once on screen; the reload brings the database's value
        return cur.map(function (r) { return r.id === id ? Object.assign({}, r, { sort_order: guess }) : r; })
          .sort(function (x, y) { return Number(x.sort_order) - Number(y.sort_order); });
      });
      sb.rpc('admin_move_listing', { p_id: id, p_after: after, p_before: before }).then(function (res) {
        if (res.error) setMessage({ error: true, text: 'Order not saved: ' + res.error.message });
        load();
      });
    }

    // the Live count follows "Show bargain crate" (0371): it counts the rows Live can show
    var counts = {}; TABS.forEach(function (t) { counts[t[0]] = withStatus.filter(function (r) { return t[2](r.eff) && !(t[0] === 'live' && !personal && !showBargain && r.bargain); }).length; });
    var emptyText = personal && !words.length ? 'No records yet: Menu → Take photos → Personal, or Create record.' : filtered && inTab.length ? 'No drafts match these filters.' : words.length ? 'Nothing matches “' + query.trim() + '”' + (withStatus.length ? ' here: see the counts on the other tabs.' : '.') : 'No listings here.';
    var bar = h('div', { className: 'admin-bulk' },
      h('p', { className: 'admin-bulk__count body-medium', 'aria-live': 'polite' }, picked.length + ' selected'),
      picked.length
        ? h('div', { className: 'admin-bulk__actions' },
            bulkActions.map(function (b) {
              return h(Z.Button, { key: b[0], hierarchy: 'secondary', 'aria-busy': busy || undefined,
                onClick: busy ? undefined : function () { ask(b[0]); } }, b[1]);
            }))
        : null,
      h('div', { className: 'admin-bulk__message', role: 'status', hidden: !!picked.length },
        message ? h('span', { className: 'body-medium' + (message.error ? ' admin-status--error' : '') }, message.text) : null,
        null));

    function tick(key, value, on) {
      setFacets(function (cur) {
        var next = Object.assign({}, cur), list = (cur[key] || []).filter(function (x) { return x !== value; });
        if (on) list.push(value);
        if (list.length) next[key] = list; else delete next[key];
        return next;
      });
      setSelected([]);   // 0128: the selection never covers hidden rows
    }
    var filterColumn = !filtering ? null : h('aside', { className: 'admin-listings__filters', 'aria-label': 'Filter drafts' },
      h(Z.Filters, null, [h(Z.Input, { key: 'options', variant: 'search', 'aria-label': 'Filter options', placeholder: 'Filter options',
        value: optQuery, autoComplete: 'off', clearLabel: 'Clear', onClear: function () { setOptQuery(''); },
        onChange: function (e) { setOptQuery(e.target.value); } })].concat(DRAFT_FACETS.map(function (f) {
        var base = inTab.filter(function (r) { return passes(r, facets, f[0]); }), on = facets[f[0]] || [];
        // the field matches the option or its block ("photos" keeps the whole block); a ticked option always stays
        var optWords = fold(optQuery).split(/\s+/).filter(Boolean);
        function shown(o) { var t = fold(f[1] + ' ' + o[1]); return optWords.every(function (w) { return t.indexOf(w) >= 0; }); }
        var options = facetOptions(f, inTab).map(function (o) {
          var n = base.filter(function (r) { return f[2](r).indexOf(o[0]) >= 0; }).length, checked = on.indexOf(o[0]) >= 0;
          return checked || (n && shown(o)) ? h(Z.Filter, { key: o[0], label: o[1], count: String(n), checked: checked,
            'aria-controls': 'listings-table', onChange: function (e) { tick(f[0], o[0], e.target.checked); } }) : null;
        }).filter(Boolean);
        return options.length ? h(Z.FilterBlock, { key: f[0], label: f[1] }, options) : null;
      }))),
      h('p', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite' }, filtered ? plural(visible.length, 'draft') + ' shown' : ''));

    var dialog = null;
    if (confirm) {
      var n = confirm.ok.length, verb = bulkActions.filter(function (x) { return x[0] === confirm.action; })[0][1];
      var noun = personal ? 'record' : 'listing';
      var names = confirm.ok.slice(0, 5).map(function (r) { return '“' + nameOf(r) + '”'; });
      var list = n > 5 ? names.join(', ') + ' and ' + (n - 5) + ' more'
               : names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
      var texts = personal && confirm.action === 'delete' ? PERSONAL_DELETE : ACTION[confirm.action];
      var what = n === 1 ? texts.one : texts.many;
      var rest = confirm.rest.length;
      var restText = !rest ? '' : ' ' + plural(rest, 'other selected ' + noun) + ' cannot be ' + DONE_VERB[confirm.action] +
        (confirm.action === 'delete' ? ' (an order or a checkout holds ' + (rest === 1 ? 'it' : 'them') + ')'
          : confirm.action === 'publish' && confirm.rest.some(incomplete) ? ' (incomplete drafts, or not drafts)'
          : ' from ' + (rest === 1 ? 'its' : 'their') + ' status') + ' and stays as it is.';
      if (rest > 1) restText = restText.replace(' stays as it is.', ' stay as they are.');
      dialog = h(Z.Dialog, { open: true, busy: busy,
        title: confirm.action === 'copy' ? 'Copy ' + plural(n, noun) + ' to the shop?' : MOVE_TO[confirm.action] ? 'Move ' + plural(n, noun) + ' to ' + MOVE_TO[confirm.action] + '?' : verb + ' ' + plural(n, noun) + '?',
        confirmLabel: confirm.action === 'copy' ? 'Copy ' + plural(n, noun) : MOVE_TO[confirm.action] ? 'Move ' + plural(n, noun) : verb + ' ' + plural(n, noun),
        onCancel: function () { setConfirm(null); }, onConfirm: confirmed },
        h('p', null, list + ' ' + what + restText));
    } else dialog = h(Z.Dialog, { open: false, title: '', confirmLabel: '', onCancel: function () {}, onConfirm: function () {} }, '');

    return h('div', { className: 'admin-section admin-listings' },
      // the ways to add records live here, not in the admin bar (decision 0125)
      personal ? h(Z.ListingsHead, { title: 'Personal collection', createHref: '#new-personal', createLabel: 'Create record' })
        : h(Z.ListingsHead, { title: 'Listings', createHref: '#new' }),
      // Figma BACKEND → Listings → `listings filter` (decision 0128): status tabs + search
      h(Z.ListingsFilter, {
        tabs: personal ? null : h(Z.Tabs, { value: tab, onValueChange: pickTab, 'aria-label': 'Filter by status' },
          TABS.map(function (t) { return h(Z.Tab, { key: t[0], value: t[0], suffix: String(counts[t[0]]), 'aria-controls': 'listings-table' }, t[1]); })),
        option: tab === 'live' && !personal ? h(React.Fragment, null,
          h(Z.Checkbox, { id: 'show-sold', label: 'Show sold out', checked: showSold, onChange: pickShowSold, 'aria-controls': 'listings-table' }),
          h(Z.Checkbox, { id: 'show-bargain', label: 'Show bargain crate', checked: showBargain, onChange: pickShowBargain, 'aria-controls': 'listings-table' })) : null,
        search: h(Z.Input, { variant: 'search', 'aria-label': personal ? 'Search records' : 'Search listings', placeholder: 'Search SKU, artist, title, label',
          value: query, autoComplete: 'off', 'aria-controls': 'listings-table', clearLabel: 'Clear search',
          onClear: function () { setQuery(''); setSelected([]); },
          onChange: function (e) { setQuery(e.target.value); setSelected([]); } }) }),
      // mobile (Figma page `admin` → Listings - mobile, decision 0089): rows instead of the table, the bulk bar after them
      // (sticky at the bottom while something is selected); desktop: bulk bar + table, after the Drafts filter column (0162)
      mobile ? h(OrderedRows, { mobile: true, personal: personal, homeRank: homeRank, rows: visible, onMove: canOrder ? moveRow : null, selected: selected, toggle: toggle, empty: emptyText }) : null,
      mobile ? bar : h(filterColumn ? 'div' : React.Fragment, filterColumn ? { className: 'admin-listings__body' } : null, filterColumn, h('div', { className: 'admin-listings__list' }, bar, h(OrderedRows, { personal: personal, homeRank: homeRank, rows: visible, onMove: canOrder ? moveRow : null, selected: selected, toggle: toggle, empty: emptyText,
        head: h('thead', null, h('tr', null,
          canOrder ? h('th', { className: 'handle' }, h('span', { className: 'hm-visually-hidden' }, 'Order')) : null,
          h('th', { className: 'select' }, visible.length ? h(Z.Checkbox, { id: 'select-all', hideLabel: true, label: 'Select all', checked: allOn, indeterminate: someOn, onChange: toggleAll }) : null),
          h('th', { className: 'thumb' }, h('span', { className: 'hm-visually-hidden' }, 'Photo')),
          (personal ? ['SKU', 'Record'] : ['SKU', 'Record', 'Status', 'Section']).map(function (t) { return h('th', { key: t, className: t === 'SKU' ? 'num' : t.toLowerCase() }, t); }),
          INFO_COLUMNS.map(function (c) { return h('th', { key: c[0], className: c[0] + (c[2] ? ' num' : '') }, c[1]); }),
          personal ? null : h('th', { className: 'num price' }, 'Price'))) }))),
      dialog);
  }

  /* the rows of Listings (table body on desktop, ListingRow list on mobile) in Gio's order, reorderable by drag & drop
     with the admin's one drag logic (useDragOrder, the same as photos and samples; decision 0129) */
  /* decision 0163: the overview columns between Section and Price, what is already filled in for each copy
     [key, head, numeric, value of the row or null when missing] (Figma `listings table row`, Format … Samples; Year since 0166) */
  function gradingOf(r) {
    if (!r.condition_media) return isDraftRow(r) ? null : 'Unset';   // decision 0207: a published copy without a grading
    var sleeve = r.sleeve_type === 'generic' ? 'generic' : r.sleeve_type === 'none' ? 'no sleeve' : r.condition_sleeve;
    return sleeve ? r.condition_media + ' / ' + sleeve : r.condition_media;
  }
  var INFO_COLUMNS = [
    ['format', 'Format', false, function (r) { return (r.release || {}).format || null; }],
    // decision 0166: the year as entered, exact (1983) or a decade (1990s, releases.year_precision, decision 0082)
    ['year', 'Year', true, function (r) { var rl = r.release || {}; return yearText(rl.year, rl.year_precision) || null; }],
    ['grading', 'Grading', false, gradingOf, gradingStatus],
    ['genre', 'Genre', false, function (r) { var g = (r.release || {}).genres || []; return g.length ? g.join(', ') : null; }],
    ['photos', 'Photos', true, function (r) { var n = (r.photo_keys || []).length; return n ? String(n) : null; }, photosStatus],
    ['samples', 'Samples', true, function (r) { var n = samplesOf(r); return n ? String(n) : null; }, samplesStatus],
    // decision 0371: is the information there, yes or no (green tick / red x)
    ['description', 'Description', false, function (r) { return r.notes && r.notes.trim() ? 'Yes' : null; }, presence('description', 'Filled in', 'Missing'), true],
    ['tags', 'Tags', false, function (r) { return ((r.release || {}).tag_rows || []).length ? 'Yes' : null; }, presence('tags', 'Filled in', 'Missing'), true],
    ['discogs', 'Discogs', false, function (r) { return (r.release || {}).discogs_release_id ? 'Yes' : null; }, presence('discogs', 'Linked to a Discogs release', 'Not linked to a Discogs release'), true]
  ];
  // decision 0371: a `media status` chip of kind presence for a yes/no column of INFO_COLUMNS
  function presence(key, yes, no) {
    return function (r) {
      var col = INFO_COLUMNS.filter(function (c) { return c[0] === key; })[0];
      return col[3](r) ? { kind: 'presence', state: 'some', text: '', note: yes } : { kind: 'presence', state: 'none', text: '', note: no };
    };
  }
  /* decision 0217: Grading, Photos and Samples as the Scanner's status chips (`media status`, 0144): red = nothing,
     orange = started, not finished, green = done. { kind, state, text, note }, or null when the column does not apply. */
  function photosStatus(r) {
    var n = (r.photo_keys || []).length, need = r.bargain ? 1 : 2;   // both labels; a Bargain crate copy has one photo (0201)
    if (!n) return { kind: 'images', state: 'none', text: '0', note: 'No photos' };
    if (n < need) return { kind: 'images', state: 'partial', text: String(n), note: 'Only 1 photo: Label A and Label B needed' };
    return { kind: 'images', state: 'some', text: String(n), note: n + ' photos' };
  }
  function samplesStatus(r) {
    var n = samplesOf(r), tracks = ((r.release || {}).lines || []).length;
    if (!n && r.bargain) return null;   // the Bargain crate has no audio (0201): nothing to show
    if (!n) return { kind: 'clips', state: 'none', text: '0', note: 'No samples' };
    if (n < tracks) return { kind: 'clips', state: 'partial', text: String(n), note: n + ' of ' + tracks + ' tracks have a sample' };
    return { kind: 'clips', state: 'some', text: String(n), note: n === 1 ? '1 sample' : n + ' samples' };
  }
  function gradingStatus(r) {
    var text = gradingOf(r);
    if (!r.condition_media) return { kind: 'grading', state: 'none', text: text || '–', note: text === 'Unset' ? 'Published without a grading' : 'Not graded' };
    var sleeveDone = r.sleeve_type === 'generic' || r.sleeve_type === 'none' || !!r.condition_sleeve;
    if (!sleeveDone) return { kind: 'grading', state: 'partial', text: text, note: 'Record graded, sleeve not graded' };
    return { kind: 'grading', state: 'some', text: text, note: 'Record and sleeve graded' };
  }
  function statusChip(c, r) {
    var st = c[4](r);
    return st ? h(Z.MediaStatus, { key: c[0], kind: st.kind, state: st.state, label: c[1], note: st.note }, st.text) : null;
  }
  // nothing entered yet: an em dash in text/moderate, read as "Missing"
  function missingMark() {
    return h('span', { className: 'admin-table__missing' }, h('span', { 'aria-hidden': 'true' }, '—'), h('span', { className: 'hm-visually-hidden' }, 'Missing'));
  }
  function OrderedRows(props) {
    var rows = props.rows, move = props.onMove;
    var d = Z.useDragOrder({ count: rows.length, onMove: move,
      keyOf: function (i) { return rows[i].id; }, nameOf: function (i) { return nameOf(rows[i]); } });
    function handle(r, i) {
      if (!move) return null;
      var btn = h(Z.DragHandle, { index: d.slot(i).pos, count: rows.length, onMove: d.keyboardMove, name: nameOf(r) });
      if (!props.homeRank) return btn;
      // decision 0233 (Live only): the home position, a small number left of the handle; the slot stays empty past
      // New in, so every handle stays in line
      var rank = props.homeRank[r.id];
      return h('span', { className: 'admin-home-rank' },
        h('span', { className: 'admin-home-rank__num body-extra-small', title: rank ? 'Position ' + rank + ' in New in on the home' : undefined },
          rank ? h('span', { 'aria-hidden': 'true' }, rank) : null,
          rank ? h('span', { className: 'hm-visually-hidden' }, 'New in on the home, position ' + rank) : null),
        btn);
    }
    function check(r) {
      return h(Z.Checkbox, { id: 'select-' + r.id, hideLabel: true, label: 'Select ' + nameOf(r),
        checked: props.selected.indexOf(r.id) >= 0, onChange: function (e) { props.toggle(r.id, e.target.checked); } });
    }
    var status = move ? h('span', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite' }, d.live) : null;
    if (props.mobile) {
      // mobile (Figma page `admin` → Listings - mobile, decision 0089): rows instead of the table
      return h(React.Fragment, null,
        h('ul', Object.assign({ id: 'listings-table', className: 'admin-rows admin-sortable' }, d.listProps), rows.length ? rows.map(function (r, i) {
          return h(Z.ListingRow, Object.assign({ href: '#edit-' + r.id, title: nameOf(r), image: thumbOf(r), handle: handle(r, i),
            meta: (props.personal ? [r.sku, r.eff === 'archived' ? 'Archived' : null] : [r.sku, statusText(r), r.section]).filter(Boolean).join(', '),
            price: props.personal ? null : listPrice(r),
            // the yes/no chips (0371) stay off the phone: an icon alone, without its column head, says nothing there
            status: INFO_COLUMNS.filter(function (c) { return c[4] && !c[5]; }).map(function (c) { return statusChip(c, r); }),
            select: check(r) }, d.rowProps(i)));
        }) : h('li', { className: 'body-small admin-rows__empty' }, props.empty)), status);
    }
    return h(React.Fragment, null, h('div', { className: 'admin-table-wrap' }, h('table', { className: 'admin-table body-small' }, props.head,
      h('tbody', Object.assign({ id: 'listings-table', className: 'admin-sortable' }, d.listProps), rows.length ? rows.map(function (r, i) {
      return h('tr', d.rowProps(i),
        move ? h('td', { className: 'handle' }, handle(r, i)) : null,
        h('td', { className: 'select' }, check(r)),
        h('td', { className: 'thumb' }, h(Z.Thumbnail, thumbOf(r))),
        h('td', { className: 'num' }, r.sku),
        h('td', null, h('a', { href: '#edit-' + r.id, draggable: false }, nameOf(r))),
        props.personal ? null : h('td', { className: 'status' }, statusText(r)),
        props.personal ? null : h('td', { className: 'section' }, r.section),
        INFO_COLUMNS.map(function (c) {
          if (c[4]) return h('td', { key: c[0], className: c[0] + (c[2] ? ' num' : '') }, statusChip(c, r));
          var v = c[3](r); return h('td', { key: c[0], className: c[0] + (c[2] ? ' num' : '') }, v || missingMark());
        }),
        props.personal ? null : h('td', { className: 'num price' }, listPrice(r) || (missingOf(r).indexOf('price') >= 0 ? missingMark() : '')));
    }) : h('tr', null, h('td', { colSpan: 15 }, props.empty))))), status);
  }

  /* decision 0199: Jump to on Edit listing. The listings of the same Listings tab (Live, Drafts, Sold, Archived), in
     Gio's order (0129), with the 40 px thumbnail; the search matches as the Listings search (0128). Loaded on open. */
  function ListingJump(props) {
    var st = useState(null), items = st[0], setItems = st[1];
    var er = useState(false), failed = er[0], setFailed = er[1];
    var personal = props.tab[0] === 'personal';   // decision 0221: the Personal collection, all its records
    var tab = personal ? ['personal', 'Personal collection', function () { return true; }] : TABS.filter(function (t) { return t[0] === props.tab[0]; })[0];
    function load() {
      setFailed(false);
      var q = sb.from('listings').select('id,sku,slug,status,reserved_until,price_mode,price_cents,condition_media,archived_from,custom_title,photo_keys,sort_order,created_at,release:releases(label_entity:labels(name),lines:release_lines(position,artist,title))');
      (personal ? q.eq('section', 'personal') : q.neq('section', 'personal'))
        .order('sort_order', { ascending: true }).order('created_at', { ascending: false })
        .then(function (res) {
          if (res.error) { setFailed(true); setItems([]); return; }
          setItems(res.data.filter(function (r) { return tab[2](effectiveStatus(r)); }).map(function (r) {
            return { id: r.id, title: nameOf(r), meta: [r.sku, listPrice(r)].filter(Boolean).join(', '), thumb: thumbOf(r).src,
              href: '#edit-' + r.id, current: r.id === props.currentId, search: haystack(r) };
          }));
        });
    }
    return h(Z.JumpTo, { items: items, onOpen: load, menuLabel: 'Jump to a listing in ' + props.tab[1],
      emptyMessage: failed ? 'Could not load the listings.' : undefined });
  }

  var LISTING_FULL = '*,release:releases(*,label_entity:labels(id,name),genre_rows:release_genres(position,genre:genres(id,name)),tag_rows:release_tags(position,tag:tags(id,name)),lines:release_lines(*,credits:release_line_artists(position,artist:artists(id,name))),samples(*)),cost:listing_costs(paid_cents)';

  function EditLoader(props) {
    var st = useState(null), initial = st[0], setInitial = st[1];
    var er = useState(null), error = er[0], setError = er[1];
    useEffect(function () {
      sb.from('listings').select(LISTING_FULL).eq('id', props.id).single()
        .then(function (res) { if (res.error) setError(res.error.message); else setInitial(formFromRow(res.data)); });
    }, [props.id]);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not open this listing: ' + error);
    if (!initial) return h('p', { className: 'body-medium' }, 'Loading…');
    return h(ListingForm, { initial: initial });
  }

  // ── Offers ────────────────────────────────────────────────────────────────
  /* Figma BACKEND → Offers (decision 0158): the offers on Best offer listings (price_mode 'offers', migration 0034),
     confirmed by the buyer's email link (unconfirmed ones never show). View admin_offers, newest first.
     Tabs New (pending: Accept / Decline) · Accepted (held, the buyer can buy it from their Bag, 0186) · All. Accept /
     Decline ask first in a Dialog (Decline with an optional message to the buyer, 0187), then run the Edge Function
     offer-decide (admin_offer_decide + the email to the buyer). Route: #offers */
  var OFFER_TABS = [
    ['new', 'New', function (o) { return o.state === 'pending'; }],
    ['accepted', 'Accepted', function (o) { return o.state === 'accepted'; }],
    ['all', 'All', function () { return true; }]
  ];
  function dateTime(t) {
    var d = new Date(t);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function offerStatus(o) {
    if (o.state === 'accepted') return 'Accepted, held for the buyer until ' + dateTime(o.expires_at);
    if (o.state === 'expired') return 'Expired, not paid in 48 h';
    if (o.state === 'paid') return o.order_id ? h(React.Fragment, null, 'Paid, ', h('a', { href: '#orders/' + o.order_id }, 'order ' + orderRef({ id: o.order_id }))) : 'Paid';
    if (o.state === 'declined') return 'Declined';
    if (o.state === 'closed') return 'Closed, record sold';
    return o.state;
  }

  function Offers(props) {
    var st = useState(null), rows = st[0], setRows = st[1];
    var er = useState(null), error = er[0], setError = er[1];
    var tb = useState(props.tab || 'new'), tab = tb[0], setTab = tb[1];
    function pickTab(v) { setTab(v); tabToUrl('#offers', v, 'new'); }
    var cf = useState(null), confirm = cf[0], setConfirm = cf[1];   // { offer, accept }
    var dm = useState(''), declineNote = dm[0], setDeclineNote = dm[1];   // the Decline dialog's optional message (0187)
    var bz = useState(false), busy = bz[0], setBusy = bz[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    function load() {
      return sb.from('admin_offers').select('*').order('created_at', { ascending: false })
        .then(function (res) { if (res.error) setError(res.error.message); else setRows(res.data); });
    }
    useEffect(function () { load(); }, []);
    async function decided() {
      var o = confirm.offer, accept = confirm.accept;
      setBusy(true); setMessage(null);
      try {
        var r = await invoke('offer-decide', accept ? { id: o.id, accept: true } : { id: o.id, accept: false, message: declineNote.trim() });
        setConfirm(null);
        await load();
        var what = (accept ? 'Offer accepted' : 'Offer declined');
        if (r && r.emailed) toast(what + ', email sent to ' + o.email + '.');
        else setMessage({ error: true, text: what + ', but the email to ' + o.email + ' did not go out: write to them by hand.' });
      } catch (e) {
        setConfirm(null);
        setMessage({ error: true, text: 'Could not ' + (accept ? 'accept' : 'decline') + ' the offer: ' + e.message });
        load();
      }
      setBusy(false);
    }
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the offers: ' + error);
    if (!rows) return h('p', { className: 'body-medium' }, 'Loading…');
    var counts = {}; OFFER_TABS.forEach(function (t) { counts[t[0]] = rows.filter(t[2]).length; });
    var visible = rows.filter(OFFER_TABS.filter(function (t) { return t[0] === tab; })[0][2]);
    var empty = rows.length ? 'No offers here.' : 'No offers yet. They arrive here when a buyer confirms an offer on a Best offer listing.';
    var dialog;
    if (confirm) {
      var o = confirm.offer, amount = euro(o.amount_cents), name = o.name || o.slug;
      dialog = confirm.accept
        ? h(Z.Dialog, { open: true, busy: busy, title: 'Accept ' + amount + '?', confirmLabel: 'Accept offer',
            onCancel: function () { setConfirm(null); }, onConfirm: decided },
            h('p', null, name + ' goes Reserved for 48 hours and ' + o.email + ' gets a link by email that puts it in their Bag at ' + amount + ' (+ shipping to ' + regionName(o.country) + '). Not paid in time: it goes back on sale.'))
        // Figma BACKEND → Offers → `Offer - decline dialog` (dialog `field` on, decision 0187): an optional message, added
        // to the email after "This time I'll pass."
        : h(Z.Dialog, { open: true, busy: busy, title: 'Decline ' + amount + '?', confirmLabel: 'Decline offer',
            onCancel: function () { setConfirm(null); }, onConfirm: decided,
            field: h(Z.Input, { variant: 'text-area', label: 'Message to the buyer', optional: true, maxLength: 1000,
              placeholder: 'Optional. It goes in the email after \u201cThis time I\u2019ll pass.\u201d',
              value: declineNote, onChange: function (e) { setDeclineNote(e.target.value); } }) },
            h('p', null, o.email + ' gets a short "not this time" email. ' + name + ' stays as it is.'));
    } else dialog = h(Z.Dialog, { open: false, title: '', confirmLabel: '', onCancel: function () {}, onConfirm: function () {} }, '');
    return h('div', { className: 'admin-section admin-listings' },
      h('h1', { className: 'label-extra-large' }, 'Offers'),
      message ? h('p', { className: 'body-medium' + (message.error ? ' admin-status--error' : ''), role: message.error ? 'alert' : 'status' }, message.text) : null,
      h(Z.Tabs, { value: tab, onValueChange: pickTab, 'aria-label': 'Filter by status' },
        OFFER_TABS.map(function (t) { return h(Z.Tab, { key: t[0], value: t[0], suffix: String(counts[t[0]]), 'aria-controls': 'offers-list' }, t[1]); })),
      h('ul', { id: 'offers-list', className: 'admin-rows' }, visible.length ? visible.map(function (o) {
        var pending = o.state === 'pending', live = o.listing_status === 'available';
        return h(Z.OfferRow, { key: o.id,
          record: { image: thumbOf({ photo_keys: [o.photo_key] }), title: o.name || o.slug, href: '#edit-' + o.listing_id,
            meta: [o.sku, STATUS_LABEL[o.listing_status] || o.listing_status, OFFERS_PRICE].filter(Boolean).join(', '), price: euro(o.amount_cents) },
          buyer: o.email + ', ships to ' + regionName(o.country),
          note: o.note ? '“' + o.note + '”' : null,
          date: dateTime(o.confirmed_at || o.created_at),
          // Accept only while the record is live (one accepted offer per copy at a time: the database checks it too)
          actions: pending ? [
            h(Z.Button, { key: 'a', hierarchy: 'primary', disabled: !live, title: live ? null : 'The record is not live: it can take an offer only while it is.',
              onClick: function () { setConfirm({ offer: o, accept: true }); } }, 'Accept'),
            h(Z.Button, { key: 'd', hierarchy: 'secondary', onClick: function () { setDeclineNote(''); setConfirm({ offer: o, accept: false }); } }, 'Decline')] : null,
          status: pending ? null : offerStatus(o) });
      }) : h('li', { className: 'body-small admin-rows__empty' }, empty)),
      dialog);
  }

  // ── Orders ────────────────────────────────────────────────────────────────
  /* Figma BACKEND → Orders (2322:5367, decision 0100): orders are written by Stripe (stripe-webhook, migration 0021);
     the admin reads them and moves paid → shipped with the tracking number (RLS orders_admin / orders_admin_update).
     Tabs To ship · Shipped · All, newest first. "Check" = orders.attention (a copy not held any more: refund by hand).
     Routes: #orders · #orders/<id> */
  var ORDER_TABS = [
    ['toship', 'To ship', function (o) { return o.status === 'paid'; }],
    ['shipped', 'Shipped', function (o) { return o.status === 'shipped'; }],
    ['all', 'All', function () { return true; }]
  ];
  var ORDER_STATUS = { paid: 'To ship', shipped: 'Shipped', refunded: 'Refunded', cancelled: 'Cancelled' };
  function orderRef(o) { return String(o.id).slice(0, 8).toUpperCase(); }
  function orderStatus(o) { return o.attention && o.status === 'paid' ? 'Check' : ORDER_STATUS[o.status] || o.status; }
  function euro(c) { return c === null || c === undefined ? '' : centsToText(c) + ' €'; }   // as the Listings prices
  function shortDate(t) { return new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short' }); }
  function buyerOf(o) { return o.customer_name || (o.shipping_address && o.shipping_address.name) || o.email; }

  function Orders(props) {
    var mobile = useIsMobile();
    var st = useState(null), rows = st[0], setRows = st[1];
    var er = useState(null), error = er[0], setError = er[1];
    var tb = useState(props.tab || 'toship'), tab = tb[0], setTab = tb[1];
    function pickTab(v) { setTab(v); tabToUrl('#orders', v, 'toship'); }
    useEffect(function () {
      sb.from('orders').select('id,created_at,email,customer_name,shipping_address,total_cents,status,attention')
        .order('created_at', { ascending: false })
        .then(function (res) { if (res.error) setError(res.error.message); else setRows(res.data); });
    }, []);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the orders: ' + error);
    if (!rows) return h('p', { className: 'body-medium' }, 'Loading…');
    var counts = {}; ORDER_TABS.forEach(function (t) { counts[t[0]] = rows.filter(t[2]).length; });
    var filter = ORDER_TABS.filter(function (t) { return t[0] === tab; })[0][2];
    var visible = rows.filter(filter);
    var empty = rows.length ? 'No orders here.' : 'No orders yet. They arrive here when someone pays on Stripe.';
    return h('div', { className: 'admin-section admin-listings' },
      h('h1', { className: 'label-extra-large' }, 'Orders'),
      h(Z.Tabs, { value: tab, onValueChange: pickTab, 'aria-label': 'Filter by status' },
        ORDER_TABS.map(function (t) { return h(Z.Tab, { key: t[0], value: t[0], suffix: String(counts[t[0]]), 'aria-controls': 'orders-table' }, t[1]); })),
      mobile ? h('ul', { id: 'orders-table', className: 'admin-rows' }, visible.length ? visible.map(function (o) {
        // the order ref is the link (Gio 2026-11-24): title = ref, the buyer goes into the meta
        return h(Z.ListingRow, { key: o.id, href: '#orders/' + o.id, title: orderRef(o),
          meta: [buyerOf(o), shortDate(o.created_at), orderStatus(o)].join(', '), price: euro(o.total_cents) });
      }) : h('li', { className: 'body-small admin-rows__empty' }, empty))
      : h('div', { className: 'admin-table-wrap' },
          h('table', { id: 'orders-table', className: 'admin-table body-small' },
            h('thead', null, h('tr', null,
              ['Order', 'Buyer', 'Status', 'Date', 'Total'].map(function (t) { return h('th', { key: t, className: t === 'Order' ? 'num' : t === 'Total' ? 'num price' : '' }, t); }))),
            h('tbody', null, visible.length ? visible.map(function (o) {
              return h('tr', { key: o.id },
                h('td', { className: 'num' }, h('a', { href: '#orders/' + o.id }, orderRef(o))),
                h('td', null, buyerOf(o)),
                h('td', null, orderStatus(o)),
                h('td', null, shortDate(o.created_at)),
                h('td', { className: 'num price' }, euro(o.total_cents)));
            }) : h('tr', null, h('td', { colSpan: 5 }, empty))))));
  }

  function OrderDetail(props) {
    var mobile = useIsMobile();
    var st = useState(null), o = st[0], setO = st[1];
    var er = useState(null), error = er[0], setError = er[1];
    var tr = useState(''), tracking = tr[0], setTracking = tr[1];
    var sv = useState(false), saving = sv[0], setSaving = sv[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var cf = useState(null), confirm = cf[0], setConfirm = cf[1];   // Delete order dialog: { restock: 'yes' | 'no' }
    useEffect(function () {
      sb.from('orders').select('*,items:order_items(price_cents,listing:listings(id,sku,slug,status,custom_title,photo_keys,release:releases(format,lines:release_lines(position,artist,title))))')
        .eq('id', props.id).single()
        .then(function (res) { if (res.error) setError(res.error.message); else { setO(res.data); setTracking(res.data.tracking_number || ''); } });
    }, [props.id]);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not open this order: ' + error);
    if (!o) return h('p', { className: 'body-medium' }, 'Loading…');

    var ref = orderRef(o), a = o.shipping_address || {};
    var address = [a.name || o.customer_name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(' '), a.state, a.country].filter(Boolean).join('\n');
    var records = (o.subtotal_cents === null || o.subtotal_cents === undefined) ? o.total_cents - o.shipping_cents : o.subtotal_cents;
    var test = /^cs_test_/.test(o.stripe_session_id);
    var stripeUrl = o.payment_intent ? 'https://dashboard.stripe.com/' + (test ? 'test/' : '') + 'payments/' + o.payment_intent : null;
    var when = new Date(o.created_at).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    async function setShipped(shipped) {
      if (saving) return;
      if (shipped && !tracking.trim()) { setMessage({ error: true, text: 'Add the tracking number first.' }); return; }
      setSaving(true); setMessage(null);
      var patch = shipped ? { status: 'shipped', tracking_number: tracking.trim() || null } : { status: 'paid' };
      var res = await sb.from('orders').update(patch).eq('id', o.id).select().single();
      setSaving(false);
      if (res.error) { setMessage({ error: true, text: 'Not saved: ' + res.error.message }); return; }
      setO(Object.assign({}, o, res.data));
      if (!shipped) { setMessage({ error: false, text: 'Back to To ship.' }); return; }
      // the email to the buyer (order-shipped, decision 0354): the order confirmation promises it
      try {
        var r = await invoke('order-shipped', { id: o.id });
        if (r && r.emailed) setMessage({ error: false, text: 'Marked as shipped. Email sent to ' + o.email + '.' });
        else setMessage({ error: true, text: 'Marked as shipped, but the email to ' + (o.email || 'the buyer') + ' did not go out: write to them by hand.' });
      } catch (e) {
        setMessage({ error: true, text: 'Marked as shipped, but the email to the buyer did not go out (' + e.message + '): write to them by hand.' });
      }
    }
    async function saveTracking() {
      if (saving) return;
      setSaving(true); setMessage(null);
      var res = await sb.from('orders').update({ tracking_number: tracking.trim() || null }).eq('id', o.id).select().single();
      setSaving(false);
      if (res.error) { setMessage({ error: true, text: 'Not saved: ' + res.error.message }); return; }
      setO(Object.assign({}, o, res.data)); setMessage({ error: false, text: 'Tracking number saved.' });
    }
    function copyAddress() {
      (navigator.clipboard ? navigator.clipboard.writeText(address) : Promise.reject())
        .then(function () { toast('Address copied.'); }, function () { setMessage({ error: true, text: 'Could not copy: select the address and copy it.' }); });
    }

    /* Delete order (decision 0170, migration 0036): the dialog asks what happens to the records still sold by this order.
       Default: back on sale, except on a shipped order (the record left). Stripe is not touched. */
    var soldItems = (o.items || []).filter(function (it) { return it.listing && it.listing.status === 'sold'; });
    function askDelete() { setMessage(null); setConfirm({ restock: o.status === 'shipped' ? 'no' : 'yes' }); }
    async function doDelete() {
      if (saving) return;
      setSaving(true);
      var res = await sb.rpc('admin_delete_order', { p_order: o.id, p_restock: soldItems.length > 0 && confirm.restock === 'yes' });
      setSaving(false);
      if (res.error) { setConfirm(null); setMessage({ error: true, text: 'Not deleted: ' + res.error.message }); return; }
      var back = res.data && res.data.restocked;
      toast('Order ' + ref + ' deleted.' + (back ? ' ' + plural(back, 'record') + ' back on sale.' : ''));
      location.hash = '#orders';
    }

    var shipped = o.status === 'shipped', open = o.status === 'paid';
    var primary = shipped
      ? h(Z.Button, { key: 'ship', hierarchy: 'primary', 'aria-busy': saving || undefined, onClick: saveTracking }, 'Save tracking')
      : h(Z.Button, { key: 'ship', hierarchy: 'primary', disabled: !open || !tracking.trim(), 'aria-busy': saving || undefined, onClick: function () { setShipped(true); } }, 'Mark as shipped');
    var secondary = stripeUrl ? h(Z.Button, { key: 'stripe', hierarchy: 'secondary', href: stripeUrl, target: '_blank', rel: 'noopener' }, 'Open in Stripe') : null;
    var undo = shipped ? h(Z.Button, { key: 'undo', hierarchy: 'secondary', 'aria-busy': saving || undefined, onClick: function () { setShipped(false); } }, 'Mark as not shipped') : null;
    var del = h(Z.Button, { key: 'delete', hierarchy: 'secondary', disabled: saving, onClick: askDelete }, 'Delete order');
    var statusLine = h('p', { className: 'admin-status body-small' + (message && message.error ? ' admin-status--error' : ''), role: 'status' }, message ? message.text : '');

    var dialog;
    if (confirm) {
      var n = soldItems.length;
      dialog = h(Z.Dialog, { open: true, busy: saving, title: 'Delete order ' + ref + '?', confirmLabel: 'Delete order',
        onCancel: function () { setConfirm(null); }, onConfirm: doDelete,
        choices: n ? h(Z.RadioGroup, { legend: 'What happens to the records', hideLegend: true, value: confirm.restock,
          onValueChange: function (v) { setConfirm({ restock: v }); } },
          h(Z.Radio, { value: 'yes', label: 'Put ' + plural(n, 'record') + ' back on sale' }),
          h(Z.Radio, { value: 'no', label: 'Keep ' + plural(n, 'record') + ' sold' })) : null },
        h('p', null, 'It goes from Orders and from the buyer’s account. ' + (stripeUrl ? 'Stripe keeps the payment: refund it there if needed. ' : '') +
          (n ? '' : 'Its records are not sold any more and stay as they are. ') + 'It cannot be undone.'));
    } else dialog = h(Z.Dialog, { open: false, title: '', confirmLabel: '', onCancel: function () {}, onConfirm: function () {} }, '');

    var main = h('div', { className: 'admin-main' },
      h('h1', { className: 'label-extra-large' }, 'Order ' + ref),
      h('p', { className: 'body-small' }, [when, 'Paid', orderStatus(o)].filter(function (x, i, all) { return all.indexOf(x) === i; }).join(', ')),
      o.attention ? h(Z.Alert, null, o.attention) : null,
      h('section', { className: 'admin-order__records', 'aria-labelledby': 'order-records' },
        h('h2', { id: 'order-records', className: 'label-medium' }, 'Records'),
        h('ul', { className: 'admin-rows' }, (o.items || []).map(function (it) {
          var l = it.listing || {};
          return h(Z.ListingRow, { key: l.id, href: '#edit-' + l.id, title: nameOf(l), image: thumbOf(l),
            meta: [l.sku, l.release && l.release.format, STATUS_LABEL[l.status] || l.status].filter(Boolean).join(', '),
            price: euro(it.price_cents) });
        }))),
      h('div', { className: 'admin-order__details' },
        h(Z.OrderBlock, { title: 'Ship to', action: h(Z.Button, { hierarchy: 'secondary', onClick: copyAddress }, 'Copy address') }, address),
        h(Z.OrderBlock, { title: 'Total' }, ['Records: ' + euro(records), 'Shipping: ' + euro(o.shipping_cents), 'Total paid: ' + euro(o.total_cents)].join('\n')),
        h(Z.OrderBlock, { title: 'Buyer', action: h(Z.Button, { hierarchy: 'secondary', href: 'mailto:' + o.email + '?subject=' + encodeURIComponent('Your order ' + ref) }, 'Write to buyer') }, o.email),
        h(Z.OrderBlock, { title: 'Payment' }, ['Stripe' + (test ? ' test mode' : ''), o.status === 'refunded' ? 'Refunded' : null].filter(Boolean).join('\n'))));

    // required to mark as shipped: the email to the buyer always carries it (decision 0354)
    var trackingField = h(Z.Input, { id: 'tracking', label: 'Tracking number', value: tracking, required: true,
      supportText: shipped ? 'Saved with the order.' : 'Needed to mark as shipped: it goes in the email to the buyer.', onChange: function (e) { setTracking(e.target.value); } });
    var side = h('aside', { className: 'admin-side' },
      trackingField,
      // Figma Orders → Order: Delete order is the last button of the panel; on mobile it sits under the tracking field
      mobile ? del : h(Z.ActionPanel, null, primary, undo, secondary, del),
      mobile ? null : statusLine);
    return h('div', { className: 'admin-page admin-page--edit' }, main, side,
      mobile ? h(Z.ActionBar, { status: statusLine }, primary, undo || secondary) : null, dialog);
  }

  // ── Sell again ────────────────────────────────────────────────────────────
  /* Figma BACKEND → Create › "Edit listing, sold, side" (decision 0100, Gio 2026-11-15): a sold copy can be put on
     sale again as a twin: a NEW listing (new SKU from the trigger of 0020, its own slug) of the same release (same
     pressing: lines, samples, label), with the sold copy's price, conditions, notes and photos, as a draft. The sold
     listing stays sold (its order keeps pointing at it). Then the form opens on the twin to adjust and publish. */
  async function sellAgain(id) {
    var src = await sb.from('listings').select('*').eq('id', id).single();
    if (src.error) throw new Error(src.error.message);
    var l = src.data, base = (l.slug || 'record').replace(/-\d+$/, '');
    var taken = await sb.from('listings').select('slug').like('slug', base + '%');
    if (taken.error) throw new Error(taken.error.message);
    var used = {}; (taken.data || []).forEach(function (r) { used[r.slug] = true; });
    var n = 2; while (used[base + '-' + n]) n++;
    var row = { slug: base + '-' + n, release_id: l.release_id, section: l.section, status: 'draft', price_mode: l.price_mode || 'fixed', price_cents: l.price_cents,
      currency: l.currency, condition_media: l.condition_media, condition_media_b: l.condition_media_b, sleeve_type: l.sleeve_type,
      condition_sleeve: l.condition_sleeve, condition_notes: l.condition_notes, notes: l.notes, photo_keys: l.photo_keys,
      weight_g: l.weight_g, custom_title: l.custom_title, bargain: !!l.bargain };
    var res = await sb.from('listings').insert(row).select('id,sku').single();
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  // ── Attributes ────────────────────────────────────────────────────────────
  /* Figma BACKEND → Attributes (2123:2053, Gio 2026-11-10, decision 0034): one page with tabs Artists · Labels ·
     Genres · Tags (count = tab suffix, 0029), same grammar as Listings (toolbar, bulk bar always rendered, table
     whose first column selects). Each entity has its own page (same layout as Create listing). Database: migration
     0012 (admin_attributes, admin_entity, admin_save_entity, admin_replace_entity, admin_merge_entities, admin_delete_entities).
     Routes: #attributes/<kind> · #attributes/<kind>/<id> · #attributes/<kind>/new */
  var KINDS = [
    { key: 'artist', list: 'artists', tab: 'Artists', one: 'artist', aliases: true, discogs: true, split: true, search: 'Search name or spelling' },
    { key: 'label', list: 'labels', tab: 'Labels', one: 'label', aliases: true, discogs: true, split: false, search: 'Search name or spelling' },
    { key: 'genre', list: 'genres', tab: 'Genres', one: 'genre', aliases: false, discogs: false, split: true, search: 'Search genres', links: 'release_genres', col: 'genre_id' },
    { key: 'tag', list: 'tags', tab: 'Tags', one: 'tag', aliases: false, discogs: false, split: true, search: 'Search tags', links: 'release_tags', col: 'tag_id' }
  ];
  function kindOf(key) {
    if (key === 'subgenre') key = 'genre';   // links saved before 0048
    return KINDS.filter(function (k) { return k.key === key; })[0] || KINDS[0];
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function quoted(list) {
    var names = list.slice(0, 5).map(function (x) { return '“' + x + '”'; });
    if (list.length > 5) return names.join(', ') + ' and ' + (list.length - 5) + ' more';
    return names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
  }
  // a database error "field: message" → { field, text }
  function fieldError(msg) { var m = /^(name|slug|discogs_id|parent_id|contains): (.*)$/.exec(msg || ''); return m ? { field: m[1], text: cap(m[2]) + '.' } : null; }
  // Merge: pre-selected = the one with a Discogs ID, then the most records (Figma notes)
  function bestToKeep(rows) {
    return rows.slice().sort(function (a, b) { return (b.discogs_id ? 1 : 0) - (a.discogs_id ? 1 : 0) || b.records - a.records; })[0];
  }

  function Attributes(props) {
    var mobile = useIsMobile();
    var kind = kindOf(props.kind);
    var st = useState(null), data = st[0], setData = st[1];
    var er = useState(null), error = er[0], setError = er[1];
    var qs = useState(''), query = qs[0], setQuery = qs[1];
    var se = useState([]), selected = se[0], setSelected = se[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var cf = useState(null), confirm = cf[0], setConfirm = cf[1];
    var kp = useState(null), keep = kp[0], setKeep = kp[1];

    function load() {
      return sb.rpc('admin_attributes').then(function (res) { if (res.error) setError(res.error.message); else setData(res.data); });
    }
    // hidden in the shop (decision 0297, migration 0062): genres and tags only; a failed read only hides the column
    var hd = useState(null), hiddenIds = hd[0], setHiddenIds = hd[1];
    useEffect(function () {
      Promise.all([sb.from('genres').select('id,hidden'), sb.from('tags').select('id,hidden')]).then(function (res) {
        if (res[0].error || res[1].error) return;
        var o = {}; res[0].data.concat(res[1].data).forEach(function (x) { if (x.hidden) o[x.id] = true; });
        setHiddenIds(o);
      });
    }, []);
    function setShown(r, shown) {
      var was = hiddenIds, next = Object.assign({}, hiddenIds); if (shown) delete next[r.id]; else next[r.id] = true;
      setHiddenIds(next);
      sb.from(kind.list).update({ hidden: !shown }).eq('id', r.id).then(function (res) {
        if (res.error) { setHiddenIds(was); setMessage({ error: true, text: 'Not changed: ' + res.error.message }); return; }
        sb.rpc('mark_site_build');
        toast('“' + r.name + '” is ' + (shown ? 'shown' : 'hidden') + ' in the shop. Live in about 2 minutes.');
      });
    }
    useEffect(function () { load(); }, []);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the attributes: ' + error);
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');

    var rows = data[kind.list] || [];
    var q = query.trim().toLowerCase();
    var visible = q ? rows.filter(function (r) {
      return r.name.toLowerCase().indexOf(q) >= 0 || (r.aliases || []).some(function (a) { return a.toLowerCase().indexOf(q) >= 0; });
    }) : rows;
    var picked = visible.filter(function (r) { return selected.indexOf(r.id) >= 0; });
    var allOn = visible.length > 0 && picked.length === visible.length;
    var someOn = picked.length > 0 && !allOn;

    function pickTab(v) { setSelected([]); setMessage(null); setQuery(''); location.hash = '#attributes/' + v; }
    function toggle(id, on) { setSelected(function (cur) { return on ? cur.concat([id]) : cur.filter(function (x) { return x !== id; }); }); }
    function toggleAll() { setSelected(allOn ? [] : visible.map(function (r) { return r.id; })); }

    function askDelete() {
      var free = picked.filter(function (r) { return !r.records; }), linked = picked.filter(function (r) { return r.records; });
      if (!free.length) {
        setMessage({ error: true, text: (picked.length === 1 ? '“' + picked[0].name + '” is' : 'All of them are') +
          ' on records: open ' + (picked.length === 1 ? 'it' : 'each one') + ' and use Replace with to move the records first.' });
        return;
      }
      setConfirm({ action: 'delete', free: free, linked: linked });
    }
    function askMerge() {
      setKeep(bestToKeep(picked).id);
      setConfirm({ action: 'merge', rows: picked });
    }
    async function confirmed() {
      var c = confirm;
      setBusy(true);
      var res = c.action === 'delete'
        ? await sb.rpc('admin_delete_entities', { p_kind: kind.key, p_ids: c.free.map(function (r) { return r.id; }) })
        : await sb.rpc('admin_merge_entities', { p_kind: kind.key, p_keep: keep, p_others: c.rows.filter(function (r) { return r.id !== keep; }).map(function (r) { return r.id; }) });
      setBusy(false);
      setConfirm(null);
      if (res.error) { setMessage({ error: true, text: 'Nothing changed: ' + res.error.message }); return; }
      setSelected([]);
      await load();
      if (c.action === 'delete') {
        var gone = res.data.deleted.length, skipped = res.data.skipped.length;
        setMessage(null);
        toast((gone === 1 ? '“' + c.free[0].name + '” deleted.' : plural(gone, kind.one) + ' deleted.') +
          (skipped ? ' ' + plural(skipped, kind.one) + ' skipped (on records).' : ''));
      } else {
        var kept = c.rows.filter(function (r) { return r.id === keep; })[0];
        setMessage(null);
        toast(plural(c.rows.length - 1, kind.one) + ' merged into “' + kept.name + '”.' +
          (kind.key === 'genre' || kind.key === 'tag' ? ' The shop updates in about 2 minutes.' : ''));
      }
    }

    var bar = h('div', { className: 'admin-bulk' },
      h('p', { className: 'admin-bulk__count body-medium', 'aria-live': 'polite' }, picked.length + ' selected'),
      picked.length
        ? h('div', { className: 'admin-bulk__actions' },
            picked.length > 1 ? h(Z.Button, { hierarchy: 'secondary', 'aria-busy': busy || undefined, onClick: busy ? undefined : askMerge }, 'Merge') : null,
            h(Z.Button, { hierarchy: 'secondary', 'aria-busy': busy || undefined, onClick: busy ? undefined : askDelete }, 'Delete'))
        : null,
      h('div', { className: 'admin-bulk__message', role: 'status', hidden: !!picked.length },
        message ? h('span', { className: 'body-medium' + (message.error ? ' admin-status--error' : '') }, message.text) : null));

    var dialog;
    if (confirm && confirm.action === 'delete') {
      var n = confirm.free.length, sk = confirm.linked;
      var body = quoted(confirm.free.map(function (r) { return r.name; })) + (n === 1 ? ' is' : ' are') + ' removed. ' +
        (n === 1 ? 'It is' : 'They are') + ' not on any record.';
      if (sk.length) body += ' ' + quoted(sk.map(function (r) { return r.name; })) + (sk.length === 1 ? ' is' : ' are') + ' skipped: ' +
        (sk.length === 1 ? 'it is' : 'they are') + ' on records. Open ' + (sk.length === 1 ? 'it' : 'each one') + ' and use Replace with to move ' + (sk.length === 1 ? 'them' : 'their records') + ' first.';
      dialog = h(Z.Dialog, { open: true, busy: busy, title: 'Delete ' + plural(n, kind.one) + '?', confirmLabel: 'Delete ' + plural(n, kind.one),
        onCancel: function () { setConfirm(null); }, onConfirm: confirmed }, h('p', null, body));
    } else if (confirm && confirm.action === 'merge') {
      var m = confirm.rows.length, others = m - 1;
      dialog = h(Z.Dialog, { open: true, busy: busy, title: 'Merge ' + plural(m, kind.one) + '?', confirmLabel: 'Merge ' + plural(m, kind.one),
        onCancel: function () { setConfirm(null); }, onConfirm: confirmed,
        choices: h(Z.RadioGroup, { legend: 'Keep which ' + kind.one, hideLegend: true, value: keep, onValueChange: setKeep },
          confirm.rows.map(function (r) {
            return h(Z.Radio, { key: r.id, value: r.id, label: [r.name, plural(r.records, 'record')].concat(r.discogs_id ? ['Discogs ' + r.discogs_id] : []).join(', ') });
          })) },
        h('p', null, 'Keep one. ' + (others === 1 ? 'The other’s records move' : 'The others’ records move') + ' to it' +
          (kind.aliases ? ', ' + (others === 1 ? 'its name and spellings become' : 'their names and spellings become') + ' aliases' : '') +
          ', then ' + (others === 1 ? 'it is' : 'they are') + ' deleted.'));
    } else dialog = h(Z.Dialog, { open: false, title: '', confirmLabel: '', onCancel: function () {}, onConfirm: function () {} }, '');

    // genre families (decision 0282): the genre each genre is inside
    var nameById = {};
    rows.forEach(function (r) { nameById[r.id] = r.name; });
    var insideOf = function (r) { return kind.key === 'genre' && r.parent_id ? nameById[r.parent_id] || null : null; };
    var canHide = !kind.aliases && !!hiddenIds;
    var shopBox = function (r) { return h(Z.Toggle, { id: 'shop-' + r.id, hideLabel: !mobile, label: mobile ? 'In the shop' : 'Show ' + r.name + ' in the shop', 'aria-label': mobile ? 'Show ' + r.name + ' in the shop' : undefined, checked: !hiddenIds[r.id], onChange: function (e) { setShown(r, e.target.checked); } }); };
    var cols = kind.aliases ? ['Name', 'Also written as', 'Discogs', 'Records'] : (kind.key === 'genre' ? ['Name', 'Inside'] : ['Name']).concat(canHide ? ['In the shop'] : [], ['Records']);
    return h('div', { className: 'admin-section admin-listings' },
      h('h1', { className: 'label-extra-large' }, 'Attributes'),
      h(Z.Tabs, { value: kind.key, onValueChange: pickTab, 'aria-label': 'Attribute type' },
        KINDS.map(function (k) { return h(Z.Tab, { key: k.key, value: k.key, suffix: String((data[k.list] || []).length), 'aria-controls': 'attributes-table' }, k.tab); })),
      h('div', { className: 'admin-toolbar' },
        h(Z.Input, { className: 'admin-toolbar__search', variant: 'search', 'aria-label': kind.search, placeholder: kind.search, value: query,
          onChange: function (e) { setQuery(e.target.value); setSelected([]); } }),
        h(Z.Button, { hierarchy: 'secondary', href: '#attributes/' + kind.key + '/new' }, 'New ' + kind.one)),
      mobile ? h('ul', { id: 'attributes-table', className: 'admin-rows' }, visible.length ? visible.map(function (r) {
        var meta = (kind.aliases ? [(r.aliases || []).length ? 'Also ' + r.aliases.join(', ') : null, r.discogs_id ? 'Discogs ' + r.discogs_id : null] : [])
          .concat([insideOf(r) ? 'In ' + insideOf(r) : null, plural(r.records, 'record')]).filter(Boolean).join(', ');
        return h(Z.ListingRow, { key: r.id, href: '#attributes/' + kind.key + '/' + r.id, title: r.name, meta: meta, status: canHide ? shopBox(r) : null,
          select: h(Z.Checkbox, { id: 'select-' + r.id, hideLabel: true, label: 'Select ' + r.name,
            checked: selected.indexOf(r.id) >= 0, onChange: function (e) { toggle(r.id, e.target.checked); } }) });
      }) : h('li', { className: 'body-small admin-rows__empty' }, q ? 'Nothing matches “' + query.trim() + '”.' : 'No ' + kind.list + ' yet.')) : bar,
      mobile ? bar : h('div', { className: 'admin-table-wrap' },
        h('table', { id: 'attributes-table', className: 'admin-table body-small' },
          h('thead', null, h('tr', null,
            h('th', { className: 'select' }, visible.length ? h(Z.Checkbox, { id: 'select-all', hideLabel: true, label: 'Select all', checked: allOn, indeterminate: someOn, onChange: toggleAll }) : null),
            cols.map(function (t) { return h('th', { key: t, className: t === 'Records' ? 'num price' : '' }, t); }))),
          h('tbody', null, visible.length ? visible.map(function (r) {
            return h('tr', { key: r.id },
              h('td', { className: 'select' }, h(Z.Checkbox, { id: 'select-' + r.id, hideLabel: true, label: 'Select ' + r.name,
                checked: selected.indexOf(r.id) >= 0, onChange: function (e) { toggle(r.id, e.target.checked); } })),
              h('td', null, h('a', { href: '#attributes/' + kind.key + '/' + r.id }, r.name)),
              kind.aliases ? h('td', null, (r.aliases || []).join(', ') || '—') : null,
              kind.aliases ? h('td', { className: 'num' }, r.discogs_id || '—') : null,
              kind.key === 'genre' ? h('td', null, insideOf(r) || '—') : null,
              canHide ? h('td', null, shopBox(r)) : null,
              h('td', { className: 'num price' }, r.records));
          }) : h('tr', null, h('td', { colSpan: cols.length + 1 }, q ? 'Nothing matches “' + query.trim() + '”.' : 'No ' + kind.list + ' yet.'))))),
      dialog);
  }

  /* Figma BACKEND → Attributes › Genre - desktop · edit · records checklist (2523:1736), decision 0168: on a genre or
     tag page every copy in the catalog (archived ones left out) is a ListingRow with a checkbox. Checked = its release
     has the attribute; ticking saves at once (release_genres / release_tags, admin RLS), then the shop rebuilds when a
     copy of that release is public. Genres and tags belong to the release: copies of the same release tick together.
     Order: the ones that have it first (as loaded, so rows never jump while ticking), then Gio's shop order (0129). */
  function RecordChecklist(props) {
    var kind = props.kind;
    var ls = useState(null), rows = ls[0], setRows = ls[1];
    var os = useState(null), on = os[0], setOn = os[1];          // { release_id: true }
    var er = useState(null), error = er[0], setError = er[1];
    var qs = useState(''), query = qs[0], setQuery = qs[1];
    var bs = useState({}), busy = bs[0], setBusy = bs[1];        // { release_id: true } while saving

    useEffect(function () {
      Promise.all([
        sb.from('listings').select('id,sku,slug,status,reserved_until,published_at,section,custom_title,photo_keys,release_id,sort_order,created_at,release:releases(lines:release_lines(position,artist,title))')
          .neq('status', 'archived').order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
        sb.from(kind.links).select('release_id').eq(kind.col, props.id)
      ]).then(function (res) {
        var bad = res[0].error || res[1].error;
        if (bad) { setError(bad.message); return; }
        var have = {};
        res[1].data.forEach(function (x) { have[x.release_id] = true; });
        var list = res[0].data;
        setRows(list.filter(function (r) { return have[r.release_id]; }).concat(list.filter(function (r) { return !have[r.release_id]; })));
        setOn(have);
      });
    }, []);
    var count = rows && on ? rows.filter(function (r) { return on[r.release_id]; }).length : 0;
    useEffect(function () { if (rows) props.onCount(count); }, [count, rows]);

    async function toggle(r, value) {
      var rel = r.release_id;
      if (busy[rel]) return;
      setBusy(function (b) { var x = Object.assign({}, b); x[rel] = true; return x; });
      setOn(function (cur) { var x = Object.assign({}, cur); if (value) x[rel] = true; else delete x[rel]; return x; });
      var res;
      if (value) {
        // last in the release's list (position ≥ 1): the order of the chips on the PDP
        var last = await sb.from(kind.links).select('position').eq('release_id', rel).order('position', { ascending: false }).limit(1);
        var row = { release_id: rel, position: ((last.data || [])[0] || { position: 0 }).position + 1 };
        row[kind.col] = props.id;
        res = last.error ? last : await sb.from(kind.links).insert(row);
      } else {
        res = await sb.from(kind.links).delete().eq('release_id', rel).eq(kind.col, props.id);
      }
      if (!res.error && kind.key === 'genre') res = await sb.rpc('sync_genres', { p_release_ids: [rel] });   // releases.genres mirrors them
      var copies = rows.filter(function (x) { return x.release_id === rel; });
      var isPublic = copies.some(function (x) { return x.status !== 'draft'; });
      if (!res.error && isPublic) await sb.rpc('mark_site_build');
      setBusy(function (b) { var x = Object.assign({}, b); delete x[rel]; return x; });
      if (res.error) {
        setOn(function (cur) { var x = Object.assign({}, cur); if (value) delete x[rel]; else x[rel] = true; return x; });
        toast('Not saved: ' + res.error.message);
        return;
      }
      var others = copies.length - 1;
      toast((value ? '“' + props.name + '” added to ' : '“' + props.name + '” removed from ') + '“' + nameOf(r) + '”' +
        (others ? ' and its other ' + plural(others, 'copy', 'copies') : '') + '.' + (isPublic ? ' The shop updates in about 2 minutes.' : ''));
    }

    var head = h('h2', { id: 'records-title', className: 'label-medium' }, 'Records ' + count);
    if (error) return h('section', { className: 'admin-section', 'aria-labelledby': 'records-title' }, head,
      h('p', { className: 'body-small admin-status--error', role: 'alert' }, 'Could not load the catalog: ' + error));
    if (!rows) return h('section', { className: 'admin-section', 'aria-labelledby': 'records-title' }, head, h('p', { className: 'body-small' }, 'Loading…'));

    var q = query.trim().toLowerCase();
    var visible = q ? rows.filter(function (r) { return nameOf(r).toLowerCase().indexOf(q) >= 0 || String(r.sku).indexOf(q) >= 0; }) : rows;
    return h('section', { className: 'admin-section', 'aria-labelledby': 'records-title' }, head,
      h('p', { className: 'body-small' }, 'Tick a record to give it this ' + kind.one + ', untick to remove it. Each change is saved at once; the shop updates in about 2 minutes.'),
      h(Z.Input, { variant: 'search', 'aria-label': 'Search records', placeholder: 'Search records', value: query,
        onChange: function (e) { setQuery(e.target.value); } }),
      h('ul', { className: 'admin-rows', 'aria-label': 'Records with ' + kind.one + ' “' + props.name + '”' }, visible.length ? visible.map(function (r) {
        return h(Z.ListingRow, { key: r.id, href: '#edit-' + r.id, title: nameOf(r), image: thumbOf(r),
          meta: [r.sku, statusText(r), r.section].filter(Boolean).join(', '),
          select: h(Z.Checkbox, { id: 'has-' + r.id, hideLabel: true, label: props.name + ' on ' + nameOf(r) + ' (' + r.sku + ')',
            checked: !!on[r.release_id], 'aria-busy': busy[r.release_id] || undefined,
            onChange: function (e) { toggle(r, e.target.checked); } }) });
      }) : h('li', { className: 'body-small admin-rows__empty' }, q ? 'Nothing matches “' + query.trim() + '”.' : 'No records yet.')));
  }

  /* Figma BACKEND → Attributes › Artist - desktop, edit (2123:3216) and · split confirm (2123:4664) */
  function AttributeForm(props) {
    var mobile = useIsMobile();
    var kind = kindOf(props.kind), isNew = props.id === 'new';
    var st = useState(null), f = st[0], setF = st[1];
    var ls = useState(null), lists = ls[0], setLists = ls[1];
    var rs = useState([]), records = rs[0], setRecords = rs[1];
    var cs = useState(0), n = cs[0], setCount = cs[1];   // records = listings on it (from the database, not from the loaded rows)
    var er = useState(null), error = er[0], setError = er[1];
    var fe = useState({}), errors = fe[0], setErrors = fe[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var sv = useState(false), saving = sv[0], setSaving = sv[1];
    var rp = useState([]), replace = rp[0], setReplace = rp[1];
    var cf = useState(null), confirm = cf[0], setConfirm = cf[1];
    var slugTouched = useRef(!isNew);

    useEffect(function () {
      sb.rpc('admin_attributes').then(function (res) { if (!res.error) setLists(res.data); });
      if (isNew) { setF({ name: '', slug: '', discogs: '', aliases: [], parent: [], sublabels: [], contains: [] }); return; }
      sb.rpc('admin_entity', { p_kind: kind.key, p_id: props.id }).then(function (res) {
        if (res.error) { setError(res.error.message); return; }
        var e = res.data;
        setF({ name: e.name, slug: e.slug, discogs: e.discogs_id ? String(e.discogs_id) : '',
               aliases: (e.aliases || []).map(function (a) { return { id: null, name: a }; }),
               parent: e.parent ? [{ id: e.parent.id, name: e.parent.name }] : [], sublabels: e.sublabels || [],
               contains: (e.contains || []).map(function (x) { return { id: x.id, name: x.name }; }) });
        if (kind.links) return;   // genres and tags: RecordChecklist loads the catalog and reports the count
        setCount(e.listing_ids.length);
        if (e.listing_ids.length) {
          sb.from('listings').select('id,sku,slug,status,reserved_until,custom_title,release:releases(lines:release_lines(position,artist,title))')
            .in('id', e.listing_ids).order('created_at', { ascending: false })
            .then(function (r2) { if (!r2.error) setRecords(r2.data); });
        }
      });
    }, []);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not open this ' + kind.one + ': ' + error);
    if (!f) return h('p', { className: 'body-medium' }, 'Loading…');

    function set(patch) { setF(function (cur) { return Object.assign({}, cur, patch); }); }
    function setName(e) {
      var v = e.target.value;
      set(slugTouched.current ? { name: v } : { name: v, slug: v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') });
    }
    async function save() {
      var e = {};
      if (!f.name.trim()) e.name = 'Enter a name.';
      if (f.discogs.trim() && !/^\d+$/.test(f.discogs.trim())) e.discogs_id = 'Use the number only, e.g. 50582.';
      setErrors(e);
      if (Object.keys(e).length) { setMessage({ error: true, text: 'Check the highlighted fields.' }); return; }
      setSaving(true); setMessage(null);
      var res = await sb.rpc('admin_save_entity', { p_kind: kind.key, p_id: isNew ? null : props.id,
        p: Object.assign({ name: f.name, slug: f.slug, discogs_id: f.discogs.trim(), aliases: f.aliases.map(function (a) { return a.name; }) },
          kind.key === 'label' ? { parent_id: f.parent.length ? f.parent[0].id : null } : {},
          // genre families (decision 0282): the genre it is inside and the genres inside it
          kind.key === 'genre' ? { parent_id: f.parent.length ? f.parent[0].id : null, contains: f.contains.map(function (c) { return c.id; }) } : {}) });
      setSaving(false);
      if (res.error) {
        var fe2 = fieldError(res.error.message);
        if (fe2) { var x = {}; x[fe2.field] = fe2.text; setErrors(x); setMessage({ error: true, text: fe2.text }); }
        else setMessage({ error: true, text: 'Not saved: ' + res.error.message });
        return;
      }
      if (isNew) { location.hash = '#attributes/' + kind.key + '/' + res.data; return; }
      setMessage({ error: false, text: 'Saved.' + (kind.key === 'genre' || kind.key === 'tag' || kind.key === 'label' ? ' The shop updates in about 2 minutes.' : '') });
    }
    async function doDelete() {
      setSaving(true);
      var res = await sb.rpc('admin_delete_entities', { p_kind: kind.key, p_ids: [props.id] });
      setSaving(false); setConfirm(null);
      if (res.error) { setMessage({ error: true, text: 'Not deleted: ' + res.error.message }); return; }
      if (!res.data.deleted.length) { setMessage({ error: true, text: 'Not deleted: it is on records.' }); return; }
      location.hash = '#attributes/' + kind.key;
    }
    async function doReplace() {
      setSaving(true);
      // a new name typed in Replace with is created first (same as in Create listing)
      var ids = [];
      for (var i = 0; i < replace.length; i++) {
        if (replace[i].id) { ids.push(replace[i].id); continue; }
        var c = await sb.rpc('admin_save_entity', { p_kind: kind.key, p_id: null, p: { name: replace[i].name } });
        if (c.error) { setSaving(false); setConfirm(null); setMessage({ error: true, text: 'Nothing changed: ' + c.error.message }); return; }
        ids.push(c.data);
      }
      var res = await sb.rpc('admin_replace_entity', { p_kind: kind.key, p_id: props.id, p_targets: ids });
      setSaving(false); setConfirm(null);
      if (res.error) { setMessage({ error: true, text: 'Nothing changed: ' + res.error.message }); return; }
      location.hash = '#attributes/' + kind.key + '/' + ids[0];
    }

    var options = lists ? (lists[kind.list] || []).filter(function (x) { return x.id !== props.id; })
      .map(function (x) { return { id: x.id, name: x.name, aliases: x.aliases || [] }; }) : null;
    var title = isNew ? 'New ' + kind.one : (f.name.trim() || cap(kind.one));
    // label families (decision 0238): the parent can be any label but this one and its sublabels (no loops)
    var parentOptions = null;
    if (kind.key === 'label' && lists) {
      var all = lists.labels || [], below = {};
      below[props.id] = true;
      for (var grew = true; grew;) {
        grew = false;
        all.forEach(function (x) { if (x.parent_id && below[x.parent_id] && !below[x.id]) { below[x.id] = true; grew = true; } });
      }
      parentOptions = all.filter(function (x) { return !below[x.id]; })
        .map(function (x) { return { id: x.id, name: x.name, aliases: x.aliases || [] }; });
    }
    // genre families (decision 0282): a genre can be inside one genre and contain others. Not offered: itself, as
    // parent the genres below it, as contained the genres above it (no loops); a pick in one field leaves the other
    var insideOptions = null, containsOptions = null;
    if (kind.key === 'genre' && lists) {
      var gs = lists.genres || [], under = {}, above = {}, byId = {};
      gs.forEach(function (x) { byId[x.id] = x; });
      under[props.id] = true;
      for (var more = true; more;) {
        more = false;
        gs.forEach(function (x) { if (x.parent_id && under[x.parent_id] && !under[x.id]) { under[x.id] = true; more = true; } });
      }
      f.contains.forEach(function (c) { under[c.id] = true; });
      var up = f.parent.length ? f.parent[0].id : null;
      for (var hops = 0; up && !above[up] && hops < 50; hops++) { above[up] = true; up = (byId[up] || {}).parent_id; }
      var opt = function (x) { return { id: x.id, name: x.name, aliases: [] }; };
      insideOptions = gs.filter(function (x) { return !under[x.id]; }).map(opt);
      containsOptions = gs.filter(function (x) { return x.id !== props.id && !above[x.id]; }).map(opt);
    }

    var main = h('div', { className: 'admin-main' },
      h('h1', { className: 'label-extra-large' }, title),
      h('section', { className: 'admin-section' },
        h('div', { className: 'admin-row' },
          h(Z.Input, { className: 'span-8', id: 'name', label: 'Name', value: f.name, onChange: setName, error: errors.name,
            supportText: kind.key === 'artist' || kind.key === 'label' ? 'Official name. The shop shows each record’s credit as printed.' : undefined })),
        kind.aliases ? h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'aliases', label: 'Also written as', optional: true, placeholder: 'Add a spelling',
            options: [], createLabel: 'Add', value: f.aliases, onChange: function (chips) { set({ aliases: chips }); },
            supportText: 'Typing one of these in a listing suggests this ' + kind.one + '.' })) : null,
        h('div', { className: 'admin-row' },
          kind.discogs ? h(Z.Input, { className: 'span-4', id: 'discogs-id', label: 'Discogs ID', optional: true, inputMode: 'numeric',
            value: f.discogs, error: errors.discogs_id, onChange: function (e) { set({ discogs: e.target.value }); } }) : null,
          h(Z.Input, { className: 'span-4', id: 'slug', label: 'Slug', value: f.slug, error: errors.slug,
            onChange: function (e) { slugTouched.current = true; set({ slug: e.target.value }); },
            supportText: f.slug ? 'Page address: /' + kind.list + '/' + f.slug : 'Made from the name on save.' })),
        kind.key === 'label' ? h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'parent', label: 'Parent label', optional: true, multiple: false, allowCreate: false,
            placeholder: 'Search labels', options: parentOptions, value: f.parent, error: errors.parent_id,
            onChange: function (chips) { set({ parent: chips.filter(function (c) { return c.id; }) }); },
            supportText: 'As on Discogs. In the shop, a label link also shows its parent and the other sublabels.' })) : null,
        kind.key === 'genre' ? h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'contains', label: 'Contains', optional: true, allowCreate: false,
            placeholder: 'Search genres', options: containsOptions, value: f.contains, error: errors.contains,
            onChange: function (chips) { set({ contains: chips.filter(function (c) { return c.id; }) }); },
            supportText: 'Genres inside this one. Each stays a genre of its own; in the shop this genre also shows their records. A genre is inside one genre at a time.' })) : null,
        kind.key === 'genre' ? h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'parent', label: 'Inside', optional: true, multiple: false, allowCreate: false,
            placeholder: 'Search genres', options: insideOptions, value: f.parent, error: errors.parent_id,
            onChange: function (chips) { set({ parent: chips.filter(function (c) { return c.id; }) }); },
            supportText: 'The genre that contains this one, if any.' })) : null,
        kind.key === 'label' && f.sublabels.length ? h('div', { className: 'admin-row' },
          h('div', { className: 'span-8' },
            h('h2', { id: 'sublabels-title', className: 'label-medium' }, 'Sublabels ' + f.sublabels.length),
            h('ul', { className: 'admin-links body-small', 'aria-labelledby': 'sublabels-title' }, f.sublabels.map(function (x) {
              return h('li', { key: x.id }, h('a', { href: '#attributes/label/' + x.id }, x.name));
            })))) : null),
      isNew || kind.links ? null : h(Z.Divider),
      isNew || kind.links ? null : h('section', { className: 'admin-section', 'aria-labelledby': 'records-title' },
        h('h2', { id: 'records-title', className: 'label-medium' }, 'Records ' + n),   // Figma: one text "Records 2"
        n ? h('ul', { className: 'admin-links body-small' }, records.map(function (r) {
          return h('li', { key: r.id }, h('a', { href: '#edit-' + r.id }, [String(r.sku), nameOf(r), STATUS_LABEL[effectiveStatus(r)] || r.status].join(', ')));
        })) : h('p', { className: 'body-small' }, 'Not on any record.')),
      isNew || !n ? null : h(Z.Divider),
      isNew || !n ? null : h('section', { className: 'admin-section', 'aria-labelledby': 'replace-title' },
        h('h2', { id: 'replace-title', className: 'label-medium' }, kind.split ? 'Merge or split' : 'Merge'),
        h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'replace', label: 'Replace with', placeholder: 'Type ' + (kind.key === 'artist' ? 'an ' : 'a ') + kind.one,
            multiple: kind.split, options: options, value: replace, onChange: function (chips) { setReplace(chips); },
            supportText: kind.split
              ? 'Moves its records to the ' + kind.list + ' you pick, then deletes it. One ' + kind.one + ' = merge' + (kind.aliases ? ': its name and spellings become aliases' : '') + '. Two or more = split a combined name.'
              : 'Moves its records to the ' + kind.one + ' you pick, then deletes it. Its name and spellings become aliases.' })),
        h('div', null, h(Z.Button, { hierarchy: 'secondary', disabled: saving || !replace.length, onClick: function () { setConfirm('replace'); } }, 'Replace'))));

    var why = n ? 'On ' + plural(n, 'record') + ': ' + (kind.split ? 'merge or split it' : 'merge it into another ' + kind.one) + ' to remove it.' : null;
    var saveBtn = h(Z.Button, { key: 'save', hierarchy: 'primary', disabled: saving, onClick: save }, isNew ? 'Create' : 'Save');
    var otherBtn = isNew ? h(Z.Button, { key: 'cancel', hierarchy: 'secondary', href: '#attributes/' + kind.key }, 'Cancel')
              : h(Z.Button, { key: 'delete', hierarchy: 'secondary', disabled: saving || n > 0, 'aria-describedby': n ? 'delete-why' : undefined,
                  onClick: function () { setConfirm('delete'); } }, 'Delete');
    var statusLine = h('p', { className: 'admin-status body-small' + (message && message.error ? ' admin-status--error' : ''), role: 'status' }, message ? message.text : '');
    // mobile (decision 0089): the two actions in the ActionBar at the bottom, the side content follows the form
    var side = h('aside', { className: 'admin-side' },
      mobile ? null : h(Z.ActionPanel, null, saveBtn, otherBtn),
      why ? h('p', { id: 'delete-why', className: 'body-small' }, why) : null,
      mobile ? null : statusLine);

    var dialog;
    if (confirm === 'delete') {
      dialog = h(Z.Dialog, { open: true, busy: saving, title: 'Delete 1 ' + kind.one + '?', confirmLabel: 'Delete 1 ' + kind.one,
        onCancel: function () { setConfirm(null); }, onConfirm: doDelete }, h('p', null, '“' + f.name + '” is removed. It is not on any record.'));
    } else if (confirm === 'replace') {
      var targets = replace.map(function (x) { return x.name; }), split = replace.length > 1;
      var recText = n !== 1 ? 'Its ' + n + ' records are' : records[0] ? 'Its record “' + nameOf(records[0]) + '” is' : 'Its record is';
      var how = kind.key === 'artist' ? 'credited to' : kind.key === 'label' ? 'moved to' : 'tagged';
      dialog = h(Z.Dialog, { open: true, busy: saving,
        title: (split ? 'Split into ' + plural(replace.length, kind.one) : 'Merge into “' + targets[0] + '”') + '?',
        confirmLabel: split ? 'Split and delete' : 'Merge and delete',
        onCancel: function () { setConfirm(null); }, onConfirm: doReplace },
        h('p', null, recText + ' ' + how + ' ' + quoted(targets) + ', then “' + f.name + '” is deleted.' +
          (!split && kind.aliases ? ' “' + f.name + '” and its spellings become aliases of “' + targets[0] + '”.' : '') +
          (kind.key === 'artist' || kind.key === 'label' ? ' The credit printed on the record does not change.' : ' The shop updates in about 2 minutes.')));
    } else dialog = h(Z.Dialog, { open: false, title: '', confirmLabel: '', onCancel: function () {}, onConfirm: function () {} }, '');

    // genres and tags (0168, amended): the checklist is a column of its own on the right (Figma 2523:1736)
    var checklist = !isNew && kind.links ? h('div', { className: 'admin-records' },
      h(RecordChecklist, { kind: kind, id: props.id, name: f.name, onCount: setCount })) : null;
    return h('div', { className: 'admin-page admin-page--attribute' + (checklist ? ' admin-page--records' : '') }, main, side, checklist,
      mobile ? h(Z.ActionBar, { status: statusLine }, saveBtn, otherBtn) : null, dialog);
  }

  // ── Collections ───────────────────────────────────────────────────────────
  /* Figma BACKEND → Collections (decision 0174, migration 0038): curated groups of records shown as cards on the home
     and as their own page /collections/<slug>/. A collection = name + slug + rules (Years, Genres, Tags: they add up,
     a record is in when it matches any value of any rule, decision 0359) + "Show on the home". The list is in the order of the cards: drag & drop (or
     ↑ ↓ on the handle) with the admin's one drag logic (useDragOrder, 0129); the whole order is saved at once
     (admin_order_collections). Which records match = packages/collections (window.HighmuzikCollections), the same file as
     the shop build. Writes go straight to the table (admin RLS); a trigger rebuilds the shop.
     Routes: #collections · #collections/<id> · #collections/new */
  var CR = window.HighmuzikCollections;
  // the copies the shop's collection pages can show: sale, public (available, reserved, sold), as the shop build
  var SHOP_STATES = ['available', 'reserved', 'sold'];
  function loadCatalogForCollections() {
    return sb.from('listings').select('id,sku,slug,status,reserved_until,section,custom_title,photo_keys,sort_order,created_at,' +
      'release:releases(id,year,year_precision,genres,lines:release_lines(position,artist,title),tag_rows:release_tags(tag:tags(name)))')
      .neq('status', 'archived').neq('section', 'personal').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
  }
  // genres = the genres table with parent_id: a record also counts for the genres that contain its own (decision 0282)
  function recordOf(row, genres) {
    var r = row.release || {};
    return { id: r.id, year: r.year, year_precision: r.year_precision, genres: CR.withParents(r.genres || [], genres),
      tags: (r.tag_rows || []).map(function (t) { return t.tag && t.tag.name; }).filter(Boolean) };
  }
  function inShop(row) { return row.section === 'sale' && SHOP_STATES.indexOf(effectiveStatus(row)) >= 0; }
  function loadNames() {
    return Promise.all([sb.from('genres').select('id,name,parent_id').order('name'), sb.from('tags').select('id,name').order('name')]);
  }

  function Collections() {
    var mobile = useIsMobile();
    var st = useState(null), data = st[0], setData = st[1];   // { rows, genres, tags, catalog }
    var er = useState(null), error = er[0], setError = er[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    function load() {
      return Promise.all([sb.from('collections').select('*').order('sort_order').order('created_at'), loadNames(), loadCatalogForCollections()])
        .then(function (res) {
          var bad = res[0].error || res[1][0].error || res[1][1].error || res[2].error;
          if (bad) { setError(bad.message); return; }
          setData({ rows: res[0].data, genres: res[1][0].data, tags: res[1][1].data, catalog: res[2].data.filter(inShop) });
        });
    }
    useEffect(function () { load(); }, []);
    var rows = data ? data.rows : [];
    var resolved = data ? rows.map(function (r) { return CR.resolve(r, data.genres, data.tags); }) : [];
    function countOf(c) { return data.catalog.filter(function (x) { return CR.matches(c, recordOf(x, data.genres)); }).length; }
    function move(from, to) {
      var next = rows.slice(); var it = next.splice(from, 1)[0]; next.splice(to, 0, it);
      setData(Object.assign({}, data, { rows: next }));   // at once on screen
      sb.rpc('admin_order_collections', { p_ids: next.map(function (r) { return r.id; }) }).then(function (res) {
        if (res.error) { setMessage({ error: true, text: 'Order not saved: ' + res.error.message }); load(); }
        else setMessage({ error: false, text: 'Order saved. The shop updates in about 2 minutes.' });
      });
    }
    // "On home" toggle in the list (decision 0361): applies at once, as the edit page's "Show on the home" after Save
    function setOnHome(c, on) {
      setData(function (cur) { return Object.assign({}, cur, { rows: cur.rows.map(function (r) { return r.id === c.id ? Object.assign({}, r, { on_home: on }) : r; }) }); });
      sb.from('collections').update({ on_home: on }).eq('id', c.id).then(function (res) {
        if (res.error) { setMessage({ error: true, text: 'Not saved: ' + res.error.message }); load(); }
        else setMessage({ error: false, text: c.name + (on ? ' is on the home.' : ' is off the home.') + ' The shop updates in about 2 minutes.' });
      });
    }
    var d = Z.useDragOrder({ count: rows.length, onMove: move,
      keyOf: function (i) { return rows[i].id; }, nameOf: function (i) { return rows[i].name; } });
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the collections: ' + error);
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');

    function handle(r, i) { return h(Z.DragHandle, { index: d.slot(i).pos, count: rows.length, onMove: d.keyboardMove, name: r.name }); }
    function homeBox(c) {
      return h(Z.Toggle, { id: 'home-' + c.id, hideLabel: !mobile, label: mobile ? 'On home' : 'Show ' + c.name + ' on the home',
        'aria-label': mobile ? 'Show ' + c.name + ' on the home' : undefined, checked: c.on_home !== false,
        onChange: function (e) { setOnHome(c, e.target.checked); } });
    }
    var empty = 'No collections yet.';
    var list = mobile
      ? h('ul', Object.assign({ className: 'admin-rows admin-sortable' }, d.listProps), resolved.length ? resolved.map(function (c, i) {
          return h(Z.ListingRow, Object.assign({ key: c.id, href: '#collections/' + c.id, title: c.name, handle: handle(c, i),
            meta: [CR.summary(c) || 'No rules', plural(countOf(c), 'record')].join(', '), status: homeBox(c) }, d.rowProps(i)));
        }) : h('li', { className: 'body-small admin-rows__empty' }, empty))
      : h('div', { className: 'admin-table-wrap' }, h('table', { className: 'admin-table admin-collections body-small' },
          h('thead', null, h('tr', null,
            h('th', { className: 'handle' }, h('span', { className: 'hm-visually-hidden' }, 'Order')),
            h('th', { className: 'name' }, 'Name'), h('th', null, 'Rules'), h('th', { className: 'on-home' }, 'On home'), h('th', { className: 'num price' }, 'Records'))),
          h('tbody', Object.assign({ className: 'admin-sortable' }, d.listProps), resolved.length ? resolved.map(function (c, i) {
            return h('tr', d.rowProps(i),
              h('td', { className: 'handle' }, handle(c, i)),
              h('td', { className: 'name' }, h('a', { href: '#collections/' + c.id, draggable: false }, c.name)),
              h('td', null, CR.summary(c) || missingMark()),
              h('td', { className: 'on-home' }, homeBox(c)),
              h('td', { className: 'num price' }, countOf(c)));
          }) : h('tr', null, h('td', { colSpan: 5 }, empty)))));
    return h('div', { className: 'admin-section admin-listings' },
      h('h1', { className: 'label-extra-large' }, 'Collections'),
      h('div', { className: 'admin-toolbar admin-toolbar--support' },
        h('p', { className: 'body-small' }, 'Curated groups of records, shown as cards on the home in this order. Drag to reorder. On home applies at once.'),
        h(Z.Button, { hierarchy: 'secondary', href: '#collections/new' }, 'New collection')),
      list,
      h('span', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite' }, d.live),
      h('p', { className: 'admin-status body-small' + (message && message.error ? ' admin-status--error' : ''), role: 'status' }, message ? message.text : ''),
      h(HomeLinks, { genres: data.genres, tags: data.tags }));
  }

  /* Collections → Genres and tags on the home (decision 0266): which links the home's side column shows (Figma
     `genre links`), genres and tags mixed, in the order of the list (a sortable list since decision 0302). Saved as the site_texts row `home.links`
     = { items: [{ kind: 'genre' | 'tag', id }] } with admin_set_text (no migration; it rebuilds the shop). Empty =
     automatic: every genre with a record for sale, A–Z, as before. The shop skips a picked one with no record for sale. */
  var HOME_LINKS_KEY = 'home.links';
  function HomeLinks(props) {
    var vs = useState(null), value = vs[0], setValue = vs[1];   // chips: { id: 'genre:<uuid>' | 'tag:<uuid>', name }
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    // a tag reads "Name (tag)": a genre and a tag can have the same name
    var options = props.genres.map(function (g) { return { id: 'genre:' + g.id, name: g.name, aliases: [] }; })
      .concat(props.tags.map(function (t) { return { id: 'tag:' + t.id, name: t.name + ' (tag)', aliases: [] }; }));
    useEffect(function () {
      sb.from('site_texts').select('value').eq('key', HOME_LINKS_KEY).maybeSingle().then(function (res) {
        if (res.error) { setMessage({ error: true, text: 'Could not read the home links: ' + res.error.message }); setValue([]); return; }
        var items = (res.data && res.data.value && res.data.value.items) || [];
        setValue(items.map(function (x) { return options.filter(function (o) { return o.id === x.kind + ':' + x.id; })[0]; }).filter(Boolean)
          .map(function (o) { return { id: o.id, name: o.name }; }));
      });
    }, []);
    // every change saves at once, like the order of the collections above (decision 0302)
    function save(next, what) {
      setValue(next); setBusy(true);
      var items = next.map(function (c) { var p = c.id.split(':'); return { kind: p[0], id: p[1] }; });
      sb.rpc('admin_set_text', { p_key: HOME_LINKS_KEY, p_value: { items: items } }).then(function (res) {
        setBusy(false);
        setMessage(res.error ? { error: true, text: 'Not saved: ' + res.error.message }
          : { error: false, text: (items.length ? what : 'Saved: the home picks its genres by itself.') + ' The shop updates in about 2 minutes.' });
      });
    }
    var rows = value || [];
    function move(from, to) { var next = rows.slice(); var it = next.splice(from, 1)[0]; next.splice(to, 0, it); save(next, 'Order saved.'); }
    var d = Z.useDragOrder({ count: rows.length, onMove: move, keyOf: function (i) { return rows[i].id; }, nameOf: function (i) { return rows[i].name; } });
    var mobile = useIsMobile();
    function handle(r, i) { return h(Z.DragHandle, { index: d.slot(i).pos, count: rows.length, onMove: d.keyboardMove, name: r.name }); }
    function kindOf(r) { return r.id.indexOf('tag:') === 0 ? 'Tag' : 'Genre'; }
    function nameOf(r) { return r.name.replace(/ \(tag\)$/, ''); }
    function remove(r) { return h(Z.Button, { hierarchy: 'secondary', size: 'small', 'aria-label': 'Remove ' + r.name, onClick: function () { save(rows.filter(function (x) { return x.id !== r.id; }), 'Removed.'); } }, 'Remove'); }
    var left = options.filter(function (o) { return !rows.some(function (r) { return r.id === o.id; }); });
    var list = !rows.length ? null : mobile
      ? h('ul', Object.assign({ className: 'admin-rows admin-sortable', id: 'home-links-list' }, d.listProps), rows.map(function (r, i) {
          return h(Z.ListingRow, Object.assign({ key: r.id, title: nameOf(r), meta: kindOf(r), handle: handle(r, i), status: remove(r) }, d.rowProps(i)));
        }))
      : h('div', { className: 'admin-table-wrap' }, h('table', { className: 'admin-table admin-collections body-small', id: 'home-links-list' },
          h('thead', null, h('tr', null,
            h('th', { className: 'handle' }, h('span', { className: 'hm-visually-hidden' }, 'Order')),
            h('th', { className: 'name' }, 'Name'), h('th', null, 'Kind'), h('th', { className: 'num price' }, h('span', { className: 'hm-visually-hidden' }, 'Remove')))),
          h('tbody', Object.assign({ className: 'admin-sortable' }, d.listProps), rows.map(function (r, i) {
            return h('tr', d.rowProps(i),
              h('td', { className: 'handle' }, handle(r, i)),
              h('td', { className: 'name' }, nameOf(r)),
              h('td', null, kindOf(r)),
              h('td', { className: 'num price' }, remove(r)));
          }))));
    return h('section', { className: 'admin-shipping__section admin-home-links', 'aria-labelledby': 'home-links-title' },
      h('h2', { id: 'home-links-title', className: 'label-medium' }, 'Genres and tags on the home'),
      value === null ? h('p', { className: 'body-small' }, 'Loading…') : h(React.Fragment, null,
        h('p', { className: 'body-small' }, rows.length ? 'The links in the home’s side column, in this order. Drag to reorder. One without records for sale stays hidden until it has one.'
          : 'No link picked: the home shows every genre with a record for sale, A–Z.'),
        list,
        h('span', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite' }, d.live),
        h(Z.EntityField, { id: 'home-links', label: 'Add a genre or a tag', placeholder: 'Type a genre or a tag', options: left, allowCreate: false, showAll: true, value: [],
          onChange: function (chips) { var add = chips.filter(function (c) { return c.id; }); if (add.length) save(rows.concat(add.map(function (c) { return { id: c.id, name: c.name }; })), 'Added.'); } })),
      h('p', { className: 'admin-status body-small' + (message && message.error ? ' admin-status--error' : ''), role: 'status' }, message ? message.text : ''));
  }

  /* Figma BACKEND → Collections › Collection - desktop · edit: Name, Slug, Rules (Years, Genres, Tags), Show on the home;
     side = Save / Delete; right column = the records that match now (sale copies the shop can show, sold included),
     recomputed while typing, so the rules can be checked before saving. */
  function CollectionForm(props) {
    var mobile = useIsMobile();
    var isNew = props.id === 'new';
    var st = useState(null), f = st[0], setF = st[1];
    var ns = useState(null), names = ns[0], setNames = ns[1];       // { genres, tags }
    var cs = useState(null), catalog = cs[0], setCatalog = cs[1];
    var er = useState(null), error = er[0], setError = er[1];
    var fe = useState({}), errors = fe[0], setErrors = fe[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var sv = useState(false), saving = sv[0], setSaving = sv[1];
    var cf = useState(false), confirm = cf[0], setConfirm = cf[1];
    var qs = useState(''), query = qs[0], setQuery = qs[1];
    var rt = useState(null), recordsTab = rt[0], setRecordsTab = rt[1];   // 'in' | 'all', set on load (0359)
    var slugTouched = useRef(!isNew);

    useEffect(function () {
      Promise.all([loadNames(), loadCatalogForCollections(), isNew ? Promise.resolve({ data: null }) : sb.from('collections').select('*').eq('id', props.id).single()])
        .then(function (res) {
          var bad = res[0][0].error || res[0][1].error || res[1].error || res[2].error;
          if (bad) { setError(bad.message); return; }
          var genres = res[0][0].data, tags = res[0][1].data;
          setNames({ genres: genres, tags: tags });
          setCatalog(res[1].data.filter(inShop));
          var row = res[2].data;
          function chips(ids, list) {
            return (ids || []).map(function (id) { var x = list.filter(function (t) { return t.id === id; })[0]; return x ? { id: x.id, name: x.name } : null; }).filter(Boolean);
          }
          setF(row ? { name: row.name, slug: row.slug, years: (row.years || []).map(function (y) { return { id: null, name: y }; }),
                       genres: chips(row.genre_ids, genres), tags: chips(row.tag_ids, tags), onHome: row.on_home !== false,
                       records: (row.release_ids || []).map(function (id) { return { id: id, name: '' }; }) }
                   : { name: '', slug: '', years: [], genres: [], tags: [], onHome: true, records: [] });
          // a collection with rules or records opens on its records, a new or empty one on All records (0359)
          setRecordsTab(row && [row.years, row.genre_ids, row.tag_ids, row.release_ids].some(function (a) { return (a || []).length; }) ? 'in' : 'all');
        });
    }, []);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not open this collection: ' + error);
    if (!f || !names || !catalog) return h('p', { className: 'body-medium' }, 'Loading…');

    function set(patch) { setF(function (cur) { return Object.assign({}, cur, patch); }); }
    function setName(e) {
      var v = e.target.value;
      set(slugTouched.current ? { name: v } : { name: v, slug: v.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') });
    }
    var years = CR.cleanYears(f.years.map(function (y) { return y.name; }));
    // records added by hand (decision 0283): one option per release in the shop, "SKU · name"; the chips are release ids
    var recordOptions = [], seenRelease = {};
    catalog.forEach(function (x) {
      var id = (x.release || {}).id;
      if (!id || seenRelease[id]) return;
      seenRelease[id] = true;
      recordOptions.push({ id: id, name: x.sku + ', ' + nameOf(x), aliases: [] });
    });
    var recordChips = f.records.map(function (c) {
      var o = recordOptions.filter(function (x) { return x.id === c.id; })[0];
      return o ? { id: o.id, name: o.name } : null;   // a record no longer in the shop drops out on save
    }).filter(Boolean);
    var rules = { years: years.years, genres: f.genres.map(function (g) { return g.name; }), tags: f.tags.map(function (t) { return t.name; }),
      releases: recordChips.map(function (c) { return c.id; }) };
    var matching = CR.hasAny(rules) ? catalog.filter(function (x) { return CR.matches(rules, recordOf(x, names.genres)); }) : [];
    var soldRow = function (x) { return effectiveStatus(x) === 'sold'; };
    matching = matching.filter(function (x) { return !soldRow(x); }).concat(matching.filter(soldRow));   // as the shop page (0174)

    async function save() {
      var e = {};
      if (!f.name.trim()) e.name = 'Enter a name.';
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug)) e.slug = 'Lowercase letters, numbers and hyphens, e.g. riddim-pick.';
      if (years.bad.length) e.years = 'Not a year or a decade: ' + years.bad.join(', ') + '. Use 1983 or 1980s.';
      if (!CR.hasAny(rules)) e.rules = 'Fill in at least one rule or add a record.';
      setErrors(e);
      if (Object.keys(e).length) { setMessage({ error: true, text: e.rules || 'Check the highlighted fields.' }); return; }
      setSaving(true); setMessage(null);
      var row = { name: f.name.trim(), slug: f.slug, years: years.years, on_home: f.onHome,
        genre_ids: f.genres.map(function (g) { return g.id; }), tag_ids: f.tags.map(function (t) { return t.id; }), release_ids: rules.releases };
      var res = isNew ? await sb.from('collections').insert(row).select('id').single() : await sb.from('collections').update(row).eq('id', props.id);
      setSaving(false);
      if (res.error) {
        var dup = /duplicate key/.test(res.error.message);
        if (dup && /slug/.test(res.error.message)) { setErrors({ slug: 'Another collection has this slug.' }); setMessage({ error: true, text: 'Another collection has this slug.' }); }
        else if (dup) { setErrors({ name: 'Another collection has this name.' }); setMessage({ error: true, text: 'Another collection has this name.' }); }
        else setMessage({ error: true, text: 'Not saved: ' + res.error.message });
        return;
      }
      if (isNew) { location.hash = '#collections/' + res.data.id; return; }
      setMessage({ error: false, text: 'Saved. The shop updates in about 2 minutes.' });
    }
    async function doDelete() {
      setSaving(true);
      var res = await sb.from('collections').delete().eq('id', props.id);
      setSaving(false); setConfirm(false);
      if (res.error) { setMessage({ error: true, text: 'Not deleted: ' + res.error.message }); return; }
      toast('“' + f.name + '” deleted. The shop updates in about 2 minutes.');
      location.hash = '#collections';
    }

    var title = isNew ? 'New collection' : (f.name.trim() || 'Collection');
    var genreOptions = names.genres.map(function (g) { return { id: g.id, name: g.name, aliases: [] }; });
    var tagOptions = names.tags.map(function (t) { return { id: t.id, name: t.name, aliases: [] }; });
    var main = h('div', { className: 'admin-main' },
      h('h1', { className: 'label-extra-large' }, title),
      h('section', { className: 'admin-section' },
        h('div', { className: 'admin-row' },
          h(Z.Input, { className: 'span-8', id: 'name', label: 'Name', value: f.name, onChange: setName, error: errors.name,
            supportText: 'The label on the home card and the title of the page.' })),
        h('div', { className: 'admin-row' },
          h(Z.Input, { className: 'span-8', id: 'slug', label: 'Slug', value: f.slug, error: errors.slug,
            onChange: function (e) { slugTouched.current = true; set({ slug: e.target.value }); },
            supportText: f.slug ? 'Page address: /collections/' + f.slug : 'Made from the name.' }))),
      h(Z.Divider),
      h('section', { className: 'admin-section', 'aria-labelledby': 'rules-title' },
        h('h2', { id: 'rules-title', className: 'label-medium' }, 'Rules'),
        h('p', { className: 'body-small' + (errors.rules ? ' admin-status--error' : '') }, 'Rules add up: a record is in the collection when it matches any year, genre or tag you fill in, or when you tick it. Leave a rule empty to ignore it.'),
        h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'years', label: 'Years', placeholder: 'Type a year or a decade', options: [], createLabel: 'Add',
            value: f.years, onChange: function (chips) { set({ years: chips }); }, error: errors.years,
            supportText: 'A year (1983) or a decade (1980s). Press Enter after each one.' })),
        h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'genres', label: 'Genres', placeholder: 'Type a genre', options: genreOptions, allowCreate: false,
            value: f.genres, onChange: function (chips) { set({ genres: chips }); }, supportText: f.genres.length ? undefined : 'Any genre' })),
        h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'tags', label: 'Tags', placeholder: 'Type a tag', options: tagOptions, allowCreate: false,
            value: f.tags, onChange: function (chips) { set({ tags: chips }); }, supportText: f.tags.length ? undefined : 'Any tag' })),
        h('div', { className: 'admin-row' },
          h(Z.EntityField, { className: 'span-8', id: 'records', label: 'Records added by hand', optional: true, placeholder: 'Search by name or SKU',
            options: recordOptions, allowCreate: false, showAll: true, value: recordChips,
            onChange: function (chips) { set({ records: chips.filter(function (c) { return c.id; }) }); },
            supportText: 'Or tick them in the Records column, under All records.' })),
        h(Z.Checkbox, { id: 'on-home', label: 'Show on the home', checked: f.onHome, onChange: function (e) { set({ onHome: e.target.checked }); } })));

    var saveBtn = h(Z.Button, { key: 'save', hierarchy: 'primary', disabled: saving, onClick: save }, isNew ? 'Create' : 'Save');
    var otherBtn = isNew ? h(Z.Button, { key: 'cancel', hierarchy: 'secondary', href: '#collections' }, 'Cancel')
      : h(Z.Button, { key: 'delete', hierarchy: 'secondary', disabled: saving, onClick: function () { setConfirm(true); } }, 'Delete');
    var statusLine = h('p', { className: 'admin-status body-small' + (message && message.error ? ' admin-status--error' : ''), role: 'status' }, message ? message.text : '');
    var side = h('aside', { className: 'admin-side' },
      mobile ? null : h(Z.ActionPanel, null, saveBtn, otherBtn),
      isNew ? null : h('p', { className: 'body-small' }, 'Deleting a collection never changes its records.'),
      mobile ? null : statusLine);

    /* records column (decision 0359): two tabs, "In the collection" (what matches now) and "All records" (every copy the
       shop can show, in the shop order, so Gio can browse instead of typing a name). Every row has a checkbox, as the
       genre and tag checklist (0168): ticked = in the collection. A tick adds / removes the record by hand (its release,
       so every copy ticks together); it is part of the form, saved with Save like the rules. A record the rules take in
       stays ticked: unticking it says so in a toast, the rules decide. */
    var inSet = {};
    matching.forEach(function (x) { inSet[x.id] = true; });
    var tab = recordsTab || 'all';
    function toggleRecord(r, value) {
      var rl = r.release || {};
      if (!rl.id) return;
      var hand = CR.byHand(rules, { id: rl.id });
      if (!value && !hand) { toast('“' + nameOf(r) + '” matches the rules: change the rules to take it out.'); return; }
      set({ records: value ? f.records.concat([{ id: rl.id, name: '' }]) : f.records.filter(function (c) { return c.id !== rl.id; }) });
      if (!value && CR.matches(Object.assign({}, rules, { releases: rules.releases.filter(function (id) { return id !== rl.id; }) }), recordOf(r, names.genres)))
        toast('“' + nameOf(r) + '” stays in: it also matches the rules.');
    }
    var q = query.trim().toLowerCase();
    var source = tab === 'in' ? matching : catalog;
    var visible = q ? source.filter(function (r) { return nameOf(r).toLowerCase().indexOf(q) >= 0 || String(r.sku).indexOf(q) >= 0; }) : source;
    var empty = q ? 'Nothing matches “' + query.trim() + '”.' : tab === 'all' ? 'No records for sale yet.'
      : CR.hasAny(rules) ? 'No record matches these rules yet. Tick records in All records to add them.' : 'Fill in a rule, or tick records in All records.';
    var records = h('div', { className: 'admin-records' }, h('section', { className: 'admin-section', 'aria-labelledby': 'records-title' },
      h('h2', { id: 'records-title', className: 'label-medium' }, 'Records ' + matching.length),
      h('p', { className: 'body-small' }, 'Tick a record to add it by hand, untick to take it out. Sold records are in too. Save to keep the changes; the shop updates in about 2 minutes.'),
      h(Z.Tabs, { value: tab, onValueChange: setRecordsTab, 'aria-label': 'Which records' },
        h(Z.Tab, { value: 'in', suffix: String(matching.length), 'aria-controls': 'records-panel' }, 'In the collection'),
        h(Z.Tab, { value: 'all', suffix: String(catalog.length), 'aria-controls': 'records-panel' }, 'All records')),
      h(Z.Input, { variant: 'search', 'aria-label': 'Search records', placeholder: 'Search records', value: query, onChange: function (e) { setQuery(e.target.value); } }),
      h('ul', { id: 'records-panel', className: 'admin-rows', 'aria-label': tab === 'in' ? 'Records in the collection' : 'All records for sale' }, visible.length ? visible.map(function (r) {
        var rl = r.release || {}, hand = CR.byHand(rules, { id: rl.id }), on = !!inSet[r.id];
        return h(Z.ListingRow, { key: r.id, href: '#edit-' + r.id, title: nameOf(r), image: thumbOf(r),
          meta: [r.sku, yearText(rl.year, rl.year_precision) || null, STATUS_LABEL[effectiveStatus(r)] || r.status,
            hand ? 'Added by hand' : on ? 'Matches the rules' : null].filter(Boolean).join(', '),
          select: h(Z.Checkbox, { id: 'in-' + r.id, hideLabel: true, label: nameOf(r) + ' (' + r.sku + ') in the collection',
            checked: on, onChange: function (e) { toggleRecord(r, e.target.checked); } }) });
      }) : h('li', { className: 'body-small admin-rows__empty' }, empty))));

    var dialog = h(Z.Dialog, { open: !!confirm, busy: saving, title: 'Delete 1 collection?', confirmLabel: 'Delete 1 collection',
      onCancel: function () { setConfirm(false); }, onConfirm: doDelete },
      h('p', null, '“' + f.name + '” and its page are removed. Its records do not change.'));
    return h('div', { className: 'admin-page admin-page--attribute admin-page--records' }, main, side, records,
      mobile ? h(Z.ActionBar, { status: statusLine }, saveBtn, otherBtn) : null, dialog);
  }

  // ── Sign-in ───────────────────────────────────────────────────────────────
  function SignIn() {
    var st = useState(''), email = st[0], setEmail = st[1];
    var ss = useState(null), state = ss[0], setState = ss[1];
    async function send(e) {
      e.preventDefault();
      if (!/^\S+@\S+\.\S+$/.test(email)) { setState({ error: 'Enter your email address.' }); return; }
      setState({ sending: true });
      var res = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
      setState(res.error ? { error: res.error.message } : { sent: true });
    }
    return h('form', { className: 'admin-signin', onSubmit: send, noValidate: true },
      h('h1', { className: 'label-extra-large' }, 'Sign in'),
      h(Z.Input, { id: 'email', label: 'Email', type: 'email', autoComplete: 'email', value: email, onChange: function (e) { setEmail(e.target.value); },
        error: state && state.error, supportText: state && state.sent ? 'Check your inbox: the link signs you in on this browser.' : 'We email you a sign-in link.' }),
      h('div', null, h(Z.Button, { hierarchy: 'primary', type: 'submit', disabled: state && state.sending }, 'Send link')));
  }

  // ── Content ───────────────────────────────────────────────────────────────
  /* Figma BACKEND → Content (2337:4277, decision 0106): the shop's texts in Gio's own voice. The blocks, their fields
     and today's texts (the defaults) come from packages/content/content.js (window.HighmuzikContent, built by build.js).
     A block = one row of public.site_texts (migration 0025); Save = admin_set_text, which also rebuilds the shop.
     Routes: #content (the list), #content/<key> (an editor). */
  var CT = window.HighmuzikContent;
  var CONDITION = {
    'identity-on': 'Shown while \u201cShow who I am\u201d is on',
    'identity-off': 'Shown while \u201cShow who I am\u201d is off',
    trade: 'Trade only: hidden on the shop while trade is off'
  };
  function editedText(at) {
    if (!at) return undefined;
    try { return 'Edited ' + new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return undefined; }
  }
  function shopHref(path) { return CFG.storefrontUrl ? CFG.storefrontUrl.replace(/\/$/, '') + path : null; }
  function copyOf(v) { return JSON.parse(JSON.stringify(v)); }

  // decision 0356 (Figma Content → `content tabs`): one tab per group of CT.GROUPS (Shop, About, Pages, Trade), with a
  // count; the tab is in the address (#content = the first, #content/<tab> the others), an editor goes back to its tab
  function contentTabHref(id) { return id === CT.GROUPS[0].id ? '#content' : '#content/' + id; }
  function Content(props) {
    var rs = useState(null), rows = rs[0], setRows = rs[1];
    var es = useState(null), error = es[0], setError = es[1];
    var tab = CT.GROUPS.some(function (g) { return g.id === props.tab; }) ? props.tab : CT.GROUPS[0].id;
    var ts = useState(tab), current = ts[0], setCurrent = ts[1];
    function pickTab(v) { setCurrent(v); tabToUrl('#content', v, CT.GROUPS[0].id); }
    useEffect(function () { setCurrent(tab); }, [tab]);   // Back / Forward between tabs
    useEffect(function () {
      sb.from('site_texts').select('key,updated_at').then(function (res) {
        if (res.error) setError(res.error.message); else setRows(res.data || []);
      });
    }, []);
    var edited = {};
    (rows || []).forEach(function (r) { edited[r.key] = r.updated_at; });
    var g = CT.GROUPS.filter(function (x) { return x.id === current; })[0];
    var blocks = function (id) { return CT.BLOCKS.filter(function (b) { return b.group === id; }); };
    return h('div', { className: 'admin-section admin-content' },
      h('h1', { className: 'label-extra-large' }, 'Content'),
      h('p', { className: 'body-small' }, 'The texts of the shop, in your words. Saving a text rebuilds the shop: live in about 2 minutes.'),
      error ? h('p', { className: 'body-small admin-status--error', role: 'alert' }, 'Could not read the saved texts: ' + error + '. Is migration 0025 (site texts) applied? The list shows today\u2019s texts.') : null,
      h(Z.Tabs, { value: current, onValueChange: pickTab, 'aria-label': 'Groups of texts' },
        CT.GROUPS.map(function (x) { return h(Z.Tab, { key: x.id, value: x.id, suffix: String(blocks(x.id).length), 'aria-controls': 'content-panel' }, x.title); })),
      !rows && !error ? h('p', { className: 'body-small' }, 'Loading…') :
        h('section', { id: 'content-panel', className: 'admin-content__group', 'aria-labelledby': 'content-' + g.id },
          h(Z.ContentGroupHead, { heading: g.title, headingId: 'content-' + g.id, help: g.help }),
          h('ul', { className: 'admin-rows' }, blocks(g.id).map(function (b) {
            // the Trade tab says "hidden while trade is off" once, in its help: not on every row
            return h(Z.ContentRow, { key: b.key, title: b.title, where: b.where, edited: editedText(edited[b.key]),
              condition: g.trade && b.shows === 'trade' ? undefined : CONDITION[b.shows], href: '#content/' + b.key });
          }))));
  }

  function ContentEditor(props) {
    var key = props.blockKey, block = CT.blockOf(key);
    var mobile = useIsMobile();
    var vs = useState(null), value = vs[0], setValue = vs[1];
    var ss = useState(null), saved = ss[0], setSaved = ss[1];      // JSON of the last saved (or loaded) value
    var ps = useState([]), problems = ps[0], setProblems = ps[1];
    var ls = useState(null), loadError = ls[0], setLoadError = ls[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    useEffect(function () {
      if (!block) return;
      sb.from('site_texts').select('value').eq('key', key).maybeSingle().then(function (res) {
        if (res.error) setLoadError(res.error.message);
        var v = copyOf(CT.DEFAULTS[key] || {});
        var row = res.data && res.data.value;
        if (row) block.fields.forEach(function (f) { if (row[f.name] !== undefined && row[f.name] !== null) v[f.name] = row[f.name]; });
        // trade passwords lived in short.trade for an hour (PR #455, #456): read them from there until this page saves once
        if (!row && key === 'trade.passwords') return sb.from('site_texts').select('value').eq('key', 'short.trade').maybeSingle().then(function (r2) {
          var old = r2.data && r2.data.value;
          if (old) block.fields.forEach(function (f) { if (old[f.name] !== undefined && old[f.name] !== null) v[f.name] = old[f.name]; });
          setValue(v); setSaved(JSON.stringify(v));
        });
        setValue(v); setSaved(JSON.stringify(v));
      });
    }, [key]);
    if (!block) return h('p', { className: 'body-medium' }, 'This text does not exist. ', h('a', { href: '#content' }, 'Back to Content'));
    if (!value) return h('p', { className: 'body-small' }, 'Loading…');

    var dirty = JSON.stringify(value) !== saved;
    function set(name, v) { setValue(function (cur) { var n = Object.assign({}, cur); n[name] = v; return n; }); setProblems([]); }
    async function save() {
      if (busy) return;
      if (!dirty) { toast('Nothing to save.'); return; }
      var clean = copyOf(value);
      block.fields.forEach(function (f) {
        if (f.kind === 'text' || f.kind === 'textarea') clean[f.name] = String(clean[f.name] || '').trim();
        if (f.kind === 'links') clean[f.name] = (clean[f.name] || []).map(function (l) { return { label: String(l.label || '').trim(), href: String(l.href || '').trim() }; })
          .filter(function (l) { return l.label || l.href; });
        if (f.kind === 'sections') clean[f.name] = (clean[f.name] || []).map(function (x) { return { heading: String(x.heading || '').trim(), text: String(x.text || '').trim() }; })
          .filter(function (x) { return x.heading || x.text; });
        if (f.kind === 'steps') clean[f.name] = (clean[f.name] || []).map(function (x) { return { title: String(x.title || '').trim(), text: String(x.text || '').trim() }; })
          .filter(function (x) { return x.title || x.text; });
        if (f.kind === 'wordlist') clean[f.name] = CT.wordRows(clean[f.name]).map(function (w) { return { word: String(w.word || '').trim().replace(/\s+/g, ' '), on: w.on !== false }; })
          .filter(function (w) { return w.word; });
        if (f.kind === 'listen') clean[f.name] = (Array.isArray(clean[f.name]) ? clean[f.name] : []).map(function (l) { return { url: String(l.url || '').trim(), on: l.on !== false }; })
          .filter(function (l) { return l.url; });
        if (f.kind === 'checkbox') clean[f.name] = clean[f.name] === undefined || clean[f.name] === null ? !!f.default : !!clean[f.name];
        if (f.kind === 'number') clean[f.name] = /^\d+$/.test(String(clean[f.name]).trim()) ? parseInt(clean[f.name], 10) : clean[f.name];
      });
      var found = CT.problems(key, clean);
      if (found.length) { setProblems(found); return; }
      setBusy(true);
      var res = await sb.rpc('admin_set_text', { p_key: key, p_value: clean });
      setBusy(false);
      if (res.error) { setProblems(['Not saved: ' + res.error.message]); return; }
      setValue(clean); setSaved(JSON.stringify(clean));
      toast('Saved. The shop updates in about 2 minutes.');
    }

    var view = block.path && shopHref(block.path);
    var viewBtn = view ? h(Z.Button, { key: 'view', hierarchy: 'secondary', href: view, target: '_blank', rel: 'noopener' }, 'View on shop',
      h('span', { 'aria-hidden': 'true' }, ' \u2197'), h('span', { className: 'hm-visually-hidden' }, ' (opens in a new tab)')) : null;
    var saveBtn = h(Z.Button, { key: 'save', hierarchy: 'primary', 'aria-busy': busy || undefined, onClick: save }, 'Save');
    var status = problems.length ? h('ul', { className: 'body-small admin-status--error admin-content__problems', role: 'alert' },
      problems.map(function (p, i) { return h('li', { key: i }, p); })) : null;
    var shownSection = {};

    return h('div', { className: 'admin-section admin-content admin-content-editor' },
      h(Z.ContentEditorHead, { backHref: contentTabHref(block.group), backLabel: (CT.GROUPS.filter(function (x) { return x.id === block.group; })[0] || { title: 'Content' }).title, title: block.title, where: 'Shown on: ' + block.where + (block.shows ? ', ' + CONDITION[block.shows].toLowerCase() : ''),
        actions: mobile ? null : h(React.Fragment, null, viewBtn, saveBtn) }),
      loadError ? h('p', { className: 'body-small admin-status--error', role: 'alert' }, 'Could not read the saved text (' + loadError + '): showing today\u2019s text.') : null,
      mobile ? null : status,
      block.layout === 'passwords' ? h(PasswordsForm, { value: value, set: set }) : h('div', { className: 'admin-content__form' }, block.fields.map(function (f) {
        var head = f.section && !shownSection[f.section] ? (shownSection[f.section] = true, h(Z.ContentGroupHead, { key: 'h-' + f.name, heading: f.section, help: f.sectionHelp, headingLevel: 2 })) : null;
        return h(React.Fragment, { key: f.name }, head, h(ContentField, { field: f, value: value[f.name], onChange: function (v) { set(f.name, v); }, blockKey: key }));
      })),
      mobile ? h(Z.ActionBar, { status: status }, saveBtn, viewBtn) : null);
  }

  /* Trade passwords (Figma Content → "Trade passwords - desktop" 2891:63487, component `password row` 2891:63486):
     "Two words" = two columns side by side, "Whole passwords" = one column. A column is a table: the head row has a
     checkbox for the whole column (mixed when only some words are in use), the column name and "n of m in use"; each row
     = Use checkbox + the word + Remove; Add word below. Each kind has its own "Use …" checkbox. */
  function PasswordsForm(props) {
    var v = props.value, set = props.set, F = {};
    CT.blockOf('trade.passwords').fields.forEach(function (f) { F[f.name] = f; });
    function on(name) { var x = v[name]; return x === undefined || x === null ? !!F[name].default : !!x; }
    function kind(name) { return h(Z.Checkbox, { label: F[name].label, checked: on(name), onChange: function (e) { set(name, e.target.checked); } }); }
    function column(name, addLabel) {
      return h(PasswordColumn, { id: 'pw-' + name, title: F[name].label, rows: CT.wordRows(v[name]), addLabel: addLabel, onChange: function (rows) { set(name, rows); } });
    }
    return h('div', { className: 'admin-content__form admin-passwords' },
      h('section', { className: 'admin-passwords__block', 'aria-labelledby': 'pw-two-head' },
        h(Z.ContentGroupHead, { heading: 'Two words', headingId: 'pw-two-head', headingLevel: 2,
          help: 'One word from each column, e.g. \u201cgolden riddim\u201d. Untick a word to leave it out without deleting it; the box at the top of a column ticks or unticks the whole column.' }),
        kind('usePairs'),
        h('div', { className: 'admin-passwords__columns' }, column('passwordFirst', 'Add word'), column('passwordSecond', 'Add word'))),
      h('section', { className: 'admin-passwords__block', 'aria-labelledby': 'pw-whole-head' },
        h(Z.ContentGroupHead, { heading: 'Whole passwords', headingId: 'pw-whole-head', headingLevel: 2,
          help: 'Passwords you write yourself, used as they are, not combined. With both kinds in use, each offer takes one or the other, half the time each; with nothing in use, the starting two-word lists are used.' }),
        kind('useWhole'),
        h('div', { className: 'admin-passwords__columns' }, column('passwordWhole', 'Add password'), h('div', null))));
  }
  function PasswordColumn(props) {
    // decision 0355: also the Listen list of Content → Home (count "shown", verb "Show")
    var rows = props.rows, used = rows.filter(function (w) { return w.on !== false; }).length;
    var verb = props.verb || 'Use', counted = props.counted || 'in use';
    var all = rows.length > 0 && used === rows.length, none = used === 0;
    function change(i, patch) { var n = rows.slice(); n[i] = Object.assign({}, n[i], patch); props.onChange(n); }
    function remove(i) { var n = rows.slice(); n.splice(i, 1); props.onChange(n); }
    function setAll(x) { props.onChange(rows.map(function (w) { return Object.assign({}, w, { on: x }); })); }
    var focusLast = React.useRef(false), tableRef = React.useRef(null);
    useEffect(function () {
      if (!focusLast.current || !tableRef.current) return;
      focusLast.current = false;
      var inputs = tableRef.current.querySelectorAll('tbody input[type="text"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    return h('div', { className: 'admin-passwords__column' },
      h('table', { className: 'admin-table admin-passwords__table body-small', id: props.id, ref: tableRef },
        h('thead', null, h('tr', null,
          h('th', { className: 'check' }, h(Z.Checkbox, { label: verb + ' every ' + props.title.toLowerCase(), hideLabel: true, disabled: !rows.length,
            checked: all, indeterminate: !all && !none, onChange: function () { setAll(!all); } })),
          h('th', { scope: 'col' }, props.title),
          h('th', { className: 'num' }, used + ' of ' + rows.length + ' ' + counted))),
        h('tbody', null, rows.map(function (w, i) {
          var label = w.word || props.title + ' ' + (i + 1);
          return h('tr', { key: i },
            h('td', { className: 'check' }, h(Z.Checkbox, { label: verb + ' ' + label, hideLabel: true, checked: w.on !== false, onChange: function (e) { change(i, { on: e.target.checked }); } })),
            h('td', { className: 'word' }, h(Z.Input, { id: props.id + '-' + i, 'aria-label': props.title + ' ' + (i + 1), value: w.word || '', inputMode: props.inputMode,
              onChange: function (e) { change(i, { word: e.target.value }); } })),
            h('td', { className: 'num' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', type: 'button', 'aria-label': 'Remove ' + label, onClick: function () { remove(i); } }, 'Remove')));
        }))),
      h('div', { className: 'admin-passwords__add' }, h(Z.Button, { hierarchy: 'secondary', type: 'button',
        onClick: function () { focusLast.current = true; props.onChange(rows.concat([{ word: '', on: true }])); } }, props.addLabel)));
  }

  function ContentField(props) {
    var f = props.field, v = props.value, id = 'content-' + props.blockKey.replace('.', '-') + '-' + f.name;
    function list(items, make) { return (items || []).map(make); }
    function update(items, i, patch) { var n = (items || []).slice(); n[i] = Object.assign({}, n[i], patch); props.onChange(n); }
    function removeAt(items, i) { var n = (items || []).slice(); n.splice(i, 1); props.onChange(n); }
    if (f.kind === 'text') return h(Z.Input, { id: id, label: f.label, value: v || '', supportText: f.help, onChange: function (e) { props.onChange(e.target.value); } });
    if (f.kind === 'textarea') return h(Z.Input, { id: id, variant: 'text-area', label: f.label, value: v || '', supportText: f.help, rows: 4, onChange: function (e) { props.onChange(e.target.value); } });
    if (f.kind === 'checkbox') return h(Z.Checkbox, { id: id, label: f.label, checked: v === undefined || v === null ? !!f.default : !!v, onChange: function (e) { props.onChange(e.target.checked); } });
    if (f.kind === 'number') return h(Z.Input, { id: id, label: f.label, value: v === undefined || v === null ? '' : String(v), inputMode: 'numeric', supportText: f.help, onChange: function (e) { props.onChange(e.target.value); } });
    // wordlist (trade passwords): one row per word, a checkbox to use it or leave it out, Remove; Add word below
    if (f.kind === 'wordlist') v = CT.wordRows(v);
    if (f.kind === 'wordlist') return h('div', { className: 'admin-content__list', role: 'group', 'aria-labelledby': id + '-head' },
      h(Z.ContentGroupHead, { heading: f.label, headingId: id + '-head', help: f.help }),
      list(v, function (w, i) {
        return h(Z.LinkRow, { key: i, onRemove: function () { removeAt(v, i); },
          label: h(Z.Checkbox, { id: id + '-' + i + '-on', label: 'Use', checked: w.on !== false, onChange: function (e) { update(v, i, { on: e.target.checked }); } }),
          link: h(Z.Input, { id: id + '-' + i + '-word', label: 'Word ' + (i + 1), value: w.word || '', onChange: function (e) { update(v, i, { word: e.target.value }); } }) });
      }),
      h('div', null, h(Z.Button, { hierarchy: 'secondary', type: 'button', onClick: function () { props.onChange((v || []).concat([{ word: '', on: true }])); } }, f.addLabel || 'Add')));
    // decisions 0355, 0362 (Figma Content → `Content - desktop, Home`): the home's links, the trade passwords' table
    if (f.kind === 'listen') {
      var rows = (Array.isArray(v) ? v : []).map(function (l) { return { word: l.url || '', on: l.on !== false }; });
      return h('section', { className: 'admin-passwords__block admin-listen', 'aria-labelledby': id + '-head' },
        h(Z.ContentGroupHead, { heading: f.label, headingId: id + '-head', help: f.help }),
        h(PasswordColumn, { id: id, title: f.column, rows: rows, addLabel: f.addLabel, verb: 'Show', counted: 'shown', inputMode: 'url',
          onChange: function (n) { props.onChange(n.map(function (w) { return { url: w.word, on: w.on !== false }; })); } }));
    }
    if (f.kind === 'links') return h('div', { className: 'admin-content__list', role: 'group', 'aria-labelledby': id + '-head' },
      h(Z.ContentGroupHead, { heading: f.label, headingId: id + '-head', help: f.help }),
      list(v, function (l, i) {
        return h(Z.LinkRow, { key: i, layout: 'stacked', onRemove: function () { removeAt(v, i); },
          label: h(Z.Input, { id: id + '-' + i + '-label', label: 'Label', value: l.label || '', onChange: function (e) { update(v, i, { label: e.target.value }); } }),
          link: h(Z.Input, { id: id + '-' + i + '-href', label: 'Link', type: 'url', value: l.href || '', placeholder: 'https://…', onChange: function (e) { update(v, i, { href: e.target.value }); } }) });
      }),
      h('div', null, h(Z.Button, { hierarchy: 'secondary', type: 'button', onClick: function () { props.onChange((v || []).concat([{ label: '', href: '' }])); } }, 'Add link')));
    if (f.kind === 'sections' || f.kind === 'steps') {
      var steps = f.kind === 'steps';
      return h('div', { className: 'admin-content__list admin-content__sections' },
        h('p', { className: 'body-small' }, steps ? 'The steps in the order the page numbers them.'
          : 'The page is shown in this order, top to bottom: one box per section. The page title stays fixed. **bold** and [link](/contact/) work in the text; lines starting with “- ” make a list.'),
        list(v, function (x, i) {
          var n = i + 1;
          return h(Z.SectionRow, { key: i, onRemove: (v || []).length > 1 ? function () { removeAt(v, i); } : undefined,
            heading: h(Z.Input, { id: id + '-' + i + '-h', label: steps ? 'Step ' + n : 'Section ' + n + ', heading', optional: !steps && i === 0,
              value: (steps ? x.title : x.heading) || '', onChange: function (e) { update(v, i, steps ? { title: e.target.value } : { heading: e.target.value }); } }),
            text: h(Z.Input, { id: id + '-' + i + '-t', variant: 'text-area', rows: 5, label: steps ? 'Text' : 'Section ' + n + ', text', value: x.text || '',
              supportText: /\{\{|\[\[p:/.test(x.text || '') ? 'Keep {{…}} as it is: the shop fills it in. [[p:…]] = a value still to confirm.' : undefined,
              onChange: function (e) { update(v, i, { text: e.target.value }); } }) });
        }),
        h('div', null, h(Z.Button, { hierarchy: 'secondary', type: 'button', onClick: function () {
          props.onChange((v || []).concat([steps ? { title: '', text: '' } : { heading: '', text: '' }]));
        } }, steps ? 'Add step' : 'Add section')));
    }
    return null;
  }

  // ── Settings ──────────────────────────────────────────────────────────────
  /* Figma BACKEND → Settings (2324:1064, decision 0102): switches for the whole shop. Trade = public.shop_settings
     (migration 0023), the single source of truth: off = the shop shows no trace of trade (pages, links, records,
     legal passages) and the server refuses offers. Save = admin_set_trade_enabled, which also rebuilds the shop.
     Route: #settings */
  var tradeSetting = null;   // one read per admin session, shared by Settings and the listing form
  // shop_settings (select * : works before and after migration 0025). trade = effective (off while identity is off),
  // tradeWanted = the Trade tick, identity = Who I am (decision 0106)
  function loadShopSettings() {
    return sb.from('shop_settings').select('*').maybeSingle().then(function (res) {
      if (res.error) throw res.error;
      var d = res.data || {};
      return { trade: d.trade_enabled !== false, tradeWanted: d.trade_wanted !== undefined ? d.trade_wanted !== false : d.trade_enabled !== false,
               identity: d.identity_enabled !== false, hasIdentity: d.identity_enabled !== undefined,
               wantlist: d.wantlist_enabled !== false, hasWantlist: d.wantlist_enabled !== undefined,   // decision 0152
               perPage: d.records_per_page || 20, hasPerPage: d.records_per_page !== undefined };   // decision 0179
    });
  }
  function loadTradeEnabled(force) {
    if (!tradeSetting || force) {
      tradeSetting = loadShopSettings().then(function (st) { return st.trade; });
      tradeSetting.catch(function () { tradeSetting = null; });
    }
    return tradeSetting;
  }
  // the listing form: true / false, or null while unknown (then For trade stays offered, as before)
  function useTradeEnabled() {
    var st = useState(null), on = st[0], setOn = st[1];
    useEffect(function () { loadTradeEnabled().then(setOn, function () { setOn(null); }); }, []);
    return on;
  }

  function Settings() {
    var ss = useState(null), saved = ss[0], setSaved = ss[1];     // what the database says: { tradeWanted, identity, hasIdentity }
    var ts = useState(null), trade = ts[0], setTrade = ts[1];     // the Trade tick
    var is = useState(null), identity = is[0], setIdentity = is[1];   // the Who I am tick (decision 0106)
    var ws = useState(null), wantlist = ws[0], setWantlist = ws[1];   // the Wantlist check tick (decision 0152)
    var pp = useState(''), perPage = pp[0], setPerPage = pp[1];         // Records per page, as typed (decision 0179)
    var er = useState(null), error = er[0], setError = er[1];
    var ps = useState(null), problem = ps[0], setProblem = ps[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];

    useEffect(function () {
      loadShopSettings().then(function (st) { setSaved(st); setTrade(st.tradeWanted); setIdentity(st.identity); setWantlist(st.wantlist); setPerPage(String(st.perPage)); }, function (e) { setError(e.message || String(e)); });
    }, []);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' },
      'Could not load the settings: ' + error + '. Is migration 0023 (trade switch) applied?');
    if (saved === null) return h('p', { className: 'body-medium' }, 'Loading…');

    async function save() {
      var identityChanged = identity !== saved.identity, tradeChanged = trade !== saved.tradeWanted;
      var wantlistChanged = saved.hasWantlist && wantlist !== saved.wantlist;
      var perPageValue = Number(perPage);
      var perPageChanged = saved.hasPerPage && perPageValue !== saved.perPage;
      if (perPageChanged && !(Number.isInteger(perPageValue) && perPageValue >= 1 && perPageValue <= 100)) {
        setProblem('Records per page: a whole number from 1 to 100.'); return;
      }
      if (!identityChanged && !tradeChanged && !wantlistChanged && !perPageChanged) { toast('Nothing to save.'); return; }
      setBusy(true);
      var res = identityChanged ? await sb.rpc('admin_set_identity_enabled', { p_enabled: identity }) : { error: null };
      if (!res.error && tradeChanged) res = await sb.rpc('admin_set_trade_enabled', { p_enabled: trade });
      if (!res.error && wantlistChanged) res = await sb.rpc('admin_set_wantlist_enabled', { p_enabled: wantlist });
      if (!res.error && perPageChanged) res = await sb.rpc('admin_set_records_per_page', { p_value: perPageValue });
      setBusy(false);
      if (res.error) { setProblem('Not saved: ' + res.error.message); loadShopSettings().then(setSaved, function () {}); return; }
      var next = { tradeWanted: trade, identity: identity, hasIdentity: saved.hasIdentity, wantlist: wantlist, hasWantlist: saved.hasWantlist,
                   perPage: perPageChanged ? perPageValue : saved.perPage, hasPerPage: saved.hasPerPage };
      setProblem(null); setSaved(next); tradeSetting = Promise.resolve(trade && identity);
      toast((identityChanged ? (identity ? 'The shop shows who you are.' : 'The shop no longer shows who you are, nor trade.')
        : tradeChanged ? (trade ? 'Trade is on.' : 'Trade is off.')
        : wantlistChanged ? (wantlist ? 'The wantlist check is on.' : 'The wantlist check is off.')
        : 'The shop shows ' + perPageValue + ' records a page.') + ' It updates in about 2 minutes.');
    }

    return h('div', { className: 'admin-section admin-shipping admin-settings' },
      h('h1', { className: 'label-extra-large' }, 'Settings'),
      h('div', { className: 'admin-toolbar' },
        h('p', { className: 'body-small admin-shipping__intro' }, 'Switches for the whole shop.'),
        h(Z.Button, { hierarchy: 'secondary', 'aria-busy': busy || undefined, onClick: busy ? undefined : save }, 'Save')),
      problem ? h('p', { className: 'body-small admin-status--error', role: 'alert' }, problem) : null,
      // Figma BACKEND → Settings → `identity setting` (decision 0106). Hidden until migration 0025 is applied.
      saved.hasIdentity ? h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-identity' },
        h('h2', { id: 'settings-identity', className: 'label-medium' }, 'Who I am'),
        h('p', { className: 'body-small', id: 'settings-identity-help' }, 'Off: the shop shows the Store profile and no trace of you: no name, DJ name, bio or signature, no Discogs card, no Instagram, Discogs or Facebook links (About, home, footer). Trade needs who you are, so it switches off too. Your texts stay in Content: switch on again and they are back. Saving rebuilds the shop, live in about 2 minutes.'),
        h('div', null, h(Z.Checkbox, { label: 'Show who I am on the shop', checked: identity, 'aria-describedby': 'settings-identity-help',
          onChange: function (e) { setIdentity(e.target.checked); setProblem(null); } }))) : null,
      // Figma BACKEND → Settings → `trade setting` (2324:1066)
      h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-trade' },
        h('h2', { id: 'settings-trade', className: 'label-medium' }, 'Trade'),
        h('p', { className: 'body-small', id: 'settings-trade-help' }, 'Off: the shop shows no trace of trade. The For trade section and its records, the offer form, How trading works and every mention (menus, footer, home, legal pages) disappear, and the server refuses offers. Trade listings stay here in the admin as they are: switch trade on again and they are back. Saving rebuilds the shop, live in about 2 minutes.' +
          (identity ? '' : ' While “Show who I am” is off, trade stays off whatever this says.')),
        h('div', null, h(Z.Checkbox, { label: 'Show trade on the shop', checked: trade, 'aria-describedby': 'settings-trade-help',
          onChange: function (e) { setTrade(e.target.checked); setProblem(null); } }))),
      // Figma BACKEND → Settings → `wantlist setting` (decision 0152). Hidden until migration 0033 is applied.
      saved.hasWantlist ? h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-wantlist' },
        h('h2', { id: 'settings-wantlist', className: 'label-medium' }, 'Wantlist check'),
        h('p', { className: 'body-small', id: 'settings-wantlist-help' }, 'Off: the shop shows no trace of the wantlist check. On: visitors can connect their Discogs account and see which records here are on their wantlist. Their wantlist is compared in their browser and never reaches the shop. Saving rebuilds the shop, live in about 2 minutes.'),
        h('div', null, h(Z.Checkbox, { label: 'Show the wantlist check on the shop', checked: wantlist, 'aria-describedby': 'settings-wantlist-help',
          onChange: function (e) { setWantlist(e.target.checked); setProblem(null); } }))) : null,
      // Figma BACKEND → Settings → `number setting` "Records per page" (decision 0179). Hidden until migration 0039 is applied.
      saved.hasPerPage ? h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-per-page' },
        h('h2', { id: 'settings-per-page', className: 'label-medium' }, 'Records per page'),
        h('p', { className: 'body-small', id: 'settings-per-page-help' }, 'How many records each list of the shop shows before it moves on to the next page (For sale, search, collections, wantlist). Saving rebuilds the shop, live in about 2 minutes.'),
        h('div', { className: 'admin-settings__number' }, h(Z.Input, { id: 'settings-per-page-input', type: 'number', inputMode: 'numeric', min: 1, max: 100, step: 1,
          'aria-labelledby': 'settings-per-page', 'aria-describedby': 'settings-per-page-help', value: perPage,
          onChange: function (e) { setPerPage(e.target.value); setProblem(null); } }))) : null,
      h(TestRecordsInShop),
      h(HomeNewsletterAfter),
      h(PhotoSizes),
      h(LevelSamples));
  }

  /* Settings → Test records (TEMPORARY with 0265, decision 0326): shows or hides in the shop every record of the
     Test import batches (listings.import_source.tool = 'test-import'), without touching the listings. Applied at once
     (a Toggle, 0298): the site_texts row `test.records` = { hidden: true } (admin_set_text, which rebuilds the shop);
     shown = { hidden: false }. Hidden while there is no test record and the row says shown. */
  function TestRecordsInShop() {
    var st = useState(null), data = st[0], setData = st[1];   // { count, hidden }
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    useEffect(function () {
      Promise.all([sb.from('listings').select('id', { count: 'exact', head: true }).eq('import_source->>tool', 'test-import'),
        sb.from('site_texts').select('value').eq('key', TEST_RECORDS_KEY).maybeSingle()]).then(function (res) {
        var v = !res[1].error && res[1].data && res[1].data.value;
        setData({ count: res[0].error ? 0 : res[0].count || 0, hidden: !!(v && v.hidden === true) });
      });
    }, []);
    if (!data || (!data.count && !data.hidden)) return null;
    function set(shown) {
      var before = data;
      setData(Object.assign({}, data, { hidden: !shown })); setBusy(true);
      sb.rpc('admin_set_text', { p_key: TEST_RECORDS_KEY, p_value: { hidden: !shown } }).then(function (res) {
        setBusy(false);
        if (res.error) { setData(before); toast('Not saved: ' + res.error.message); return; }
        toast((shown ? 'The test records are back in the shop.' : 'The test records are hidden from the shop.') + ' It updates in about 2 minutes.');
      });
    }
    return h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-test-records' },
      h('h2', { id: 'settings-test-records', className: 'label-medium' }, 'Test records'),
      h('p', { className: 'body-small', id: 'settings-test-records-help' }, plural(data.count, 'record') + ' from Test import batches. Off: the shop leaves them out everywhere (home, lists, collections, search, shelves, their pages, bag and wantlist) and so does Listings here. They stay in Play and in the database as they are. Applied at once, without Save; the shop updates in about 2 minutes.'),
      h('div', null, h(Z.Toggle, { id: 'settings-test-records-toggle', label: 'Show test records in the shop', checked: !data.hidden, disabled: busy,
        'aria-describedby': 'settings-test-records-help', onChange: function (e) { set(e.target.checked); } })));
  }

  /* Settings → Newsletter on the home (decision 0324): after how many records the newsletter box comes on the phone
     home (0 = before the first). Saved on its own, as soon as the field is left or Enter is pressed, in the site_texts
     row `home.newsletter` = { after: n } (admin_set_text, which rebuilds the shop); empty = after the New in shelf.
     Not in Figma (design/open.md). */
  var HOME_NL_KEY = 'home.newsletter', HOME_NL_DEFAULT = 12;   // keep the default in sync with home.js SHELF_COUNT
  function HomeNewsletterAfter() {
    var vs = useState(null), value = vs[0], setValue = vs[1];   // as typed; null = loading
    var ss = useState(''), saved = ss[0], setSaved = ss[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    useEffect(function () {
      sb.from('site_texts').select('value').eq('key', HOME_NL_KEY).maybeSingle().then(function (res) {
        var v = !res.error && res.data && res.data.value && Number.isInteger(res.data.value.after) ? String(res.data.value.after) : '';
        setValue(v); setSaved(v);
      });
    }, []);
    if (value === null) return null;
    function save() {
      var t = String(value).trim();
      if (t === saved) return;
      var n = t === '' ? null : Number(t);
      if (n !== null && (!Number.isInteger(n) || n < 0 || n > 24)) { toast('Newsletter on the home: a whole number from 0 to 24, or empty.'); setValue(saved); return; }
      setBusy(true);
      sb.rpc('admin_set_text', { p_key: HOME_NL_KEY, p_value: n === null ? {} : { after: n } }).then(function (res) {
        setBusy(false);
        if (res.error) { toast('Not saved: ' + res.error.message); setValue(saved); return; }
        setSaved(t);
        toast((n === null ? 'The newsletter box comes after New in.' : n === 0 ? 'The newsletter box comes before the first record.' : 'The newsletter box comes after ' + n + (n === 1 ? ' record.' : ' records.')) + ' It updates in about 2 minutes.');
      });
    }
    return h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-home-nl' },
      h('h2', { id: 'settings-home-nl', className: 'label-medium' }, 'Newsletter on the home'),
      h('p', { className: 'body-small', id: 'settings-home-nl-help' }, 'On phones, after how many records of the home the newsletter box comes (0 = before the first). Empty: after New in (' + HOME_NL_DEFAULT + '). Saved when you leave the field, without Save.'),
      h('div', { className: 'admin-settings__number' }, h(Z.Input, { id: 'settings-home-nl-input', type: 'number', inputMode: 'numeric', min: 0, max: 24, step: 1,
        placeholder: String(HOME_NL_DEFAULT), disabled: busy, 'aria-labelledby': 'settings-home-nl', 'aria-describedby': 'settings-home-nl-help', value: value,
        onChange: function (e) { setValue(e.target.value); }, onBlur: save,
        onKeyDown: function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } } })));
  }

  /* Settings → Photo sizes (decision 0108; not in Figma yet, design/open.md): makes the smaller copies of the photos
     uploaded before 2026-11-17, once. A photo whose last copy (images.js → lastKey) already loads is skipped; the
     others are read back from storage (needs GET in the R2 CORS policy), resized here and uploaded next to the photo.
     Nothing changes in the database for those: the shop finds the copies at its next rebuild.
     Decision 0237: a photo that is not a WebP (the PNGs Safari made from Take photo before 0237, ~3.5 MB each, without
     copies) becomes a WebP with its copies under a NEW key; the listings that used the old key get the new one, the
     old file goes to media_trash (purge-media deletes it after 7 days, only if nothing uses it), the shop is rebuilt. */
  var OTHER_PHOTO = /^photos\/[0-9a-f-]{36}\.(png|jpe?g)$/;
  function PhotoSizes() {
    var ss = useState(null), state = ss[0], setState = ss[1];   // null | { running, done, total, made, converted, failed, error }
    async function run() {
      setState({ running: true, done: 0, total: 0, made: 0, converted: 0, failed: 0 });
      var res = await sb.from('listings').select('id, photo_keys');
      if (res.error) { setState({ error: 'Could not read the listings: ' + res.error.message }); return; }
      var keys = [];
      res.data.forEach(function (r) { (r.photo_keys || []).forEach(function (k) { if ((IMG.hasSizes(k) || OTHER_PHOTO.test(k)) && keys.indexOf(k) < 0) keys.push(k); }); });
      var made = 0, converted = 0, failed = 0, unreadable = 0, corsBlocked = false;
      for (var i = 0; i < keys.length; i++) {
        setState({ running: true, done: i, total: keys.length, made: made, converted: converted, failed: failed });
        var convert = !IMG.hasSizes(keys[i]);
        if (!convert) {
          var has = await loadImage(mediaUrl(IMG.lastKey(keys[i]))).then(function () { return true; }, function () { return false; });
          if (has) continue;
        }
        var img;
        // own query string: the browser may hold this photo from an earlier, non-CORS load
        try { img = await loadImage(mediaUrl(keys[i]) + '?sizes=1', true); }
        catch (e) { failed++; unreadable++; if (made + converted === 0 && unreadable >= 3) { corsBlocked = true; break; } continue; }
        try {
          if (convert) {
            var full = await webpOf(img, IMG.FULL, keys[i]);
            var key = await upload('photo', full.blob, null);
            await uploadSizes(key, await sizedCopies(full.canvas, keys[i]));
            var old = keys[i];
            var users = res.data.filter(function (r) { return (r.photo_keys || []).indexOf(old) >= 0; });
            for (var u = 0; u < users.length; u++) {
              var next = users[u].photo_keys.map(function (k) { return k === old ? key : k; });
              var up = await sb.from('listings').update({ photo_keys: next }).eq('id', users[u].id);
              if (up.error) throw new Error(up.error.message);
              users[u].photo_keys = next;
            }
            await sb.from('media_trash').upsert({ key: old, trashed_at: new Date().toISOString() });
            converted++;
          } else {
            await uploadSizes(keys[i], await sizedCopies(img, keys[i]));
            made++;
          }
        } catch (e) { failed++; }
      }
      if (converted) await sb.rpc('mark_site_build');
      setState({ running: false, done: keys.length, total: keys.length, made: made, converted: converted, failed: failed,
                 error: corsBlocked ? 'Storage does not let the admin read the photos back. In Cloudflare → R2 → store-media → Settings → CORS policy, add "GET" to AllowedMethods, then try again.' : null });
    }
    var st = state || {};
    var doneText = function () {
      var parts = [];
      if (st.made) parts.push(st.made + (st.made === 1 ? ' photo now has its sizes.' : ' photos now have their sizes.'));
      if (st.converted) parts.push(st.converted + (st.converted === 1 ? ' photo is' : ' photos are') + ' now WebP. The shop updates in about 2 minutes.');
      if (!parts.length) parts.push('Every photo is already a WebP with its sizes.');
      if (st.failed) parts.push(st.failed + ' could not be read.');
      return parts.join(' ');
    };
    return h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-photo-sizes' },
      h('h2', { id: 'settings-photo-sizes', className: 'label-medium' }, 'Photo sizes'),
      h('p', { className: 'body-small', id: 'settings-photo-sizes-help' }, 'Every photo you upload is a WebP with smaller copies (' + IMG.WIDTHS.join(', ') + ' px), so cards, bag and player load light images. Photos uploaded before 17 November 2026 have no copies, and photos taken in Safari before 16 December 2026 are heavy PNGs: fix both here, once.'),
      st.error ? h('p', { className: 'body-small admin-status--error', role: 'alert' }, st.error) : null,
      h('p', { className: 'body-small', role: 'status' },
        st.running ? (st.total ? 'Checking photo ' + (st.done + 1) + ' of ' + st.total + '… ' + (st.made + st.converted) + ' done.' : 'Reading the listings…')
        : state && !st.error && st.total !== undefined ? doneText()
        : ''),
      h('div', null, h(Z.Button, { hierarchy: 'secondary', 'aria-busy': st.running || undefined, 'aria-describedby': 'settings-photo-sizes-help',
        onClick: st.running ? undefined : run }, 'Make photo sizes')));
  }

  /* Settings → Sample level (decision 0192; not in Figma, like Photo sizes): brings the samples already in the shop to
     the level of 0192, once. Each sample is read back from storage, levelled by packages/audio/web-level.js and, when
     that changed it, encoded at 128 kbps and uploaded under a NEW key; the samples rows that used the old key get the new
     one and the old file goes to media_trash (purge-media deletes it after 7 days, only if nothing uses it). A sample
     already at level is skipped, so running it again does nothing. Then the shop is rebuilt once. */
  function LevelSamples() {
    var ss = useState(null), state = ss[0], setState = ss[1];   // null | { running, done, total, levelled, failed, error }
    async function run() {
      setState({ running: true, done: 0, total: 0, levelled: 0, failed: 0 });
      var res = await sb.from('samples').select('audio_key');
      if (res.error) { setState({ error: 'Could not read the samples: ' + res.error.message }); return; }
      var keys = [];
      res.data.forEach(function (r) { if (r.audio_key && keys.indexOf(r.audio_key) < 0) keys.push(r.audio_key); });
      var Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      var levelled = 0, failed = 0, unreadable = 0;
      for (var i = 0; i < keys.length; i++) {
        setState({ running: true, done: i, total: keys.length, levelled: levelled, failed: failed });
        var audio;
        try {
          var got = await fetch(mediaUrl(keys[i]) + '?level=1');   // own query string, as Photo sizes: no cached non-CORS copy
          if (!got.ok) throw new Error(String(got.status));
          audio = await new Ctx(2, 1, 44100).decodeAudioData(await got.arrayBuffer());
        } catch (e) { failed++; unreadable++; if (levelled === 0 && unreadable >= 3 && unreadable === i + 1) break; continue; }
        if (!levelForWeb(audio, audio.length)) continue;            // already at level
        try {
          var key = await upload('sample', await encodeMp3(audio, audio.length, 0), null);
          var up = await sb.from('samples').update({ audio_key: key }).eq('audio_key', keys[i]);
          if (up.error) throw new Error(up.error.message);
          await sb.from('media_trash').upsert({ key: keys[i], trashed_at: new Date().toISOString() });
          levelled++;
        } catch (e) { failed++; }
      }
      if (levelled) await sb.rpc('mark_site_build');
      setState({ running: false, done: keys.length, total: keys.length, levelled: levelled, failed: failed,
                 error: levelled === 0 && unreadable >= 3 && failed === unreadable ? 'Storage does not let the admin read the samples back. In Cloudflare → R2 → store-media → Settings → CORS policy, add "GET" to AllowedMethods, then try again.' : null });
    }
    var st = state || {};
    return h('section', { className: 'admin-shipping__section', 'aria-labelledby': 'settings-sample-level' },
      h('h2', { id: 'settings-sample-level', className: 'label-medium' }, 'Sample level'),
      h('p', { className: 'body-small', id: 'settings-sample-level-help' }, 'Every sample you upload plays on the shop at the same level, about as loud as other record shops. Samples uploaded before 26 November 2026 are quieter: bring them to that level here, once. Your WAV and MP3 320 files are not touched. Samples already at level are skipped. The shop updates in about 2 minutes.'),
      st.error ? h('p', { className: 'body-small admin-status--error', role: 'alert' }, st.error) : null,
      h('p', { className: 'body-small', role: 'status' },
        st.running ? (st.total ? 'Sample ' + (st.done + 1) + ' of ' + st.total + '… ' + st.levelled + ' done.' : 'Reading the samples…')
        : state && !st.error && st.total !== undefined ? (st.levelled ? st.levelled + (st.levelled === 1 ? ' sample is' : ' samples are') + ' now at level. ' : 'Every sample is already at level. ') + (st.failed ? st.failed + ' could not be done.' : '')
        : ''),
      h('div', null, h(Z.Button, { hierarchy: 'secondary', 'aria-busy': st.running || undefined, 'aria-describedby': 'settings-sample-level-help',
        onClick: st.running ? undefined : run }, 'Level samples')));
  }

  // ── Shipping ──────────────────────────────────────────────────────────────
  /* Figma BACKEND → Shipping (2201:4782, 2026-11-12, decision 0057): formats (weight per record), packaging, zones,
     rates, and "Check an order" with the same maths as the shop (packages/shipping/shipping.js). One Save for the whole
     page = public.admin_save_shipping (migration 0015), which also rebuilds the shop (the bag carries the config).
     The form keeps text (what is typed); numbers are parsed on check and save. Route: #shipping */
  var SHIP = window.HighmuzikShipping;
  var regionName = (function () {
    try { var dn = new Intl.DisplayNames(['en'], { type: 'region' }); return function (c) { try { return dn.of(c); } catch (e) { return c; } }; }
    catch (e) { return function (c) { return c; }; }
  })();
  function gramsText(g) { return g === null || g === undefined ? '' : String(g); }
  function kgText(g) { return g === null || g === undefined ? '' : String(g / 1000).replace('.', ','); }
  function toInt(t) { var s = String(t || '').trim(); return /^\d+$/.test(s) ? parseInt(s, 10) : NaN; }
  function kgToGrams(t) { var s = String(t || '').trim().replace(',', '.'); return /^\d+(\.\d{1,3})?$/.test(s) ? Math.round(parseFloat(s) * 1000) : NaN; }
  function codesOf(t) { return String(t || '').toUpperCase().split(/[\s,;]+/).filter(Boolean); }
  function shipKey() { return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function toForm(c) {
    return {
      formats: SHIP.FORMATS.map(function (f) {
        var row = (c.formats || []).filter(function (x) { return x.format === f; })[0];
        return { format: f, weight: row ? gramsText(row.weight_g) : '' };
      }),
      packages: (c.packages || []).map(function (p) {
        var max = {}; SHIP.FORMATS.forEach(function (f) { max[f] = (p.max || {})[f] ? String(p.max[f]) : ''; });
        return { id: p.id, name: p.name, max: max, weight: gramsText(p.weight_g), cost: p.cost_cents > 0 ? centsToText(p.cost_cents).replace('.', ',') : '' };
      }),
      zones: (c.zones || []).map(function (z) { return { id: z.id, name: z.name, countries: (z.countries || []).join(', ') }; }),
      rates: (c.rates || []).map(function (r) { return { key: shipKey(), zone: r.zone_id, pkg: r.package_id, upTo: kgText(r.max_weight_g), service: r.service, price: centsToText(r.price_cents) }; }),
      minimum: c.min_order_cents > 0 ? centsToText(c.min_order_cents).replace('.', ',') : ''
    };
  }
  function toConfig(f) {
    return {
      formats: f.formats.map(function (x) { return { format: x.format, weight_g: toInt(x.weight) }; }),
      packages: f.packages.map(function (p) {
        var max = {}; SHIP.FORMATS.forEach(function (fm) { var t = String(p.max[fm] || '').trim(); if (t) max[fm] = toInt(t); });
        // packaging cost (decision 0219): empty = free (null), "1" / "0,40" → cents, added to every parcel's rate
        return { id: p.id, name: p.name.trim(), weight_g: toInt(p.weight), cost_cents: textToCents(p.cost), max: max };
      }),
      zones: f.zones.map(function (z) { return { id: z.id, name: z.name.trim(), countries: codesOf(z.countries) }; }),
      rates: f.rates.map(function (r) { return { zone_id: r.zone, package_id: r.pkg, max_weight_g: kgToGrams(r.upTo), service: r.service.trim(), price_cents: textToCents(r.price) }; }),
      // empty = no minimum (null); "20" / "20,50" → cents (decision 0072)
      min_order_cents: textToCents(f.minimum)
    };
  }
  // "2 × 12", 1 × 7"" (also "2x12", "LP") → items for shipping.js
  function parseRecords(t) {
    var items = [], bad = [];
    String(t || '').split(/[,;+]/).forEach(function (part) {
      var s = part.trim(); if (!s) return;
      var m = /^(?:(\d+)\s*[×x*]\s*)?(7|10|12|LP)\s*(?:"|''|”|inch)?$/i.exec(s);
      if (!m) { bad.push(s); return; }
      var f = /lp/i.test(m[2]) ? 'LP' : m[2] + '"';
      for (var i = 0; i < (m[1] ? parseInt(m[1], 10) : 1); i++) items.push({ format: f, weight_g: null });
    });
    return { items: items, bad: bad };
  }

  function Shipping() {
    var fs = useState(null), form = fs[0], setForm = fs[1];
    var er = useState(null), error = er[0], setError = er[1];
    var vs = useState([]), problems = vs[0], setProblems = vs[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var cs = useState('DE'), checkCountry = cs[0], setCheckCountry = cs[1];
    var rs = useState('2 × 12", 1 × 7"'), checkRecords = rs[0], setCheckRecords = rs[1];

    useEffect(function () {
      sb.from('shipping_settings').select('config').maybeSingle().then(function (res) {
        if (res.error) setError(res.error.message);
        else if (!res.data) setError('no settings row');
        else setForm(toForm(res.data.config));
      });
    }, []);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' },
      'Could not load the shipping settings: ' + error + '. Is migration 0015 (shipping) applied?');
    if (!form) return h('p', { className: 'body-medium' }, 'Loading…');

    function set(list, i, key, value) {
      setForm(function (cur) {
        var next = Object.assign({}, cur);
        next[list] = cur[list].map(function (row, j) { if (j !== i) return row; var r = Object.assign({}, row); r[key] = value; return r; });
        return next;
      });
      setProblems([]);
    }
    function add(list, row) { setForm(function (cur) { var next = Object.assign({}, cur); next[list] = cur[list].concat([row]); return next; }); }
    function remove(list, i) { setForm(function (cur) { var next = Object.assign({}, cur); next[list] = cur[list].filter(function (_r, j) { return j !== i; }); return next; }); setProblems([]); }
    function field(list, i, key, label, extra) {
      return h(Z.Input, Object.assign({ size: 'compact', 'aria-label': label, value: form[list][i][key],
        onChange: function (e) { set(list, i, key, e.target.value); } }, extra || {}));
    }
    // a field inside an object of a row (package max per format)
    function subField(list, i, key, sub, label, extra) {
      return h(Z.Input, Object.assign({ size: 'compact', 'aria-label': label, value: form[list][i][key][sub],
        onChange: function (e) { var v = Object.assign({}, form[list][i][key]); v[sub] = e.target.value; set(list, i, key, v); } }, extra || {}));
    }
    function select(list, i, key, label, options) {
      return h(Z.Input, { variant: 'select', size: 'compact', 'aria-label': label, value: form[list][i][key],
        onChange: function (e) { set(list, i, key, e.target.value); } }, opts(options));
    }
    function removeButton(list, i, what) {
      return h(Z.Button, { hierarchy: 'secondary', size: 'small', 'aria-label': 'Remove ' + what, onClick: function () { remove(list, i); } }, 'Remove');
    }
    function table(id, cols, rows) {
      return h('div', { className: 'admin-table-wrap' },
        h('table', { id: id, className: 'admin-table admin-shipping__table body-small' },
          h('thead', null, h('tr', null, cols.map(function (c, i) { return h('th', { key: i, scope: 'col', className: c.className || '' }, c.label); }))),
          // each cell carries its column name: on mobile the rows stack and show it above the field (decision 0089)
          h('tbody', null, React.Children.map(rows, function (tr) {
            if (!tr || !tr.props) return tr;
            return React.cloneElement(tr, null, React.Children.map(tr.props.children, function (td, i) {
              return td && cols[i] && cols[i].label ? React.cloneElement(td, { 'data-label': cols[i].label }) : td;
            }));
          }))));
    }
    function section(key, heading, help, body, addLabel, onAdd) {
      var hid = 'shipping-' + key;
      return h('section', { className: 'admin-shipping__section', 'aria-labelledby': hid },
        h('h2', { id: hid, className: 'label-medium' }, heading),
        h('p', { className: 'body-small' }, help),
        body,
        addLabel ? h('div', null, h(Z.Button, { hierarchy: 'secondary', onClick: onAdd }, addLabel)) : null);
    }

    var pkgOptions = form.packages.map(function (p) { return [p.id, p.name || '(no name)']; });
    var zoneOptions = form.zones.map(function (z) { return [z.id, z.name || '(no name)']; });
    var config = toConfig(form);
    var used = function (key, id) { return form.rates.some(function (r) { return r[key] === id; }); };

    // Check an order: the same estimate as the bag
    var parsed = parseRecords(checkRecords);
    var est = parsed.bad.length ? null : SHIP.estimate(config, parsed.items, checkCountry);
    var countriesInZones = form.zones.reduce(function (all, z) { return all.concat(codesOf(z.countries)); }, []);
    var checkOptions = countriesInZones.concat(countriesInZones.indexOf(checkCountry) === -1 ? [checkCountry] : [])
      .map(function (c) { return [c, regionName(c)]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); });
    var result;
    if (parsed.bad.length) result = 'Write the records as “2 × 12", 1 × 7"” (formats 7", 10", 12", LP): “' + parsed.bad[0] + '” is not clear.';
    else if (!est || est.status === 'empty') result = 'Add some records.';
    else if (est.status === 'not-configured') result = 'No rates yet: the shop says “Calculated at checkout”.';
    else if (est.status === 'not-served') result = regionName(checkCountry) + ' is in no zone: the bag says “We don’t ship to ' + regionName(checkCountry) + ' yet”.';
    else if (est.status === 'no-package') result = 'No package takes every format of this order: give a package a maximum for it.';
    else if (est.status === 'too-heavy') result = 'A parcel is heavier than every rate of ' + est.zone.name + ' for its package. The bag says it is too big for one parcel.';
    else {
      var weights = {}; config.formats.forEach(function (f) { weights[f.format] = f.weight_g; });
      var lines = est.parcels.map(function (pc) {
        var counts = {}; pc.items.forEach(function (it) { counts[it.format] = (counts[it.format] || 0) + 1; });
        var parts = Object.keys(counts).map(function (f) { return (counts[f] > 1 ? counts[f] + ' × ' : '') + weights[f] + ' g'; });
        var euros = function (c) { return centsToText(c).replace('.', ',') + '€'; };
        return pc.package.name + ', ' + parts.join(' + ') + ' + ' + pc.package.weight_g + ' g packaging = ' + pc.weight_g + ' g → ' +
          pc.rate.service + ', ' + euros(pc.rate.price_cents) +
          (pc.packaging_cents > 0 ? ' + ' + euros(pc.packaging_cents) + ' packaging = ' + euros(pc.price_cents) : '');
      });
      result = lines.join('\n') + (est.parcels.length > 1 ? '\n' + est.parcels.length + ' parcels, ' + centsToText(est.price_cents).replace('.', ',') + '€' : '');
    }

    async function save() {
      var errs = SHIP.validate(config);
      if (errs.length) { setProblems(errs); return; }
      setBusy(true);
      var res = await sb.rpc('admin_save_shipping', { p_config: config });
      setBusy(false);
      if (res.error) { setProblems(['Nothing saved: ' + res.error.message]); return; }
      setProblems([]);
      toast('Shipping saved. The shop updates in about 2 minutes.');
    }

    return h('div', { className: 'admin-section admin-shipping' },
      h('h1', { className: 'label-extra-large' }, 'Shipping'),
      h('div', { className: 'admin-toolbar' },
        h('p', { className: 'body-small admin-shipping__intro' }, 'Prices come from the carriers’ price lists (DHL, Deutsche Post, Hermes): update them when the lists change. The bag shows an estimate for the chosen country; checkout recalculates it on the server.'),
        h(Z.Button, { hierarchy: 'secondary', 'aria-busy': busy || undefined, onClick: busy ? undefined : save }, 'Save')),
      problems.length ? h('ul', { className: 'admin-shipping__problems body-small admin-status--error', role: 'alert' },
        problems.map(function (p, i) { return h('li', { key: i }, p); })) : null,

      // Figma BACKEND → Shipping → `minimum order` (2247:3101, decision 0072): records only, shipping excluded
      section('minimum', 'Minimum order', 'The value of the records in the bag (shipping excluded) needed to check out. Empty = no minimum.',
        h('div', { className: 'admin-shipping__minimum' },
          h('label', { className: 'body-small', htmlFor: 'shipping-minimum-value' }, 'Minimum'),
          h(Z.Input, { size: 'compact', id: 'shipping-minimum-value', value: form.minimum, suffix: '€', inputMode: 'decimal',
            onChange: function (e) { var v = e.target.value; setForm(function (cur) { return Object.assign({}, cur, { minimum: v }); }); setProblems([]); } }))),

      section('formats', 'Formats', 'Weight of one record with its sleeve. A listing can override it (heavy pressings, box sets).',
        table('shipping-formats', [{ label: 'Format', className: 'admin-shipping__w-name' }, { label: 'Weight per record', className: 'admin-shipping__w-weight' }, { label: '' }],
          form.formats.map(function (f, i) {
            return h('tr', { key: f.format }, h('td', null, f.format),
              h('td', { className: 'admin-shipping__w-weight' }, field('formats', i, 'weight', 'Weight per record, ' + f.format + ', grams', { suffix: 'g', inputMode: 'numeric' })),
              h('td', null));
          }))),

      section('packaging', 'Packaging', 'How many records of each format fit in a package (empty = none). A mixed order shares the space: 2 LP out of 5 leave 60% for the rest. The bag picks the cheapest way to pack an order, in more parcels if it has to. The package weight is added to the records; its cost is added to the shipping price of every parcel.',
        table('shipping-packages', [{ label: 'Package' }].concat(SHIP.FORMATS.map(function (f) { return { label: 'Max ' + f }; }),
          [{ label: 'Packaging weight' }, { label: 'Packaging cost', className: 'admin-shipping__w-short' }, { label: '', className: 'admin-shipping__actions' }]),
          form.packages.map(function (p, i) {
            var name = p.name || 'package ' + (i + 1);
            return h('tr', { key: p.id },
              h('td', { className: 'admin-shipping__w-name' }, field('packages', i, 'name', 'Package ' + (i + 1) + ' name')),
              SHIP.FORMATS.map(function (f) {
                return h('td', { key: f, className: 'admin-shipping__w-count' }, subField('packages', i, 'max', f, name + ': maximum ' + f + ' records', { inputMode: 'numeric' }));
              }),
              h('td', { className: 'admin-shipping__w-weight' }, field('packages', i, 'weight', name + ': packaging weight, grams', { suffix: 'g', inputMode: 'numeric' })),
              // Figma BACKEND → Shipping → packaging → `cost` (2701:821, decision 0219)
              h('td', { className: 'admin-shipping__w-short' }, field('packages', i, 'cost', name + ': packaging cost, euros', { suffix: '€', inputMode: 'decimal' })),
              h('td', { className: 'admin-shipping__actions' }, used('pkg', p.id) ? null : removeButton('packages', i, name)));
          })),
        'Add package', function () { add('packages', { id: shipKey(), name: '', max: { '7"': '', '10"': '', '12"': '', 'LP': '' }, weight: '', cost: '' }); }),

      section('zones', 'Zones', 'Countries outside every zone can’t check out: the bag says “We don’t ship to … yet”. Countries as two-letter codes (DE, FR, GB…).',
        table('shipping-zones', [{ label: 'Zone', className: 'admin-shipping__w-name' }, { label: 'Countries' }, { label: '', className: 'admin-shipping__actions' }],
          form.zones.map(function (z, i) {
            var name = z.name || 'zone ' + (i + 1);
            var codes = codesOf(z.countries);
            return h('tr', { key: z.id },
              h('td', { className: 'admin-shipping__w-name' }, field('zones', i, 'name', 'Zone ' + (i + 1) + ' name')),
              h('td', null, field('zones', i, 'countries', name + ': countries, two-letter codes',
                { supportText: codes.length ? codes.map(regionName).join(', ') : 'No countries yet.' })),
              h('td', { className: 'admin-shipping__actions' }, used('zone', z.id) ? null : removeButton('zones', i, name)));
          })),
        'Add zone', function () { add('zones', { id: shipKey(), name: '', countries: '' }); }),

      section('rates', 'Rates', 'For each zone and package, the first row whose weight limit fits the order wins. An order heavier than every row can’t check out.',
        table('shipping-rates', [{ label: 'Zone', className: 'admin-shipping__w-select' }, { label: 'Package', className: 'admin-shipping__w-select' }, { label: 'Up to', className: 'admin-shipping__w-short' }, { label: 'Service (shown at checkout)' }, { label: 'Price', className: 'admin-shipping__w-short' }, { label: '', className: 'admin-shipping__actions' }],
          form.rates.map(function (r, i) {
            var n = 'Rate ' + (i + 1);
            return h('tr', { key: r.key },
              h('td', { className: 'admin-shipping__w-select' }, select('rates', i, 'zone', n + ': zone', zoneOptions)),
              h('td', { className: 'admin-shipping__w-select' }, select('rates', i, 'pkg', n + ': package', pkgOptions)),
              h('td', { className: 'admin-shipping__w-short' }, field('rates', i, 'upTo', n + ': up to, kilograms', { suffix: 'kg', inputMode: 'decimal' })),
              h('td', null, field('rates', i, 'service', n + ': service')),
              h('td', { className: 'admin-shipping__w-short' }, field('rates', i, 'price', n + ': price, euros', { suffix: '€', inputMode: 'decimal' })),
              h('td', { className: 'admin-shipping__actions' }, removeButton('rates', i, n)));
          })),
        'Add rate', function () {
          add('rates', { key: shipKey(), zone: (form.zones[0] || {}).id || '', pkg: (form.packages[form.packages.length - 1] || {}).id || '', upTo: '', service: '', price: '' });
        }),

      section('check', 'Check an order', 'Try a bag before saving: the same calculation the shop and checkout use.',
        h('div', null,
          h('div', { className: 'admin-shipping__check' },
            h(Z.Input, { variant: 'select', label: 'Country', value: checkCountry, onChange: function (e) { setCheckCountry(e.target.value); } }, opts(checkOptions)),
            h(Z.Input, { label: 'Records', value: checkRecords, onChange: function (e) { setCheckRecords(e.target.value); } })),
          h('p', { className: 'body-medium admin-shipping__result', role: 'status' }, result))));
  }

  // ── Discogs search and Photo of the label (Create listing) ──────────
  // a release as the picker shows it, from the discogs-lookup release answer (a pasted link)
  function releaseFromLookup(d) {
    var fmt = d.format || {}, desc = (fmt.descriptions || []).slice(0, 2).join(', ') || fmt.name || '';
    return { id: d.releaseId, title: (d.artist || 'Unknown') + ' – ' + (d.title || ''), thumb: '',
             meta: [d.label, d.catNo, d.year, d.country, desc].filter(function (x) { return x && String(x) !== '0'; }).join(', '),
             uri: 'https://www.discogs.com/release/' + d.releaseId };
  }
  /* Record: the offer form's "Which record" (Figma `which record`, 0069) for the admin. ARIA 1.2 combobox: focus stays
     in the input, arrows move aria-activedescendant, Enter picks (or submits when nothing is highlighted), Escape
     closes. 3+ letters ask discogs-lookup { query } (debounced; a newer request wins); a pasted release link resolves. */
  /* Search Discogs while typing (Create listing → Discogs match, decision 0156). ARIA 1.2
     combobox: focus stays in the input, arrows move aria-activedescendant, Enter picks, Escape closes. 3+ letters ask
     discogs-lookup { query } (debounced; a newer request wins). opts.resolveLinks: a pasted release link is looked up
     and offered as the one result (Which record); without it a link or a number closes the list (Discogs match fetches it). */
  function useDiscogsSearch(id, opts) {
    opts = opts || {};
    var rs = useState(null), box = rs[0], setBox = rs[1];          // null | { results: [] } | { message: '' }
    var ac = useState(-1), active = ac[0], setActive = ac[1];
    var timer = useRef(null), seq = useRef(0);
    useEffect(function () { return function () { clearTimeout(timer.current); }; }, []);
    function close() { clearTimeout(timer.current); seq.current++; setBox(null); setActive(-1); }
    function show(next) { clearTimeout(timer.current); seq.current++; setBox(next); setActive(-1); }
    function search(q) {
      clearTimeout(timer.current);
      var n = ++seq.current, t = q.trim();
      var link = t.match(/discogs\.com\/(?:[a-z-]+\/)?(release|master)\/(\d+)/i);
      if (link && link[1].toLowerCase() === 'master') { setBox({ message: 'That link is the master (every pressing). Search the title and pick your pressing, or paste its release link.' }); setActive(-1); return; }
      if (!opts.resolveLinks && (link || /^\[?r?\d+\]?$/i.test(t))) { setBox(null); setActive(-1); return; }
      if (!link && t.length < 3) { setBox(null); setActive(-1); return; }
      var empty = opts.emptyMessage || 'No match on Discogs.';
      timer.current = setTimeout(function () {
        var ask = link ? invoke('discogs-lookup', { releaseId: parseInt(link[2], 10) }).then(function (d) { return [releaseFromLookup(d)]; })
                       : invoke('discogs-lookup', { query: t }).then(function (d) { return d.results || []; });
        ask.then(function (list) {
          if (n !== seq.current) return;
          setBox(list.length ? { results: list } : { message: empty }); setActive(-1);
        }).catch(function (err) {
          if (n !== seq.current) return;
          setBox({ message: 'Discogs isn’t answering (' + err.message + ').' + (opts.failHint ? ' ' + opts.failHint : '') }); setActive(-1);
        });
      }, link ? 0 : 350);
    }
    var results = box && box.results || [];
    function pickWith(onPick) { return function (r) { close(); onPick(r); }; }
    return {
      box: box, results: results, close: close, show: show, search: search,
      // props for the Input
      inputProps: function (onPick) {
        var pick = pickWith(onPick);
        return { autoComplete: 'off', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': results.length ? 'true' : 'false',
          'aria-controls': id + '-list', 'aria-activedescendant': active >= 0 ? id + '-opt-' + active : undefined,
          onKeyDown: function (e) {
            if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); setActive((active + 1) % results.length); }
            else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); setActive((active - 1 + results.length) % results.length); }
            else if (e.key === 'Enter' && active >= 0 && results[active]) { e.preventDefault(); pick(results[active]); }
            else if (e.key === 'Escape' && box) { e.preventDefault(); close(); }
          },
          onBlur: function () { setTimeout(close, 150); } };
      },
      // the ReleaseList under the Input + the live region
      list: function (onPick) {
        var pick = pickWith(onPick);
        return [
          box ? h(Z.ReleaseList, { key: 'list', className: 'admin-picker__list', listId: id + '-list', label: 'Releases on Discogs', message: box.message },
            results.map(function (r, i) {
              return h(Z.ReleaseOption, { key: r.id, id: id + '-opt-' + i, title: r.title, meta: r.meta, thumb: r.thumb, highlighted: i === active,
                onMouseDown: function (e) { e.preventDefault(); }, onClick: function () { pick(r); } });
            })) : null,
          h('p', { key: 'live', className: 'hm-visually-hidden', 'aria-live': 'polite' },
            box ? (box.message || results.length + (results.length === 1 ? ' release' : ' releases') + ' found. Use the arrow keys to choose.') : '')
        ];
      }
    };
  }
  /* Photo of the label (Figma BACKEND → Create → `photo of the label`, state default | reading | read | not read; decisions 0090, 0171).
     Opens the phone's back camera (a file picker on desktop). The photo is shrunk here (longest side 1280 px, JPEG),
     read by read-label (free vision model on Cloudflare Workers AI, nothing stored), then the fields go to
     discogs-lookup { fields }: barcode, then catalogue number, then artist + title. No pressing found: the words read
     become the title of line 1 when it is empty (0171). */
  var PHOTO_SIDE = 1280;
  function shrinkPhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('this file is not a photo the browser can open')); };
      img.src = url;
    });
  }
  // an image of the listing (a local blob or the media URL) → the same base64 JPEG as shrinkPhoto. Media URLs are read
  // with CORS (the photo-sizes backfill reads them the same way); an own query string skips a non-CORS cached copy.
  async function imageToBase64(src) {
    var blob = /^blob:/.test(src);
    var img = await loadImage(blob ? src : src + (src.indexOf('?') < 0 ? '?' : '&') + 'read=1', !blob);
    var k = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    var c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85).split(',')[1];
  }
  function PhotoField(props) {
    var ss = useState({ state: 'default', text: '' }), st = ss[0], setSt = ss[1];
    var ps = useState(0), progress = ps[0], setProgress = ps[1];
    var input = useRef(null), seq = useRef(0), tick = useRef(null);
    useEffect(function () { return function () { clearInterval(tick.current); }; }, []);
    /* the reader gives no progress: the bar is an estimate (0091). It eases towards a ceiling for the step
       (reading ~10 s → 85 %, Discogs → 97 %) and never stops moving or reaches 100 % until the answer is in. */
    function creep(ceiling, seconds) {
      clearInterval(tick.current);
      var k = 1 - Math.pow(0.05, 0.2 / seconds);   // ~95 % of the way to the ceiling after `seconds`
      tick.current = setInterval(function () {
        setProgress(function (p) { return p + Math.max((ceiling - p) * k, 0.05); });
      }, 200);
    }
    function stopAt(value) { clearInterval(tick.current); setProgress(value); }
    async function onFile(e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';                       // the same photo can be taken again
      if (!file) return;
      readAll([function () { return shrinkPhoto(file); }]);
    }
    /* Fetch from label (Gio 2026-11-17, Figma Create → `discogs actions` boolean `fetch from label`): the listing's own
       images, read one by one in list order; the first one that finds releases on Discogs gives the list. */
    function fromImages() {
      readAll((props.images || []).map(function (src) { return function () { return imageToBase64(src); }; }));
    }
    // sources: functions that give the base64 JPEG of a photo. Each is read with read-label, then looked up on Discogs.
    async function readAll(sources) {
      var n = ++seq.current, many = sources.length > 1, lastRead = null;
      for (var i = 0; i < sources.length; i++) {
        setProgress(3);
        setSt({ state: 'reading', text: many ? 'Reading image ' + (i + 1) + ' of ' + sources.length + '…' : 'Reading the label…' });
        creep(85, 10);
        try {
          var image = await sources[i]();
          var got = await invoke('read-label', { image: image });
          if (n !== seq.current) return;
          if (!got.read) continue;
          var r = got.read;
          var said = [r.artist, r.title, [r.label, r.catno].filter(Boolean).join(' ')].filter(Boolean).join(', ');
          if (props.onText) props.onText(got.query);
          setSt({ state: 'reading', text: 'Looking for it on Discogs…' });
          creep(97, 3);
          var found = await invoke('discogs-lookup', { fields: r });
          if (n !== seq.current) return;
          lastRead = { said: said, query: got.query, results: found.results || [] };
          if (lastRead.results.length) break;
        } catch (err) {
          if (n !== seq.current) return;
          if (!many) { stopAt(0); setSt({ state: 'not read', text: 'Not read: ' + err.message }); return; }
        }
      }
      if (n !== seq.current) return;
      if (!lastRead) {
        stopAt(0);
        setSt({ state: 'not read', text: many ? 'Couldn’t read a label in the images. Add a closer photo of the label, or type it.'
          : 'Couldn’t read the label. Try closer, flat and with more light, or type it.' });
        return;
      }
      stopAt(100);
      props.onFound({ results: lastRead.results, query: lastRead.query });
      // no pressing found: the release list under it says what happens next (0171)
      setSt({ state: 'read', text: 'Read from the photo: ' + lastRead.said + '.' + (lastRead.results.length ? ' ' + (props.pickHint || 'Pick your pressing in the list.') : '') });
    }
    var reading = st.state === 'reading';
    // the button sits in a row after props.actions (Create, 0092)
    var button = h(Z.Button, { type: 'button', hierarchy: 'secondary', disabled: props.disabled,
        'aria-busy': reading || undefined, onClick: function () { if (!reading) input.current.click(); } },
        st.state === 'read' || st.state === 'not read' ? 'Another photo' : 'Photo of the label');
    return h('div', { className: 'admin-photo' },
      h('input', { ref: input, type: 'file', accept: 'image/*', capture: 'environment', className: 'hm-visually-hidden',
        tabIndex: -1, 'aria-hidden': 'true', onChange: onFile }),
      h('div', { className: 'admin-photo-actions' }, props.actions, button,
        props.images && props.images.length ? h(Z.Button, { type: 'button', hierarchy: 'secondary', disabled: props.disabled,
          'aria-busy': reading || undefined, onClick: function () { if (!reading) fromImages(); } }, 'Fetch from label') : null),
      reading ? h(Z.ProgressBar, { value: progress, 'aria-label': 'Reading the photo' }) : null,
      h('p', { className: 'body-small admin-photo__status', role: 'status' }, st.text));
  }
  // ── Play ──────────────────────────────────────────────────────────────────
  /* Figma BACKEND → Play (decision 0240, migration 0054): questions about the catalogue, ten at a time, made for the
     phone, to settle the shop's taxonomy before genres and tags are cleaned up. Four games:
     · Which shelf: one style per record · Which decade: the records with no year · Your picks: Gio's own flags
     · Same or different: pairs of look-alike genre / tag words.
     A card = the label photos (the record's first two photos), its Discogs link, its clips (the 128 kbps copies, in the
     shop's Player docked at the bottom, decision 0242), what the
     record says today, and the answers. An answer is saved at once in public.play_answers and changes NOTHING in the
     shop; "Undo" takes the last one back. The vocabulary (styles, picks, pairs) is packages/taxonomy, a proposal.
     Records = releases: copies of the same release are one card (genres and years live on the release).
     If a clip was playing when an answer is given, the next record's first clip starts by itself; if not, it stays silent.
     Routes: #play (the games) · #play/decade · #play/pairs · #play/picks (a round) · #play/shelf (the shelves, PlayShelves)
     Quiz (decisions 0241, 0245, 0246, migration 0055): #play/quiz asks what Gio hears, question by question. That
     describes the record; a working style is a note he may add. The questions are his: he edits them in
     #play/cascade (· /<question> · /<question>/<answer>), saved as one play_answers row (game 'quiz_def').
     Groups (decision 0246): #play/groups, the described records grouped and named, see PlayGroups.
     The logic is packages/taxonomy/quiz.js and groups.js. */
  var TX = window.HighmuzikTaxonomy, QZ = window.HighmuzikQuiz, GR = window.HighmuzikGroups;
  var QUIZ_DEF = 'quiz_def', QUIZ_ROW = 'cascade';
  var PLAY_ROUND = 10;
  var PLAY_GAMES = [
    ['quiz', 'Quiz', 'What you hear, question by question. The groups come from it.'],
    ['sheet', 'Checklist', 'One record, every question on one page. Tick all that fits.'],
    ['shelf', 'Which shelf', 'Your shelves, as at home. Name them, then drag records onto them.'],
    ['decade', 'Which decade', 'Records with no year. Your ear is enough.'],
    ['pairs', 'Same or different', 'Two words that look alike: keep both, or make them one.'],
    ['picks', 'Your picks', 'Flag what you would point a friend to.']
  ];
  function loadPlay() {
    return Promise.all([loadPlayListings(), sb.from('play_answers').select('game,subject,answer')]);
  }
  // every record with its clips (not archived; shop, Bargain crate and Personal collection): Play and Playlists (0285)
  function loadPlayListings() {
    return sb.from('listings').select('id,sku,slug,status,section,custom_title,photo_keys,original_keys,sort_order,created_at,release_id,' +
        'release:releases(year,year_precision,format,country,genres,discogs_release_id,label_entity:labels(name),tag_rows:release_tags(tag:tags(name)),' +
        'lines:release_lines(position,artist,title),samples(id,title,track_position,audio_key,sort,duration_s))')
        .neq('status', 'archived').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
  }
  // one record per release: the copy with photos (a shop copy before a personal one) stands for it
  function playRecords(rows) {
    var by = {}, order = [];
    rows.forEach(function (row) {
      var cur = by[row.release_id];
      function weight(x) { return ((x.photo_keys || []).length ? 0 : 2) + (x.section === 'personal' ? 1 : 0); }
      if (!cur) { by[row.release_id] = row; order.push(row.release_id); }
      else if (weight(row) < weight(cur)) by[row.release_id] = row;
    });
    return order.map(function (id) {
      var row = by[id], r = row.release || {};
      var photos = (row.photo_keys || []).length ? row.photo_keys : (row.original_keys || []);
      return { id: id, name: nameOf(row), genres: r.genres || [],
        tags: (r.tag_rows || []).map(function (t) { return t.tag && t.tag.name; }).filter(Boolean),
        year: r.year, discogs: r.discogs_release_id ? 'https://www.discogs.com/release/' + r.discogs_release_id : null,
        meta: [r.label_entity && r.label_entity.name, yearText(r.year, r.year_precision) || 'No year', r.format, r.country].filter(Boolean).join(', '),
        photos: photos.slice(0, 2).map(mediaUrl).filter(Boolean),
        samples: (r.samples || []).slice().sort(function (a, b) { return a.sort - b.sort || String(a.track_position).localeCompare(String(b.track_position)); }) };
    });
  }
  // the Checklist (decision 0248) is another way to fill the Quiz's rows: a record described in one is done in both
  function playStore(game) { return game === 'sheet' ? 'quiz' : game; }
  function playPool(game, records, answers) {
    var done = answers[playStore(game)] || {};
    // Which shelf (decision 0256): what is left is what is on no shelf
    if (game === 'shelf') return SH.loose(SH.clean((answers[QUIZ_DEF] || {})[SHELVES_ROW]), answers.shelf || {}, records.map(function (r) { return r.id; }));
    if (game === 'pairs') return TX.pairs().filter(function (p) { return !done[p.id]; }).map(function (p) { return p.id; });
    // a described record marked `redo` comes back, with what is left of its answers already filled in (decision 0249)
    var list = records.filter(function (r) { return (!done[r.id] || done[r.id].redo) && (game !== 'decade' || !r.year); });
    // the records whose own words give no style come first (nothing set, or only a decade word)
    if (playStore(game) === 'quiz') list = list.slice().sort(function (a, b) { return TX.facetOf('style', a.genres, a.tags).length - TX.facetOf('style', b.genres, b.tags).length; });
    if (playStore(game) === 'quiz') list = list.slice().sort(function (a, b) { return (done[b.id] ? 1 : 0) - (done[a.id] ? 1 : 0); });   // the ones to redo first
    return list.map(function (r) { return r.id; });
  }
  function playTotal(game, records) { return game === 'pairs' ? TX.pairs().length : game === 'decade' ? records.filter(function (r) { return !r.year; }).length : records.length; }
  // the styles and picks offered: the proposal + any name Gio added in an earlier answer
  function playNames(facet, answers) {
    var names = TX.names(facet).slice();
    function add(n) { if (n && n !== TX.NONE && names.indexOf(n) < 0) names.push(n); }
    if (facet === 'style') Object.keys(answers.shelf || {}).forEach(function (k) { add(answers.shelf[k].style); });
    if (facet === 'pick') Object.keys(answers.picks || {}).forEach(function (k) { (answers.picks[k].picks || []).forEach(add); });
    return names;
  }
  function playLabel(game, answer) {
    if (game === 'decade') return answer.decade === TX.UNKNOWN ? 'Don’t know' : answer.decade;
    if (game === 'picks') return (answer.picks || []).length ? answer.picks.join(', ') : 'No flag';
    if (game === 'quiz' && answer.never) return 'Left out for good';
    if (game === 'quiz') return (answer.styles || []).length ? 'Described, ' + answer.styles.join(' + ') : 'Described';
    return answer.same === true ? 'Same thing' : answer.same === false ? 'Different' : 'Not sure';
  }

  function playError(message) {
    if (/play_answers_game_check/.test(message)) return 'The Quiz needs migration 0055 on the database.';
    return message;
  }
  function quizDefOf(answers) { var saved = (answers[QUIZ_DEF] || {})[QUIZ_ROW]; return QZ.valid(saved) ? QZ.upgrade(saved) : QZ.defaultQuiz(); }
  // what was measured from a record's first clip (decision 0250): one play_answers row (quiz_def / measures),
  // { by: { <release id>: { bpm, swing, sure } } }. bpm is in double time; swing 0.5 = straight, 0.67 = triplet.
  // Read only: the line sits on the card, it never answers a question.
  var MEASURES_ROW = 'measures';
  function playMeasured(answers, id) {
    var m = (((answers[QUIZ_DEF] || {})[MEASURES_ROW] || {}).by || {})[id];
    if (!m || !m.bpm) return null;
    var feel = m.swing < 0.54 ? 'straight' : m.swing < 0.62 ? 'light swing' : 'triplet swing';
    return 'Measured from the clip: ' + Math.round(m.bpm) + ' BPM (' + Math.round(m.bpm / 2) + '), swing ' + Math.round(m.swing * 100) + '%, ' + feel + (m.sure ? '' : ', not reliable');
  }
  var GROUPS_ROW = 'groups';   // the candidate labels of Play → Groups (decision 0246), next to the cascade
  function groupsOf(answers, def) { return GR.clean(def, (answers[QUIZ_DEF] || {})[GROUPS_ROW]); }
  // "On 8 records" for an answer of the quiz, with the working styles noted on them when there are any
  function quizHeard(stats, qid, oid) {
    var m = stats[qid + '/' + oid];
    if (!m) return 'Not used yet';
    var noted = Object.keys(m.styles).sort(function (x, y) { return m.styles[y] - m.styles[x]; }).map(function (st) { return st + ' ' + m.styles[st]; }).join(', ');
    return 'On ' + plural(m.n, 'record') + (noted ? ': ' + noted : '');
  }

  /* the shop's Player docked at the bottom, as in Edit listing (decision 0242), for the pages of Play: it opens on
     the first play, its native audio element is the one that plays. toggle(sample) plays or pauses a clip,
     node(record) renders it for the record whose clip is open. */
  function usePlayDock(options) {
    var pl = useState(null), playing = pl[0], setPlaying = pl[1];   // sample id
    var op = useState(null), openId = op[0], setOpenId = op[1];   // sample id in the player
    var audioRef = useRef(null), openRef = useRef(null), playerRef = useRef(null), optRef = useRef(options);
    openRef.current = openId; optRef.current = options;
    var bindAudio = useRef(function (el) {   // the clip buttons follow the audio element, also when it is paused from its own controls
      audioRef.current = el;
      if (!el) return;
      el.onplay = function () { setPlaying(openRef.current); };
      el.onpause = function () { setPlaying(null); };
      // options.onEnded(id): a queue that goes on by itself (Playlists, decision 0285)
      el.onended = function () { setPlaying(null); var o = optRef.current; if (o && o.onEnded) o.onEnded(openRef.current); };
    }).current;
    useEffect(function () {   // while it is open, the page keeps clear of it
      var root = document.documentElement;
      if (!openId || !playerRef.current) { root.style.removeProperty('--admin-player-height'); document.body.removeAttribute('data-player-open'); return; }
      root.style.setProperty('--admin-player-height', playerRef.current.offsetHeight + 'px');
      document.body.setAttribute('data-player-open', '');
    }, [openId]);
    useEffect(function () {
      return function () {
        if (audioRef.current) audioRef.current.pause();
        document.documentElement.style.removeProperty('--admin-player-height'); document.body.removeAttribute('data-player-open');
      };
    }, []);
    function toggle(s) {
      var a = audioRef.current, url = s && mediaUrl(s.audio_key);
      if (!a || !url) return;
      if (openId === s.id && !a.paused) { a.pause(); return; }
      if (a.getAttribute('src') !== url) a.src = url;
      openRef.current = s.id; setOpenId(s.id);
      a.play().catch(function () {});
    }
    function close() {
      var a = audioRef.current;
      openRef.current = null; setOpenId(null); setPlaying(null);
      if (a) { a.pause(); if (a.getAttribute('src')) { a.removeAttribute('src'); a.load(); } }
    }
    function node(record) {   // label photo, clip title, record, previous / next through the record's clips
      var queue = record ? record.samples : [], cur = openId ? queue.filter(function (x) { return x.id === openId; })[0] : null, at = cur ? queue.indexOf(cur) : -1;
      // a queue of clips from many records (Playlists, decision 0285): each clip brings its own record
      var from = cur && cur.record ? cur.record : record;
      return h('div', { className: 'admin-player', ref: playerRef, 'data-open': cur ? '' : undefined, 'aria-hidden': cur ? undefined : 'true' },
        h(Z.Player, {
          image: from && from.photos[0] ? { src: IMG.smallest(from.photos[0], 96) } : undefined,
          sampleTitle: cur ? cur.title || 'Side ' + (cur.track_position || at + 1) : '',
          productName: from ? from.name : '',
          index: Math.max(at + 1, 1), total: queue.length, playing: !!cur && playing === cur.id, audioRef: bindAudio,
          onPrevious: function () { toggle(queue[at - 1]); },
          onNext: function () { toggle(queue[at + 1]); },
          onTogglePlay: function () { if (cur) toggle(cur); },
          onClose: close
        }));
    }
    return { playing: playing, openId: openId, toggle: toggle, close: close, sounding: function () { return !!(audioRef.current && !audioRef.current.paused); }, node: node };
  }

  /* ── Play → Which shelf (decision 0256, replaces the one-style-per-record round of 0240) ──
     #play/shelf. Gio files records the way he does at home. On top the board: three rows of shelves he creates,
     names, moves and deletes. At the bottom the crate: a few records at random, each with its clip, to drag onto a
     shelf. A record is on one shelf; dropped on the crate it comes off. Every change is saved at once.
     Mouse and pen drag; touch and keyboard go through the Drawers (a record: its Shelf select; a shelf: Row, Move
     left / right), which are also where a record is looked at and a shelf is renamed.
     Data: the shelves = one play_answers row (quiz_def / shelves), a record = a row of game 'shelf' { shelf }.
     Sub-shelves (decision 0258): a shelf's Open goes to #play/shelf/<id>, the same page one level down: its
     sub-shelves on the three rows, and at the bottom all the records of the shelf that are in none. A record row
     is then { shelf, sub }. Moving a record to another shelf takes it out of its sub-shelf.
     The logic is packages/taxonomy/shelves.js. */
  var SH = window.HighmuzikShelves, SHELVES_ROW = 'shelves', VIEWS_ROW = 'shelf_views', TREE_KEY = 'highmuzik-shelves-layout';
  var SYNC_WAIT_MS = 4000;   // the main view writes to the shop this long after the last change (decision 0295)
  function PlayShelves(props) {
    var parent = props.parent || null;   // a shelf id: its page, where its records go into sub-shelves (decision 0258)
    var st = useState(null), data = st[0], setData = st[1];   // { records: { id: record }, ids, store, placed, measures }
    var er = useState(null), error = er[0], setError = er[1];
    var ts = useState([]), tray = ts[0], setTray = ts[1];   // record ids drawn from the crate
    var os = useState(null), open = os[0], setOpen = os[1];   // the Drawer: { record: id } | { shelf: id }
    var nm = useState(''), name = nm[0], setName = nm[1];   // the shelf name being typed in its Drawer
    var tr = useState(function () { try { return localStorage.getItem(TREE_KEY) === 'tree'; } catch (e) { return false; } }), tree = tr[0], setTree = tr[1];   // the board as a tree (decision 0261)
    var it = useState(''), into = it[0], setInto = it[1];   // where the whole shelf would go, in its Drawer: 'nest:<id>' | 'pour:<id>' (decision 0259)
    var dg = useState(null), drag = dg[0], setDrag = dg[1];   // what is being dragged: { type: 'record' | 'shelf', id, label, image }
    var ov = useState(null), over = ov[0], setOver = ov[1];   // where it would land: { key, shelf } | { key, tray } | { key, row, index }
    var dock = usePlayDock(), mobile = useIsMobile();
    var dataRef = useRef(null), ghostRef = useRef(null), posRef = useRef([0, 0]), dragged = useRef(false), treeRef = useRef(tree);
    treeRef.current = tree;

    function set(patch) { var next = Object.assign({}, dataRef.current, patch); dataRef.current = next; setData(next); }
    // the shelf whose page this is (null on the board, or when the id names no shelf)
    function scope() { var d = dataRef.current; return (parent && d && SH.find(d.store, parent)) || null; }   // a shelf at any depth (decision 0262)
    function load(keepTray) {
      loadPlay().then(function (res) {
        var bad = res[0].error || res[1].error;
        if (bad) { setError(bad.message); return; }
        var answers = {}, records = {}, ids = [];
        res[1].data.forEach(function (a) { (answers[a.game] = answers[a.game] || {})[a.subject] = a.answer; });
        playRecords(res[0].data).forEach(function (r) { records[r.id] = r; ids.push(r.id); });
        // the view on show (decision 0260): the first one is the rows that were there before views, any other is one row
        var def = answers[QUIZ_DEF] || {}, views = SH.views(def[VIEWS_ROW]), view = views.current, own = def[SH.viewRow(view)];
        var store = SH.clean(own), placed = view === SH.FIRST ? answers.shelf || {} : (own && own.placed) || {};
        set({ records: records, ids: ids, store: store, placed: placed, answers: answers, views: views, view: view });
        if (!keepTray) setTray(SH.draw(SH.loose(store, placed, ids), SH.TRAY));
      });
    }
    useEffect(function () { load(false); }, []);
    // the shop's genres and tags, for the links of a shelf (decision 0282); a failed read only hides the field
    var at0 = useState(null), attrs = at0[0], setAttrs = at0[1];
    useEffect(function () {
      Promise.all([sb.from('genres').select('id,name,parent_id').order('name'), sb.from('tags').select('id,name').order('name')]).then(function (res) {
        if (!res[0].error && !res[1].error) setAttrs({ genres: res[0].data || [], tags: res[1].data || [] });
      });
    }, []);
    // Bound names (decision 0294): a shelf tied to exactly one shop genre or tag carries its name. The genre is the
    // source: when it was renamed in Attributes, the shelf follows the next time this page opens.
    function boundTo(sh) { var l = SH.linksOf(sh); return l.length === 1 ? l[0] : null; }
    var loaded = !!data;
    useEffect(function () {
      if (!attrs || !dataRef.current) return;
      var names = { genre: {}, tag: {} }, next = dataRef.current.store, changed = false;
      attrs.genres.forEach(function (g) { names.genre[g.id] = g.name; });
      attrs.tags.forEach(function (t) { names.tag[t.id] = t.name; });
      // a genre or tag shelf with no tie yet and exactly the name of a shop genre / tag gets tied to it
      var idByName = { genre: {}, tag: {} };
      attrs.genres.forEach(function (g) { idByName.genre[g.name.toLowerCase()] = g.id; });
      attrs.tags.forEach(function (t) { idByName.tag[t.name.toLowerCase()] = t.id; });
      next.list.forEach(function (sh) {
        var kind = SH.kindOf(sh), id = kind !== 'container' && !SH.linksOf(sh).length && idByName[kind][sh.name.toLowerCase()];
        if (id) { next = SH.setLinks(next, sh.id, [{ kind: kind, id: id }]); changed = true; }
      });
      next.list.forEach(function (sh) {
        var b = boundTo(sh), n = b && names[b.kind][b.id];
        if (n && n !== sh.name) { next = SH.rename(next, sh.id, n); changed = true; }
      });
      if (changed) saveStore(next);
    }, [attrs, loaded, data && data.view]);
    // Apply to listings (decision 0284): the shop genres and tags linked on the shelves of this view go on the records
    // placed on them. Genres are replaced, tags only added; a record with no linked shelf on its line is left alone.
    var ap = useState(null), apply = ap[0], setApply = ap[1];   // null | { busy } | { changes, genres: n, tags: n }
    function linkRows(table, col, ids) {   // every row of the records in the plan, 1000 at a time
      var out = {};
      function page(from) {
        return sb.from(table).select('release_id,' + col + ',position').order('release_id').order('position').range(from, from + 999).then(function (res) {
          if (res.error) throw new Error(res.error.message);
          res.data.forEach(function (x) { if (ids[x.release_id]) (out[x.release_id] = out[x.release_id] || []).push(x); });
          return res.data.length === 1000 ? page(from + 1000) : out;
        });
      }
      return page(0);
    }
    function planApply() {
      var d = dataRef.current, known = { genre: {}, tag: {} }, byName = { genre: {}, tag: {} };
      attrs.genres.forEach(function (g) { known.genre[g.id] = true; byName.genre[g.name.toLowerCase()] = g.id; });
      attrs.tags.forEach(function (t) { known.tag[t.id] = true; byName.tag[t.name.toLowerCase()] = t.id; });
      // a shelf with no link stands for the genre / tag of its own name; one the shop does not have yet is created on Apply
      var named = SH.nameLinks(d.store, function (kind, name) { return byName[kind][name.toLowerCase()]; });
      named.missing.forEach(function (m) { known[m.kind][m.id] = true; });
      var plan = SH.linkPlan(named.store, d.placed, d.ids), ids = {}, used = {};
      Object.keys(plan).forEach(function (r) {   // a genre or tag deleted since it was linked is left out
        plan[r] = { genres: plan[r].genres.filter(function (id) { return known.genre[id]; }), tags: plan[r].tags.filter(function (id) { return known.tag[id]; }) };
        plan[r].genres.concat(plan[r].tags).forEach(function (id) { used[id] = true; });
        ids[r] = true;
      });
      var create = named.missing.filter(function (m) { return used[m.id]; });   // only the ones a record needs
      // bound parents (decision 0294): the genre families follow the tree; only the genres whose parent differs
      var fam = SH.genreParents(named.store), nowParent = {}, parents = [];
      attrs.genres.forEach(function (g2) { nowParent[g2.id] = g2.parent_id || null; });
      Object.keys(fam).forEach(function (id) {
        var ok = function (x) { return x === null || known.genre[x]; };
        if (!known.genre[id] || !ok(fam[id])) return;
        if (id.indexOf('new:') === 0 && !used[id]) return;
        if (fam[id] && fam[id].indexOf('new:') === 0 && !used[fam[id]]) return;
        if ((nowParent[id] || null) !== fam[id]) parents.push({ id: id, parent: fam[id] });
      });
      return Promise.all([linkRows('release_genres', 'genre_id', ids), linkRows('release_tags', 'tag_id', ids)]).then(function (res) {
        var idsOf = function (rows, col) { var o = {}; Object.keys(rows).forEach(function (r) { o[r] = rows[r].map(function (x) { return x[col]; }); }); return o; };
        var changes = SH.linkChanges(plan, idsOf(res[0], 'genre_id'), idsOf(res[1], 'tag_id'));
        var g = Object.keys(changes.genres).length, t = Object.keys(changes.tags).length;
        var last = {};
        Object.keys(res[1]).forEach(function (r) { last[r] = res[1][r].reduce(function (m, x) { return Math.max(m, x.position || 0); }, 0); });
        return { changes: changes, genres: g, tags: t, lastTag: last, linked: Object.keys(plan).length, create: create, named: named, parents: parents, view: d.view, none: !g && !t && !parents.length };
      });
    }
    function askApply() {
      setApply({ busy: true });
      planApply().then(function (a) {
        if (a.none) { setApply(null); toast(a.linked ? 'Nothing to change: the records already have these genres and tags.' : 'Nothing to apply: no genre or tag shelf has records yet.'); return; }
        setApply(a);
      }).catch(function (e) { setApply(null); toast('Could not read the records: ' + e.message); });
    }
    function doApply() {
      var a = apply;
      setApply(Object.assign({}, a, { busy: true }));
      if (a.main) return makeMain(a);
      runApply(a).then(function (err) {
        setApply(null);
        if (err) toast('Stopped: ' + err.message + ' Press Apply to listings again to finish.'); else toast(applied(a) + '. The shop updates in about 2 minutes.');
      });
    }
    function applied(a) {
      return [a.genres ? 'Genres replaced on ' + plural(a.genres, 'record') : null, a.tags ? 'tags added to ' + plural(a.tags, 'record') : null]
        .concat(a.parents.length ? ['genre families updated'] : []).filter(Boolean).join(', ').replace(/^[tg]/, function (c) { return c.toUpperCase(); });
    }
    // writes a plan; resolves to the error that stopped it, or null
    async function runApply(apply) {
      var c = apply.changes, lastTag = apply.lastTag, gIds = Object.keys(c.genres), tIds = Object.keys(c.tags), err = null;
      // the genres and tags the shop does not have yet: created first, then their stand-in ids are swapped
      var real = {};
      for (var k = 0; k < apply.create.length && !err; k++) {
        var made = await sb.rpc('admin_save_entity', { p_kind: apply.create[k].kind, p_id: null, p: { name: apply.create[k].name } });
        if (made.error) err = made.error; else real[apply.create[k].id] = made.data;
      }
      var swap = function (id) { return real[id] || id; };
      // genre families: first out of their old parent, then into the new one, so a swap of two levels never loops
      var gName = {};
      attrs.genres.forEach(function (x) { gName[x.id] = x.name; });
      apply.create.forEach(function (m) { gName[m.id] = m.name; });
      var setParent = function (pp, to) { return sb.rpc('admin_save_entity', { p_kind: 'genre', p_id: swap(pp.id), p: { name: gName[pp.id], parent_id: to } }); };
      for (var a1 = 0; a1 < apply.parents.length && !err; a1++) err = (await setParent(apply.parents[a1], null)).error;
      for (var a2 = 0; a2 < apply.parents.length && !err; a2++) if (apply.parents[a2].parent) err = (await setParent(apply.parents[a2], swap(apply.parents[a2].parent))).error;
      for (var i = 0; i < gIds.length && !err; i += 100) {
        var part = gIds.slice(i, i + 100), rows = [];
        part.forEach(function (r) { c.genres[r].forEach(function (id, n) { rows.push({ release_id: r, genre_id: swap(id), position: n + 1 }); }); });
        var res = await sb.from('release_genres').delete().in('release_id', part);
        if (!res.error) res = await sb.from('release_genres').insert(rows);
        if (!res.error) res = await sb.rpc('sync_genres', { p_release_ids: part });   // releases.genres mirrors them
        err = res.error;
      }
      for (var j = 0; j < tIds.length && !err; j += 100) {
        var rows2 = [];
        tIds.slice(j, j + 100).forEach(function (r) { c.tags[r].forEach(function (id, n) { rows2.push({ release_id: r, tag_id: swap(id), position: (lastTag[r] || 0) + n + 1 }); }); });
        err = (await sb.from('release_tags').insert(rows2)).error;
      }
      await sb.rpc('mark_site_build');
      var done = apply;
      // each shelf now remembers the genre / tag it stood for, by id (decision 0294): renaming the genre in Attributes
      // (or the shelf) no longer breaks the tie. A name that was not created (no record needed it) stays unlinked.
      if (!err && dataRef.current.view === done.view) {
        var tied = dataRef.current.store, changedLinks = false;
        done.named.store.list.forEach(function (ns) {
          var now = SH.find(tied, ns.id);
          if (!now || SH.linksOf(now).length) return;
          var links = SH.linksOf(ns).map(function (l) { return { kind: l.kind, id: swap(l.id) }; }).filter(function (l) { return l.id.indexOf('new:') !== 0; });
          if (links.length) { tied = SH.setLinks(tied, ns.id, links); changedLinks = true; }
        });
        if (changedLinks) saveStore(tied);
      }
      if (done.create.length || done.parents.length) Promise.all([sb.from('genres').select('id,name,parent_id').order('name'), sb.from('tags').select('id,name').order('name')]).then(function (res) {
        if (!res[0].error && !res[1].error) setAttrs({ genres: res[0].data || [], tags: res[1].data || [] });
      });
      return err;
    }
    // A bound shelf changes kind (decision 0300): its genre becomes a tag, or its tag a genre, on every record that has
    // it (not only the ones on the shelf); the old one is deleted, collections that used it follow. Container, or a
    // shelf with no tie or several: only the shelf changes.
    var mv = useState(false), moving = mv[0], setMoving = mv[1], kindFailed = useRef({});
    // a shelf whose kind and tie disagree (a tag shelf still tied to a genre: its kind was changed before 0300): the
    // kind wins, the attribute is moved when the page opens. One at a time; one that failed is not tried again.
    useEffect(function () {
      if (!attrs || !data || moving) return;
      var off = data.store.list.filter(function (x) { var k = SH.kindOf(x), b = boundTo(x); return k !== 'container' && b && b.kind !== k && !kindFailed.current[x.id]; })[0];
      if (off) changeKind(off, SH.kindOf(off));
    }, [attrs, data && data.store, moving]);
    async function changeKind(sh, kind) {
      var b = boundTo(sh);
      if (!b || !attrs || kind === 'container' || b.kind === kind) { saveStore(SH.setKind(dataRef.current.store, sh.id, kind)); return; }
      var T = { genre: { list: 'genres', link: 'release_genres', col: 'genre_id', ids: 'genre_ids' }, tag: { list: 'tags', link: 'release_tags', col: 'tag_id', ids: 'tag_ids' } };
      var from = T[b.kind], to = T[kind], was = attrs[from.list].filter(function (x) { return x.id === b.id; })[0];
      if (!was) { saveStore(SH.setKind(dataRef.current.store, sh.id, kind)); return; }
      setMoving(true);
      try {
        var ok = function (res) { if (res.error) throw new Error(res.error.message); return res.data; };
        var same = attrs[to.list].filter(function (x) { return x.name.toLowerCase() === was.name.toLowerCase(); })[0];
        var id = same ? same.id : ok(await sb.rpc('admin_save_entity', { p_kind: kind, p_id: null, p: { name: was.name } }));
        var rel = [];
        for (var f = 0; ; f += 1000) {
          var part = ok(await sb.from(from.link).select('release_id').eq(from.col, b.id).order('release_id').range(f, f + 999));
          rel = rel.concat(part.map(function (x) { return x.release_id; }));
          if (part.length < 1000) break;
        }
        for (var i = 0; i < rel.length; i += 100) {
          var chunk = rel.slice(i, i + 100), last = {}, has = {};
          ok(await sb.from(to.link).select('release_id,' + to.col + ',position').in('release_id', chunk)).forEach(function (x) {
            last[x.release_id] = Math.max(last[x.release_id] || 0, x.position || 0); if (x[to.col] === id) has[x.release_id] = true;
          });
          var add = chunk.filter(function (r) { return !has[r]; }).map(function (r) { var row = { release_id: r, position: (last[r] || 0) + 1 }; row[to.col] = id; return row; });
          if (add.length) ok(await sb.from(to.link).insert(add));
        }
        if (rel.length) ok(await sb.from(from.link).delete().eq(from.col, b.id));
        for (var j = 0; j < rel.length; j += 100) ok(await sb.rpc('sync_genres', { p_release_ids: rel.slice(j, j + 100) }));
        // collections that used it keep working; hidden in the shop stays hidden
        var cols = ok(await sb.from('collections').select('id,genre_ids,tag_ids'));
        for (var c = 0; c < cols.length; c++) {
          if ((cols[c][from.ids] || []).indexOf(b.id) < 0) continue;
          var patch = {};
          patch[from.ids] = cols[c][from.ids].filter(function (x) { return x !== b.id; });
          patch[to.ids] = (cols[c][to.ids] || []).filter(function (x) { return x !== id; }).concat([id]);
          ok(await sb.from('collections').update(patch).eq('id', cols[c].id));
        }
        var hid = ok(await sb.from(from.list).select('hidden').eq('id', b.id).maybeSingle());
        if (hid && hid.hidden) ok(await sb.from(to.list).update({ hidden: true }).eq('id', id));
        ok(await sb.rpc('admin_delete_entities', { p_kind: b.kind, p_ids: [b.id] }));
        await sb.rpc('mark_site_build');
        saveStore(SH.setLinks(SH.setKind(dataRef.current.store, sh.id, kind), sh.id, [{ kind: kind, id: id }]));
        var fresh = await Promise.all([sb.from('genres').select('id,name,parent_id').order('name'), sb.from('tags').select('id,name').order('name')]);
        if (!fresh[0].error && !fresh[1].error) setAttrs({ genres: fresh[0].data || [], tags: fresh[1].data || [] });
        toast('“' + was.name + '” is now a ' + kind + ' on ' + plural(rel.length, 'record') + '. The shop updates in about 2 minutes.');
      } catch (e) { kindFailed.current[sh.id] = true; setError('Not fully changed: ' + e.message + ' Open Which shelf again to finish.'); }
      setMoving(false);
    }
    // ── the main view (decision 0295): one view writes the shop's genres, genre families and the records' genres and
    // tags by itself, a few seconds after each change. The other views stay free trials, with the button.
    var isMain = !!(data && data.views.main && data.views.main === data.view);
    var syncTimer = useRef(null), syncing = useRef(false), syncAgain = useRef(false);
    // every genre / tag and their links to the records, as they are now: saved once, before a view becomes the main one
    function backupLinks() {
      function all(table, cols) {
        var out = [];
        function page(from) {
          return sb.from(table).select(cols).order('release_id').order('position').range(from, from + 999).then(function (res) {
            if (res.error) throw new Error(res.error.message);
            out = out.concat(res.data);
            return res.data.length === 1000 ? page(from + 1000) : out;
          });
        }
        return page(0);
      }
      return Promise.all([sb.from('genres').select('id,name,slug,parent_id'), sb.from('tags').select('id,name,slug'), all('release_genres', 'release_id,genre_id,position'), all('release_tags', 'release_id,tag_id,position')]).then(function (res) {
        if (res[0].error || res[1].error) throw new Error((res[0].error || res[1].error).message);
        var at = stamp();
        return sb.from('play_answers').upsert({ game: QUIZ_DEF, subject: 'backup:genres-' + at, answer: { saved_at: at, genres: res[0].data, tags: res[1].data, release_genres: res[2], release_tags: res[3] }, updated_at: at });
      }).then(function (res) { if (res.error) throw new Error(res.error.message); });
    }
    function askMain() {
      setOpen(null); setApply({ busy: true });
      planApply().then(function (a) { setApply(Object.assign(a, { main: true })); }).catch(function (e) { setApply(null); toast('Could not read the records: ' + e.message); });
    }
    function makeMain(a) {
      backupLinks().then(function () {
        var d = dataRef.current, next = SH.setMain(d.views, a.view);
        return saveViews(next).then(function (res) {
          if (res.error) throw new Error(res.error.message);
          set({ views: next });
          return a.none ? null : runApply(a);
        });
      }).then(function (err) {
        setApply(null);
        if (err) setError('The shop was not fully updated: ' + err.message + ' The next change here tries again.');
        else toast('“' + SH.viewOf(dataRef.current.views, a.view).name + '” is the main view.' + (a.none ? '' : ' ' + applied(a) + '. The shop updates in about 2 minutes.'));
      }).catch(function (e) { setApply(null); toast('Not changed: ' + e.message); });
    }
    function stopMain() {
      var d = dataRef.current, next = SH.setMain(d.views, null);
      set({ views: next }); saveViews(next).then(function (res) { if (!failed(res)) toast('No main view: the shop changes only when you press “Apply to listings”.'); });
    }
    function sync() {
      var d = dataRef.current;
      if (!d || !attrs || d.views.main !== d.view) return;
      if (syncing.current) { syncAgain.current = true; return; }
      syncing.current = true;
      planApply().then(function (a) {
        var now = dataRef.current;
        if (a.none || !now || now.views.main !== now.view || now.view !== a.view) return null;
        return runApply(a).then(function (err) {
          if (err) setError('The shop was not updated: ' + err.message + ' The next change here tries again.');
          else toast('Shop updated. ' + applied(a) + '.');
        });
      }).catch(function (e) { setError('The shop was not updated: ' + e.message); }).then(function () {
        syncing.current = false;
        if (syncAgain.current) { syncAgain.current = false; sync(); }
      });
    }
    useEffect(function () {
      clearTimeout(syncTimer.current); syncTimer.current = null;
      if (!isMain || !attrs || !loaded) return;
      syncTimer.current = setTimeout(sync, SYNC_WAIT_MS);
      return function () { clearTimeout(syncTimer.current); };
    }, [isMain, attrs, loaded, data && data.store, data && data.placed]);

    function stamp() { return new Date().toISOString(); }
    function failed(res) {
      var bad = [].concat(res).filter(function (r) { return r && r.error; })[0];
      if (!bad) return false;
      setError('Not saved: ' + bad.error.message); load(true);
      return true;
    }
    // save the view on show: its shelves, and the records that changed (`changed`) or left every shelf (`removed`).
    // Resolves to true when it failed.
    function persist(store, placed, changed, removed) {
      var view = dataRef.current.view, q = function () { return sb.from('play_answers'); };
      if (view !== SH.FIRST) return q().upsert({ game: QUIZ_DEF, subject: SH.viewRow(view), answer: { n: store.n, list: store.list, placed: placed }, updated_at: stamp() }).then(failed);
      return Promise.all([q().upsert({ game: QUIZ_DEF, subject: SHELVES_ROW, answer: store, updated_at: stamp() }),
        changed && changed.length ? q().upsert(changed.map(function (x) { return { game: 'shelf', subject: x, answer: placed[x], updated_at: stamp() }; })) : null,
        removed && removed.length ? q().delete().eq('game', 'shelf').in('subject', removed) : null]).then(failed);
    }
    function saveStore(next) { set({ store: next }); return persist(next, dataRef.current.placed); }
    // ── views (decision 0260) ──
    function saveViews(next) { return sb.from('play_answers').upsert({ game: QUIZ_DEF, subject: VIEWS_ROW, answer: next, updated_at: stamp() }); }
    function showView(id) {
      var next = SH.showView(dataRef.current.views, id);
      setOpen(null); saveViews(next).then(function (res) { if (!failed(res)) load(false); });
    }
    // a new view: empty, or (copy) with the shelves and the records of the one on show
    function addView(copy) {
      var d = dataRef.current, made = SH.addView(d.views, copy ? SH.viewOf(d.views, d.view).name + ' copy' : '');
      var row = copy ? { n: d.store.n, list: d.store.list, placed: SH.copyPlaced(d.store, d.placed, d.ids) } : { n: 1, list: [], placed: {} };
      sb.from('play_answers').upsert({ game: QUIZ_DEF, subject: SH.viewRow(made.id), answer: row, updated_at: stamp() }).then(function (res) {
        if (failed(res)) return;
        saveViews(made.views).then(function (out) {
          if (failed(out)) return;
          setName(SH.viewOf(made.views, made.id).name); load(false);
          toast(copy ? 'Copied. You are on “' + SH.viewOf(made.views, made.id).name + '”.' : 'New view “' + SH.viewOf(made.views, made.id).name + '”.');
        });
      });
    }
    function renameView() { var d = dataRef.current, next = SH.renameView(d.views, d.view, name); set({ views: next }); saveViews(next).then(failed); }
    function removeView() {
      var d = dataRef.current, id = d.view, was = SH.viewOf(d.views, id), next = SH.removeView(d.views, id);
      if (next === d.views) return;
      var kept = { n: d.store.n, list: d.store.list, placed: d.placed }, q = function () { return sb.from('play_answers'); };
      setOpen(null);
      Promise.all([saveViews(next), q().delete().eq('game', QUIZ_DEF).eq('subject', SH.viewRow(id))]).then(function (res) {
        if (failed(res)) return;
        load(false);
        toast('View “' + was.name + '” deleted.', function () {
          Promise.all([q().upsert({ game: QUIZ_DEF, subject: SH.viewRow(id), answer: kept, updated_at: stamp() }), saveViews(d.views)]).then(function (out) { if (!failed(out)) load(false); });
        });
      });
    }
    // put a record on a shelf, or (no shelf) back in the crate
    // is the record already where it is sent? exact (a drop on a sub-shelf, or on a box of the tree, which holds only its
    // own records): only when it is in that very shelf. Otherwise the box stands for everything under it, so a record
    // that is in one of its sub-shelves stays there
    function already(d, recordId, target, exact) {
      return SH.nodeOf(d.store, d.placed, recordId) === target || (!exact && SH.on(d.store, d.placed, target, [recordId]).length > 0);
    }
    function put(recordId, shelfId, exact) {
      var d = dataRef.current, sc = scope();
      if (sc) {   // on a shelf's page: into one of its sub-shelves (at any depth, decision 0267), or (none) back among the shelf's loose records
        if (shelfId ? already(d, recordId, shelfId, exact) : SH.nodeOf(d.store, d.placed, recordId) === sc.id) return;
        var inside = Object.assign({}, d.placed);
        inside[recordId] = SH.at(d.store, shelfId || sc.id);
        set({ placed: inside }); setError(null);
        persist(d.store, inside, [recordId]);
        return;
      }
      if (shelfId ? already(d, recordId, shelfId, exact) : !SH.shelfOf(d.store, d.placed, recordId)) return;
      var placed = Object.assign({}, d.placed);
      if (shelfId) placed[recordId] = SH.at(d.store, shelfId); else delete placed[recordId];   // a shelf or a sub-shelf at any depth (decision 0267)
      set({ placed: placed }); setError(null);
      setTray(function (t) {
        var at = t.indexOf(recordId), next = t.slice();
        if (!shelfId) return at < 0 ? [recordId].concat(t) : t;
        if (at < 0) return t;
        var more = SH.draw(SH.loose(d.store, placed, d.ids), 1, t)[0];   // another one takes its place
        if (more) next[at] = more; else next.splice(at, 1);
        return next;
      });
      persist(d.store, placed, shelfId ? [recordId] : [], shelfId ? [] : [recordId]);
    }
    function addShelf(row) {
      var sc = scope(), made = SH.add(dataRef.current.store, '', row, sc ? sc.id : null);
      saveStore(made.store); setInto(''); setName(SH.find(made.store, made.id).name); setOpen({ shelf: made.id, fresh: true });
    }
    function removeShelf(id) {
      var d = dataRef.current, shelf = SH.find(d.store, id), sub = !!shelf.parent;
      // a sub-shelf gives its records back to its shelf; a shelf gives them back to the crate and takes its sub-shelves with it
      var ids = SH.on(d.store, d.placed, id, d.ids);
      var before = { store: d.store, placed: d.placed }, placed = Object.assign({}, d.placed);
      ids.forEach(function (x) { if (sub) placed[x] = SH.at(d.store, shelf.parent); else delete placed[x]; });
      var next = SH.remove(d.store, id);
      setOpen(null); set({ store: next, placed: placed });
      persist(next, placed, sub ? ids : [], sub ? [] : ids).then(function (bad) {
        if (bad) return;
        toast((sub ? 'Sub-shelf “' : 'Shelf “') + shelf.name + '” deleted.' + (ids.length ? ' ' + plural(ids.length, 'record') + (sub ? ' back on the shelf.' : ' back in the crate.') : ''), function () {
          set(before); persist(before.store, before.placed, ids);
        });
      });
    }
    // a whole shelf into another (decision 0259): it becomes a sub-shelf there, or its records are poured in and it goes
    // spot (decision 0281): { row, index } where it lands on the board of the shelf it goes into (dragged there)
    function moveShelf(id, kind, to, spot) {
      var d = dataRef.current, shelf = SH.find(d.store, id);
      var res = kind === 'nest' ? SH.nest(d.store, d.placed, id, to, d.ids) : SH.pour(d.store, d.placed, id, to, d.ids);
      if (!res) return;
      if (spot && kind === 'nest') res = { store: SH.move(res.store, id, spot.row, spot.index), changed: res.changed };
      var ids = Object.keys(res.changed), before = { store: d.store, placed: d.placed }, placed = Object.assign({}, d.placed, res.changed);
      var where = to ? SH.label(d.store, to) : '';
      setOpen(null); setInto(''); set({ store: res.store, placed: placed });
      persist(res.store, placed, ids).then(function (bad) {
        if (bad) return;
        toast(kind === 'nest' ? (to ? '“' + shelf.name + '” is now a sub-shelf of “' + where + '”.' : '“' + shelf.name + '” is now a shelf on the board.') : plural(ids.length, 'record') + ' of “' + shelf.name + '” moved to “' + where + '”.', function () {
          set(before); persist(before.store, before.placed, ids);
        });
      });
    }
    function shuffle() { var d = dataRef.current; setTray(SH.draw(SH.loose(d.store, d.placed, d.ids), SH.TRAY)); }

    // ── drag (mouse and pen): a record onto a shelf or back onto the crate, a shelf to a place on a row ──
    function landing(x, y, what) {
      var el = document.elementFromPoint(x, y), t = el && el.closest ? el.closest('[data-drop]') : null;
      if (!t) return null;
      var kind = t.getAttribute('data-drop'), id = t.getAttribute('data-id');
      // a record lands on a shelf, on a sub-shelf drawn in it or under it (decision 0267), or back on the crate
      if (what.type === 'record') return kind === 'shelf' || kind === 'sub' ? { key: 'shelf:' + id, shelf: id, sub: kind === 'sub' } : kind === 'tray' ? { key: 'tray', tray: true } : null;
      // a shelf or sub-shelf dropped on another goes inside it, whole (decision 0281): on a sub-shelf anywhere, on a
      // shelf of the board over its middle half (its sides are the places before and after it on the row)
      if (kind === 'shelf' || kind === 'sub') {
        var st = dataRef.current.store;
        if (id === what.id || SH.below(st, what.id).some(function (b) { return b.id === id; })) return null;   // on itself
        var can = SH.targets(st, what.id).nest.some(function (n) { return n.id === id; });
        var box = t.getBoundingClientRect(), middle = x > box.left + box.width / 4 && x < box.right - box.width / 4;
        if (can && (kind === 'sub' || middle)) return { key: 'into:' + id, shelf: id, into: id };
        if (kind === 'sub' || (SH.path(st, what.id) || []).some(function (a) { return a.id === id && a.id !== what.id; })) return null;   // over the one it is in: stays
      }
      var rowEl = kind === 'row' ? t : t.closest('[data-drop="row"]');
      if (!rowEl) return null;
      var index = 0;
      Array.prototype.forEach.call(rowEl.querySelectorAll('[data-drop="shelf"]'), function (s) {
        if (s.getAttribute('data-id') === what.id) return;
        var b = s.getBoundingClientRect();
        if (x > b.left + b.width / 2) index++;
      });
      return { key: 'row:' + rowEl.getAttribute('data-id') + ':' + index, row: Number(rowEl.getAttribute('data-id')), index: index };
    }
    function startDrag(e, what) {
      if (e.pointerType === 'touch' || e.button) return;
      var sx = e.clientX, sy = e.clientY, on = false;
      function place(ev) { posRef.current = [ev.clientX, ev.clientY]; if (ghostRef.current) ghostRef.current.style.transform = 'translate(' + (ev.clientX + 12) + 'px, ' + (ev.clientY + 12) + 'px)'; }
      function move(ev) {
        if (!on) {
          if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 6) return;
          on = true; place(ev); setDrag(what); document.body.setAttribute('data-shelves-dragging', '');
        }
        ev.preventDefault(); place(ev);
        var to = landing(ev.clientX, ev.clientY, what);
        setOver(function (cur) { return (cur && cur.key) === (to && to.key) ? cur : to; });
      }
      function end(ev, cancelled) {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel);
        document.body.removeAttribute('data-shelves-dragging');
        if (on) {
          dragged.current = true; setTimeout(function () { dragged.current = false; }, 0);   // the click that follows a drop opens nothing
          var to = cancelled ? null : landing(ev.clientX, ev.clientY, what);
          if (to && what.type === 'record') put(what.id, to.tray ? null : to.shelf, to.sub || treeRef.current);
          else if (to && to.into) moveShelf(what.id, 'nest', to.into);
          else if (to) {
            // onto a row of this page: a shelf of this board changes place; one from deeper comes out onto this board
            var st = dataRef.current.store, me = SH.find(st, what.id), here = scope(), home = here ? here.id : '';
            if (me && (me.parent || '') !== home) moveShelf(what.id, 'nest', home, { row: to.row, index: to.index });
            else { var next = SH.move(st, what.id, to.row, to.index); if (JSON.stringify(next) !== JSON.stringify(st)) saveStore(next); }
          }
        }
        setDrag(null); setOver(null);
      }
      function up(ev) { end(ev, false); }
      function cancel(ev) { end(ev, true); }
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
    }
    function still(fn) { return function (e) { if (dragged.current) { e.preventDefault(); return; } fn(e); }; }
    function hold(e) { e.stopPropagation(); }   // a control inside something draggable does not start a drag

    if (error && !data) return h('div', { className: 'admin-section' }, h('h1', { className: 'label-extra-large' }, 'Which shelf'), h(Z.Alert, null, error));
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');

    var sc = scope(), word = sc ? 'sub-shelf' : 'shelf';
    var board = SH.rows(data.store, sc ? sc.id : null), boxes = board.reduce(function (all, r) { return all.concat(r); }, []);
    var mine = sc ? SH.on(data.store, data.placed, sc.id, data.ids) : data.ids;   // the records this page is about
    var looseIds = sc ? SH.looseIn(data.store, data.placed, sc.id, data.ids) : SH.loose(data.store, data.placed, data.ids);
    // the board draws seven at random from the crate; a shelf's page shows all its records that are in no sub-shelf
    var onTray = sc ? looseIds : tray.filter(function (id) { return data.records[id] && !SH.shelfOf(data.store, data.placed, id); });
    function recordsOf(s) { return SH.on(data.store, data.placed, s.id, data.ids); }
    function photo(r, size) { return r.photos[0] ? IMG.smallest(r.photos[0], size) : null; }
    function thumb(r) {
      return h('button', { key: r.id, type: 'button', className: 'admin-shelves__thumb', title: r.name, 'aria-label': r.name,
        'data-dragged': drag && drag.type === 'record' && drag.id === r.id ? '' : undefined,
        onDragStart: function (e) { e.preventDefault(); },   // the photo must not start the browser's own image drag, which cancels ours
        onPointerDown: function (e) { startDrag(e, { type: 'record', id: r.id, label: r.name, image: photo(r, 200) }); },
        onClick: still(function () { setOpen({ record: r.id }); }) },
        h(Z.Thumbnail, { src: photo(r, 200) || undefined }));
    }
    // the name of a shelf or a sub-shelf opens it (decision 0268); a drag that started on it opens nothing
    function nameLink(id, text) {
      return h('a', { className: 'admin-shelves__open', href: '#play/shelf/' + id, draggable: false,
        onDragStart: function (e) { e.preventDefault(); }, onClick: function (e) { if (dragged.current) e.preventDefault(); } }, text);
    }
    // what the shelf is (decision 0274): Container | Genre | Tag, said in words and by colour
    var KIND_LABEL = { container: 'Container', genre: 'Genre', tag: 'Tag' };
    function kindChip(s) {
      var k = SH.kindOf(s);
      return h('span', { className: 'admin-shelves__kind label-micro', 'data-kind': k }, KIND_LABEL[k]);
    }
    // a sub-shelf drawn on this page (row in a shelf, branch of the tree) opens the same Drawer as a shelf (decision 0281)
    function editButton(k) {
      return h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', 'aria-label': 'Edit sub-shelf ' + k.name, onPointerDown: hold,
        onClick: function () { setInto(''); setName(k.name); setOpen({ shelf: k.id }); } }, 'Edit');
    }
    function shelfBox(s) {
      var kids = SH.children(data.store, s.id), subs = kids.length, branched = tree && subs > 0;
      // as a tree (decision 0261) the shelf keeps the records that are in no sub-shelf, and its sub-shelves hang under it
      var all = recordsOf(s), recs = branched ? SH.looseIn(data.store, data.placed, s.id, data.ids) : all;
      var box = h('section', { key: s.id, className: 'admin-shelves__shelf', 'aria-label': s.name, 'data-drop': 'shelf', 'data-id': s.id,
        'data-over': over && over.shelf === s.id ? '' : undefined, 'data-dragged': drag && drag.type === 'shelf' && drag.id === s.id ? '' : undefined },
        h('div', { className: 'admin-shelves__head', onPointerDown: function (e) { startDrag(e, { type: 'shelf', id: s.id, label: s.name }); } },
          h('h2', { className: 'label-small' }, nameLink(s.id, s.name)),
          kindChip(s),
          h('span', { className: 'body-small admin-play__moderate' }, all.length + (subs ? ', ' + plural(subs, 'sub-shelf', 'sub-shelves') : '')),
          h(Z.Button, { hierarchy: 'secondary', size: 'small', href: '#play/shelf/' + s.id, 'aria-label': 'Open ' + word + ' ' + s.name, onPointerDown: hold }, 'Open'),
          h(Z.Button, { hierarchy: 'secondary', size: 'small', 'aria-label': 'Edit ' + word + ' ' + s.name, onPointerDown: hold,
            onClick: function () { setInto(''); setName(s.name); setOpen({ shelf: s.id }); } }, 'Edit')),
        recs.length ? h('div', { className: 'admin-shelves__records' }, recs.map(function (id) { return thumb(data.records[id]); }))
          : h('p', { className: 'body-small admin-play__moderate' }, branched ? 'All in sub-shelves.' : 'Empty.'),
        // on the default board its sub-shelves, at every depth, are places to drop a record (decision 0267)
        !branched && subs ? h('ul', { className: 'admin-shelves__subs', 'aria-label': 'Sub-shelves of ' + s.name }, SH.below(data.store, s.id).map(function (k) {
          return h('li', { key: k.id, className: 'admin-shelves__sub', 'data-drop': 'sub', 'data-id': k.id, 'data-over': over && over.shelf === k.id ? '' : undefined,
            'data-dragged': drag && drag.type === 'shelf' && drag.id === k.id ? '' : undefined,
            onPointerDown: function (e) { e.stopPropagation(); startDrag(e, { type: 'shelf', id: k.id, label: k.name }); } },
            h('span', { className: 'body-small admin-shelves__sub-name' }, nameLink(k.id, SH.label(data.store, k.id).slice(SH.label(data.store, s.id).length + 3))),
            kindChip(k),
            h('span', { className: 'body-small admin-play__moderate' }, recordsOf(k).length),
            editButton(k));
        })) : null);
      if (!branched) return box;
      // every sub-shelf under it, level after level; a sub-shelf shows the records that are in none of its own
      function branch(k) {
        var own = SH.children(data.store, k.id), inside = SH.looseIn(data.store, data.placed, k.id, data.ids), total = recordsOf(k).length;
        return h('div', { key: k.id, className: 'admin-shelves__limb' },
          h('section', { className: 'admin-shelves__branch', 'aria-label': k.name, 'data-drop': 'sub', 'data-id': k.id, 'data-over': over && over.shelf === k.id ? '' : undefined,
            'data-dragged': drag && drag.type === 'shelf' && drag.id === k.id ? '' : undefined },
            h('div', { className: 'admin-shelves__head', onPointerDown: function (e) { startDrag(e, { type: 'shelf', id: k.id, label: k.name }); } },
              h('h3', { className: 'label-small' }, nameLink(k.id, k.name)), kindChip(k), h('span', { className: 'body-small admin-play__moderate' }, total), editButton(k)),
            inside.length ? h('div', { className: 'admin-shelves__records' }, inside.map(function (id) { return thumb(data.records[id]); }))
              : h('p', { className: 'body-small admin-play__moderate' }, own.length ? 'All in sub-shelves.' : 'Empty.')),
          own.length ? h('div', { className: 'admin-shelves__tree' }, own.map(branch)) : null);
      }
      return h('div', { key: s.id, className: 'admin-shelves__node' }, box,
        h('div', { className: 'admin-shelves__tree', role: 'group', 'aria-label': 'Sub-shelves of ' + s.name }, kids.map(branch)));
    }
    function card(r) {
      var clip = r.samples[0];
      return h('li', { key: r.id, className: 'admin-shelves__card', 'data-dragged': drag && drag.type === 'record' && drag.id === r.id ? '' : undefined,
        onPointerDown: function (e) { startDrag(e, { type: 'record', id: r.id, label: r.name, image: photo(r, 200) }); } },
        h('div', { className: 'admin-shelves__cover' }, photo(r, 400) ? h('img', { src: photo(r, 400), alt: '', width: 400, height: 400, decoding: 'async', draggable: false }) : null),
        h('button', { type: 'button', className: 'admin-shelves__name body-small', onClick: still(function () { setOpen({ record: r.id }); }) }, r.name),
        clip ? h(Z.PlayerButton, { playing: dock.playing === clip.id, onPointerDown: hold, onClick: function () { dock.toggle(clip); } }, 'Play')
          : h('p', { className: 'body-small admin-play__moderate' }, 'No clip'));
    }

    // ── the Drawers ──
    var drawer = null;
    if (open && open.record && data.records[open.record]) {
      var rec = data.records[open.record], cur = sc ? SH.within(data.store, data.placed, sc.id, rec.id) : SH.shelfOf(data.store, data.placed, rec.id), measured = playMeasured(data.answers, rec.id);
      drawer = h(Z.Drawer, { key: mobile ? 'record' : 'record-docked', docked: !mobile, title: rec.name, onClose: function () { setOpen(null); } },   // beside the page on desktop, so the player stays in sight (decision 0264)
        h('div', { className: 'admin-shelves__detail' },
          rec.photos.length ? h('div', { className: 'admin-play__photos' }, rec.photos.map(function (url, i) {
            return h('img', { key: url, src: IMG.smallest(url, 400), alt: i === 0 ? 'Label, side A' : 'Label, side B', width: 400, height: 400, decoding: 'async' });
          })) : null,
          h('p', { className: 'body-small admin-play__moderate' }, rec.meta),
          rec.discogs ? h(Z.DiscogsLink, { href: rec.discogs }) : null,
          rec.samples.length ? h('div', { className: 'admin-play__clips' }, rec.samples.map(function (s, i) {
            return h(Z.PlayerButton, { key: s.id, playing: dock.playing === s.id, onClick: function () { dock.toggle(s); } }, s.title || 'Side ' + (s.track_position || i + 1));
          })) : h('p', { className: 'body-small admin-play__moderate' }, 'No clip on this record.'),
          measured ? h('p', { className: 'body-small admin-play__moderate' }, measured) : null,
          h(Z.Input, { variant: 'select', id: 'shelf-of-record', label: sc ? 'Sub-shelf' : 'Shelf', value: cur || '', onChange: function (e) { put(rec.id, e.target.value || null); } },
            [h('option', { key: '', value: '' }, sc ? 'In no sub-shelf' : 'Not on a shelf')].concat(boxes.map(function (s) { return h('option', { key: s.id, value: s.id }, s.name); })))));
    } else if (open && open.views) {
      var vw = SH.viewOf(data.views, data.view), first = data.view === SH.FIRST;
      drawer = h(Z.Drawer, { title: 'Views', onClose: function () { setOpen(null); } },
        h('div', { className: 'admin-shelves__detail' },
          h('p', { className: 'body-small admin-play__moderate' }, 'A view is one way of arranging the same records: its own shelves, sub-shelves and places. Changing one view leaves the others as they are.'),
          h('form', { className: 'admin-play__add', onSubmit: function (e) { e.preventDefault(); if (name.trim() && name.trim() !== vw.name) renameView(); } },
            h(Z.Input, { id: 'view-name', label: 'Name of this view', value: name, onChange: function (e) { setName(e.target.value); } }),
            h(Z.Button, { type: 'submit', hierarchy: 'secondary', disabled: !name.trim() || name.trim() === vw.name }, 'Save')),
          h('div', { className: 'admin-play__tools' },
            h(Z.Button, { hierarchy: 'secondary', onClick: function () { addView(true); } }, 'Duplicate this view'),
            h(Z.Button, { hierarchy: 'secondary', onClick: function () { addView(false); } }, 'New empty view')),
          h(Z.Button, { hierarchy: 'secondary', disabled: first, onClick: removeView }, 'Delete this view'),
          first ? h('p', { className: 'body-small admin-play__moderate' }, 'The first view stays: it is the one the other Play pages read.') : null,
          // the main view (decision 0295)
          attrs ? h('div', { className: 'admin-shelves__detail' },
            h('p', { className: 'body-small admin-play__moderate' }, isMain
              ? 'This is the main view: its shelves are the shop’s genres and tags. What you change here goes to the shop by itself.'
              : 'One view can be the main one: its shelves become the shop’s genres and tags, and every change there goes to the shop by itself.' + (data.views.main ? ' Now: “' + SH.viewOf(data.views, data.views.main).name + '”.' : '')),
            h('div', { className: 'admin-play__tools' },
              isMain ? h(Z.Button, { hierarchy: 'secondary', onClick: stopMain }, 'Stop updating the shop from this view')
                : h(Z.Button, { hierarchy: 'secondary', onClick: askMain }, 'Make this the main view'))) : null));
    } else if (open && open.shelf && SH.find(data.store, open.shelf)) {
      var sh = SH.find(data.store, open.shelf), at = SH.place(data.store, sh.id), inside = recordsOf(sh);
      var goes = SH.targets(data.store, sh.id), pick = into.split(':'), under = SH.below(data.store, sh.id).length;
      var onBoard = boxes.some(function (b) { return b.id === sh.id; });   // else a sub-shelf from deeper: no row here
      var linkOptions = !attrs ? [] : attrs.genres.map(function (g) { return { id: 'genre:' + g.id, name: g.name, aliases: [] }; })
        .concat(attrs.tags.map(function (t) { return { id: 'tag:' + t.id, name: t.name + ' (tag)', aliases: [] }; }));
      // renaming a bound shelf renames its genre / tag too (decision 0294); refused there (name taken) = nothing changes
      var rename = function (e) {
        e.preventDefault();
        var text = name.trim(), b = boundTo(sh);
        if (!text || text === sh.name) return;
        if (!b || !attrs) { saveStore(SH.rename(dataRef.current.store, sh.id, text)); return; }
        sb.rpc('admin_save_entity', { p_kind: b.kind, p_id: b.id, p: { name: text } }).then(function (res) {
          if (res.error) { var fe = fieldError(res.error.message); toast('Not renamed: ' + (fe ? fe.text : res.error.message)); return; }
          var key = b.kind === 'genre' ? 'genres' : 'tags', patch = {};
          patch[key] = attrs[key].map(function (x) { return x.id === b.id ? Object.assign({}, x, { name: text }) : x; });
          setAttrs(Object.assign({}, attrs, patch));
          saveStore(SH.rename(dataRef.current.store, sh.id, text));
          toast('Renamed here and in Attributes → ' + (b.kind === 'genre' ? 'Genres' : 'Tags') + '. The shop updates in about 2 minutes.');
        });
      };
      drawer = h(Z.Drawer, { title: (open.fresh ? 'New ' : 'Edit ') + word, onClose: function () { setOpen(null); } },
        h('div', { className: 'admin-shelves__detail' },
          h('form', { className: 'admin-play__add', onSubmit: rename },
            h(Z.Input, { id: 'shelf-name', label: 'Name', value: name, autoFocus: !!open.fresh, onChange: function (e) { setName(e.target.value); } }),
            h(Z.Button, { type: 'submit', hierarchy: 'secondary', disabled: !name.trim() || name.trim() === sh.name }, 'Save')),
          h(Z.Input, { variant: 'select', id: 'shelf-kind', label: 'This is a', value: SH.kindOf(sh),
            supportText: SH.kindOf(sh) === 'container' ? 'A container only groups what is under it.' : (SH.kindOf(sh) === 'tag' ? 'A tag: a label next to the genre of a record.' : 'A genre: the label a record is filed under.') + (boundTo(sh) ? ' Changing it turns the ' + boundTo(sh).kind + ' “' + sh.name + '” into a ' + (boundTo(sh).kind === 'genre' ? 'tag' : 'genre') + ' on every record that has it.' : ''),
            disabled: moving, onChange: function (e) { changeKind(sh, e.target.value); } },
            SH.KINDS.map(function (k) { return h('option', { key: k, value: k }, KIND_LABEL[k]); })),
          // the shop genres and tags this shelf stands for (decision 0282): a pointer, no record changes
          attrs ? h(Z.EntityField, { id: 'shelf-links', label: 'Shop genres and tags', optional: true, allowCreate: false,
            placeholder: 'Search genres and tags', options: linkOptions,
            value: SH.linksOf(sh).map(function (l) { return linkOptions.filter(function (o) { return o.id === l.kind + ':' + l.id; })[0]; }).filter(Boolean)
              .map(function (o) { return { id: o.id, name: o.name }; }),
            onChange: function (chips) {
              var picked = chips.filter(function (c) { return c.id; })
                .map(function (c) { var i = c.id.indexOf(':'); return { kind: c.id.slice(0, i), id: c.id.slice(i + 1) }; });
              var linked = SH.setLinks(dataRef.current.store, sh.id, picked);
              // tied by hand to one genre or tag: the shelf takes its kind (the tie wins here, decision 0301)
              if (picked.length === 1 && SH.kindOf(sh) !== 'container' && picked[0].kind !== SH.kindOf(sh)) linked = SH.setKind(linked, sh.id, picked[0].kind);
              saveStore(linked);
            },
            supportText: 'What the main view, or “Apply to listings”, puts on the records of this ' + word + '. Empty = the genre or tag with its own name.' }) : null,
          onBoard ? h(Z.Input, { variant: 'select', id: 'shelf-row', label: 'Row', value: String(at.row), onChange: function (e) { saveStore(SH.move(dataRef.current.store, sh.id, Number(e.target.value))); } },
            board.map(function (r, i) { return h('option', { key: i, value: String(i) }, 'Row ' + (i + 1)); })) : null,
          !onBoard ? null : h('div', { className: 'admin-play__tools' },
            h(Z.Button, { hierarchy: 'secondary', disabled: at.index === 0, onClick: function () { saveStore(SH.step(dataRef.current.store, sh.id, -1)); } }, 'Move left'),
            h(Z.Button, { hierarchy: 'secondary', disabled: at.index === at.count - 1, onClick: function () { saveStore(SH.step(dataRef.current.store, sh.id, 1)); } }, 'Move right')),
          h('p', { className: 'body-small admin-play__moderate' }, inside.length ? plural(inside.length, 'record') + (sc ? ' in this sub-shelf.' : ' on this shelf.') : 'No record ' + (sc ? 'in this sub-shelf' : 'on this shelf') + ' yet.'),
          inside.length ? h('ul', { className: 'admin-rows' }, inside.map(function (id) {
            var r = data.records[id];
            return h(Z.ListingRow, { key: id, title: r.name, meta: r.meta, image: photo(r, 80) ? { src: photo(r, 80) } : undefined,
              href: location.hash, onClick: function (e) { e.preventDefault(); setOpen({ record: id }); } });
          })) : null,
          // two different things, kept apart (decision 0281; before, one select held both and "Move its records to"
          // read like a move: it empties the shelf and removes it)
          goes.nest.length ? h('div', { className: 'admin-play__add' },
            h(Z.Input, { variant: 'select', id: 'shelf-into', label: 'Move into', value: pick[0] === 'nest' ? into : '',
              supportText: 'It stays as it is, inside the one you choose: same name, same records' + (under ? ', its ' + plural(under, 'sub-shelf', 'sub-shelves') + ' with it' : '') + '.',
              onChange: function (e) { setInto(e.target.value); } },
              [h('option', { key: '', value: '' }, 'Choose where')].concat(goes.nest.map(function (t) { return h('option', { key: t.id, value: 'nest:' + t.id }, t.name); }))),
            h(Z.Button, { hierarchy: 'secondary', disabled: pick[0] !== 'nest', onClick: function () { moveShelf(sh.id, 'nest', pick[1]); } }, 'Move')) : null,
          goes.pour.length ? h('div', { className: 'admin-play__add' },
            h(Z.Input, { variant: 'select', id: 'shelf-merge', label: 'Merge into', value: pick[0] === 'pour' ? into : '',
              supportText: 'Its records go there and this ' + word + ' is removed' + (under ? ', with its ' + plural(under, 'sub-shelf', 'sub-shelves') : '') + '.',
              onChange: function (e) { setInto(e.target.value); } },
              [h('option', { key: '', value: '' }, 'Choose where')].concat(goes.pour.map(function (t) { return h('option', { key: t.id, value: 'pour:' + t.id }, t.name); }))),
            h(Z.Button, { hierarchy: 'secondary', disabled: pick[0] !== 'pour', onClick: function () { moveShelf(sh.id, 'pour', pick[1]); } }, 'Merge')) : null,
          h(Z.Button, { hierarchy: 'secondary', onClick: function () { removeShelf(sh.id); } }, 'Delete ' + word)));
    }

    var playingRecord = dock.openId ? data.ids.map(function (id) { return data.records[id]; }).filter(function (r) { return r.samples.some(function (s) { return s.id === dock.openId; }); })[0] : null;
    return h('div', { className: 'admin-section admin-play admin-shelves' },
      h('div', { className: 'admin-play__top' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', href: !sc ? '#play' : sc.parent ? '#play/shelf/' + sc.parent : '#play/shelf' }, !sc ? 'Back' : sc.parent ? SH.find(data.store, sc.parent).name : 'All shelves'),
        h('p', { className: 'label-small admin-play__step' }, 'Which shelf, ' + (data.views.list.length > 1 ? SH.viewOf(data.views, data.view).name + ', ' : '') + (mine.length - looseIds.length) + ' of ' + plural(mine.length, 'record') + (sc ? ' in a sub-shelf' : ' on a shelf'))),
      error ? h(Z.Alert, null, error) : null,
      h(Z.Dialog, { open: !!(apply && apply.changes), busy: !!(apply && apply.busy), title: apply && apply.main ? 'Make this the main view?' : 'Apply to listings?', confirmLabel: apply && apply.main ? 'Make it the main view' : 'Apply',
        onCancel: function () { setApply(null); }, onConfirm: doApply },
        apply && apply.changes ? h('p', null, [
          apply.main ? 'From now on, what you change on “' + SH.viewOf(data.views, apply.view).name + '” goes to the shop by itself, a few seconds later: genres and tags, the genre families, the genres and tags of the records. The genres of a record on a shelf always come from here, also when you change them on its listing.' : null,
          apply.main ? (apply.none ? 'Nothing changes now: the shop already matches this view.' : 'Now:') : null,
          apply.create.length ? 'New in the shop: ' + apply.create.map(function (m) { return '“' + m.name + '” (' + m.kind + ')'; }).join(', ') + '.' : null,
          apply.parents.length ? 'Genre families follow the tree: ' + plural(apply.parents.length, 'genre') + ' ' + (apply.parents.length === 1 ? 'changes' : 'change') + ' the genre ' + (apply.parents.length === 1 ? 'it is' : 'they are') + ' inside.' : null,
          apply.genres ? 'Genres are replaced on ' + plural(apply.genres, 'record') + ': each gets the genres of the shelves it is on, the deepest first.' : null,
          apply.tags ? 'Tags are added to ' + plural(apply.tags, 'record') + '; the tags they have stay.' : null,
          'A shelf stands for the genre or tag of its name, or for the ones picked in its “Shop genres and tags”. Containers give nothing. ' + (apply.main ? 'A copy of today’s genres and tags is saved first.' : 'This cannot be undone from here.')].filter(Boolean).join(' ')) : ''),
      h('h1', { className: 'label-extra-large' }, sc ? SH.label(data.store, sc.id) : 'Your shelves'),
      sc ? null : h('div', { className: 'admin-play__add admin-shelves__views' },
        h(Z.Input, { variant: 'select', id: 'shelf-view', label: 'View', value: data.view, onChange: function (e) { showView(e.target.value); } },
          data.views.list.map(function (v) { return h('option', { key: v.id, value: v.id }, v.name + (data.views.main === v.id ? ' (main)' : '')); })),
        h(Z.Button, { hierarchy: 'secondary', onClick: function () { setName(SH.viewOf(data.views, data.view).name); setOpen({ views: true }); } }, 'Edit views'),
        attrs && !isMain ? h(Z.Button, { hierarchy: 'secondary', 'aria-busy': (apply && apply.busy) || undefined, onClick: apply ? undefined : askApply }, 'Apply to listings') : null,
        h(Z.SideSwitch, { sides: [['default', 'Default'], ['tree', 'Tree']], value: tree ? 'tree' : 'default', 'aria-label': 'Layout',
          onChange: function (v) { setTree(v === 'tree'); try { localStorage.setItem(TREE_KEY, v); } catch (e) {} } })),
      isMain ? h('p', { className: 'body-small admin-play__moderate', id: 'main-view-note' }, 'Main view: what you change here goes to the shop’s genres, tags and records by itself.') : null,
      boxes.length ? null : h('p', { className: 'body-medium' }, sc ? (mine.length ? 'No sub-shelf yet. Add one, give it a name, then drag the records of this shelf into it.' : 'No record on this shelf yet. Put some on it from the board first.')
        : 'No shelf yet. Add the first one, give it a name, then drag records onto it.'),
      h('div', { className: 'admin-shelves__board' }, board.map(function (list, i) {
        var kids = list.map(shelfBox);
        if (drag && drag.type === 'shelf' && over && over.row === i) {
          var others = list.filter(function (s) { return s.id !== drag.id; }), before = others[over.index];
          kids.splice(before ? list.indexOf(before) : list.length, 0, h('div', { key: 'slot', className: 'admin-shelves__slot', 'aria-hidden': 'true' }));
        }
        return h('div', { key: i, className: 'admin-shelves__row', role: 'group', 'aria-label': 'Row ' + (i + 1), 'data-drop': 'row', 'data-id': i },
          kids, h('div', { key: 'tools', className: 'admin-shelves__rowtools' },
            h(Z.Button, { hierarchy: 'secondary', size: 'small', className: 'admin-shelves__add', onClick: function () { addShelf(i); } }, 'Add a ' + word),
            // a whole row up or down (decision 0263); an empty row has nothing to move
            list.length ? h('div', { className: 'admin-shelves__updown' },
              h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: i === 0, 'aria-label': 'Move row ' + (i + 1) + ' up',
                onClick: function () { saveStore(SH.moveRow(dataRef.current.store, sc ? sc.id : null, i, -1)); } }, 'Up'),
              h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: i === board.length - 1, 'aria-label': 'Move row ' + (i + 1) + ' down',
                onClick: function () { saveStore(SH.moveRow(dataRef.current.store, sc ? sc.id : null, i, 1)); } }, 'Down')) : null));
      })),
      h('section', { className: 'admin-shelves__tray', 'aria-label': sc ? 'On this shelf' : 'From the crate', 'data-drop': 'tray', 'data-over': over && over.tray ? '' : undefined },
        h('div', { className: 'admin-shelves__tray-head' },
          h('h2', { className: 'label-small' }, sc ? 'On this shelf' : 'From the crate'),
          h('span', { className: 'body-small admin-play__moderate' }, looseIds.length + (sc ? ' in no sub-shelf' : ' not on a shelf')),
          sc ? null : h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: looseIds.length <= onTray.length, onClick: shuffle }, 'Shuffle')),
        onTray.length ? h('ul', { className: 'admin-shelves__cards' + (sc ? ' admin-shelves__cards--all' : '') }, onTray.map(function (id) { return card(data.records[id]); }))
          : h('p', { className: 'body-small admin-play__moderate' }, sc ? (mine.length ? 'Every record of this shelf is in a sub-shelf.' : 'Nothing here.') : looseIds.length ? 'Shuffle to draw more.' : 'Every record is on a shelf.')),
      drag ? h('div', { className: 'admin-shelves__ghost', 'aria-hidden': 'true',
        ref: function (el) { ghostRef.current = el; if (el) el.style.transform = 'translate(' + (posRef.current[0] + 12) + 'px, ' + (posRef.current[1] + 12) + 'px)'; } },
        drag.type === 'record' ? h(Z.Thumbnail, { src: drag.image || undefined }) : null,
        h('span', { className: 'body-small' }, drag.label)) : null,
      drawer,
      dock.node(playingRecord));
  }

  function Play(props) {
    var st = useState(null), data = st[0], setData = st[1];   // { records, answers: { game: { subject: answer } } }
    var er = useState(null), error = er[0], setError = er[1];
    var rs = useState(null), round = rs[0], setRound = rs[1];   // { game, queue, i, log: [{ subject, label, note, prev, skipped }] }
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var ds = useState(null), draft = ds[0], setDraft = ds[1];   // Your picks: the flags ticked on the card · Quiz: { a, order, styles }
    var ns = useState(''), newStyle = ns[0], setNewStyle = ns[1];
    var ks = useState(''), kindOf = ks[0], setKindOf = ks[1];   // Quiz: the answer a new one is a kind of
    var sa = useState(null), showAll = sa[0], setShowAll = sa[1];   // Quiz: the question whose stepped-aside answers are shown
    var ad = useState({}), adds = ad[0], setAdds = ad[1];   // Checklist: the new answer being typed, per question
    var es = useState(null), editing = es[0], setEditing = es[1];   // Quiz: { q, o } = the question open in the Drawer (decision 0243)
    var dock = usePlayDock(), playing = dock.playing, openId = dock.openId, toggleSample = dock.toggle, closePlayer = dock.close;
    var carry = useRef(false), headRef = useRef(null);
    var game = props.game && PLAY_GAMES.some(function (g) { return g[0] === props.game; }) ? props.game : null;

    useEffect(function () {
      loadPlay().then(function (res) {
        var bad = res[0].error || res[1].error;
        if (bad) { setError(/play_answers/.test(bad.message) ? 'Play needs migration 0054 (play_answers) on the database.' : bad.message); return; }
        var answers = {};
        res[1].data.forEach(function (a) { (answers[a.game] = answers[a.game] || {})[a.subject] = a.answer; });
        setData({ records: playRecords(res[0].data), answers: answers });
      });
    }, []);
    function start() { setRound({ game: game, queue: playPool(game, data.records, data.answers).slice(0, PLAY_ROUND), i: 0, log: [] }); setDraft(null); setNewStyle(''); }
    useEffect(function () { if (data && game && !round) start(); }, [!!data, game]);

    var current = round && round.i < round.queue.length ? round.queue[round.i] : null;
    var record = current && round.game !== 'pairs' ? data.records.filter(function (r) { return r.id === current; })[0] : null;
    useEffect(function () {   // a new card: its first clip goes on by itself only if one was playing at the answer
      var go = record && carry.current && record.samples.length;
      carry.current = false;
      setShowAll(null); setKindOf(''); setAdds({});
      if (go) toggleSample(record.samples[0]); else closePlayer();
      if (headRef.current && round && round.log.length) headRef.current.focus();   // keyboard and screen reader follow the new card
    }, [current]);
    function setAnswer(subject, answer) {   // local copy of the table; answer null = no row
      setData(function (cur) {
        var all = Object.assign({}, cur.answers), mine = Object.assign({}, all[playStore(round.game)]);
        if (answer) mine[subject] = answer; else delete mine[subject];
        all[playStore(round.game)] = mine;
        return Object.assign({}, cur, { answers: all });
      });
    }
    async function answer(value, note) {
      if (busy) return;
      setBusy(true); setError(null);
      var prev = (data.answers[playStore(round.game)] || {})[current] || null;
      var res = await sb.from('play_answers').upsert({ game: playStore(round.game), subject: current, answer: value, updated_at: new Date().toISOString() });
      setBusy(false);
      if (res.error) { setError('Not saved: ' + playError(res.error.message)); return; }
      carry.current = dock.sounding();
      setAnswer(current, value); setDraft(null); setNewStyle('');
      setRound(function (r) { return Object.assign({}, r, { i: r.i + 1, log: r.log.concat([{ subject: current, label: playLabel(playStore(r.game), value), note: note || '', prev: prev }]) }); });
    }
    function skip() {
      carry.current = dock.sounding(); setDraft(null); setNewStyle('');
      setRound(function (r) { return Object.assign({}, r, { i: r.i + 1, log: r.log.concat([{ subject: current, label: 'Skipped', note: '', skipped: true }]) }); });
    }
    async function undo() {
      var last = round.log[round.log.length - 1];
      if (!last || busy) return;
      if (!last.skipped) {
        setBusy(true); setError(null);
        var q = sb.from('play_answers');
        var res = last.prev ? await q.upsert({ game: playStore(round.game), subject: last.subject, answer: last.prev, updated_at: new Date().toISOString() })
          : await q.delete().eq('game', playStore(round.game)).eq('subject', last.subject);
        setBusy(false);
        if (res.error) { setError('Not undone: ' + res.error.message); return; }
        setAnswer(last.subject, last.prev);
      }
      setDraft(null);
      setRound(function (r) { return Object.assign({}, r, { i: r.i - 1, log: r.log.slice(0, -1) }); });
    }

    if (error && !data) return h('div', { className: 'admin-section' }, h('h1', { className: 'label-extra-large' }, 'Play'), h(Z.Alert, null, error));
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');

    // ── the games ──
    if (!game || !round) {
      var never = Object.keys(data.answers.quiz || {}).filter(function (k) { return data.answers.quiz[k] && data.answers.quiz[k].never; });
      return h('div', { className: 'admin-section admin-play' },
        h('h1', { className: 'label-extra-large' }, 'Play'),
        h('p', { className: 'body-medium' }, 'Ten answers at a time. Nothing here changes the shop: the answers are kept apart until you apply them.'),
        h('ul', { className: 'admin-rows' }, PLAY_GAMES.map(function (g) {
          var total = playTotal(g[0], data.records), left = playPool(g[0], data.records, data.answers).length;
          return h(Z.ListingRow, { key: g[0], href: '#play/' + g[0], title: g[1], meta: g[2],
            price: left ? left + ' left of ' + total : 'Done',
            status: h(Z.ProgressBar, { value: total ? (total - left) / total * 100 : 100, 'aria-label': g[1] + ': answered' }) });
        })),
        // the way out of the games: the described records grouped, where the labels get their names (decision 0246)
        h('ul', { className: 'admin-rows' }, h(Z.ListingRow, { href: '#play/groups', title: 'Groups', meta: 'The records you described, grouped by what you heard. Name the groups: those are the labels.',
          price: plural(GR.records(quizDefOf(data.answers), data.answers.quiz).length, 'record') + ' described' })),
        never.length ? h('p', { className: 'admin-play__last body-small', role: 'status' },
          h('span', null, plural(never.length, 'record') + ' left out of the Quiz for good.'),
          h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', disabled: busy, onClick: function () {
            setBusy(true); setError(null);
            sb.from('play_answers').delete().eq('game', 'quiz').in('subject', never).then(function (res) {
              setBusy(false);
              if (res.error) { setError('Not brought back: ' + res.error.message); return; }
              setData(function (cur) {
                var all = Object.assign({}, cur.answers), mine = Object.assign({}, all.quiz);
                never.forEach(function (k) { delete mine[k]; }); all.quiz = mine;
                return Object.assign({}, cur, { answers: all });
              });
              toast(plural(never.length, 'record') + ' back in the Quiz');
            });
          } }, 'Bring them back')) : null,
        error ? h(Z.Alert, null, error) : null,
        h(Z.Button, { hierarchy: 'secondary', href: '#play/cascade' }, 'Edit the quiz'),
        quizDefinitions(quizDefOf(data.answers), data.answers.quiz));
    }

    var title = PLAY_GAMES.filter(function (g) { return g[0] === round.game; })[0][1];
    var last = round.log[round.log.length - 1];
    var lastLine = last ? h('p', { className: 'admin-play__last body-small', role: 'status' },
      h('span', null, 'Last: ' + last.label + (last.note ? '. ' + last.note : '')),
      h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', disabled: busy, onClick: undo }, 'Undo')) : null;

    // ── round done ──
    if (!current) {
      var real = round.log.filter(function (l) { return !l.skipped; }), counts = {};
      real.forEach(function (l) { counts[l.label] = (counts[l.label] || 0) + 1; });
      var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
      var left = playPool(round.game, data.records, data.answers).length, notes = [];
      return h('div', { className: 'admin-section admin-play' },
        h('p', { className: 'label-small admin-play__step' }, title + ', round done'),
        h('h1', { className: 'label-extra-large', tabIndex: -1, ref: headRef }, real.length ? plural(real.length, 'answer') + ' saved' : 'Nothing answered this round'),
        keys.length ? h('ul', { className: 'admin-play__counts body-medium' }, keys.map(function (k) { return h('li', { key: k }, h('span', null, k), h('span', null, counts[k])); })) : null,
        notes.map(function (n) { return h('p', { key: n, className: 'body-medium' }, n); }),
        h('p', { className: 'body-small admin-play__moderate' }, left ? left + ' left in this game.' : 'This game is finished.'),
        error ? h(Z.Alert, null, error) : null,
        lastLine,
        left ? h(Z.Button, { size: 'large', onClick: start }, 'Another ' + Math.min(PLAY_ROUND, left)) : null,
        playStore(round.game) === 'quiz' ? h(Z.Button, { size: 'large', hierarchy: 'secondary', href: '#play/groups' }, 'See the groups') : null,
        h(Z.Button, { size: 'large', hierarchy: 'secondary', href: '#play' }, 'Back to the games'));
    }

    // ── a card ──
    var body, question, answers = [], more = null, tool = null, sheet = null;
    function choice(label, onClick, extra) { return h(Z.Button, Object.assign({ key: label, size: 'large', hierarchy: 'secondary', disabled: busy, onClick: onClick }, extra), label); }
    if (round.game === 'pairs') {
      var pair = TX.pairs().filter(function (p) { return p.id === current; })[0];
      var side = function (w) {
        var uses = data.records.filter(function (r) { return (w.kind === 'genre' ? r.genres : r.tags).some(function (x) { return x.toLowerCase() === w.word.toLowerCase(); }); });
        return h('div', { className: 'admin-play__word' },
          h('h2', { className: 'label-large' }, w.word),
          h('p', { className: 'body-small admin-play__moderate' }, (w.kind === 'tag' ? 'Tag' : 'Genre') + ', ' + (uses.length ? plural(uses.length, 'record') : 'no record uses it')),
          uses.length ? h('ul', { className: 'body-small' }, uses.slice(0, 3).map(function (r) { return h('li', { key: r.id }, r.name); })) : null);
      };
      body = h('div', { className: 'admin-play__pair', tabIndex: -1, ref: headRef }, side(pair.a), side(pair.b));
      question = 'On your shelves, are these the same thing?';
      answers = [choice('Same thing', function () { answer({ same: true }); }), choice('Different', function () { answer({ same: false }); }), choice('Not sure', function () { answer({ same: null }); })];
    } else {
      var words = record.genres.concat(record.tags);
      body = h(React.Fragment, null,
        record.photos.length ? h('div', { className: 'admin-play__photos' }, record.photos.map(function (url, i) {
          return h('img', { key: url, src: IMG.smallest(url, 400), srcSet: IMG.srcSet(url) || undefined, sizes: IMG.srcSet(url) ? '(max-width: 959px) 50vw, 280px' : undefined,
            alt: i === 0 ? 'Label, side A' : 'Label, side B', width: 400, height: 400, decoding: 'async' });
        })) : null,
        h('h1', { className: 'label-large', tabIndex: -1, ref: headRef }, record.name),
        h('p', { className: 'body-small admin-play__moderate' }, record.meta),
        record.discogs ? h(Z.DiscogsLink, { href: record.discogs }) : h('p', { className: 'body-small admin-play__moderate' }, 'No Discogs release on this record.'),
        words.length ? h(Z.TagGroup, { 'aria-label': 'On the record now' }, words.map(function (w, i) { return h(Z.Tag, { key: w + i }, w); }))
          : h('p', { className: 'body-small admin-play__moderate' }, 'No genre or tag on this record.'),
        record.samples.length ? h('div', { className: 'admin-play__clips' }, record.samples.map(function (s, i) {
          return h(Z.PlayerButton, { key: s.id, playing: playing === s.id, onClick: function () { toggleSample(s); } }, s.title || 'Side ' + (s.track_position || i + 1));
        })) : h('p', { className: 'body-small admin-play__moderate' }, 'No clip on this record.'),
        playStore(round.game) === 'quiz' && playMeasured(data.answers, record.id) ? h('p', { className: 'body-small admin-play__moderate' }, playMeasured(data.answers, record.id)) : null);
      if (round.game === 'quiz') {
        var qbefore = (data.answers.quiz || {})[current];   // a record to redo: only the questions it has no answer to are asked
        var def = quizDefOf(data.answers), qd = draft || { a: qbefore && qbefore.a ? Object.assign({}, qbefore.a) : {}, order: [], styles: qbefore && (qbefore.styles || []).length ? qbefore.styles : null };
        var full = Object.assign(QZ.known(def, record.year), qd.a), step = QZ.next(def, full);
        var trail = qd.order.length ? h('div', { className: 'admin-play__trail' },
          h(Z.TagGroup, { 'aria-label': 'Your answers' }, qd.order.map(function (k) { return h(Z.Tag, { key: k }, QZ.label(def, k, qd.a[k])); })),
          h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', disabled: busy, onClick: function () {
            var order = qd.order.slice(0, -1), a = Object.assign({}, qd.a); delete a[qd.order[qd.order.length - 1]];
            setDraft({ a: a, order: order, styles: null });
          } }, 'Back one question')) : null;
        if (step) {
          body = h(React.Fragment, null, body, trail);
          question = step.q;
          var give = function (id) {
            var a = Object.assign({}, qd.a); a[step.id] = id;
            setDraft({ a: a, order: qd.order.concat([step.id]), styles: null }); setNewStyle(''); setKindOf('');
          };
          var offered = QZ.offer(step, full, showAll === step.id);
          var optionButton = function (o, extra) {
            return h(Z.Button, Object.assign({ key: o.id, size: 'large', hierarchy: 'secondary', disabled: busy, onClick: function () { give(o.id); } }, extra),
              o.hint ? h('span', { className: 'admin-play__option' }, o.label, h('span', { className: 'body-small' }, o.hint)) : o.label);
          };
          // an answer with kinds takes the whole row: the answer, then its kinds one tap away (decision 0245)
          answers = offered.list.map(function (x) {
            if (!x.kinds.length) return optionButton(x.o);
            return h('div', { key: x.o.id, className: 'admin-play__group', role: 'group', 'aria-label': x.o.label + ' and its kinds' },
              optionButton(x.o),
              h('div', { className: 'admin-play__kinds' }, x.kinds.map(function (k) {
                return h(Z.Button, { key: k.id, hierarchy: 'secondary', size: 'small', disabled: busy, title: k.hint || undefined, onClick: function () { give(k.id); } }, k.label);
              })));
          });
          tool = h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', onClick: function () { setEditing({ q: step.id, o: null }); } }, 'Edit answers');
          var parents = step.opts.filter(function (o) { return !o.parent && !QZ.VAGUE.test(o.id); });
          // none fits: a new answer to this question, or a kind of one of its answers, kept from now on (decisions 0242, 0245)
          more = h(React.Fragment, null,
            offered.hidden ? h(Z.Button, { className: 'admin-play__skip', hierarchy: 'secondary', size: 'extra-small', onClick: function () { setShowAll(step.id); } }, 'Show all answers (' + offered.hidden + ' more)') : null,
            h('form', { className: 'admin-play__add admin-play__add--kind', onSubmit: function (e) {
              e.preventDefault();
              var made = QZ.addOption(def, step.id, newStyle, kindOf || null);
              if (!made.id || busy) return;
              if (made.def === def) { give(made.id); return; }
              setBusy(true); setError(null);
              sb.from('play_answers').upsert({ game: QUIZ_DEF, subject: QUIZ_ROW, answer: made.def, updated_at: new Date().toISOString() }).then(function (res) {
                setBusy(false);
                if (res.error) { setError('Not added: ' + playError(res.error.message)); return; }
                setData(function (cur) {
                  var all = Object.assign({}, cur.answers), row = Object.assign({}, all[QUIZ_DEF]); row[QUIZ_ROW] = made.def; all[QUIZ_DEF] = row;
                  return Object.assign({}, cur, { answers: all });
                });
                give(made.id);
              });
            } },
              h(Z.Input, { 'aria-label': 'Another answer', placeholder: 'Another answer', value: newStyle, onChange: function (e) { setNewStyle(e.target.value); } }),
              h(Z.Input, { variant: 'select', 'aria-label': 'A kind of', value: kindOf, onChange: function (e) { setKindOf(e.target.value); } },
                h('option', { value: '' }, 'A new answer'),
                parents.map(function (o) { return h('option', { key: o.id, value: o.id }, 'A kind of ' + o.label); })),
              h(Z.Button, { type: 'submit', hierarchy: 'secondary', disabled: busy || !newStyle.trim() }, 'Add and use it')));
        } else {
          // the record is described. A working style is a note Gio may add: never asked for, never suggested, and
          // offered only from the names he already used, his styles and his group names (decision 0246)
          var chosen = qd.styles || [];
          body = h(React.Fragment, null, body, trail);
          question = 'Described. A working style, if one comes to mind.';
          var names = QZ.styles(data.answers.quiz, groupsOf(data.answers, def).list.map(function (c) { return c.name; }));
          chosen.forEach(function (s) { if (names.indexOf(s) < 0) names.push(s); });
          var pickStyle = function (s) {
            var on = chosen.indexOf(s) >= 0;
            setDraft(Object.assign({}, qd, { styles: on ? chosen.filter(function (x) { return x !== s; }) : chosen.concat([s]).slice(-2) }));
          };
          answers = names.map(function (s) {
            var on = chosen.indexOf(s) >= 0;
            return choice(s, function () { pickStyle(s); }, { hierarchy: on ? 'primary' : 'secondary', 'aria-pressed': on ? 'true' : 'false' });
          });
          more = h(React.Fragment, null,
            h('form', { className: 'admin-play__add', onSubmit: function (e) { e.preventDefault(); var v = newStyle.trim(); if (v && chosen.indexOf(v) < 0) pickStyle(v); setNewStyle(''); } },
              h(Z.Input, { 'aria-label': 'A working style', placeholder: 'A working style', value: newStyle, onChange: function (e) { setNewStyle(e.target.value); } }),
              h(Z.Button, { type: 'submit', hierarchy: 'secondary', disabled: busy || !newStyle.trim() }, 'Use it')),
            h(Z.Button, { size: 'large', disabled: busy, onClick: function () { answer({ a: full, styles: chosen }); } }, chosen.length ? 'Save as ' + chosen.join(' + ') : 'Save and next'));
        }
      } else if (round.game === 'sheet') {
        /* Checklist (decision 0248): the Quiz's questions all at once, every answer a checkbox. No order, nothing
           hidden, no answer depends on another, any number per question. Saved as the same row as the Quiz. */
        var sdef = quizDefOf(data.answers), known = QZ.known(sdef, record.year), sel = draft && draft.sel;
        var sbefore = (data.answers.quiz || {})[current];   // a record to redo keeps the answers it still has
        if (!sel) {
          sel = {}; Object.keys(known).forEach(function (k) { sel[k] = [known[k]]; });
          if (sbefore && sbefore.a) sdef.questions.forEach(function (q) { var had = QZ.given(sbefore.a, q.id).filter(function (id) { return QZ.option(q, id); }); if (had.length) sel[q.id] = had; });
        }
        var ticked = function (qid) { return sel[qid] || []; };
        var tick = function (qid, id) {
          var next = Object.assign({}, sel), cur = ticked(qid);
          next[qid] = cur.indexOf(id) >= 0 ? cur.filter(function (x) { return x !== id; }) : cur.concat([id]);
          setDraft({ sel: next });
        };
        var count = Object.keys(sel).reduce(function (n, k) { return n + sel[k].length; }, 0);
        sheet = h(React.Fragment, null,
          sdef.questions.map(function (q) {   // a question with no answer yet stays: here is where its answers get added
            var box = function (o, kind) {
              return h(Z.Checkbox, { key: o.id, className: kind ? 'admin-play__check--kind' : undefined, checked: ticked(q.id).indexOf(o.id) >= 0, disabled: busy, title: o.hint || undefined,
                onChange: function () { tick(q.id, o.id); }, label: o.label });
            };
            return h('div', { key: q.id, className: 'admin-play__field', role: 'group', 'aria-labelledby': 'sheet-' + q.id },
              h('div', { className: 'admin-play__ask' }, h('p', { className: 'label-medium', id: 'sheet-' + q.id }, q.q),
                h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', onClick: function () { setEditing({ q: q.id, o: null }); } }, 'Edit answers')),
              q.opts.length ? h('div', { className: 'admin-play__checks' }, QZ.offer(q, {}, true).list.reduce(function (rows, x) {
                return rows.concat([box(x.o)], x.kinds.map(function (k) { return box(k, true); }));
              }, [])) : h('p', { className: 'body-small admin-play__moderate' }, 'No answer yet. Add the first one.'),
              h('form', { className: 'admin-play__add', onSubmit: function (e) {
                e.preventDefault();
                var made = QZ.addOption(sdef, q.id, adds[q.id], null);
                if (!made.id || busy) return;
                var done = function () {
                  var next = Object.assign({}, sel); if (ticked(q.id).indexOf(made.id) < 0) next[q.id] = ticked(q.id).concat([made.id]);
                  setDraft({ sel: next }); var rest = Object.assign({}, adds); delete rest[q.id]; setAdds(rest);
                };
                if (made.def === sdef) { done(); return; }
                setBusy(true); setError(null);
                sb.from('play_answers').upsert({ game: QUIZ_DEF, subject: QUIZ_ROW, answer: made.def, updated_at: new Date().toISOString() }).then(function (res) {
                  setBusy(false);
                  if (res.error) { setError('Not added: ' + playError(res.error.message)); return; }
                  setData(function (cur) {
                    var all = Object.assign({}, cur.answers), row = Object.assign({}, all[QUIZ_DEF]); row[QUIZ_ROW] = made.def; all[QUIZ_DEF] = row;
                    return Object.assign({}, cur, { answers: all });
                  });
                  done();
                });
              } },
                h(Z.Input, { 'aria-label': 'Another answer to: ' + q.q, placeholder: 'Another answer', value: adds[q.id] || '', onChange: function (e) { var next = Object.assign({}, adds); next[q.id] = e.target.value; setAdds(next); } }),
                h(Z.Button, { type: 'submit', hierarchy: 'secondary', disabled: busy || !(adds[q.id] || '').trim() }, 'Add')));
          }),
          h(Z.Button, { size: 'large', disabled: busy || !count, onClick: function () {
            var a = {};
            sdef.questions.forEach(function (q) { var ids = ticked(q.id).filter(function (id) { return QZ.option(q, id); }); if (ids.length) a[q.id] = ids.length === 1 ? ids[0] : ids; });
            answer({ a: a, styles: sbefore && sbefore.styles ? sbefore.styles : [] });
          } }, 'Save and next'));
      } else if (round.game === 'decade') {
        question = 'Which decade is it from?';
        answers = TX.DECADES.map(function (d) { return choice(d, function () { answer({ decade: d }); }); })
          .concat([choice('Don’t know', function () { answer({ decade: TX.UNKNOWN }); })]);
      } else {
        var ticked = draft || TX.facetOf('pick', record.genres, record.tags);
        question = 'Would you flag it? Pick any, or none.';
        answers = playNames('pick', data.answers).map(function (p) {
          var on = ticked.indexOf(p) >= 0;
          return choice(p, function () { setDraft(on ? ticked.filter(function (x) { return x !== p; }) : ticked.concat([p])); },
            { hierarchy: on ? 'primary' : 'secondary', 'aria-pressed': on ? 'true' : 'false' });
        });
        more = h(Z.Button, { size: 'large', disabled: busy, onClick: function () { answer({ picks: ticked }); } }, ticked.length ? 'Save ' + ticked.length + ' and next' : 'No flag, next');
      }
    }
    // Skip = it comes back in a later round. Quiz only: "Never ask this one" leaves the record out of the Quiz and of
    // Groups for good, saved as { never: true }; Undo and "Bring them back" on the games page reverse it (decision 0247)
    var skipRow = h('div', { className: 'admin-play__skips' },
        h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: busy, onClick: skip }, 'Skip this one'),
        playStore(round.game) === 'quiz' ? h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: busy, onClick: function () { answer({ never: true }); } }, 'Never ask this one') : null);
    return h('div', { className: 'admin-section admin-play' + (sheet ? ' admin-play--sheet' : '') },
      h('div', { className: 'admin-play__top' },
        h(Z.Button, { hierarchy: 'secondary', size: 'small', href: '#play' }, 'Stop'),
        h('p', { className: 'label-small admin-play__step' }, title + ', ' + (round.i + 1) + ' of ' + round.queue.length + (playStore(round.game) === 'quiz' && ((data.answers.quiz || {})[current] || {}).redo ? ', to redo' : ''))),
      h(Z.ProgressBar, { value: round.i / round.queue.length * 100, 'aria-label': 'Round progress' }),
      // the Checklist puts the record on the left and every question on the right (one column on phones)
      sheet ? h('div', { className: 'admin-play__sheet' },
        h('div', { className: 'admin-play__sheet-record' }, body),
        h('div', { className: 'admin-play__sheet-form' }, error ? h(Z.Alert, null, error) : null, lastLine, sheet, skipRow)) : null,
      sheet ? null : body,
      sheet ? null : h(Z.Divider),
      !sheet && error ? h(Z.Alert, null, error) : null,
      sheet ? null : lastLine,
      sheet ? null : h('div', { className: 'admin-play__ask' }, h('p', { className: 'label-medium', id: 'play-question' }, question), tool),
      !sheet && answers.length ? h('div', { className: 'admin-play__answers', role: 'group', 'aria-labelledby': 'play-question' }, answers) : null,
      sheet ? null : more,
      sheet ? null : skipRow,
      // the answers of the question in hand, changed without leaving the card (decision 0243): the cascade editor of 0241 in a Drawer
      editing ? h(Z.Drawer, { title: 'Edit the answers', onClose: function () { setEditing(null); } },
        h(PlayCascade, { q: editing.q, o: editing.o, embedded: { root: editing.q,
          go: function (q, o) { setEditing({ q: q, o: o }); },
          onDef: function (next, moved) {
            setData(function (cur) {
              var all = Object.assign({}, cur.answers), row = Object.assign({}, all[QUIZ_DEF]); row[QUIZ_ROW] = next; all[QUIZ_DEF] = row;
              if (moved) all.quiz = Object.assign({}, all.quiz, moved);
              return Object.assign({}, cur, { answers: all });
            });
          } } })) : null,
      dock.node(record));
  }

  // what the Quiz answers say a style is (the games page): per style, the commonest combinations heard
  function quizDefinitions(def, saved) {
    var defs = QZ.definitions(def, saved);
    if (!defs.length) return null;
    return h('section', { className: 'admin-play__defs', 'aria-labelledby': 'play-defs' },
      h('h2', { className: 'label-medium', id: 'play-defs' }, 'What your working styles sound like'),
      h('p', { className: 'body-small admin-play__moderate' }, 'Per style: what you heard on at least a third of its records, and on how many.'),
      defs.map(function (d) {
        return h('div', { key: d.style },
          h('p', { className: 'body-medium' }, d.style, h('span', { className: 'body-small admin-play__moderate' }, ' ' + plural(d.n, 'record'))),
          h('p', { className: 'body-small admin-play__moderate' }, d.answers.length ? d.answers.map(function (g) { return g.text + ' ' + g.n; }).join(', ') : 'No answer is common to these records yet.'));
      }));
  }

  /* Play → Edit the quiz (decisions 0241, 0245): the questions and their answers, nothing else. No rules: the style
     is learned from the records. #play/cascade = the questions · /<question> = its text and its answers ·
     /<question>/<answer> = name, hint, what it is a kind of, Merge into, Move, Remove. Every change is saved at once. */
  function PlayCascade(props) {   // props.embedded = { root, go(q, o), onDef(def, moved) }: see the Drawer in Play
    var st = useState(null), state = st[0], setState = st[1];   // { def, quiz: { subject: answer }, styles }
    var er = useState(null), error = er[0], setError = er[1];
    var ss = useState(''), status = ss[0], setStatus = ss[1];
    var cf = useState(false), confirmReset = cf[0], setConfirmReset = cf[1];
    var mg = useState(''), mergeInto = mg[0], setMergeInto = mg[1];
    var timer = useRef(null), latest = useRef(null);
    // embedded = inside the Drawer of a quiz card (decision 0243): one question and its answers, no route changes
    var emb = props.embedded || null, H = emb ? 'h3' : 'h1';
    function to(qid, oid) { if (emb) emb.go(qid || emb.root, oid || null); else location.hash = '#play/cascade' + (qid ? '/' + qid : '') + (oid ? '/' + oid : ''); }
    function told(def, moved) { if (emb && emb.onDef) emb.onDef(def, moved || null); }
    function follow(e) {   // embedded: the editor's own links (#play/cascade/…) move inside the drawer
      var link = e.target.closest ? e.target.closest('a[href^="#play/cascade"]') : null;
      if (!link) return;
      e.preventDefault();
      var parts = link.getAttribute('href').split('/'); to(parts[2], parts[3]);
    }
    function shell() { return h.apply(null, ['div', { className: 'admin-section admin-play', onClick: emb ? follow : undefined }].concat(Array.prototype.slice.call(arguments))); }
    useEffect(function () {
      sb.from('play_answers').select('game,subject,answer').in('game', ['quiz', QUIZ_DEF, 'shelf']).then(function (res) {
        if (res.error) { setError(res.error.message); return; }
        var answers = {};
        res.data.forEach(function (a) { (answers[a.game] = answers[a.game] || {})[a.subject] = a.answer; });
        setState({ def: quizDefOf(answers), quiz: answers.quiz || {} });
      });
      return function () { if (timer.current) { clearTimeout(timer.current); flush(); } };
    }, []);
    function flush() {
      timer.current = null;
      if (!latest.current) return;
      var def = latest.current; latest.current = null;
      sb.from('play_answers').upsert({ game: QUIZ_DEF, subject: QUIZ_ROW, answer: def, updated_at: new Date().toISOString() }).then(function (res) {
        if (res.error) { setError('Not saved: ' + playError(res.error.message)); setStatus(''); } else { setError(null); setStatus('Saved'); }
      });
    }
    // change the cascade: mutate a copy, show it, save it a moment later (typing saves once)
    function change(fn, now) {
      var def = JSON.parse(JSON.stringify(state.def));
      fn(def);
      setState(Object.assign({}, state, { def: def }));
      latest.current = def; setStatus('Saving…'); told(def);
      if (timer.current) clearTimeout(timer.current);
      if (now) flush(); else timer.current = setTimeout(flush, 600);
      return def;
    }
    if (error && !state) return h('div', { className: 'admin-section' }, h(H, { className: 'label-extra-large' }, 'Edit the quiz'), h(Z.Alert, null, error));
    if (!state) return h('p', { className: 'body-medium' }, 'Loading…');

    var def = state.def, qi = -1, oi = -1;
    def.questions.forEach(function (x, i) { if (x.id === props.q) qi = i; });
    var q = qi >= 0 ? def.questions[qi] : null;
    if (q) q.opts.forEach(function (x, i) { if (x.id === props.o) oi = i; });
    var o = oi >= 0 ? q.opts[oi] : null;
    function uid(d, prefix) { d.n = (d.n || 100) + 1; return prefix + d.n; }
    function move(list, i, by) { var j = i + by; if (j < 0 || j >= list.length) return; var x = list[i]; list[i] = list[j]; list[j] = x; }
    var saved = h('p', { className: 'body-small admin-play__moderate', role: 'status' }, status);
    var stats = QZ.heard(def, state.quiz);

    // ── an answer ──
    if (o) {
      var others = q.opts.filter(function (x) { return x.id !== o.id; });
      var homes = others.filter(function (x) { return !x.parent && !QZ.VAGUE.test(x.id); });
      var swap = function (next) { change(function (d) { d.questions = next.questions; }, true); };
      return shell(
        h('div', { className: 'admin-play__top' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', href: '#play/cascade/' + q.id }, emb ? 'All the answers' : 'Back'),
          h('p', { className: 'label-small admin-play__step' }, q.q || 'New question')),
        h(H, { className: 'label-extra-large' }, o.label || 'New answer'),
        h('p', { className: 'body-small admin-play__moderate' }, quizHeard(stats, q.id, o.id) + '.'),
        error ? h(Z.Alert, null, error) : null,
        h(Z.Input, { id: 'cascade-answer', label: 'Answer', value: o.label, onChange: function (e) { var v = e.target.value; change(function (d) { d.questions[qi].opts[oi].label = v; }); } }),
        h(Z.Input, { id: 'cascade-hint', label: 'Hint under it', optional: true, value: o.hint || '', onChange: function (e) { var v = e.target.value; change(function (d) { d.questions[qi].opts[oi].hint = v; }); } }),
        homes.length ? h(Z.Input, { variant: 'select', id: 'cascade-kind', label: 'A kind of', supportText: 'A kind sits under its answer and counts for it too.', value: o.parent || '',
          onChange: function (e) { swap(QZ.setParent(def, q.id, o.id, e.target.value || null)); } },
          h('option', { value: '' }, 'Nothing: an answer of its own'),
          homes.map(function (x) { return h('option', { key: x.id, value: x.id }, x.label || 'New answer'); })) : null,
        h(Z.Divider),
        others.length ? h('form', { className: 'admin-play__add', onSubmit: function (e) {
          e.preventDefault();
          var into = mergeInto || others[0].id, moved = QZ.remapAnswers(state.quiz, q.id, o.id, into), next = QZ.mergeOption(def, q.id, o.id, into);
          var rows = Object.keys(moved).map(function (k) { return { game: 'quiz', subject: k, answer: moved[k], updated_at: new Date().toISOString() }; });
          if (timer.current) { clearTimeout(timer.current); timer.current = null; } latest.current = null;
          rows.push({ game: QUIZ_DEF, subject: QUIZ_ROW, answer: next, updated_at: new Date().toISOString() });
          sb.from('play_answers').upsert(rows).then(function (res) {
            if (res.error) { setError('Not merged: ' + playError(res.error.message)); return; }
            told(next, moved); setState(Object.assign({}, state, { def: next, quiz: Object.assign({}, state.quiz, moved) }));
            toast('Merged into ' + QZ.label(next, q.id, into) + (rows.length > 1 ? ': ' + plural(rows.length - 1, 'record') + ' moved' : ''));
            to(q.id);
          });
        } },
          h(Z.Input, { variant: 'select', id: 'cascade-merge', label: 'Merge into', supportText: 'They become one answer and the records answered with this one move over.', value: mergeInto || others[0].id, onChange: function (e) { setMergeInto(e.target.value); } },
            others.map(function (x) { return h('option', { key: x.id, value: x.id }, x.label || 'New answer'); })),
          h(Z.Button, { type: 'submit', hierarchy: 'secondary' }, 'Merge')) : null,
        h('div', { className: 'admin-play__tools' },
          h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: oi === 0, onClick: function () { change(function (d) { move(d.questions[qi].opts, oi, -1); }, true); } }, 'Move up'),
          h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: oi === q.opts.length - 1, onClick: function () { change(function (d) { move(d.questions[qi].opts, oi, 1); }, true); } }, 'Move down'),
          h(Z.Button, { hierarchy: 'secondary', size: 'small', onClick: function () { swap(QZ.removeOption(def, q.id, o.id)); to(q.id); } }, 'Remove answer')),
        saved);
    }

    // ── a question ──
    if (q) {
      return shell(
        emb ? null : h('div', { className: 'admin-play__top' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', href: '#play/cascade' }, 'Back'),
          h('p', { className: 'label-small admin-play__step' }, 'Question ' + (qi + 1) + ' of ' + def.questions.length)),
        h(H, { className: 'label-extra-large' }, q.q || 'New question'),
        error ? h(Z.Alert, null, error) : null,
        h(Z.Input, { id: 'cascade-question', label: 'Question', value: q.q, supportText: q.id === 'decade' ? 'When the record has a year, this one answers itself.' : undefined,
          onChange: function (e) { var v = e.target.value; change(function (d) { d.questions[qi].q = v; }); } }),
        h('h2', { className: 'label-medium' }, 'Answers'),
        q.opts.length ? h('ul', { className: 'admin-rows' }, QZ.offer(q, {}, true).list.reduce(function (rows, x) { return rows.concat([x.o], x.kinds); }, []).map(function (x) {
          return h(Z.ListingRow, { key: x.id, href: '#play/cascade/' + q.id + '/' + x.id, title: QZ.fullLabel(def, q.id, x.id) || 'New answer', meta: quizHeard(stats, q.id, x.id) });
        })) : h('p', { className: 'body-small admin-play__moderate' }, 'No answer yet: the question is not asked.'),
        h('div', { className: 'admin-play__tools' },
          h(Z.Button, { hierarchy: 'secondary', size: 'small', onClick: function () {
            var id; change(function (d) { id = uid(d, 'o'); d.questions[qi].opts.push({ id: id, label: '', hint: '', parent: null, only: null }); }, true);
            to(q.id, id);
          } }, 'Add an answer'),
          emb ? null : h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: qi === 0, onClick: function () { change(function (d) { move(d.questions, qi, -1); }, true); } }, 'Move up'),
          emb ? null : h(Z.Button, { hierarchy: 'secondary', size: 'small', disabled: qi === def.questions.length - 1, onClick: function () { change(function (d) { move(d.questions, qi, 1); }, true); } }, 'Move down'),
          emb ? null : h(Z.Button, { hierarchy: 'secondary', size: 'small', onClick: function () { change(function (d) { d.questions.splice(qi, 1); }, true); to(); } }, 'Remove question')),
        saved);
    }

    // ── the questions ──
    return h('div', { className: 'admin-section admin-play' },
      h('div', { className: 'admin-play__top' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', href: '#play' }, 'Back')),
      h(H, { className: 'label-extra-large' }, 'Edit the quiz'),
      h('p', { className: 'body-medium' }, 'Questions are asked top to bottom. You say what you hear, nothing else: the labels come later, from the groups.'),
      error ? h(Z.Alert, null, error) : null,
      h('ul', { className: 'admin-rows' }, def.questions.map(function (x, i) {
        return h(Z.ListingRow, { key: x.id, href: '#play/cascade/' + x.id, title: x.q || 'New question', meta: (i + 1) + ', ' + plural(x.opts.length, 'answer') + (x.skip ? ', sometimes skipped' : '') });
      })),
      h('div', { className: 'admin-play__tools' },
        h(Z.Button, { hierarchy: 'secondary', size: 'small', onClick: function () {
          var id; change(function (d) { id = uid(d, 'q'); d.questions.push({ id: id, q: '', skip: null, opts: [] }); }, true);
          to(id);
        } }, 'Add a question'),
        h(Z.Button, { hierarchy: 'secondary', size: 'small', onClick: function () {
          if (!confirmReset) { setConfirmReset(true); return; }
          setConfirmReset(false); change(function (d) { var fresh = QZ.defaultQuiz(); d.n = fresh.n; d.questions = fresh.questions; }, true);
        } }, confirmReset ? 'Replace my questions' : 'Start again from the example')),
      confirmReset ? h('p', { className: 'body-small admin-play__moderate', role: 'status' }, 'This replaces your questions with the example. Press again to confirm.') : null,
      h(Z.Button, { size: 'large', href: '#play/quiz' }, 'Try it on a record'),
      saved);
  }

  /* Play → Groups (decision 0246): where the Genre labels come from. The records described in the Quiz, grouped by
     the answers of one question; a group can be split by a second question (or by its kinds), opened as one with a
     neighbour, and given a working name: a candidate label, which is nothing but its definition. Nothing here
     changes the shop or the records' answers; the candidates are one play_answers row (quiz_def / groups).
     #play/groups = the candidates + the groups of the first question · #play/groups/<question> = the same by
     another question · #play/groups/<key> = one group (key: packages/taxonomy/groups.js). */
  function PlayGroups(props) {
    var st = useState(null), data = st[0], setData = st[1];   // { records: { id: record }, def, quiz, store }
    var er = useState(null), error = er[0], setError = er[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var nm = useState(null), draft = nm[0], setDraft = nm[1];   // the working name being typed (null = as saved)
    var sp = useState(''), splitBy = sp[0], setSplitBy = sp[1];   // a question id, or 'kinds'
    var mg = useState(''), mergeWith = mg[0], setMergeWith = mg[1];
    var dock = usePlayDock(), headRef = useRef(null);
    useEffect(function () {
      loadPlay().then(function (res) {
        var bad = res[0].error || res[1].error;
        if (bad) { setError(bad.message); return; }
        var answers = {}, records = {};
        res[1].data.forEach(function (a) { (answers[a.game] = answers[a.game] || {})[a.subject] = a.answer; });
        playRecords(res[0].data).forEach(function (r) { records[r.id] = r; });
        var def = quizDefOf(answers);
        setData({ records: records, def: def, quiz: answers.quiz || {}, store: groupsOf(answers, def) });
      });
    }, []);
    if (error && !data) return h('div', { className: 'admin-section' }, h('h1', { className: 'label-extra-large' }, 'Groups'), h(Z.Alert, null, error));
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');

    var def = data.def, store = data.store, recs = GR.records(def, data.quiz);
    var where = props.path.indexOf('=') > 0 ? GR.parse(def, props.path) : null;
    var by = !where && QZ.question(def, props.path) ? props.path : GR.first(def);
    function save(next, done) {
      setBusy(true); setError(null);
      sb.from('play_answers').upsert({ game: QUIZ_DEF, subject: GROUPS_ROW, answer: next, updated_at: new Date().toISOString() }).then(function (res) {
        setBusy(false);
        if (res.error) { setError('Not saved: ' + playError(res.error.message)); return; }
        setData(Object.assign({}, data, { store: next })); setDraft(null);
        if (done) done();
      });
    }
    function count(n) { return plural(n, 'record'); }
    // a group as a row: its name when it has one, what it is made of, how big, and what is wrong with its size
    function row(x, total) {
      var bits = [x.name ? x.label : 'No name yet'];
      if (x.kinds.length) bits.push(x.kinds.map(function (k) { return k.label + ' ' + k.n; }).join(', '));
      if ((x.inside || []).length) bits.push('inside: ' + x.inside.map(function (c) { return c.name + ' ' + c.n; }).join(', '));
      var v = GR.verdict(GR.measure(x.n, total)); if (v) bits.push(v);
      return h(Z.ListingRow, { key: GR.key(x.where), href: '#play/groups/' + GR.key(x.where), title: x.name || x.label, meta: bits.join(', '), price: count(x.n) });
    }

    // ── one group ──
    if (where) {
      var mine = GR.pick(def, recs, where), m = GR.measure(mine.length, recs.length), cand = GR.find(store, where);
      var qs = Object.keys(where), single = qs.length === 1 ? qs[0] : null;
      var measured = cand ? GR.candidates(def, store, recs).filter(function (c) { return c.id === cand.id; })[0] : null;
      var noted = GR.noted(mine), value = draft === null ? (cand ? cand.name : '') : draft;
      // split by: its kinds, when it is one answer that has some, or any question it is not defined by yet
      var hasKinds = single && where[single].length === 1 && GR.byKinds(def, recs, single, where[single][0], where).rows.length > 0;
      var others = def.questions.filter(function (q) { return !where[q.id] && q.opts.length; });
      var parts = splitBy === 'kinds' && hasKinds ? GR.byKinds(def, recs, single, where[single][0], where)
        : splitBy && QZ.question(def, splitBy) && !where[splitBy] ? GR.groupBy(def, recs, splitBy, where) : null;
      var neighbours = single ? GR.plan(def, store, recs, single).rows.filter(function (r) { return !r.where[single].some(function (id) { return where[single].indexOf(id) >= 0; }); }) : [];
      var shown = mine.map(function (r) { return { r: r, rec: data.records[r.id] }; }).filter(function (x) { return x.rec; });
      var open = shown.filter(function (x) { return x.rec.samples.some(function (s) { return s.id === dock.openId; }); })[0];
      return h('div', { className: 'admin-section admin-play' },
        h('div', { className: 'admin-play__top' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', href: '#play/groups' + (single ? '/' + single : '') }, 'Groups'),
          h('p', { className: 'label-small admin-play__step' }, cand ? 'Candidate label' : 'Group with no name')),
        h('h1', { className: 'label-extra-large', tabIndex: -1, ref: headRef }, cand ? cand.name : GR.title(def, where)),
        h('dl', { className: 'admin-play__def body-small' }, GR.describe(def, where).map(function (d) {
          return h(React.Fragment, { key: d.q }, h('dt', { className: 'admin-play__moderate' }, d.q), h('dd', null, d.answers.join(' or ')));
        })),
        h('p', { className: 'body-medium' }, count(m.n) + ', ' + Math.round(m.share * 100) + '% of the ' + recs.length + ' you described.'),
        m.thin ? h('p', { className: 'body-small admin-play__moderate' }, 'Thin: under ' + GR.THIN + ' records. Open it with a neighbour below, or wait for more records.') : null,
        m.fat ? h('p', { className: 'body-small admin-play__moderate' }, 'Big: over a third of the described records. Split it below.') : null,
        measured ? measured.also.map(function (o) {
          return h('p', { key: o.name, className: 'body-small admin-play__moderate' },
            o.inside ? 'All of it is inside ' + o.name + '.' : o.holds ? 'It holds all of ' + o.name + ' (' + o.n + ').' : 'Shares ' + count(o.n) + ' with ' + o.name + '.');
        }) : null,
        noted.length ? h('p', { className: 'body-small admin-play__moderate' }, 'Working styles you noted here: ' + noted.map(function (s) { return s.style + ' ' + s.n; }).join(', ') + '.') : null,
        error ? h(Z.Alert, null, error) : null,
        h('form', { className: 'admin-play__add', onSubmit: function (e) {
          e.preventDefault();
          if (busy || value.trim() === (cand ? cand.name : '')) return;
          var text = value.trim();
          save(GR.name(store, where, text), function () { toast(text ? 'Named ' + text : 'Name removed'); });
        } },
          h(Z.Input, { id: 'group-name', label: 'Working name', supportText: 'A name makes this group a candidate label. Clear it to take the name away.', value: value, onChange: function (e) { setDraft(e.target.value); } }),
          h(Z.Button, { type: 'submit', hierarchy: 'secondary', disabled: busy || value.trim() === (cand ? cand.name : '') }, 'Save')),
        h(Z.Divider),
        hasKinds || others.length ? h(Z.Input, { variant: 'select', id: 'group-split', label: 'Split by', value: parts ? splitBy : '', onChange: function (e) { setSplitBy(e.target.value); } },
          h('option', { value: '' }, 'Not split'),
          hasKinds ? h('option', { value: 'kinds' }, 'Its kinds') : null,
          others.map(function (q) { return h('option', { key: q.id, value: q.id }, q.q); })) : null,
        parts ? (parts.rows.length ? h('ul', { className: 'admin-rows' }, parts.rows.map(function (x) {
          var own = GR.find(store, x.where);
          return row({ where: x.where, label: x.label, name: own ? own.name : '', n: x.n, kinds: x.kinds }, recs.length);
        })) : null) : null,
        parts && parts.rest ? h('p', { className: 'body-small admin-play__moderate' }, splitBy === 'kinds' ? count(parts.rest) + ' with no kind given.' : count(parts.rest) + ' with no answer to that question.') : null,
        neighbours.length ? h('form', { className: 'admin-play__add', onSubmit: function (e) {
          e.preventDefault();
          var other = neighbours.filter(function (r) { return GR.key(r.where) === (mergeWith || GR.key(neighbours[0].where)); })[0];
          if (!other || busy) return;
          var made = GR.merge(store, single, where[single], other.where[single], '');
          var go = function () { setMergeWith(''); setSplitBy(''); location.hash = '#play/groups/' + GR.key(made.where); };
          if (made.store.list.length === store.list.length && !GR.find(made.store, made.where)) go(); else save(made.store, go);
        } },
          h(Z.Input, { variant: 'select', id: 'group-merge', label: 'Open as one group with', supportText: 'Two answers, one label. The records keep their answers: name the joined group to keep it.',
            value: mergeWith || GR.key(neighbours[0].where), onChange: function (e) { setMergeWith(e.target.value); } },
            neighbours.map(function (r) { return h('option', { key: GR.key(r.where), value: GR.key(r.where) }, (r.name || r.label) + ' (' + r.n + ')'); })),
          h(Z.Button, { type: 'submit', hierarchy: 'secondary', disabled: busy }, 'Join')) : null,
        h(Z.Divider),
        h('h2', { className: 'label-medium' }, 'Records'),
        shown.length ? h('ul', { className: 'admin-play__records' }, shown.map(function (x) {
          var rec = x.rec, said = def.questions.filter(function (q) { return x.r.a[q.id] !== undefined && !where[q.id]; });
          return h('li', { key: rec.id },
            h('p', { className: 'body-medium' }, rec.name),
            h('p', { className: 'body-small admin-play__moderate' }, rec.meta),
            said.length || x.r.styles.length ? h(Z.TagGroup, { 'aria-label': 'What you said about it' },
              said.map(function (q) { return h(Z.Tag, { key: q.id }, QZ.label(def, q.id, x.r.a[q.id])); }),
              x.r.styles.map(function (s) { return h(Z.Tag, { key: 'style-' + s }, s); })) : null,
            rec.samples.length ? h('div', { className: 'admin-play__clips' }, rec.samples.map(function (s, i) {
              return h(Z.PlayerButton, { key: s.id, playing: dock.playing === s.id, onClick: function () { dock.toggle(s); } }, s.title || 'Side ' + (s.track_position || i + 1));
            })) : h('p', { className: 'body-small admin-play__moderate' }, 'No clip on this record.'));
        })) : h('p', { className: 'body-small admin-play__moderate' }, 'No record in this group.'),
        dock.node(open ? open.rec : null));
    }

    // ── the candidates and the groups of one question ──
    var cands = GR.candidates(def, store, recs), plan = by ? GR.plan(def, store, recs, by) : { rows: [], rest: 0, total: 0 };
    var named = GR.covered(def, store, recs);
    return h('div', { className: 'admin-section admin-play' },
      h('div', { className: 'admin-play__top' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', href: '#play' }, 'Back')),
      h('h1', { className: 'label-extra-large' }, 'Groups'),
      h('p', { className: 'body-medium' }, 'The records you described in the Quiz, grouped by what you heard. Name a group and it becomes a candidate label: the group is its definition.'),
      recs.length ? h('p', { className: 'body-small admin-play__moderate' }, recs.length + ' of ' + Object.keys(data.records).length + ' records described. ' + named + ' in a named group, ' + (recs.length - named) + ' not yet.')
        : h('p', { className: 'body-small admin-play__moderate' }, 'No record described yet: the groups start with the Quiz.'),
      !recs.length ? h(Z.Button, { size: 'large', href: '#play/quiz' }, 'Play the Quiz') : null,
      cands.length ? h('h2', { className: 'label-medium' }, 'Candidate labels') : null,
      cands.length ? h('ul', { className: 'admin-rows' }, cands.map(function (c) {
        var bits = [c.text], v = GR.verdict(c);
        if (v) bits.push(v);
        c.also.forEach(function (o) { bits.push(o.inside ? 'inside ' + o.name : o.holds ? 'holds ' + o.name : 'shares ' + o.n + ' with ' + o.name); });
        return h(Z.ListingRow, { key: c.id, href: '#play/groups/' + c.key, title: c.name, meta: bits.join(', '), price: count(c.n) });
      })) : null,
      recs.length ? h('h2', { className: 'label-medium' }, 'All the described records') : null,
      recs.length ? h(Z.Input, { variant: 'select', id: 'groups-by', label: 'Group by', value: by || '', onChange: function (e) { location.hash = '#play/groups/' + e.target.value; } },
        def.questions.map(function (q) { return h('option', { key: q.id, value: q.id }, q.q); })) : null,
      plan.rows.length ? h('ul', { className: 'admin-rows' }, plan.rows.map(function (x) { return row(x, recs.length); })) : null,
      plan.rest ? h('p', { className: 'body-small admin-play__moderate' }, count(plan.rest) + ' with no answer to this question.') : null);
  }

  // ── Dashboard ─────────────────────────────────────────────────────────────
  /* Figma BACKEND → Dashboard (decision 0169): the admin landing page. Read-only figures computed here from what the
     admin can already read (orders, listings, listing_status_log, admin_offers): no migration. "Now" = current state; "Sales" =
     the period in the tabs (calendar month / year in the browser's time, or all time). Euro only. Route: # or #dashboard */
  var PERIODS = [['month', 'This month'], ['year', 'This year'], ['all', 'All time']];
  function periodStart(p) {
    var d = new Date();
    if (p === 'month') return new Date(d.getFullYear(), d.getMonth(), 1);
    if (p === 'year') return new Date(d.getFullYear(), 0, 1);
    return null;
  }
  function statCount(n) { return n.toLocaleString('en-GB'); }
  function statMoney(c) { return (c / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  function median(list) {
    if (!list.length) return null;
    var a = list.slice().sort(function (x, y) { return x - y; }), m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function dashboardFigures(data, period) {
    var start = periodStart(period);
    function inPeriod(t) { return !!t && (!start || new Date(t) >= start); }
    var L = data.listings.map(function (r) { return Object.assign({}, r, { eff: effectiveStatus(r) }); });
    var live = L.filter(function (r) { return r.eff === 'available' || r.eff === 'reserved'; });
    var liveSale = live.filter(function (r) { return r.section === 'sale'; });
    var fixed = liveSale.filter(function (r) { return r.price_mode !== 'offers' && r.price_cents !== null && r.price_cents !== undefined; });
    var drafts = L.filter(function (r) { return r.status === 'draft'; });
    var paidOrders = data.orders.filter(function (o) { return o.status === 'paid' || o.status === 'shipped'; });
    var inOrder = {};   // listing id → sold through the shop
    paidOrders.forEach(function (o) { (o.items || []).forEach(function (i) { inOrder[i.listing_id] = true; }); });
    /* sold online = in a paid/shipped order; off the site = the last change to Sold was made by hand in the admin
       (listing_status_log.changed_by set; checkout writes it with no user). A copy still Sold whose order was deleted
       or refunded is neither: it leaves every sales figure, so deleting an order takes its money out (Gio 2026-11-24). */
    var byHand = {};
    data.soldLog.forEach(function (x) { byHand[x.listing_id] = !!x.changed_by; });   // oldest first: the last one wins
    var soldAll = L.filter(function (r) { return r.section === 'sale' && r.status === 'sold' && inPeriod(r.sold_at); });
    var sold = soldAll.filter(function (r) { return inOrder[r.id] || byHand[r.id]; });
    var offSite = sold.filter(function (r) { return !inOrder[r.id]; });
    var traded = L.filter(function (r) { return r.status === 'traded' && inPeriod(r.sold_at); }).length;
    var periodOrders = paidOrders.filter(function (o) { return inPeriod(o.created_at); });
    var records = 0, shipping = 0, offSiteCents = 0, offSiteNoPrice = 0;
    periodOrders.forEach(function (o) { shipping += o.shipping_cents || 0; (o.items || []).forEach(function (i) { records += i.price_cents || 0; }); });
    offSite.forEach(function (r) { if (r.price_cents === null || r.price_cents === undefined) offSiteNoPrice++; else offSiteCents += r.price_cents; });
    var taken = records + offSiteCents, priced = sold.length - offSiteNoPrice;
    var days = sold.filter(function (r) { return r.published_at; }).map(function (r) { return (new Date(r.sold_at) - new Date(r.published_at)) / 864e5; });
    var med = median(days);
    var listed = L.filter(function (r) { return inPeriod(r.published_at); }).length;
    var offers = data.offers;
    return {
      live: live.length, liveSale: liveSale.length, liveTrade: live.length - liveSale.length,
      value: fixed.reduce(function (n, r) { return n + r.price_cents; }, 0), fixed: fixed.length, bestOffer: liveSale.length - fixed.length,
      toShip: data.orders.filter(function (o) { return o.status === 'paid'; }).length,
      pending: offers.filter(function (o) { return o.state === 'pending'; }).length,
      accepted: offers.filter(function (o) { return o.state === 'accepted'; }).length,
      drafts: drafts.length, incomplete: drafts.filter(incomplete).length,
      sold: sold.length, orphan: soldAll.length - sold.length, online: sold.length - offSite.length, offSite: offSite.length, traded: traded,
      taken: taken, shipping: shipping, offSiteNoPrice: offSiteNoPrice, average: priced > 0 ? Math.round(taken / priced) : null,
      days: med === null ? null : Math.round(med), listed: listed
    };
  }
  function Dashboard(props) {
    var st = useState(null), data = st[0], setData = st[1];
    var er = useState(null), error = er[0], setError = er[1];
    var pd = useState(props.period || 'month'), period = pd[0], setPeriod = pd[1];
    function pickPeriod(v) { setPeriod(v); tabToUrl('#dashboard', v, 'month'); }
    useEffect(function () {
      Promise.all([
        sb.from('listings').select('id,status,reserved_until,section,price_mode,price_cents,published_at,sold_at,condition_media,release:releases(format,lines:release_lines(position,artist))').neq('section', 'personal'),
        sb.from('orders').select('id,status,created_at,shipping_cents,items:order_items(listing_id,price_cents)'),
        sb.from('admin_offers').select('id,state'),
        sb.from('listing_status_log').select('listing_id,changed_by,changed_at').eq('to_status', 'sold').order('changed_at', { ascending: true })
      ]).then(function (r) {
        var bad = r.filter(function (x) { return x.error; })[0];
        if (bad) { setError(bad.error.message); return; }
        setData({ listings: r[0].data, orders: r[1].data, offers: r[2].data, soldLog: r[3].data });
      }, function (e) { setError(e.message); });
    }, []);
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the dashboard: ' + error);
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');
    var f = dashboardFigures(data, period);
    var periodText = { month: 'this month', year: 'this year', all: 'so far' }[period];
    var valueNote = plural(f.fixed, 'record') + ' at a fixed price.' + (f.bestOffer ? ' ' + plural(f.bestOffer, 'record') + ' on best offer ' + (f.bestOffer === 1 ? 'has' : 'have') + ' no price and ' + (f.bestOffer === 1 ? 'is' : 'are') + ' not counted.' : '');
    var soldNote = [statCount(f.online) + ' online', statCount(f.offSite) + ' off the site'].concat(f.traded ? [statCount(f.traded) + ' traded'] : []).join(', ') +
      (f.orphan ? '. ' + plural(f.orphan, 'record') + ' still sold without an order (deleted or refunded): not counted.' : '');
    var takenNote = 'Records only, before Stripe fees. Shipping ' + statMoney(f.shipping) + ' on top. Off-site sales at list price.' +
      (f.offSiteNoPrice ? ' ' + plural(f.offSiteNoPrice, 'off-site sale') + ' without a price not counted.' : '');
    function section(id, title, extra, stats) {
      return h('section', { className: 'admin-dashboard__section', 'aria-labelledby': id },
        h('div', { className: 'admin-dashboard__head' }, h('h2', { id: id, className: 'label-medium' }, title), extra),
        h('div', { className: 'admin-dashboard__stats' }, stats));
    }
    return h('div', { className: 'admin-dashboard' },
      h('h1', { className: 'label-extra-large' }, 'Dashboard'),
      section('dashboard-now', 'Now', null, [
        h(Z.Stat, { key: 'live', label: 'Online now', value: statCount(f.live), note: statCount(f.liveSale) + ' for sale, ' + statCount(f.liveTrade) + ' for trade' }),
        h(Z.Stat, { key: 'value', label: 'Inventory value', value: statMoney(f.value), note: valueNote }),
        h(Z.Stat, { key: 'ship', label: 'To ship', value: statCount(f.toShip), note: 'Paid, not shipped yet', href: '#orders', linkLabel: 'View orders' }),
        h(Z.Stat, { key: 'offers', label: 'Offers waiting', value: statCount(f.pending), note: statCount(f.accepted) + ' accepted, waiting for payment', href: '#offers', linkLabel: 'View offers' }),
        h(Z.Stat, { key: 'drafts', label: 'Drafts', value: statCount(f.drafts), note: statCount(f.drafts - f.incomplete) + ' ready to publish, ' + statCount(f.incomplete) + ' incomplete', href: '#listings/draft', linkLabel: 'View drafts' })
      ]),
      section('dashboard-sales', 'Sales',
        h(Z.Tabs, { value: period, onValueChange: pickPeriod, 'aria-label': 'Period' },
          PERIODS.map(function (p) { return h(Z.Tab, { key: p[0], value: p[0], 'aria-controls': 'dashboard-sales-stats' }, p[1]); })),
        [
          h(Z.Stat, { key: 'sold', label: 'Sold', value: statCount(f.sold), note: soldNote, href: '#listings/sold', linkLabel: 'View sold' }),
          h(Z.Stat, { key: 'taken', label: 'Money taken', value: statMoney(f.taken), note: takenNote }),
          h(Z.Stat, { key: 'avg', label: 'Average price', value: f.average === null ? '—' : statMoney(f.average), note: 'Per record sold' }),
          h(Z.Stat, { key: 'days', label: 'Days to sell', value: f.days === null ? '—' : statCount(f.days),
            note: 'Median, from online to sold. ' + plural(f.listed, 'record') + ' put online ' + periodText + '.' })
        ]));
  }

  /* ── Playlists (decision 0285, migration 0058) ──
     #playlists: Gio's playlists, in his order (drag), New playlist. #playlists/<id>: one playlist: rename, Play all,
     Duplicate, Delete; its tracks in order (drag or ↑ ↓ on the handle), each with play and Remove; under them Add tracks,
     a search over every clip of every record (shop, Bargain crate, Personal collection; not archived).
     A track = a sample (public.samples); the same clip can be added more than once. Every change is saved at once.
     The player is the shop's Player, as on Play: previous / next through the playlist, and it goes on by itself. */
  var MIX_OVERLAP = 20;   // seconds of transition per track for the ghost markers (Gio 2026-12-26, decision 0289)
  var PLAYLIST_COLUMNS = 'id,name,sample_ids,marker_seconds,placeholders,play_seconds,sort_order,created_at,updated_at';
  function loadPlaylists() {
    return sb.from('playlists').select(PLAYLIST_COLUMNS).order('sort_order', { ascending: true }).order('created_at', { ascending: false });
  }
  // sample id → { sample, record }: every clip the admin can put in a playlist
  // genres: the genres table (id, name, parent_id); a search for a family genre also finds the genres inside it (0282)
  function trackIndex(rows, genres) {
    var by = {};
    playRecords(rows).forEach(function (rec) {
      var family = CR.withParents(rec.genres, genres || []);
      rec.samples.forEach(function (s, i) {
        by[s.id] = { sample: s, record: rec, title: s.title || 'Side ' + (s.track_position || i + 1),
          search: fold([rec.name, rec.meta, s.title, s.track_position].concat(family, rec.tags).join(' ')) };   // genres and tags too (Gio 2026-12-26)
      });
    });
    return by;
  }
  // 1:02:34 or 3:05
  function clockText(sec) {
    sec = Math.round(sec); var hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60), ss = sec % 60;
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return hh ? hh + ':' + two(mm) + ':' + two(ss) : mm + ':' + two(ss);
  }
  // placeholders (decision 0287): ids in sample_ids that name a placeholder, not a clip
  function trackCount(ids, index, placeholders) {
    ids = ids || []; placeholders = placeholders || {};
    var slots = ids.filter(function (id) { return placeholders[id]; }).length;
    var missing = index ? ids.filter(function (id) { return !index[id] && !placeholders[id]; }).length : 0;
    return plural(ids.length - slots - missing, 'track') + (slots ? ', ' + plural(slots, 'placeholder') : '') + (missing ? ' (' + missing + ' no longer found)' : '');
  }
  function newPlaylist(name, ids, markers, placeholders, plays) {
    // first in the list: one less than the smallest sort_order
    return sb.from('playlists').select('sort_order').order('sort_order', { ascending: true }).limit(1).then(function (res) {
      if (res.error) throw res.error;
      var first = res.data && res.data[0] ? res.data[0].sort_order - 1 : 0;
      return sb.from('playlists').insert({ name: name, sample_ids: ids || [], marker_seconds: markers || [], placeholders: placeholders || {}, play_seconds: plays || {}, sort_order: first }).select(PLAYLIST_COLUMNS).single();
    }).then(function (res) { if (res.error) throw res.error; return res.data; });
  }

  function Playlists() {
    var mobile = useIsMobile();
    var st = useState(null), data = st[0], setData = st[1];   // { rows, index }
    var er = useState(null), error = er[0], setError = er[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    function load() {
      return Promise.all([loadPlaylists(), loadPlayListings()]).then(function (res) {
        var bad = res[0].error || res[1].error;
        if (bad) { setError(bad.message); return; }
        setData({ rows: res[0].data, index: trackIndex(res[1].data) });
      });
    }
    useEffect(function () { load(); }, []);
    var rows = data ? data.rows : [];
    function move(from, to) {
      var next = rows.slice(); var it = next.splice(from, 1)[0]; next.splice(to, 0, it);
      setData(Object.assign({}, data, { rows: next }));   // at once on screen
      Promise.all(next.map(function (r, i) { return r.sort_order === i ? null : sb.from('playlists').update({ sort_order: i }).eq('id', r.id); }))
        .then(function (res) {
          var bad = res.filter(function (x) { return x && x.error; })[0];
          if (bad) { setMessage({ error: true, text: 'Order not saved: ' + bad.error.message }); load(); }
          else { next.forEach(function (r, i) { r.sort_order = i; }); setMessage({ error: false, text: 'Order saved.' }); }
        });
    }
    function create() {
      if (busy) return;
      setBusy(true);
      var taken = rows.map(function (r) { return r.name; }), n = 1, name = 'New playlist';
      while (taken.indexOf(name) >= 0) name = 'New playlist ' + (++n);
      newPlaylist(name).then(function (row) { location.hash = '#playlists/' + row.id; },
        function (err) { setBusy(false); setMessage({ error: true, text: 'Not created: ' + err.message }); });
    }
    var d = Z.useDragOrder({ count: rows.length, onMove: move,
      keyOf: function (i) { return rows[i].id; }, nameOf: function (i) { return rows[i].name; } });
    if (error) return h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the playlists: ' + error);
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');

    function handle(r, i) { return h(Z.DragHandle, { index: d.slot(i).pos, count: rows.length, onMove: d.keyboardMove, name: r.name }); }
    var empty = 'No playlists yet.';
    var list = mobile
      ? h('ul', Object.assign({ className: 'admin-rows admin-sortable' }, d.listProps), rows.length ? rows.map(function (r, i) {
          return h(Z.ListingRow, Object.assign({ key: r.id, href: '#playlists/' + r.id, title: r.name, handle: handle(r, i),
            meta: trackCount(r.sample_ids, data.index, r.placeholders) + ', ' + whenText(r.updated_at) }, d.rowProps(i)));
        }) : h('li', { className: 'body-small admin-rows__empty' }, empty))
      : h('div', { className: 'admin-table-wrap' }, h('table', { className: 'admin-table admin-playlists body-small' },
          h('thead', null, h('tr', null,
            h('th', { className: 'handle' }, h('span', { className: 'hm-visually-hidden' }, 'Order')),
            h('th', { className: 'name' }, 'Name'), h('th', null, 'Tracks'), h('th', null, 'Changed'))),
          h('tbody', Object.assign({ className: 'admin-sortable' }, d.listProps), rows.length ? rows.map(function (r, i) {
            return h('tr', d.rowProps(i),
              h('td', { className: 'handle' }, handle(r, i)),
              h('td', { className: 'name' }, h('a', { href: '#playlists/' + r.id, draggable: false }, r.name)),
              h('td', null, trackCount(r.sample_ids, data.index, r.placeholders)),
              h('td', null, whenText(r.updated_at)));
          }) : h('tr', null, h('td', { colSpan: 4 }, empty)))));
    return h('div', { className: 'admin-section admin-listings' },
      h('h1', { className: 'label-extra-large' }, 'Playlists'),
      h('div', { className: 'admin-toolbar admin-toolbar--support' },
        h('p', { className: 'body-small' }, 'Clips of your records, in the order you choose. Only you see them. Drag to reorder.'),
        h(Z.Button, { hierarchy: 'secondary', disabled: busy, onClick: create }, 'New playlist')),
      list,
      h('span', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite' }, d.live),
      h('p', { className: 'admin-status body-small' + (message && message.error ? ' admin-status--error' : ''), role: 'status' }, message ? message.text : ''));
  }

  function PlaylistDetail(props) {
    var mobile = useIsMobile();
    var st = useState(null), data = st[0], setData = st[1];   // { row, index }
    var tr = useState([]), tracks = tr[0], setTracks = tr[1];   // [{ key, id }]: key stays with the track while it moves
    var er = useState(null), error = er[0], setError = er[1];
    var ms = useState(null), message = ms[0], setMessage = ms[1];
    var nm = useState(''), name = nm[0], setName = nm[1];
    var qs = useState(''), query = qs[0], setQuery = qs[1];
    var cf = useState(false), confirmDelete = cf[0], setConfirmDelete = cf[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var tracksRef = useRef(tracks); tracksRef.current = tracks;
    var du = useState({}), durations = du[0], setDurations = du[1];
    var mk = useState([]), markers = mk[0], setMarkers = mk[1];   // seconds in the running time (decision 0286)
    var mi = useState(''), markerInput = mi[0], setMarkerInput = mi[1];
    var ps = useState({}), slots = ps[0], setSlots = ps[1];   // placeholders (decision 0287): id → { title, seconds }
    var slotsRef = useRef(slots); slotsRef.current = slots;
    var pl = useState({}), plays = pl[0], setPlays = pl[1];   // overrides (decision 0290): sample id → seconds it plays here
    var playsRef = useRef(plays); playsRef.current = plays;   // sample id → seconds, read from the files (Gio 2026-12-26)
    // one player for the page (decision 0288): PlaylistsView owns it, a pane says what it plays
    var dock = props.dock, shared = props.shared, pane = props.pane;
    function play(entry, preview) { shared.current.active = { pane: pane, preview: preview ? entry : null }; dock.toggle(entry); }
    useEffect(function () {
      Promise.all([sb.from('playlists').select(PLAYLIST_COLUMNS).eq('id', props.id).maybeSingle(), loadPlayListings(),
        sb.from('genres').select('id,name,parent_id')]).then(function (res) {
        var bad = res[0].error || res[1].error || res[2].error;
        if (bad) { setError(bad.message); return; }
        if (!res[0].data) { setError('This playlist does not exist (deleted?).'); return; }
        setData({ row: res[0].data, index: trackIndex(res[1].data, res[2].data) });
        setName(res[0].data.name);
        setMarkers(res[0].data.marker_seconds || []);
        setSlots(res[0].data.placeholders || {});
        setPlays(res[0].data.play_seconds || {});
        setTracks((res[0].data.sample_ids || []).map(function (id) { return { key: nextId(), id: id }; }));
      });
    }, []);

    function saved(text) { setMessage({ error: false, text: text }); }
    function failed(text, err) { setMessage({ error: true, text: text + ': ' + err.message }); }
    // nextSlots: the placeholders after the change (default: as they are); the ones no longer in the list are dropped
    function saveTracks(next, text, nextSlots) {
      var before = tracksRef.current, beforeSlots = slotsRef.current, keep = {}, keepPlays = {};
      next.forEach(function (t) { var p = (nextSlots || slotsRef.current)[t.id]; if (p) keep[t.id] = p; if (playsRef.current[t.id]) keepPlays[t.id] = playsRef.current[t.id]; });
      setPlays(keepPlays); playsRef.current = keepPlays;
      setTracks(next); tracksRef.current = next; setSlots(keep); slotsRef.current = keep;   // at once on screen
      sb.from('playlists').update({ sample_ids: next.map(function (t) { return t.id; }), placeholders: keep, play_seconds: keepPlays, updated_at: new Date().toISOString() }).eq('id', props.id)
        .then(function (res) {
          if (res.error) { setTracks(before); tracksRef.current = before; setSlots(beforeSlots); slotsRef.current = beforeSlots; failed('Not saved', res.error); }
          else saved(text);
        });
    }
    function newId() { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); }); }
    function addPlaceholder() {
      var id = newId(), next = Object.assign({}, slotsRef.current); next[id] = { title: '', seconds: null };
      saveTracks(tracksRef.current.concat([{ key: nextId(), id: id }]), 'Placeholder added at the end. Name it, give it a length, drag it where it goes.', next);
    }
    // a placeholder's name or length, saved when the field is left (length typed in minutes, as the markers)
    // how long a clip plays in this playlist (decision 0290); null = its whole length
    function setPlay(id, sec) {
      var before = playsRef.current, next = Object.assign({}, before);
      if (sec) next[id] = sec; else delete next[id];
      if ((before[id] || null) === (sec || null)) return;
      setPlays(next); playsRef.current = next;
      sb.from('playlists').update({ play_seconds: next, updated_at: new Date().toISOString() }).eq('id', props.id).then(function (res) {
        if (res.error) { setPlays(before); playsRef.current = before; failed('Not saved', res.error); }
        else saved(sec ? labelOf(id) + ' plays ' + clockText(sec) + '.' : labelOf(id) + ' plays whole.');
      });
    }
    function minutesOf(v) {   // "4", "4.5" or "4:30" → seconds; '' → null; anything else → NaN
      v = String(v || '').trim().replace(',', '.');
      if (!v) return null;
      var m = v.match(/^(\d+)(?::([0-5]\d))?$/);
      if (m) return Number(m[1]) * 60 + (m[2] ? Number(m[2]) : 0);
      return /^\d+(\.\d+)?$/.test(v) ? Math.round(Number(v) * 60) : NaN;
    }
    function editPlaceholder(id, patch) {
      var cur = slotsRef.current[id]; if (!cur) return;
      var p = Object.assign({}, cur, patch);
      if (p.title === cur.title && p.seconds === cur.seconds) return;
      var next = Object.assign({}, slotsRef.current); next[id] = p;
      saveTracks(tracksRef.current, 'Placeholder saved.', next);
    }
    function move(from, to) {
      var next = tracksRef.current.slice(); var it = next.splice(from, 1)[0]; next.splice(to, 0, it);
      saveTracks(next, 'Order saved.');
    }
    function remove(t) {
      if (dock.openId === t.key) dock.close();
      saveTracks(tracksRef.current.filter(function (x) { return x.key !== t.key; }), 'Removed ' + labelOf(t.id) + '.');
    }
    function removeAll(id) {   // unticked in Add tracks: every copy of that clip leaves the playlist
      var gone = tracksRef.current.filter(function (x) { return x.id === id; });
      if (gone.some(function (x) { return dock.openId === x.key; })) dock.close();
      saveTracks(tracksRef.current.filter(function (x) { return x.id !== id; }), 'Removed ' + labelOf(id) + '.');
    }
    function add(id) { saveTracks(tracksRef.current.concat([{ key: nextId(), id: id }]), 'Added ' + labelOf(id) + '.'); }
    // markers (decision 0286): typed in minutes ("30", "45.5" or "30:30"), saved as seconds, sorted
    function saveMarkers(next, text) {
      var before = markers;
      setMarkers(next);
      sb.from('playlists').update({ marker_seconds: next, updated_at: new Date().toISOString() }).eq('id', props.id).then(function (res) {
        if (res.error) { setMarkers(before); failed('Markers not saved', res.error); } else saved(text);
      });
    }
    function addMarker() {
      var v = markerInput.trim().replace(',', '.'), m = v.match(/^(\d+)(?::([0-5]\d))?$/), sec;
      if (m) sec = Number(m[1]) * 60 + (m[2] ? Number(m[2]) : 0);
      else if (/^\d+(\.\d+)?$/.test(v)) sec = Math.round(Number(v) * 60);
      if (!(sec > 0)) { setMessage({ error: true, text: 'Type the marker in minutes, e.g. 30 or 30:30.' }); return; }
      setMarkerInput('');
      if (markers.indexOf(sec) >= 0) return;
      saveMarkers(markers.concat([sec]).sort(function (a, b) { return a - b; }), 'Marker at ' + clockText(sec) + ' added.');
    }
    function removeMarker(sec) { saveMarkers(markers.filter(function (x) { return x !== sec; }), 'Marker at ' + clockText(sec) + ' removed.'); }
    function rename() {
      var v = name.trim();
      if (!v) { setName(data.row.name); setMessage({ error: true, text: 'A playlist needs a name.' }); return; }
      if (v === data.row.name) return;
      sb.from('playlists').update({ name: v, updated_at: new Date().toISOString() }).eq('id', props.id).then(function (res) {
        if (res.error) { failed('Name not saved', res.error); return; }
        setData(Object.assign({}, data, { row: Object.assign({}, data.row, { name: v }) })); setName(v);
        saved('Renamed.');
      });
    }
    function duplicate() {
      if (busy) return;
      setBusy(true);
      newPlaylist(data.row.name + ' copy', tracksRef.current.map(function (t) { return t.id; }), markers, slots, plays).then(function (row) {
        toast('Duplicated as ' + row.name + '.');
        location.hash = '#playlists/' + row.id;
      }, function (err) { setBusy(false); failed('Not duplicated', err); });
    }
    function destroy() {
      setBusy(true);
      sb.from('playlists').delete().eq('id', props.id).then(function (res) {
        setBusy(false);
        if (res.error) { setConfirmDelete(false); failed('Not deleted', res.error); return; }
        dock.close();
        toast('Playlist ' + data.row.name + ' deleted.');
        location.hash = '#playlists';
      });
    }

    /* the length of each track: samples.duration_s when set, otherwise read from the file's metadata, three at a time;
       one that cannot be read stays unknown (the total then says "at least") */
    useEffect(function () {
      if (!data) return;
      var todo = tracks.map(function (t) { return t.id; }).filter(function (id, i, a) {
        var x = data.index[id]; return a.indexOf(id) === i && x && !(id in durations) && !(x.sample.duration_s > 0) && mediaUrl(x.sample.audio_key);
      });
      if (!todo.length) return;
      var alive = true, found = {}, next = 0;
      function one() {
        if (!alive || next >= todo.length) return Promise.resolve();
        var id = todo[next++];
        return new Promise(function (done) {
          var a = new Audio(); a.preload = 'metadata';
          a.onloadedmetadata = function () { found[id] = isFinite(a.duration) ? a.duration : null; done(); };
          a.onerror = function () { found[id] = null; done(); };
          a.src = mediaUrl(data.index[id].sample.audio_key);
        }).then(one);
      }
      Promise.all([one(), one(), one()]).then(function () { if (alive) setDurations(function (cur) { return Object.assign({}, cur, found); }); });
      return function () { alive = false; };
    }, [data, tracks.map(function (t) { return t.id; }).join(',')]);
    function lengthOf(id) {
      var x = data && data.index[id];
      if (x && x.sample.duration_s > 0) return x.sample.duration_s;
      return durations[id] > 0 ? durations[id] : null;
    }

    var d = Z.useDragOrder({ count: tracks.length, onMove: move,
      keyOf: function (i) { return tracks[i].key; }, nameOf: function (i) { return labelOf(tracks[i].id); } });
    if (error) return h('div', { className: 'admin-section' },
      h(Z.ListingNav, { back: { href: '#playlists', label: 'Playlists' } }),
      h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Could not load the playlist: ' + error));
    if (!data) return h('p', { className: 'body-medium' }, 'Loading…');

    var index = data.index;
    function labelOf(id) { var t = index[id]; return t ? t.record.name + ', ' + t.title : slots[id] ? 'placeholder ' + (slots[id].title || '(no name)') : 'a track'; }
    // the player's queue: one entry per playable track, its id = the track's key (a clip can be in twice)
    var queue = tracks.filter(function (t) { return index[t.id] && mediaUrl(index[t.id].sample.audio_key); }).map(function (t) {
      var x = index[t.id];
      return Object.assign({}, x.sample, { id: t.key, title: x.title, record: x.record });
    });
    shared.current.queues[pane] = queue;
    function entryOf(t) { return queue.filter(function (q) { return q.id === t.key; })[0]; }
    function playAll() { if (queue.length) play(queue[0]); }
    // total length of the playable tracks; while some are still being read, or cannot be read, "at least"
    // the rows that take time: playable clips and placeholders (a placeholder with no length counts 0)
    var timed = tracks.filter(function (t) { return slots[t.id] || entryOf(t); });
    function rowLength(t) { return slots[t.id] ? slots[t.id].seconds || 0 : plays[t.id] || lengthOf(t.id); }
    function totalText() {
      if (!timed.length) return null;
      var sum = 0, unknown = 0;
      timed.forEach(function (t) { var l = rowLength(t); if (l) sum += l; else if (!slots[t.id]) unknown++; });
      if (!sum) return unknown ? 'Total length: reading…' : null;
      return 'Total ' + (unknown ? 'at least ' : '') + clockText(sum) + (mixedTotal != null && !unknown && mixedTotal !== sum ? ' (mixed ' + clockText(mixedTotal) + ')' : '');
    }

    /* the running time (decision 0286): where each playable track starts, and which markers fall inside it. A track whose
       length is not known yet stops the count: the times after it stay empty until it is read. */
    var startAt = {}, markersIn = {}, clock = 0, counting = true;
    timed.forEach(function (t) {
      var len = rowLength(t);
      if (!counting) return;
      startAt[t.key] = clock;
      if (!len) { if (!slots[t.id]) counting = false; return; }
      markersIn[t.key] = markers.filter(function (m) { return m >= clock && m < clock + len; }).map(function (m) { return { at: m, into: m - clock, of: len }; });
      clock += len;
    });
    var notReached = counting ? markers.filter(function (m) { return m >= clock; }) : [];
    /* ghost markers (decision 0289): the same markers on the mixed running time, where every track gives up its last
       MIX_OVERLAP seconds to the next one (the transition); the last track plays whole. Shown in the row they land on. */
    var ghostsIn = {}, mixClock = 0, withLength = timed.filter(function (t) { return rowLength(t) > 0; });
    if (counting) withLength.forEach(function (t, i) {
      var len = rowLength(t), last = i === withLength.length - 1, span = last ? len : Math.max(len - MIX_OVERLAP, 0);
      ghostsIn[t.key] = markers.filter(function (m) { return m >= mixClock && (last ? m <= mixClock + span : m < mixClock + span); })
        .map(function (m) { return { at: m, into: m - mixClock, of: len }; });
      mixClock += span;
    });
    var mixedTotal = counting && withLength.length ? mixClock : null;

    function handle(t, i) { return h(Z.DragHandle, { index: d.slot(i).pos, count: tracks.length, onMove: d.keyboardMove, name: labelOf(t.id) }); }
    function share(m) { return (m.of ? Math.min(m.into / m.of, 1) * 100 : 0) + '%'; }
    function cuts(list, ghost) {
      return (list || []).map(function (m) {
        return h('span', { key: (ghost ? 'g' : '') + m.at, 'aria-hidden': true, className: 'admin-playlist__cut' + (ghost ? ' admin-playlist__cut--ghost' : ''), style: { top: share(m) } });
      });
    }
    function trackRow(t, i) {
      var x = index[t.id], q = entryOf(t), slot = slots[t.id];
      return h('tr', Object.assign({}, d.rowProps(i), slot ? { className: 'admin-playlist__slot' } : null),
        h('td', { className: 'handle' }, handle(t, i),
          // where each marker falls inside the track (decision 0291): a line across the row at that share of its height
          cuts(markersIn[t.key], false), cuts(ghostsIn[t.key], true)),
        h('td', { className: 'admin-playlist__time num' },
          (q || slot) && t.key in startAt ? h('span', { className: 'admin-playlist__start body-extra-small' }, clockText(startAt[t.key])) : null,
          (markersIn[t.key] || []).map(function (m) {
            return h('span', { key: m.at, className: 'admin-playlist__marker', style: { top: share(m) } },
              h(Z.Tag, { kind: 'tag', size: 'small' }, clockText(m.at)),
              m.into ? h('span', { className: 'body-extra-small' }, clockText(m.into) + ' in') : null);
          }),
          // ghost (0289): the genre-coloured Tag, "mix" in its text
          (ghostsIn[t.key] || []).map(function (m) {
            return h('span', { key: 'g' + m.at, className: 'admin-playlist__marker admin-playlist__marker--ghost', style: { top: share(m) }, title: 'Marker ' + clockText(m.at) + ' with ' + MIX_OVERLAP + ' s of mix per track' },
              h(Z.Tag, { kind: 'genre', size: 'small' }, clockText(m.at) + ' mix'),
              m.into ? h('span', { className: 'body-extra-small' }, clockText(m.into) + ' in') : null);
          })),
        mobile ? null : h('td', { className: 'thumb' }, h(Z.Thumbnail, x && x.record.photos[0] ? { src: IMG.smallest(x.record.photos[0], 160) } : {})),
        slot ? h('td', { className: 'admin-playlist__play' }, h('span', { className: 'body-small' }, 'Placeholder')) : null,
        slot ? h('td', { className: 'admin-playlist__record' }, h('div', { className: 'admin-playlist__slot-fields' },
          h(Z.Input, { key: 'n' + t.id, id: 'slot-name-' + t.key, label: 'Name', size: 'compact', defaultValue: slot.title, placeholder: 'e.g. a steppers tune',
            onBlur: function (e) { editPlaceholder(t.id, { title: e.target.value.trim() }); },
            onKeyDown: function (e) { if (e.key === 'Enter') e.target.blur(); } }),
          h(Z.Input, { key: 'l' + t.id, id: 'slot-length-' + t.key, label: 'Length', size: 'compact', suffix: 'min', inputMode: 'decimal',
            defaultValue: slot.seconds ? clockText(slot.seconds) : '', placeholder: '4:00',
            onBlur: function (e) {
              var v = e.target.value.trim().replace(',', '.'), m = v.match(/^(\d+)(?::([0-5]\d))?$/), sec = null;
              if (m) sec = Number(m[1]) * 60 + (m[2] ? Number(m[2]) : 0); else if (/^\d+(\.\d+)?$/.test(v)) sec = Math.round(Number(v) * 60);
              if (v && !(sec > 0)) { setMessage({ error: true, text: 'Type the length in minutes, e.g. 4 or 4:30.' }); return; }
              editPlaceholder(t.id, { seconds: sec || null });
            },
            onKeyDown: function (e) { if (e.key === 'Enter') e.target.blur(); } }))) : null,
        slot ? null : h('td', { className: 'admin-playlist__play' }, q
          ? h(Z.PlayerButton, { playing: dock.playing === t.key, onClick: function () { play(q); } }, x.title)
          : h('span', { className: 'body-small' }, x ? x.title : 'No longer found')),
        slot ? null : h('td', { className: 'admin-playlist__record' }, x ? x.record.name : missingMark(),
          x ? h('span', { className: 'admin-playlist__meta body-extra-small' }, [lengthOf(t.id) ? clockText(lengthOf(t.id)) + (plays[t.id] ? ' → plays ' + clockText(plays[t.id]) : '') : null, x.record.meta].filter(Boolean).join(', ')) : null,
          // override (decision 0290): empty = the whole clip
          x ? h('div', { className: 'admin-playlist__plays' }, h(Z.Input, { key: 'p' + t.id + (plays[t.id] || ''), id: 'plays-' + t.key, label: 'Plays for', size: 'compact', suffix: 'min', inputMode: 'decimal',
            defaultValue: plays[t.id] ? clockText(plays[t.id]) : '', placeholder: lengthOf(t.id) ? clockText(lengthOf(t.id)) : 'whole',
            onBlur: function (e) {
              var sec = minutesOf(e.target.value);
              if (sec !== sec || sec === 0) { setMessage({ error: true, text: 'Type how long it plays in minutes, e.g. 3 or 3:30. Empty = the whole clip.' }); return; }
              setPlay(t.id, sec);
            },
            onKeyDown: function (e) { if (e.key === 'Enter') e.target.blur(); } })) : null),
        h('td', { className: 'admin-playlist__remove' }, h(Z.Button, { hierarchy: 'secondary', size: 'small', onClick: function () { remove(t); },
          'aria-label': 'Remove ' + labelOf(t.id) }, 'Remove')));
    }
    var list = h('div', { className: 'admin-table-wrap' }, h('table', { className: 'admin-table admin-playlist body-small' },
      h('thead', { className: 'hm-visually-hidden' }, h('tr', null,
        h('th', null, 'Order'), h('th', null, 'Starts at, markers'), mobile ? null : h('th', null, 'Photo'), h('th', null, 'Clip'), h('th', null, 'Record'), h('th', null, 'Remove'))),
      h('tbody', Object.assign({ className: 'admin-sortable' }, d.listProps), tracks.length ? tracks.map(function (t, i) { return trackRow(t, i); })
        : h('tr', null, h('td', { colSpan: 6 }, 'No tracks yet. Add them below.')))));

    // Add tracks: every word of the search in the record (artist, title, label, year, format) or the clip's title
    var words = fold(query).split(/\s+/).filter(Boolean);
    var all = Object.keys(index).map(function (id) { return index[id]; });
    var found = words.length ? all.filter(function (x) { return words.every(function (w) { return x.search.indexOf(w) >= 0; }); }) : all;   // nothing typed: every clip (Gio 2026-12-26)
    var inList = {}; tracks.forEach(function (t) { inList[t.id] = (inList[t.id] || 0) + 1; });
    var results = h('div', { className: 'admin-table-wrap' }, h('table', { className: 'admin-table admin-playlist body-small' },
      h('thead', { className: 'hm-visually-hidden' }, h('tr', null,
        h('th', null, 'In this playlist'), mobile ? null : h('th', null, 'Photo'), h('th', null, 'Clip'), h('th', null, 'Record'))),
      h('tbody', null, found.map(function (x) {
        var preview = Object.assign({}, x.sample, { title: x.title, record: x.record });
        // ticked = in the playlist (Gio 2026-12-26): tick adds it at the end, untick takes it out
        return h('tr', { key: x.sample.id },
          h('td', { className: 'select' }, h(Z.Checkbox, { id: 'add-' + x.sample.id, hideLabel: true, label: 'In this playlist: ' + x.record.name + ', ' + x.title,
            checked: !!inList[x.sample.id], onChange: function (e) { e.target.checked ? add(x.sample.id) : removeAll(x.sample.id); } })),
          mobile ? null : h('td', { className: 'thumb' }, h(Z.Thumbnail, x.record.photos[0] ? { src: IMG.smallest(x.record.photos[0], 160) } : {})),
          h('td', { className: 'admin-playlist__play' }, mediaUrl(x.sample.audio_key)
            ? h(Z.PlayerButton, { playing: dock.playing === x.sample.id, onClick: function () { play(preview, true); } }, x.title)
            : h('span', { className: 'body-small' }, x.title)),
          h('td', { className: 'admin-playlist__record' }, x.record.name,
            h('span', { className: 'admin-playlist__meta body-extra-small' }, [x.record.meta, x.record.genres.concat(x.record.tags).join(', '), inList[x.sample.id] > 1 ? 'In this playlist ×' + inList[x.sample.id] : null].filter(Boolean).join(', '))));
      }))));


    return h('div', { className: 'admin-section admin-playlist-page' },
      h('h1', { className: 'label-extra-large' }, data.row.name),
      h('div', { className: 'admin-playlist__head' },
        h(Z.Input, { id: 'playlist-name', label: 'Name', value: name, onChange: function (e) { setName(e.target.value); },
          onBlur: rename, onKeyDown: function (e) { if (e.key === 'Enter') { e.preventDefault(); rename(); } } }),
        h('div', { className: 'admin-playlist__actions' },
          h(Z.Button, { hierarchy: 'primary', disabled: !queue.length, onClick: playAll }, 'Play all'),
          h(Z.Button, { hierarchy: 'secondary', disabled: busy, onClick: duplicate }, 'Duplicate'),
          h(Z.Button, { hierarchy: 'secondary', disabled: busy, onClick: function () { setConfirmDelete(true); } }, 'Delete'))),
      h('p', { className: 'body-small' }, [trackCount(tracks.map(function (t) { return t.id; }), index, slots), totalText(), tracks.length > 1 ? 'drag to reorder' : null].filter(Boolean).join(', ')),
      h('div', { className: 'admin-playlist__markers' },
        h(Z.Input, { id: 'playlist-marker', label: 'Add marker', suffix: 'min', inputMode: 'decimal', value: markerInput, placeholder: '30',
          onChange: function (e) { setMarkerInput(e.target.value); }, onKeyDown: function (e) { if (e.key === 'Enter') { e.preventDefault(); addMarker(); } } }),
        h(Z.Button, { hierarchy: 'secondary', disabled: !markerInput.trim(), onClick: addMarker }, 'Add marker'),
        h(Z.Button, { hierarchy: 'secondary', onClick: addPlaceholder }, 'Add placeholder'),
        markers.length ? h('div', { className: 'admin-playlist__marker-chips' }, markers.map(function (m) {
          return h(Z.EntityChip, { key: m, label: clockText(m), removeLabel: 'Remove marker at ' + clockText(m), onRemove: function () { removeMarker(m); } });
        })) : null),
      list,
      notReached.length ? h('p', { className: 'body-small' }, 'Not reached yet: ' + notReached.map(clockText).join(', ') + ' (the playlist lasts ' + clockText(clock) + ').') : null,
      h('span', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite' }, d.live),
      h('p', { className: 'admin-status body-small' + (message && message.error ? ' admin-status--error' : ''), role: 'status' }, message ? message.text : ''),
      h('section', { className: 'admin-section', 'aria-labelledby': 'add-tracks-title' },
        h(Z.FormSectionHead, { id: 'add-tracks-title' }, 'Add tracks'),
        h(Z.Input, { id: 'playlist-search', variant: 'search', label: 'Search clips', value: query, placeholder: 'Artist, title, label, year, genre, tag…',
          supportText: words.length ? plural(found.length, 'clip') + ' of ' + all.length : plural(all.length, 'clip') + ' in your records',
          onChange: function (e) { setQuery(e.target.value); } }),
        results),
      h(Z.Dialog, { open: confirmDelete, busy: busy, title: 'Delete ' + data.row.name + '?', confirmLabel: 'Delete playlist',
        onCancel: function () { setConfirmDelete(false); }, onConfirm: destroy },
        h('p', null, 'The playlist goes, with its order. The clips stay on their records.')));
  }

  /* #playlists/<id> or #playlists/<id>+<id> (decision 0288): one playlist by default, or two side by side, each column
     with its own select. One player for the page: it plays the queue of the column where play was pressed. */
  function PlaylistsView(props) {
    var mobile = useIsMobile();
    var ids = props.ids;
    var shared = useRef({ queues: {}, active: null });
    var dock = usePlayDock({ onEnded: function (key) {   // the playlist goes on by itself
      var a = shared.current.active, q = a && !a.preview ? shared.current.queues[a.pane] || [] : [];
      var at = q.map(function (x) { return x.id; }).indexOf(key);
      if (at >= 0 && q[at + 1]) dock.toggle(q[at + 1]);
    } });
    var ls = useState(null), list = ls[0], setList = ls[1];
    useEffect(function () { loadPlaylists().then(function (res) { setList(res.error ? [] : res.data); }); }, [ids.join('+')]);
    function go(next) { location.hash = '#playlists/' + next.join('+'); }
    function pick(i, id) { var next = ids.slice(); next[i] = id; go(next); }
    function select(i) {
      var other = ids[1 - i];
      return h(Z.Input, { variant: 'select', id: 'playlist-pick-' + i, label: i ? 'Second playlist' : 'Playlist', value: ids[i],
        onChange: function (e) { pick(i, e.target.value); } },
        (list || []).filter(function (r) { return r.id === ids[i] || r.id !== other; }).map(function (r) { return h('option', { key: r.id, value: r.id }, r.name); }));
    }
    var two = ids.length > 1 && !mobile;
    var firstOther = (list || []).filter(function (r) { return r.id !== ids[0]; })[0];
    var a = shared.current.active;
    var queue = a ? (a.preview ? [a.preview] : shared.current.queues[a.pane] || []) : [];
    return h('div', { className: 'admin-section admin-playlists-view' },
      h(Z.ListingNav, { back: { href: '#playlists', label: 'Playlists' } }),
      h('div', { className: 'admin-playlists-view__columns' + (two ? ' admin-playlists-view__columns--two' : '') },
        (two ? ids.slice(0, 2) : ids.slice(0, 1)).map(function (id, i) {
          return h('div', { key: i + ':' + id, className: 'admin-playlists-view__column' },
            h('div', { className: 'admin-playlists-view__pick' }, list ? select(i) : null,
              !two && !mobile && firstOther ? h(Z.Button, { hierarchy: 'secondary', onClick: function () { go([ids[0], firstOther.id]); } }, 'Show two playlists') : null,
              two && i === 1 ? h(Z.Button, { hierarchy: 'secondary', onClick: function () { go([ids[0]]); } }, 'Close column') : null),
            h(PlaylistDetail, { key: id, id: id, pane: i, dock: dock, shared: shared }));
        })),
      dock.node({ samples: queue, photos: [], name: '' }));
  }

  // ── App ───────────────────────────────────────────────────────────────────
  /* A tab inside a page goes into the URL (#listings/draft, #orders/shipped, #offers/all, #dashboard/year), so a refresh
     keeps it and Back / Forward step through the tabs; the default tab has no suffix. pushState fires no hashchange:
     clicking a tab only switches it in place (no reload); Back / Forward do fire one and remount the page on that tab. */
  function tabToUrl(base, value, fallback) {
    var next = value === fallback ? base : base + '/' + value;
    if (location.hash !== next) history.pushState(null, '', next);
  }

  // [hash, visit]: visit changes on every navigation, so "Create listing" always opens an empty form
  function useHash() {
    var st = useState({ hash: location.hash, visit: 0 }), v = st[0], setV = st[1];
    useEffect(function () {
      function on() { setV(function (cur) { return { hash: location.hash, visit: cur.visit + 1 }; }); }
      window.addEventListener('hashchange', on);
      return function () { window.removeEventListener('hashchange', on); };
    }, []);
    return v;
  }
  function App() {
    var ss = useState(undefined), session = ss[0], setSession = ss[1];
    var as = useState(null), isAdmin = as[0], setIsAdmin = as[1];
    var route = useHash(), hash = route.hash;
    useEffect(function () {
      sb.auth.getSession().then(function (r) { setSession(r.data.session); });
      var sub = sb.auth.onAuthStateChange(function (_e, s) { setSession(s); });
      return function () { sub.data.subscription.unsubscribe(); };
    }, []);
    useEffect(function () {
      if (!session) { setIsAdmin(null); return; }
      sb.rpc('is_admin').then(function (r) { setIsAdmin(r.data === true); });
      if (/access_token=/.test(location.hash)) history.replaceState(null, '', location.pathname);
    }, [session && session.user.id]);

    var body;
    if (session === undefined) body = h('p', { className: 'body-medium' }, 'Loading…');
    else if (!session) body = h(SignIn);
    else if (isAdmin === null) body = h('p', { className: 'body-medium' }, 'Checking access…');
    else if (!isAdmin) body = h('p', { className: 'body-medium', role: 'alert' }, 'This account has no admin access.');
    else if (hash === '#new') body = h(ListingForm, { key: 'new-' + route.visit, initial: emptyForm() });
    else if (hash === '#photos' || hash === '#bargain') body = h(BargainCapture, { key: 'photos-' + route.visit });   // decisions 0203, 0220
    // decision 0221: the Personal collection = listings of section 'personal' (records open in Edit record, #edit-<id>)
    else if (hash === '#new-personal') body = h(ListingForm, { key: 'new-personal-' + route.visit, initial: Object.assign(emptyForm(), { section: 'personal' }) });
    else if (hash === '#personal') body = h(Listings, { key: 'personal-' + route.visit, personal: true });
    else if (/^#edit-/.test(hash)) body = h(EditLoader, { key: hash + route.visit, id: hash.slice(6) });
    else if (/^#attributes\/[a-z]+\/[^/]+$/.test(hash)) body = h(AttributeForm, { key: hash + route.visit, kind: hash.split('/')[1], id: hash.split('/')[2] });
    else if (/^#attributes/.test(hash)) body = h(Attributes, { key: 'attributes', kind: hash.split('/')[1] || 'artist' });
    else if (/^#collections\/[^/]+$/.test(hash)) body = h(CollectionForm, { key: hash + route.visit, id: hash.split('/')[1] });
    else if (hash === '#collections') body = h(Collections, { key: 'collections-' + route.visit });
    else if (/^#play\/groups(\/[\w=+,-]*)?$/.test(hash)) body = h(PlayGroups, { key: 'groups' + route.visit, path: hash.split('/')[2] || '' });   // decision 0246
    else if (/^#play\/cascade(\/[\w-]+){0,2}$/.test(hash)) body = h(PlayCascade, { key: 'cascade' + route.visit, q: hash.split('/')[2] || null, o: hash.split('/')[3] || null });   // decision 0241
    else if (/^#play\/shelf(\/[\w-]+)?$/.test(hash)) body = h(PlayShelves, { key: hash + route.visit, parent: hash.split('/')[2] || null });   // decisions 0256, 0258
    else if (/^#play(\/[a-z]+)?$/.test(hash)) body = h(Play, { key: hash + route.visit, game: hash.split('/')[1] || null });   // decision 0240
    else if (hash === '#playlists') body = h(Playlists, { key: 'playlists-' + route.visit });   // decision 0285
    else if (/^#playlists\/[\w-]+(\+[\w-]+)?$/.test(hash)) body = h(PlaylistsView, { key: 'playlists-view', ids: hash.split('/')[1].split('+') });   // 0288
    else if (hash === '#shipping') body = h(Shipping, { key: 'shipping-' + route.visit });
    else if (hash === '#settings') body = h(Settings, { key: 'settings-' + route.visit });
    else if (hash === '#content') body = h(Content, { key: 'content', tab: null });
    // decision 0356: #content/<tab> (shop, about, pages, trade) = the list on that tab; any other #content/<key> = an editor
    else if (/^#content\/[a-z]+$/.test(hash) && CT.GROUPS.some(function (g) { return '#content/' + g.id === hash; })) body = h(Content, { key: 'content', tab: hash.slice(9) });
    // TEMPORARY (decision 0265): MP3s → test listings, deleted by batch; goes with apps/admin/test-import.js
    else if (hash === '#test-import' && window.HighmuzikTestImport) body = h(window.HighmuzikTestImport.Page, { key: 'test-import-' + route.visit });
    else if (/^#content\/[a-z_.]+$/.test(hash)) body = h(ContentEditor, { key: hash + route.visit, blockKey: hash.slice(9) });
    else if (/^#orders(\/(shipped|all))?$/.test(hash)) body = h(Orders, { key: hash + route.visit, tab: hash.split('/')[1] || 'toship' });
    else if (/^#offers(\/(accepted|all))?$/.test(hash)) body = h(Offers, { key: hash + route.visit, tab: hash.split('/')[1] || 'new' });
    else if (/^#orders\/[^/]+$/.test(hash)) body = h(OrderDetail, { key: hash + route.visit, id: hash.split('/')[1] });
    else if (/^#listings(\/(live|draft|sold|archived))?$/.test(hash)) body = h(Listings, { key: hash + route.visit, tab: hash.split('/')[1] || 'live' });
    else if (/^#dashboard\/(year|all)$/.test(hash)) body = h(Dashboard, { key: hash + route.visit, period: hash.split('/')[1] });
    else body = h(Dashboard, { key: 'dashboard-' + route.visit });   // '', '#', #dashboard: the landing page (decision 0169)

    return h('div', { className: 'admin' },
      session ? h(Nav, { hash: hash, email: session.user.email }) : null,
      body);
  }

  /* Admin navigation (Figma page `admin`, decision 0089): AdminBar (desktop buttons / mobile Menu · title)
     + the mobile menu, a full-screen native modal <dialog> with a MenuLayer, like the shop's (0060): Esc, × or
     following a link closes it, focus goes back to the Menu button. */
  var SECTIONS = [['dashboard', 'Dashboard', '#dashboard'], ['listings', 'Listings', '#listings'], ['orders', 'Orders', '#orders'], ['offers', 'Offers', '#offers'], ['attributes', 'Attributes', '#attributes'], ['collections', 'Collections', '#collections'], ['play', 'Play', '#play'], ['playlists', 'Playlists', '#playlists'], ['shipping', 'Shipping', '#shipping'], ['settings', 'Settings', '#settings'], ['content', 'Content', '#content'], ['personal', 'Personal collection', '#personal']];
  function sectionOf(hash) {
    if (!hash || hash === '#' || /^#dashboard/.test(hash)) return 'dashboard';
    if (hash === '#bargain' || hash === '#photos') return 'photos';   // Take photos (0203, 0220): an action, no section lit
    if (/^#personal/.test(hash) || hash === '#new-personal') return 'personal';
    if (/^#orders/.test(hash)) return 'orders';
    if (/^#offers/.test(hash)) return 'offers';
    if (/^#attributes/.test(hash)) return 'attributes';
    if (/^#collections/.test(hash)) return 'collections';
    if (/^#playlists/.test(hash)) return 'playlists';
    if (/^#play/.test(hash)) return 'play';
    if (hash === '#shipping') return 'shipping';
    if (hash === '#settings') return 'settings';
    if (/^#content/.test(hash)) return 'content';
    return 'listings';   // list, #edit-<id>, and Create (#new): an action of Listings (decision 0125)
  }
  function Nav(props) {
    var dialogRef = useRef(null), menuBtn = useRef(null);
    var op = useState(false), open = op[0], setOpen = op[1];
    var current = sectionOf(props.hash);
    function signOut() { sb.auth.signOut(); }
    function openMenu() { var d = dialogRef.current; if (d && d.showModal) { d.showModal(); setOpen(true); d.focus(); } }
    function closeMenu() { var d = dialogRef.current; if (d && d.open) d.close(); }
    useEffect(function () {
      var d = dialogRef.current; if (!d) return;
      function onClose() { setOpen(false); var b = document.querySelector('.hm-admin-bar__menu'); if (b) b.focus(); }
      d.addEventListener('close', onClose);
      return function () { d.removeEventListener('close', onClose); };
    }, []);
    useEffect(function () { closeMenu(); }, [props.hash]);   // following a link (hash change) closes the menu
    return h(React.Fragment, null,
      h(Z.AdminBar, {
        items: SECTIONS.map(function (x) { return { href: x[2], label: x[1], current: x[0] === current }; }),
        title: document.title || 'Store admin', email: props.email, onSignOut: signOut,
        onMenuClick: openMenu, menuProps: { 'aria-expanded': open ? 'true' : 'false', 'aria-controls': 'admin-menu', 'aria-haspopup': 'dialog' }
      }),
      h('dialog', { id: 'admin-menu', className: 'admin-menu', 'aria-label': 'Menu', tabIndex: -1, ref: dialogRef,
        onClick: function (e) { if (e.target.closest && e.target.closest('a[href]')) closeMenu(); } },
        h(Z.MenuLayer, { title: 'Menu', closeLabel: 'Close menu', onClose: closeMenu },
          // Take photos (was Create bargain, decisions 0203, 0220; Figma `admin menu` → actions): the phone's camera page
          h(Z.MenuGroup, null, h(Z.MenuItem, { href: '#photos', label: 'Take photos', current: props.hash === '#photos' || props.hash === '#bargain' })),
          h(Z.MenuGroup, null, SECTIONS.map(function (x) { return h(Z.MenuItem, { key: x[0], href: x[2], label: x[1], current: x[0] === current }); })),
          h(Z.MenuGroup, null, h(Z.MenuItem, { label: 'Sign out', detail: props.email, onClick: signOut })))));
  }

  // TEMPORARY (decision 0265): the helpers apps/admin/test-import.js uses; goes with it
  window.HighmuzikAdmin = { sb: sb, invoke: invoke, toast: toast, uploadFile: uploadFile, upload: upload, uploadPhoto: uploadPhoto, useDiscogsSearch: useDiscogsSearch };
  window.ReactDOM.createRoot(document.getElementById('root')).render(h(App));
  // the toast region (decision 0049): its own root, rendered once and never again, so toast.js owns what goes in it
  window.ReactDOM.createRoot(document.getElementById('toasts')).render(h(Z.ToastRegion));
})();
