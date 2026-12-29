import SwiftUI
import AppKit
import UniformTypeIdentifiers

/// Video from an image and an audio file (decision 0357, Gio 2026-12-29): any audio file on the label of any 7" whole-record
/// scan, without a draft or a clip. The image is always a 7" scan cut to the whole record (the 180 mm square of 0153,
/// centred on the spindle hole), so the label is its centre square of 96.52 mm (3.8", 0153), cut here; the grooves around
/// it in 3:4, 9:16, 4:3, 16:9 are the image itself, exactly as the clips' videos (0251). The audio is used as it is: no
/// trim, no +8 dB (0157), no level (Gio: "nessun tipo di modifica sul volume"); 1:1 keeps the silence up to 3:01 (0235).
final class FreeVideo: ObservableObject {
    /// 7" whole-record square (SizePreset.record7.sideMM) and its label square (labelMM)
    static let wholeMM: CGFloat = 180, labelMM: CGFloat = 96.52

    @Published var image: URL? { didSet { if image != oldValue { cutLabel() } } }
    @Published var audio: URL?
    /// the label cut from `image`, a temporary PNG at the scan's own resolution (so label px ÷ image px = 96.52 ÷ 180)
    @Published private(set) var label: URL?
    @Published var error: String?
    @Published var formats: Set<String> = Set((UserDefaults.standard.stringArray(forKey: "freeVideoFormats") ?? [VideoFormat.square.rawValue])) {
        didSet { UserDefaults.standard.set(Array(formats), forKey: "freeVideoFormats") }
    }

    /// `<audio name><shape suffix>.mp4`, as the clips' videos
    func name(_ f: VideoFormat) -> String? { audio.map { $0.deletingPathExtension().lastPathComponent + f.suffix + ".mp4" } }

    private func cutLabel() {
        label = nil; error = nil
        guard let image else { return }
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("zanza-free-video", isDirectory: true)
        let out = dir.appendingPathComponent(UUID().uuidString + ".png")
        DispatchQueue.global(qos: .userInitiated).async {
            let ok = (try? FreeVideo.writeLabel(from: image, to: out)) != nil
            DispatchQueue.main.async {
                guard self.image == image else { return }
                if ok { self.label = out } else { self.error = "Cannot read \(image.lastPathComponent)" }
            }
        }
    }

    /// The centre square of a 7" whole-record scan that is its 3.8" label, cut without resampling
    static func writeLabel(from whole: URL, to out: URL) throws {
        guard let src = CGImageSourceCreateWithURL(whole as CFURL, nil),
              let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { throw ScanError.message("Cannot read \(whole.lastPathComponent)") }
        let s = min(img.width, img.height)
        let side = Int((CGFloat(s) * labelMM / wholeMM).rounded())
        let rect = CGRect(x: (img.width - side) / 2, y: (img.height - side) / 2, width: side, height: side)
        guard let crop = img.cropping(to: rect) else { throw ScanError.message("Cannot cut the label") }
        try FileManager.default.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
        guard let dest = CGImageDestinationCreateWithURL(out as CFURL, UTType.png.identifier as CFString, 1, nil) else { throw ScanError.message("Cannot write the label") }
        CGImageDestinationAddImage(dest, crop, nil)
        guard CGImageDestinationFinalize(dest) else { throw ScanError.message("Cannot write the label") }
    }

    /// One job per ticked shape, each its own file in `dir(format)`; a file already there is made again over it
    func make(jobs: JobQueue, dir: @escaping (VideoFormat) -> URL) {
        guard let image, let audio, let label else { return }
        for f in VideoFormat.allCases where formats.contains(f.rawValue) {
            guard let file = name(f) else { continue }
            let out = dir(f).appendingPathComponent(file)
            let part = VideoExport.Part(source: audio, levelled: true, label: label, whole: image)   // levelled = gain 1, never boosted
            jobs.enqueue(draftID: "free-video", sku: audio.deletingPathExtension().lastPathComponent, kind: .export) { progress in
                progress(0, "video \(f.rawValue)")
                try VideoExport.write(parts: [part], to: out, format: f)
                return ("Made video \(f.rawValue): \(out.lastPathComponent)", out.deletingLastPathComponent())
            }
        }
    }

    func choose(_ kind: UTType) {
        let p = NSOpenPanel()
        p.canChooseFiles = true; p.canChooseDirectories = false; p.allowsMultipleSelection = false
        p.allowedContentTypes = [kind]
        p.message = kind == .image ? "A 7\" scan cut to the whole record (not to the label)" : "The audio of the video, used as it is"
        if p.runModal() == .OK, let u = p.url { if kind == .image { image = u } else { audio = u } }
    }
}

/// Videos tab, `free video` section (0357): image + audio → one video per ticked shape
struct FreeVideoSection: View {
    @EnvironmentObject var model: AppModel
    @ObservedObject var free: FreeVideo
    @ObservedObject var drafts: DraftSession
    @StateObject private var previews = ImagePreviews()

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("From an image and an audio file").labelStyle(12)
            HStack(alignment: .top, spacing: 16) {
                field("Image (7\" whole-record scan)", free.image, .image)
                field("Audio (used as it is)", free.audio, .audio)
            }
            if let e = free.error { Text(e).bodyStyle(13, color: Theme.alert) }
            HStack(alignment: .bottom, spacing: 16) {
                ForEach(VideoFormat.allCases) { f in
                    VStack(alignment: .leading, spacing: 8) {
                        let w: CGFloat = 80, h = w * CGFloat(f.height) / CGFloat(f.width)
                        ZStack {
                            if let label = free.label, let img = previews.image(label: label, whole: free.image, format: f) {
                                Image(decorative: img, scale: 1).resizable().scaledToFit()
                            } else {
                                Rectangle().fill(Theme.surfaceSubtle)
                            }
                        }
                        .frame(width: w, height: h)
                        Toggle(isOn: Binding(get: { free.formats.contains(f.rawValue) },
                                             set: { on in if on { free.formats.insert(f.rawValue) } else { free.formats.remove(f.rawValue) } })) {
                            Text(f.rawValue).bodyStyle(12)
                        }
                        .toggleStyle(.checkbox)
                        .help(f.help)
                    }
                }
            }
            Button("Make video") { free.make(jobs: model.jobs, dir: dir) }
                .buttonStyle(ZButtonStyle(primary: true))
                .disabled(free.label == nil || free.audio == nil || free.formats.isEmpty)
            if let first = VideoFormat.allCases.first(where: { free.formats.contains($0.rawValue) }), let n = free.name(first) {
                Text("File: \(n), in \(dir(first).lastPathComponent)").bodyStyle(12, color: Theme.textModerate)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .foregroundColor(Theme.textStrong)
    }

    /// Shop: <videos folder>/Free videos; Rips: Rips/Video and its shape folders (0255)
    func dir(_ f: VideoFormat) -> URL {
        drafts.isArchive ? f.ripsDir(drafts.archive.video, image: false)
                         : model.videoFolder.appendingPathComponent("Free videos", isDirectory: true)
    }

    /// A file field: click to choose, or drop a file on it
    func field(_ title: String, _ url: URL?, _ kind: UTType) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            FieldLabel(text: title)
            Button { free.choose(kind) } label: {
                HStack {
                    Text(url?.lastPathComponent ?? "Choose or drop a file").bodyStyle(16, color: url == nil ? Theme.textModerate : Theme.textStrong).lineLimit(1)
                    Spacer()
                    Text("Change").bodyStyle(14, color: Theme.textModerate)
                }
                .padding(.horizontal, 12).frame(height: 40)
                .background(Theme.surfaceSubtle)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .help(url?.path ?? "")
            .dropDestination(for: URL.self) { urls, _ in
                guard let u = urls.first(where: { UTType(filenameExtension: $0.pathExtension)?.conforms(to: kind) ?? false }) else { return false }
                if kind == .image { free.image = u } else { free.audio = u }
                return true
            }
        }
        .frame(maxWidth: .infinity)
    }
}
