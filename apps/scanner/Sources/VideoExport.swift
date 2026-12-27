import AVFoundation
import CoreGraphics
import CoreVideo
import ImageIO

/// The shape of a clip's video (decision 0251, Gio 2026-12-23), the same table as VIDEO_FORMATS in apps/admin/admin.js.
/// Each clip slot has one tick per format (1:1 = the Video tick of 0177); each ticked format is its own file.
/// 1:1 = the label full frame, at least 3:01 (0235, YouTube). 3:4 and 9:16 = the label at 1368 px (95 % of the 1440 px that
/// Instagram's 3:4 profile grid shows) centred, sides cut, on the grooves of the side's whole-record scan (black without one),
/// as long as the clip (reels over 3 minutes are not recommended).
enum VideoFormat: String, CaseIterable, Identifiable {
    case square = "1:1", portrait = "3:4", vertical = "9:16", landscape = "4:3", wide = "16:9"   // 4:3 = 0327, 16:9 = 0329
    var id: String { rawValue }
    var width: Int { self == .landscape ? 1440 : self == .wide ? 1920 : 1080 }
    var height: Int {
        switch self { case .square, .landscape, .wide: return 1080; case .portrait: return 1440; case .vertical: return 1920 }
    }
    /// the label's side in pixels (4:3, 0327: as tall as the frame, the grooves left and right)
    var photo: Int { self == .square || self == .landscape || self == .wide ? 1080 : 1368 }
    /// Gio 2026-12-23: around the label, the record's grooves instead of black, from the whole-record scan of that side
    /// (Full scan / originals), at the label's scale; black when there is none
    var grooves: Bool { self != .square }
    /// decision 0235: at least 3:01, so YouTube never files the square video as a Short; a shorter clip is followed by
    /// silence while the label stays on screen (same rule as the admin's videos). Only 1:1.
    var minSeconds: Double { self == .square ? 181 : 0 }
    /// end of the file name: <name>.mp4, <name>_3x4.mp4, <name>_9x16.mp4 (as the admin's downloads); side images: <label name>.jpg… (0254)
    var suffix: String {
        switch self { case .square: return ""; case .portrait: return "_3x4"; case .vertical: return "_9x16"; case .landscape: return "_4x3"; case .wide: return "_16x9" }
    }
    /// Rips (0255, Gio 2026-12-23): each shape has its own folder inside Rips/Video, names keep the shape suffix;
    /// the 1:1 videos stay in Video itself (as before). Shop: one flat videos folder.
    func ripsFolder(image: Bool) -> String? {
        let tag: String
        switch self { case .square: tag = "1x1"; case .portrait: tag = "3x4"; case .vertical: tag = "9x16"; case .landscape: tag = "4x3"; case .wide: tag = "16x9" }
        if !image && self == .square { return nil }
        return (image ? "Photos " : "Videos ") + tag
    }
    func ripsDir(_ video: URL, image: Bool) -> URL { ripsFolder(image: image).map { video.appendingPathComponent($0) } ?? video }
    /// tooltip of the format's tick on a clip slot
    var help: String {
        switch self {
        case .square: return "1:1 video for YouTube: the label full frame, at least 3:01"
        case .portrait: return "3:4 video for the Instagram grid: the label big, on the record's grooves"
        case .vertical: return "9:16 video for Reels and Stories: the label big, on the record's grooves"
        case .landscape: return "4:3 landscape video: the label as tall as the frame, the record's grooves left and right"
        case .wide: return "16:9 widescreen video: the label as tall as the frame, the record's grooves left and right"
        }
    }
    /// tooltip of the format's tick on a side image (0254)
    var imageHelp: String {
        switch self {
        case .square: return "1:1 JPG of the label, full frame"
        case .portrait: return "3:4 JPG for the Instagram grid or a reel cover: the label big, on the record's grooves"
        case .vertical: return "9:16 JPG for Stories: the label big, on the record's grooves"
        case .landscape: return "4:3 landscape JPG: the label as tall as the image, the record's grooves left and right"
        case .wide: return "16:9 widescreen JPG: the label as tall as the image, the record's grooves left and right"
        }
    }
    var menuTitle: String {
        switch self {
        case .square: return "1:1 (YouTube)"
        case .portrait: return "3:4 (Instagram grid)"
        case .vertical: return "9:16 (Reels, Stories)"
        case .landscape: return "4:3 (landscape)"
        case .wide: return "16:9 (widescreen)"
        }
    }
}

/// The video of one clip (0177): the label crop of its side, still, with the clip audio, in one of VideoFormat (0251).
/// H.264 at 30 fps + AAC (sizes 0253: 1.5 Mbit/s, a key frame every 10 s, AAC 192 kbit/s as the admin's server videos). Same trim and same +8 dB boost as the MP3 (0157).
enum VideoExport {
    static let fps: Int32 = 30

    /// `levelled`: the source is a WAV / MP3 we already wrote (0234), so it has the +8 dB: never boosted twice (as 0226)
    /// `whole`: the whole-record scan of the same scan as `label` (0251), drawn behind it (3:4, 9:16)
    static func write(source: URL, trimStart: Double, trimEnd: Double = 0, label: URL, whole: URL? = nil, to out: URL, format: VideoFormat, levelled: Bool = false) throws {
        try write(parts: [Part(source: source, trimStart: trimStart, trimEnd: trimEnd, levelled: levelled, label: label, whole: whole)], to: out, format: format)
    }

    /// One clip of a video: the A+B video (0328, as the admin's 0191) has two, each on its own label, with a hard cut
    struct Part { let source: URL; var trimStart: Double = 0; var trimEnd: Double = 0; var levelled = false; let label: URL; var whole: URL? = nil }

    /// A clip, trimmed and boosted (unless levelled), in `fmt` when given (the A+B's second clip in the first one's format)
    static func clipBuffer(_ p: Part, as target: AVAudioFormat? = nil) throws -> AVAudioPCMBuffer {
        let file = try AVAudioFile(forReading: p.source)
        let fmt = file.processingFormat, rate = fmt.sampleRate
        file.framePosition = min(AVAudioFramePosition(p.trimStart * rate), file.length)
        let stop = p.trimEnd > 0 ? min(AVAudioFramePosition(p.trimEnd * rate), file.length) : file.length
        let count = AVAudioFrameCount(max(0, stop - file.framePosition))
        guard count > 0, var buf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: count) else { throw ScanError.message("The clip is empty") }
        try file.read(into: buf, frameCount: count)
        let gain: Float = p.levelled || AudioExport.levelNote(of: p.source) != nil ? 1 : AudioExport.boost(buf)
        if let target, target.sampleRate != fmt.sampleRate || target.channelCount != fmt.channelCount {
            guard let conv = AVAudioConverter(from: fmt, to: target),
                  let out = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: AVAudioFrameCount((Double(count) * target.sampleRate / rate).rounded(.up)) + 1024)
            else { throw ScanError.message("Cannot convert \(p.source.lastPathComponent)") }
            var fed = false, err: NSError?; let input = buf
            conv.convert(to: out, error: &err) { _, status in
                if fed { status.pointee = .endOfStream; return nil }
                fed = true; status.pointee = .haveData; return input
            }
            if let err { throw err }
            buf = out
        }
        if gain != 1, let d = buf.floatChannelData {
            for ch in 0..<Int(buf.format.channelCount) { for i in 0..<Int(buf.frameLength) { d[ch][i] *= gain } }
        }
        return buf
    }

    static func write(parts: [Part], to out: URL, format: VideoFormat) throws {
        let width = format.width, height = format.height, photo = format.photo
        guard let first = parts.first else { throw ScanError.message("No clip") }

        // the clips, trimmed and boosted one by one, back to back, as a plain WAV the writer can read
        var bufs: [AVAudioPCMBuffer] = [try clipBuffer(first)]
        let fmt = bufs[0].format, rate = fmt.sampleRate
        for p in parts.dropFirst() { bufs.append(try clipBuffer(p, as: fmt)) }
        let total = bufs.reduce(AVAudioFrameCount(0)) { $0 + $1.frameLength }
        guard let buf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: total), let dst = buf.floatChannelData else { throw ScanError.message("The clip is empty") }
        var at = 0, ends: [Double] = []
        for b in bufs {
            guard let src = b.floatChannelData else { continue }
            for ch in 0..<Int(fmt.channelCount) { (dst[ch] + at).update(from: src[ch], count: Int(b.frameLength)) }
            at += Int(b.frameLength); ends.append(Double(at) / rate)
        }
        buf.frameLength = total
        let tmpWAV = FileManager.default.temporaryDirectory.appendingPathComponent("zanza-\(UUID().uuidString).wav")
        defer { try? FileManager.default.removeItem(at: tmpWAV) }
        let padded = try withSilence(buf, upTo: AVAudioFrameCount((format.minSeconds * rate).rounded(.up)))
        try AudioExport.wavData(padded, bits: 16, rate: Int(rate), gain: 1, id3: nil).write(to: tmpWAV)
        let duration = Double(padded.frameLength) / rate
        let channels = Int(fmt.channelCount)

        // reader: the WAV as PCM
        let asset = AVURLAsset(url: tmpWAV)
        guard let track = asset.tracks(withMediaType: .audio).first else { throw ScanError.message("No audio in the clip") }
        let reader = try AVAssetReader(asset: asset)
        let pcm = AVAssetReaderTrackOutput(track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM])
        reader.add(pcm)

        // writer: written next to the target under a temporary name, then moved over it (never a half file, 0143)
        try FileManager.default.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
        let tmp = out.deletingLastPathComponent().appendingPathComponent(".\(out.deletingPathExtension().lastPathComponent).part.mp4")
        try? FileManager.default.removeItem(at: tmp)
        let writer = try AVAssetWriter(outputURL: tmp, fileType: .mp4)
        let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 1_500_000, AVVideoMaxKeyFrameIntervalKey: Int(fps) * 10,
                                              AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
        video.expectsMediaDataInRealTime = false
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: width,
            kCVPixelBufferHeightKey as String: height])
        let audio = AVAssetWriterInput(mediaType: .audio, outputSettings: [
            AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: min(rate, 48_000), AVNumberOfChannelsKey: min(channels, 2),   // AAC tops out at 48 kHz
            AVEncoderBitRateKey: channels == 1 ? 128_000 : 192_000])
        audio.expectsMediaDataInRealTime = false
        writer.add(video); writer.add(audio)

        guard reader.startReading() else { throw reader.error ?? ScanError.message("Cannot read the clip") }
        guard writer.startWriting() else { throw writer.error ?? ScanError.message("Cannot write the video") }
        writer.startSession(atSourceTime: .zero)
        // one still frame per clip, the last one held through the silence (0235)
        let stills: [CVPixelBuffer] = try parts.map { p in
            guard let image = squareImage(p.label, side: photo) else { throw ScanError.message("Cannot read \(p.label.lastPathComponent)") }
            let grooves = format.grooves ? p.whole.flatMap { groovesImage($0, label: p.label, photo: photo) } : nil
            guard let px = pixelBuffer(image, grooves: grooves, format: format, photo: photo) else { throw ScanError.message("Cannot draw the label") }
            return px
        }
        let cuts = ends.map { Int64(($0 * Double(fps)).rounded()) }
        func pixels(at frame: Int64) -> CVPixelBuffer { stills[cuts.firstIndex { frame < $0 } ?? stills.count - 1] }

        // the same still frame 30 times a second and the audio, each input fed on its own queue when the writer asks for it:
        // the writer interleaves by time, so feeding both from one loop can wait forever on the input it is not asking for
        let frames = Int64(max(1, (duration * Double(fps)).rounded(.up)))
        var frame: Int64 = 0
        let group = DispatchGroup()
        group.enter(); group.enter()
        video.requestMediaDataWhenReady(on: DispatchQueue(label: "zanza.video.frames")) {
            while video.isReadyForMoreMediaData {
                if frame >= frames || writer.status != .writing { video.markAsFinished(); group.leave(); return }
                if !adaptor.append(pixels(at: frame), withPresentationTime: CMTime(value: frame, timescale: fps)) { video.markAsFinished(); group.leave(); return }
                frame += 1
            }
        }
        audio.requestMediaDataWhenReady(on: DispatchQueue(label: "zanza.video.audio")) {
            while audio.isReadyForMoreMediaData {
                guard writer.status == .writing, let sample = pcm.copyNextSampleBuffer(), audio.append(sample) else {
                    audio.markAsFinished(); group.leave(); return
                }
            }
        }
        group.wait()
        if writer.status == .failed { reader.cancelReading(); try? FileManager.default.removeItem(at: tmp); throw writer.error ?? ScanError.message("Could not write \(out.lastPathComponent)") }
        writer.endSession(atSourceTime: CMTime(seconds: duration, preferredTimescale: 600))
        let done = DispatchSemaphore(value: 0)
        writer.finishWriting { done.signal() }
        done.wait()
        guard writer.status == .completed else {
            try? FileManager.default.removeItem(at: tmp)
            throw writer.error ?? ScanError.message("Could not write \(out.lastPathComponent)")
        }
        if FileManager.default.fileExists(atPath: out.path) { _ = try FileManager.default.replaceItemAt(out, withItemAt: tmp) }
        else { try FileManager.default.moveItem(at: tmp, to: out) }
    }

    /// The clip followed by silence up to `frames` (0235); a clip already that long is returned as it is
    static func withSilence(_ buf: AVAudioPCMBuffer, upTo frames: AVAudioFrameCount) throws -> AVAudioPCMBuffer {
        guard buf.frameLength < frames else { return buf }
        guard let out = AVAudioPCMBuffer(pcmFormat: buf.format, frameCapacity: frames),
              let src = buf.floatChannelData, let dst = out.floatChannelData else { throw ScanError.message("Cannot pad the clip") }
        out.frameLength = frames
        let n = Int(buf.frameLength), total = Int(frames)
        for ch in 0..<Int(buf.format.channelCount) {
            dst[ch].update(from: src[ch], count: n)
            (dst[ch] + n).update(repeating: 0, count: total - n)
        }
        return out
    }

    /// The label scan, centre square, at most `side` px (the crop is already square: 3.8" or 4", 0153)
    static func squareImage(_ url: URL, side: Int) -> CGImage? {
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
              let img = CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                                                      kCGImageSourceCreateThumbnailWithTransform: true,
                                                                      kCGImageSourceThumbnailMaxPixelSize: side] as CFDictionary) else { return nil }
        let s = min(img.width, img.height)
        return img.cropping(to: CGRect(x: (img.width - s) / 2, y: (img.height - s) / 2, width: s, height: s))
    }

    /// The whole-record scan, centre square, at the size where its label is `photo` px: the label and the whole record
    /// of a scan are cut from the same image at the same scale (AppModel, 0153), so label px ÷ whole px is their ratio
    /// → the image and the side it is drawn at (the file may be smaller: never upscaled when read, drawn larger)
    static func groovesImage(_ whole: URL, label: URL, photo: Int) -> (image: CGImage, side: Int)? {
        func size(_ u: URL) -> Int? {
            guard let src = CGImageSourceCreateWithURL(u as CFURL, nil),
                  let p = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any],
                  let w = p[kCGImagePropertyPixelWidth] as? Int, let h = p[kCGImagePropertyPixelHeight] as? Int else { return nil }
            return min(w, h)
        }
        guard let ls = size(label), let ws = size(whole), ls > 0, ws > ls else { return nil }
        let side = Int((Double(photo) * Double(ws) / Double(ls)).rounded())
        return squareImage(whole, side: side).map { ($0, side) }
    }

    /// A side image (0254): the label in one of the shapes, the same picture as that shape's video (label, grooves), as a JPG
    /// for a reel cover or an image post. Written under a temporary name, then moved over.
    static func writeStill(label: URL, whole: URL? = nil, to out: URL, format: VideoFormat) throws {
        guard let still = stillImage(label: label, whole: whole, format: format) else { throw ScanError.message("Cannot read \(label.lastPathComponent)") }
        try FileManager.default.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
        let tmp = out.deletingLastPathComponent().appendingPathComponent(".\(out.deletingPathExtension().lastPathComponent).part.jpg")
        try? FileManager.default.removeItem(at: tmp)
        guard let dest = CGImageDestinationCreateWithURL(tmp as CFURL, "public.jpeg" as CFString, 1, nil) else { throw ScanError.message("Cannot write \(out.lastPathComponent)") }
        CGImageDestinationAddImage(dest, still, [kCGImageDestinationLossyCompressionQuality: 0.92] as CFDictionary)
        guard CGImageDestinationFinalize(dest) else { try? FileManager.default.removeItem(at: tmp); throw ScanError.message("Cannot write \(out.lastPathComponent)") }
        if FileManager.default.fileExists(atPath: out.path) { _ = try FileManager.default.replaceItemAt(out, withItemAt: tmp) }
        else { try FileManager.default.moveItem(at: tmp, to: out) }
    }

    /// The picture of a side image / video frame (0254), also the Images tab's preview
    static func stillImage(label: URL, whole: URL? = nil, format: VideoFormat) -> CGImage? {
        let photo = format.photo
        guard let image = squareImage(label, side: photo) else { return nil }
        let grooves = format.grooves ? whole.flatMap { groovesImage($0, label: label, photo: photo) } : nil
        guard let pb = pixelBuffer(image, grooves: grooves, format: format, photo: photo) else { return nil }
        CVPixelBufferLockBaseAddress(pb, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
        return CGContext(data: CVPixelBufferGetBaseAddress(pb), width: format.width, height: format.height, bitsPerComponent: 8,
                         bytesPerRow: CVPixelBufferGetBytesPerRow(pb), space: CGColorSpace(name: CGColorSpace.sRGB)!,
                         bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)?.makeImage()
    }

    /// The image drawn into one BGRA buffer, reused for every frame: `photo` px square, centred on black or on the
    /// grooves of its whole record (1:1: full frame)
    static func pixelBuffer(_ image: CGImage, grooves: (image: CGImage, side: Int)? = nil, format: VideoFormat, photo: Int) -> CVPixelBuffer? {
        let width = format.width, height = format.height
        var pb: CVPixelBuffer?
        CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_32BGRA,
                            [kCVPixelBufferCGImageCompatibilityKey: true, kCVPixelBufferCGBitmapContextCompatibilityKey: true] as CFDictionary, &pb)
        guard let pb else { return nil }
        CVPixelBufferLockBaseAddress(pb, [])
        defer { CVPixelBufferUnlockBaseAddress(pb, []) }
        guard let ctx = CGContext(data: CVPixelBufferGetBaseAddress(pb), width: width, height: height, bitsPerComponent: 8,
                                  bytesPerRow: CVPixelBufferGetBytesPerRow(pb), space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                  bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue) else { return nil }
        ctx.setFillColor(CGColor(gray: 0, alpha: 1))
        ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
        ctx.interpolationQuality = .high
        if let g = grooves { ctx.draw(g.image, in: CGRect(x: (width - g.side) / 2, y: (height - g.side) / 2, width: g.side, height: g.side)) }
        ctx.draw(image, in: CGRect(x: (width - photo) / 2, y: (height - photo) / 2, width: photo, height: photo))
        return pb
    }
}
