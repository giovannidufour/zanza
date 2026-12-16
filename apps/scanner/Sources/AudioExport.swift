import AppKit
import AVFoundation

/// Export of one assigned clip (0141): <name>.wav (source rate, 24-bit if the source is, else 16) and <name>.mp3
/// (LAME 320 kbps CBR, 44.1 kHz), both with ID3v2.4 tags (in the WAV as an "id3 " chunk) and the side's label as cover.
/// Re-export overwrites. Every exported file gets the fixed boost of 0157 (+8 dB, peak never above −2 dBFS); no normalize, no limiter.
/// Only the shop's 128 kbps copy (Push to admin) is levelled instead, by 0192.
enum AudioExport {
    /// 0157: plain gain, the same for every file and format, so the dynamics are untouched.
    /// Capped so the sample peak stays at −2 dBFS: a hotter recording gets less than +8 dB instead of clipping.
    static let boostDB: Float = 8
    static let ceilingDB: Float = -2

    static func boost(_ buf: AVAudioPCMBuffer) -> Float {
        var peak: Float = 0
        for ch in 0..<Int(buf.format.channelCount) {
            let p = buf.floatChannelData![ch]
            for i in 0..<Int(buf.frameLength) { peak = max(peak, abs(p[i])) }
        }
        let gain = powf(10, boostDB / 20)
        guard peak > 0 else { return gain }
        return min(gain, powf(10, ceilingDB / 20) / peak)
    }

    struct Tags {
        var title = "", artist = "", album = "", albumArtist = "", label = "", year = "", genre = "", track = "", comment = ""
        /// 0226: what was done to the volume, in a TXXX frame "HIGHMUZIK level" (Gio: a note in the file itself)
        var level = ""
        var cover: Data?   // JPEG
    }

    /// Written next to the target under a temporary name, then moved over it: never a half file (0143)
    static func writeSafely(_ data: Data, to url: URL) throws {
        let tmp = url.deletingLastPathComponent().appendingPathComponent(".\(url.lastPathComponent).part")
        try data.write(to: tmp)
        if FileManager.default.fileExists(atPath: url.path) { _ = try FileManager.default.replaceItemAt(url, withItemAt: tmp) }
        else { try FileManager.default.moveItem(at: tmp, to: url) }
    }

    static var lame: String? {
        ["/opt/homebrew/bin/lame", "/usr/local/bin/lame"].first { FileManager.default.isExecutableFile(atPath: $0) }
    }

    static func export(source: URL, trimStart: Double, trimEnd: Double = 0, name: String, tags: Tags,
                       wavFolder: URL?, mp3Folder: URL) throws {
        guard let lame else { throw ScanError.message("LAME is not installed (brew install lame): MP3 not made.") }
        let file = try AVAudioFile(forReading: source)
        let fmt = file.processingFormat
        let rate = fmt.sampleRate
        let srcBits = (file.fileFormat.settings[AVLinearPCMBitDepthKey] as? Int) ?? 16
        let bits = srcBits >= 24 ? 24 : 16
        let start = AVAudioFramePosition(trimStart * rate)
        file.framePosition = min(start, file.length)
        let stop = trimEnd > 0 ? min(AVAudioFramePosition(trimEnd * rate), file.length) : file.length
        let count = AVAudioFrameCount(max(0, stop - file.framePosition))
        guard let buf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: max(count, 1)) else { throw ScanError.message("Out of memory") }
        try file.read(into: buf, frameCount: count)
        // 0226: a source that already carries our level note (an exported file used again) is never boosted twice
        let marked = levelNote(of: source)
        let gain: Float = marked == nil ? boost(buf) : 1
        var tags = tags
        tags.level = marked ?? String(format: "+%.1f dB plain gain, peak max -2 dBFS (0157)", 20 * log10(Double(gain)))
        let tag = id3(tags)
        try FileManager.default.createDirectory(at: mp3Folder, withIntermediateDirectories: true)
        if let wavFolder {   // optional (Gio: not always an archive / DJ copy)
            try FileManager.default.createDirectory(at: wavFolder, withIntermediateDirectories: true)
            try writeSafely(wavData(buf, bits: bits, rate: Int(rate), gain: gain, id3: tag), to: wavFolder.appendingPathComponent(name).appendingPathExtension("wav"))
        }

        // MP3: LAME reads a plain 16/24-bit WAV (no tag), the ID3v2.4 tag is put in front afterwards
        let tmpIn = FileManager.default.temporaryDirectory.appendingPathComponent("zanza-\(UUID().uuidString).wav")
        let tmpOut = tmpIn.deletingPathExtension().appendingPathExtension("mp3")
        defer { try? FileManager.default.removeItem(at: tmpIn); try? FileManager.default.removeItem(at: tmpOut) }
        try wavData(buf, bits: bits, rate: Int(rate), gain: gain, id3: nil).write(to: tmpIn)
        let p = Process()
        p.executableURL = URL(fileURLWithPath: lame)
        p.arguments = ["--quiet", "-b", "320", "--cbr", "-q", "0", "--resample", "44.1", tmpIn.path, tmpOut.path]
        try p.run(); p.waitUntilExit()
        guard p.terminationStatus == 0, let mp3 = try? Data(contentsOf: tmpOut) else { throw ScanError.message("LAME could not make the MP3") }
        try writeSafely(tag + mp3, to: mp3Folder.appendingPathComponent(name).appendingPathExtension("mp3"))
    }

    /// MP3 at `kbps` (Push to admin: 128) from the session source, trim applied; no tags (the admin keeps its own data).
    /// The shop's copy (`web`) is levelled by 0192 (WebLevel, the admin's own script) instead of the plain boost of 0157.
    static func mp3(source: URL, trimStart: Double, trimEnd: Double = 0, kbps: Int, web: Bool = false) throws -> Data {
        guard let lame else { throw ScanError.message("LAME is not installed (brew install lame).") }
        let file = try AVAudioFile(forReading: source)
        let fmt = file.processingFormat, rate = fmt.sampleRate
        file.framePosition = min(AVAudioFramePosition(trimStart * rate), file.length)
        let stop = trimEnd > 0 ? min(AVAudioFramePosition(trimEnd * rate), file.length) : file.length
        let count = AVAudioFrameCount(max(0, stop - file.framePosition))
        guard let buf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: max(count, 1)) else { throw ScanError.message("Out of memory") }
        try file.read(into: buf, frameCount: count)
        let tmpIn = FileManager.default.temporaryDirectory.appendingPathComponent("zanza-\(UUID().uuidString).wav")
        let tmpOut = tmpIn.deletingPathExtension().appendingPathExtension("mp3")
        defer { try? FileManager.default.removeItem(at: tmpIn); try? FileManager.default.removeItem(at: tmpOut) }
        if web { try WebLevel.apply(buf) }
        let marked = levelNote(of: source)
        let gain: Float = web || marked != nil ? 1 : boost(buf)
        try wavData(buf, bits: 16, rate: Int(rate), gain: gain, id3: nil).write(to: tmpIn)
        let p = Process()
        p.executableURL = URL(fileURLWithPath: lame)
        p.arguments = ["--quiet", "-b", "\(kbps)", "--cbr", "--resample", "44.1", tmpIn.path, tmpOut.path]
        try p.run(); p.waitUntilExit()
        guard p.terminationStatus == 0 else { throw ScanError.message("LAME could not make the MP3") }
        // 0226: the level note only (the admin keeps the record's own data)
        var t = Tags()
        t.level = web ? "web level -11 LUFS, limiter at -2 dBFS (0192)" + (marked.map { "; source: " + $0 } ?? "")
                      : (marked ?? String(format: "+%.1f dB plain gain, peak max -2 dBFS (0157)", 20 * log10(Double(gain))))
        return id3(t) + (try Data(contentsOf: tmpOut))
    }

    /// 0226: the "HIGHMUZIK level" note of a file we wrote (ID3 at the start of an MP3, "id3 " chunk of a WAV), or nil.
    /// The note comes before the cover in the tag, so the first 256 KB of the tag are enough
    static let levelKey = "HIGHMUZIK level"
    static func levelNote(of url: URL) -> String? {
        guard let h = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? h.close() }
        let size = (try? h.seekToEnd()) ?? 0
        var start: UInt64 = 0
        try? h.seek(toOffset: 0)
        if let head = try? h.read(upToCount: 12), head.count == 12, head.prefix(4) == Data("RIFF".utf8) {
            // a WAV: walk the chunk headers to the id3 chunk (it follows the audio data)
            var o: UInt64 = 12
            var found = false
            while o + 8 <= size {
                try? h.seek(toOffset: o)
                guard let c = try? h.read(upToCount: 8), c.count == 8 else { break }
                let n = UInt64(c[4]) | UInt64(c[5]) << 8 | UInt64(c[6]) << 16 | UInt64(c[7]) << 24
                if c.prefix(4) == Data("id3 ".utf8) || c.prefix(4) == Data("ID3 ".utf8) { start = o + 8; found = true; break }
                o += 8 + n + (n % 2)
            }
            guard found else { return nil }
        }
        try? h.seek(toOffset: start)
        guard let d = try? h.read(upToCount: 262_144) else { return nil }
        let key = Data(levelKey.utf8) + Data([0])
        guard let r = d.range(of: key) else { return nil }
        let rest = d[r.upperBound...]
        let end = rest.firstIndex(where: { $0 == 0 }) ?? min(rest.endIndex, rest.startIndex + 200)
        return String(data: d[r.upperBound..<end], encoding: .utf8)
    }

    /// 0226, one time (Gio: "una tantum… a tutti i file fatti"): adds the level note to the WAV and MP3 files written
    /// before 0226. They were written with the 0157 boost, its exact gain is not known any more: the note says so.
    /// Files that already have a note, and files whose ID3 we cannot safely edit, are left as they are.
    static let backfillNote = "up to +8 dB plain gain, peak max -2 dBFS (0157); noted afterwards"
    static func addLevelNotes(in folders: [URL]) -> (added: Int, had: Int, skipped: [String]) {
        var added = 0, had = 0, skipped: [String] = []
        let fm = FileManager.default
        for dir in folders {
            for f in (try? fm.contentsOfDirectory(atPath: dir.path)) ?? [] where f.hasSuffix(".mp3") || f.hasSuffix(".wav") {
                let url = dir.appendingPathComponent(f)
                if levelNote(of: url) != nil { had += 1; continue }
                guard var d = try? Data(contentsOf: url) else { skipped.append(f); continue }
                let ok = f.hasSuffix(".mp3") ? noteMP3(&d) : noteWAV(&d)
                guard ok else { skipped.append(f); continue }
                // keep the file's dates: the Finder order and the Scanner's change checks stay as they were
                let attrs = try? fm.attributesOfItem(atPath: url.path)
                do { try d.write(to: url, options: .atomic) } catch { skipped.append(f); continue }
                if let m = attrs?[.modificationDate] { try? fm.setAttributes([.modificationDate: m], ofItemAtPath: url.path) }
                added += 1
            }
        }
        return (added, had, skipped)
    }

    /// the TXXX level frame for an ID3 tag of version 3 (plain size) or 4 (syncsafe size)
    private static func levelFrame(version: UInt8, _ text: String) -> Data {
        let payload = Data([3]) + Data(levelKey.utf8) + Data([0]) + Data(text.utf8) + Data([0])
        let n = payload.count
        let size = version == 4 ? Data([UInt8((n >> 21) & 0x7f), UInt8((n >> 14) & 0x7f), UInt8((n >> 7) & 0x7f), UInt8(n & 0x7f)])
                                : Data([UInt8((n >> 24) & 0xff), UInt8((n >> 16) & 0xff), UInt8((n >> 8) & 0xff), UInt8(n & 0xff)])
        return Data("TXXX".utf8) + size + Data([0, 0]) + payload
    }
    /// An ID3v2 tag (whole, at offset 0 of `tag`) with the level frame put first; nil = a tag we do not edit
    /// (another version, unsynchronised, extended header or footer)
    private static func tagWithNote(_ tag: Data) -> Data? {
        let t = [UInt8](tag)
        guard t.count >= 10, t[0] == 0x49, t[1] == 0x44, t[2] == 0x33, t[3] == 3 || t[3] == 4, t[5] == 0 else { return nil }
        let size = Int(t[6]) << 21 | Int(t[7]) << 14 | Int(t[8]) << 7 | Int(t[9])
        guard t.count >= 10 + size else { return nil }
        // v2.4 needs UTF-8 (3); v2.3 has no UTF-8: use ISO-8859-1 (0), the note is plain ASCII
        var frame = levelFrame(version: t[3], backfillNote)
        if t[3] == 3 { frame[10] = 0 }
        let n = size + frame.count
        let header = Data([0x49, 0x44, 0x33, t[3], 0, 0, UInt8((n >> 21) & 0x7f), UInt8((n >> 14) & 0x7f), UInt8((n >> 7) & 0x7f), UInt8(n & 0x7f)])
        return header + frame + tag.subdata(in: 10..<(10 + size))
    }
    private static func noteMP3(_ d: inout Data) -> Bool {
        if d.prefix(3) == Data("ID3".utf8) {
            let t = [UInt8](d.prefix(10))
            guard t.count == 10 else { return false }
            let end = 10 + (Int(t[6]) << 21 | Int(t[7]) << 14 | Int(t[8]) << 7 | Int(t[9]))
            guard end <= d.count, let tag = tagWithNote(d.subdata(in: 0..<end)) else { return false }
            d = tag + d.subdata(in: end..<d.count)
        } else {
            var t = Tags(); t.level = backfillNote
            d = id3(t) + d
        }
        return true
    }
    private static func noteWAV(_ d: inout Data) -> Bool {
        func u32(_ o: Int) -> Int { Int(d[o]) | Int(d[o + 1]) << 8 | Int(d[o + 2]) << 16 | Int(d[o + 3]) << 24 }
        func le(_ v: Int) -> Data { withUnsafeBytes(of: UInt32(v).littleEndian) { Data($0) } }
        guard d.count >= 12, d.prefix(4) == Data("RIFF".utf8), d.subdata(in: 8..<12) == Data("WAVE".utf8) else { return false }
        var o = 12
        var body = Data("WAVE".utf8)
        var done = false
        while o + 8 <= d.count {
            let id = d.subdata(in: o..<(o + 4)), n = u32(o + 4)
            guard o + 8 + n <= d.count else { return false }
            var chunk = d.subdata(in: (o + 8)..<(o + 8 + n))
            if id == Data("id3 ".utf8) || id == Data("ID3 ".utf8) {
                guard let tagged = tagWithNote(chunk) else { return false }
                chunk = tagged; done = true
            }
            body += id + le(chunk.count) + chunk
            if chunk.count % 2 == 1 { body.append(0) }
            o += 8 + n + (n % 2)
        }
        if !done {
            var t = Tags(); t.level = backfillNote
            let tag = id3(t)
            body += Data("id3 ".utf8) + le(tag.count) + tag
            if tag.count % 2 == 1 { body.append(0) }
        }
        d = Data("RIFF".utf8) + le(body.count) + body
        return true
    }

    /// WebP for the admin (0108): long side `long` (or exact `width`), quality 0.86, through Homebrew cwebp
    static func webp(from url: URL, long: Int? = nil, width: Int? = nil) throws -> Data {
        try webp(from: try image(url), long: long, width: width)
    }

    /// A scan decoded once, so Push makes its four WebP sizes from one read of the file
    static func image(_ url: URL) throws -> CGImage {
        let decodeNow = [kCGImageSourceShouldCacheImmediately: true] as CFDictionary
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(src, 0, decodeNow) else {
            throw ScanError.message("Cannot read \(url.lastPathComponent)")
        }
        return img
    }

    static func webp(from img: CGImage, long: Int? = nil, width: Int? = nil) throws -> Data {
        guard let cwebp = ["/opt/homebrew/bin/cwebp", "/usr/local/bin/cwebp"].first(where: { FileManager.default.isExecutableFile(atPath: $0) }) else {
            throw ScanError.message("cwebp is not installed (brew install webp).")
        }
        let w0 = CGFloat(img.width), h0 = CGFloat(img.height)
        let f: CGFloat = width.map { CGFloat($0) / w0 } ?? long.map { min(1, CGFloat($0) / max(w0, h0)) } ?? 1
        let w = max(1, Int((w0 * f).rounded())), h = max(1, Int((h0 * f).rounded()))
        guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                                  space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
            throw ScanError.message("Out of memory")
        }
        ctx.interpolationQuality = .high
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
        let tmpIn = FileManager.default.temporaryDirectory.appendingPathComponent("zanza-\(UUID().uuidString).png")
        let tmpOut = tmpIn.deletingPathExtension().appendingPathExtension("webp")
        defer { try? FileManager.default.removeItem(at: tmpIn); try? FileManager.default.removeItem(at: tmpOut) }
        try ImageOutput.write(ctx.makeImage()!, to: tmpIn, format: .png, dpi: 72)
        let p = Process()
        p.executableURL = URL(fileURLWithPath: cwebp)
        p.arguments = ["-quiet", "-q", "86", tmpIn.path, "-o", tmpOut.path]
        try p.run(); p.waitUntilExit()
        guard p.terminationStatus == 0 else { throw ScanError.message("cwebp could not make the WebP") }
        return try Data(contentsOf: tmpOut)
    }

    // MARK: WAV (PCM, little endian) with an optional "id3 " chunk

    static func wavData(_ buf: AVAudioPCMBuffer, bits: Int, rate: Int, gain: Float, id3: Data?) -> Data {
        let ch = Int(buf.format.channelCount), frames = Int(buf.frameLength), bytes = bits / 8
        let maxV = Float(bits == 24 ? 8_388_607 : 32_767)
        // written straight into one buffer (appending sample by sample to a Data took seconds on a long 24-bit side)
        var pcm = Data(count: frames * ch * bytes)
        if let data = buf.floatChannelData {
            pcm.withUnsafeMutableBytes { (raw: UnsafeMutableRawBufferPointer) in
                guard let out = raw.baseAddress?.assumingMemoryBound(to: UInt8.self) else { return }
                var o = 0
                for i in 0..<frames {
                    for c in 0..<ch {
                        let v = UInt32(bitPattern: Int32((max(-1, min(1, data[c][i] * gain)) * maxV).rounded()))
                        out[o] = UInt8(truncatingIfNeeded: v); out[o + 1] = UInt8(truncatingIfNeeded: v >> 8)
                        if bytes == 3 { out[o + 2] = UInt8(truncatingIfNeeded: v >> 16) }
                        o += bytes
                    }
                }
            }
        }
        func u32(_ v: Int) -> Data { withUnsafeBytes(of: UInt32(v).littleEndian) { Data($0) } }
        func u16(_ v: Int) -> Data { withUnsafeBytes(of: UInt16(v).littleEndian) { Data($0) } }
        var fmt = Data()
        fmt += u16(1) + u16(ch) + u32(rate) + u32(rate * ch * bytes) + u16(ch * bytes) + u16(bits)
        var body = Data("WAVE".utf8)
        body += Data("fmt ".utf8) + u32(fmt.count) + fmt
        body += Data("data".utf8) + u32(pcm.count) + pcm
        if pcm.count % 2 == 1 { body.append(0) }
        if let id3 {
            body += Data("id3 ".utf8) + u32(id3.count) + id3
            if id3.count % 2 == 1 { body.append(0) }
        }
        return Data("RIFF".utf8) + u32(body.count) + body
    }

    // MARK: ID3v2.4

    static func id3(_ t: Tags) -> Data {
        func syncsafe(_ n: Int) -> Data { Data([UInt8((n >> 21) & 0x7f), UInt8((n >> 14) & 0x7f), UInt8((n >> 7) & 0x7f), UInt8(n & 0x7f)]) }
        func frame(_ id: String, _ payload: Data) -> Data { Data(id.utf8) + syncsafe(payload.count) + Data([0, 0]) + payload }
        func text(_ id: String, _ s: String) -> Data? { s.isEmpty ? nil : frame(id, Data([3]) + Data(s.utf8)) }   // 3 = UTF-8
        var frames = Data()
        for f in [text("TIT2", t.title), text("TPE1", t.artist), text("TALB", t.album), text("TPE2", t.albumArtist), text("TPUB", t.label),
                  text("TDRC", t.year), text("TCON", t.genre), text("TRCK", t.track)].compactMap({ $0 }) { frames += f }
        if !t.comment.isEmpty { frames += frame("COMM", Data([3]) + Data("eng".utf8) + Data([0]) + Data(t.comment.utf8)) }
        if !t.level.isEmpty { frames += frame("TXXX", Data([3]) + Data(levelKey.utf8) + Data([0]) + Data(t.level.utf8) + Data([0])) }   // 0226 (ends with 0: read back by levelNote)
        if let jpg = t.cover {   // front cover
            frames += frame("APIC", Data([3]) + Data("image/jpeg".utf8) + Data([0, 3, 0]) + jpg)
        }
        return Data("ID3".utf8) + Data([4, 0, 0]) + syncsafe(frames.count) + frames
    }

    /// The side's label scan as a square JPEG, 1000 px
    static func cover(from url: URL?) -> Data? {
        guard let url, let src = CGImageSourceCreateWithURL(url as CFURL, nil),
              let img = CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                                                      kCGImageSourceThumbnailMaxPixelSize: 1000] as CFDictionary) else { return nil }
        let side = min(img.width, img.height)
        guard let sq = img.cropping(to: CGRect(x: (img.width - side) / 2, y: (img.height - side) / 2, width: side, height: side)) else { return nil }
        let out = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(out, "public.jpeg" as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, sq, [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary)
        return CGImageDestinationFinalize(dest) ? out as Data : nil
    }
}
