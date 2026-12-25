/* node apps/admin/test-import.test.js — the pure logic of the Test import (decision 0265, TEMPORARY). */
'use strict';
const assert = require('assert');
const T = require('./test-import.js');

// a synthetic ID3v2.3 tag
function frame(id, body) {
  const b = Buffer.from(body), h = Buffer.alloc(10);
  h.write(id, 0, 'latin1'); h.writeUInt32BE(b.length, 4);
  return Buffer.concat([h, b]);
}
const text = (s) => Buffer.concat([Buffer.from([3]), Buffer.from(s, 'utf8')]);
const utf16 = (s) => Buffer.concat([Buffer.from([1, 0xff, 0xfe]), Buffer.from(s, 'utf16le')]);
function tag(frames, ver = 3) {
  const body = Buffer.concat(frames), h = Buffer.from([0x49, 0x44, 0x33, ver, 0, 0, 0, 0, 0, 0]);
  const n = body.length; h[6] = (n >> 21) & 0x7f; h[7] = (n >> 14) & 0x7f; h[8] = (n >> 7) & 0x7f; h[9] = n & 0x7f;
  return Buffer.concat([h, body, Buffer.alloc(64)]);
}
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(300, 7)]);
const t = T.parseId3(tag([
  frame('TIT2', text('Satta Massagana')), frame('TPE1', utf16('The Abyssinians')), frame('TALB', text('Satta Massagana')),
  frame('TPUB', text('Clinch')), frame('TRCK', text('3/10')), frame('TYER', text('1976')),
  frame('TXXX', Buffer.concat([Buffer.from([0]), Buffer.from('CATALOGNUMBER\0CL 001', 'latin1')])),
  frame('TXXX', Buffer.concat([Buffer.from([0]), Buffer.from('DISCOGS_RELEASE_ID\x00123456', 'latin1')])),
  frame('APIC', Buffer.concat([Buffer.from([0]), Buffer.from('image/jpeg\0', 'latin1'), Buffer.from([3]), Buffer.from('\0', 'latin1'), jpeg]))
]));
assert.strictEqual(t.title, 'Satta Massagana');
assert.strictEqual(t.artist, 'The Abyssinians');
assert.strictEqual(t.label, 'Clinch');
assert.strictEqual(t.track, '3/10');
assert.strictEqual(t.year, '1976');
assert.strictEqual(t.catno, 'CL 001');
assert.strictEqual(t.discogsId, 123456);
assert.strictEqual(t.picture.mime, 'image/jpeg');
assert.strictEqual(t.picture.data.length, jpeg.length);
assert.deepStrictEqual(T.parseId3(Buffer.from('no tag here at all')), { picture: null });

// ID3v2.4: syncsafe frame sizes
function frame4(id, body) {
  const b = Buffer.from(body), h = Buffer.alloc(10), n = b.length;
  h.write(id, 0, 'latin1'); h[4] = (n >> 21) & 0x7f; h[5] = (n >> 14) & 0x7f; h[6] = (n >> 7) & 0x7f; h[7] = n & 0x7f;
  return Buffer.concat([h, b]);
}
const long = 'x'.repeat(200);
const t4 = T.parseId3(tag([frame4('TIT2', text(long)), frame4('TDRC', text('1983-05-01'))], 4));
assert.strictEqual(t4.title, long);
assert.strictEqual(t4.year, '1983');

// file names
assert.deepStrictEqual(T.parseFileName('Johnny Osbourne - Truths & Rights [STUDIO ONE 7"].mp3'),
  { label: 'STUDIO ONE', format: '7"', artist: 'Johnny Osbourne', title: 'Truths & Rights' });
assert.deepStrictEqual(T.parseFileName('B2. Sly - Taxi Gang.mp3'), { position: 'B2', artist: 'Sly', title: 'Taxi Gang' });
assert.deepStrictEqual(T.parseFileName('03 - Declaration Of Rights.mp3'), { track: 3, title: 'Declaration Of Rights' });

// grouping: an LP by album, two 7" sides alone each, a file with a Discogs id
const files = [
  T.describe('02 b.mp3', { title: 'Two', artist: 'X', album: 'The LP', track: '2' }),
  T.describe('a.mp3', { title: 'Side A', artist: 'Y' }),
  T.describe('01 a.mp3', { title: 'One', artist: 'X', album: 'The LP', track: '1' }),
  T.describe('b.mp3', { title: 'Side B', artist: 'Y' }),
  T.describe('d.mp3', { title: 'Dub', artist: 'Z', discogsId: 9 }),
  T.describe('d2.mp3', { title: 'Vocal', artist: 'Z', discogsId: 9 })
];
const groups = T.groupFiles(files);
assert.deepStrictEqual(groups.map((g) => g.files), [[2, 0], [1], [3], [4, 5]]);
assert.deepStrictEqual(T.queryOf([files[2], files[0]]), { artist: 'X', title: 'The LP', label: '', catno: '' });
assert.strictEqual(T.queryOf([files[1]]).title, 'Side A');

// tracks: by title, then position, then number, then order
const lines = [{ title: 'Satta Massagana', position: 'A1' }, { title: 'Declaration Of Rights', position: 'A2' }, { title: 'Y Mas Gan', position: 'B1' }];
assert.deepStrictEqual(T.matchTracks([
  T.describe('x.mp3', { title: 'Declaration of Rights (Remastered)', track: '1' }),
  T.describe('y.mp3', { title: 'Satta Massa Gana', track: '2' }),
  T.describe('B1 z.mp3', { title: 'Something else' })
], lines), [1, 0, 2]);
assert.deepStrictEqual(T.matchTracks([T.describe('q.mp3', { title: 'Bonus', track: '9' })], lines), [null]);
assert.deepStrictEqual(T.matchTracks([T.describe('q.mp3', { title: 'Mystery', track: '3' })], lines), [2]);

// made-up copy
const c = T.fakeCopy('LP', () => 0.5);
assert.strictEqual(c.sleeveType, 'original');
assert.ok(Number(c.price) >= 15);
assert.strictEqual(T.fakeCopy('7"', () => 0).sleeveCondition, '');
assert.strictEqual(T.guessFormat([files[1]], [{}, {}]), '7"');
assert.strictEqual(T.guessFormat([T.describe('A [X 12"].mp3', {})], []), '12"');
console.log('test-import: all good');

// verifying a release against the files
const lp = [T.describe('1.mp3', { title: 'Satta Massagana', artist: 'The Abyssinians', label: 'Clinch' }),
            T.describe('2.mp3', { title: 'Declaration of Rights', artist: 'The Abyssinians', label: 'Clinch' })];
const rel = { artist: 'The Abyssinians', label: 'Clinch', catNo: 'CL-1', tracks: [{ title: 'Declaration Of Rights' }, { title: 'Satta Massa Gana' }, { title: 'Y Mas Gan' }] };
assert.strictEqual(T.verifyRelease(lp, rel).sure, true);
assert.strictEqual(T.verifyRelease(lp, Object.assign({}, rel, { artist: 'Burning Spear' })).sure, true);   // label + every title stand for the artist
assert.strictEqual(T.verifyRelease(lp, Object.assign({}, rel, { artist: 'Burning Spear', label: 'Fox' })).sure, false);
assert.strictEqual(T.verifyRelease(lp, Object.assign({}, rel, { label: 'Studio One' })).sure, false);
assert.strictEqual(T.verifyRelease(lp, Object.assign({}, rel, { tracks: [{ title: 'Satta Massagana' }] })).sure, false);
const other = T.verifyRelease(lp, Object.assign({}, rel, { tracks: [{ title: 'Something' }, { title: 'Else' }] }));
assert.strictEqual(other.sure, false);
assert.ok(/2 of 2 titles/.test(other.reasons[0]));
assert.ok(T.preScore({ title: 'The Abyssinians – Satta Massagana', meta: '' }, { artist: 'The Abyssinians', title: 'Satta Massagana' }, lp) >
          T.preScore({ title: 'Burning Spear – Marcus', meta: '' }, { artist: 'The Abyssinians', title: 'Satta Massagana' }, lp));
console.log('test-import: verify good');

// the Scanner's own tags: album artist "Gio", album = label + format
const rip = T.describe('Johnny Osbourne - Truths [STUDIO ONE 7"].mp3', { title: 'Truths', artist: 'Johnny Osbourne', albumArtist: 'Gio', album: 'Studio One 7"' });
assert.strictEqual(rip.album, '');
assert.strictEqual(rip.albumArtist, '');
assert.strictEqual(rip.label, 'Studio One');
assert.strictEqual(rip.format, '7"');
const rip2 = T.describe('x.mp3', { title: 'Other', artist: 'Someone', albumArtist: 'Gio', album: 'Studio One 7"' });
assert.strictEqual(T.groupFiles([rip, rip2]).length, 2);   // same label is not the same record
assert.deepStrictEqual(T.queryOf([rip]), { artist: 'Johnny Osbourne', title: 'Truths', label: 'Studio One', catno: '' });
console.log('test-import: rips good');
