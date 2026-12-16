# WebP encoder (vendored)

The libwebp encoder compiled to WebAssembly, from `@jsquash/webp` 1.5.0 (npm), files `codec/enc/webp_enc.js` and
`codec/enc/webp_enc.wasm`, unchanged. Licences: `LICENSE` (Apache 2.0, jSquash / Squoosh) and `LICENSE.codec.md`
(BSD, libwebp).

Why (decision 0237): Safari (Mac, iPhone, iPad) cannot make WebP from a canvas: `canvas.toBlob(…, 'image/webp')`
silently returns a PNG. The admin uses this encoder only then, so every photo is a WebP with its smaller copies.
Loaded on demand (`import()`), never on Chrome or Firefox. `apps/admin/build.js` copies this folder to `dist/webp/`.
