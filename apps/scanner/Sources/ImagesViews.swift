import SwiftUI
import AppKit

/// Images tab (0254, Gio 2026-12-23): the label of each side as a JPG in the video shapes (1:1, 3:4, 9:16), for a reel
/// cover, a carousel post or Stories. One tick per side per shape, independent of the clips and their videos; a ticked
/// image is made and kept up to date by itself (0144), unticking moves it to the Trash with Undo. Kept apart from the
/// rest of the Scanner on purpose: Gio may remove it later.
struct ImagesPanel: View {
    @EnvironmentObject var model: AppModel
    @ObservedObject var drafts: DraftSession
    @StateObject private var previews = ImagePreviews()
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if drafts.draft == nil {
                    Text(drafts.isArchive ? "Pick a record on the left" : "Pick a draft on the left").bodyStyle(14, color: Theme.textModerate)
                } else {
                    ForEach([1, 2], id: \.self) { role in
                        if let s = model.sideScans(role) { side(s) }
                    }
                }
            }
            .padding(24)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    func side(_ s: (target: ImageTarget, label: URL?, whole: URL?)) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(s.target.label).labelStyle(12)
            HStack(alignment: .bottom, spacing: 16) {
                ForEach(VideoFormat.allCases) { f in
                    VStack(alignment: .leading, spacing: 8) {
                        let w: CGFloat = 104, h = w * CGFloat(f.height) / CGFloat(f.width)
                        ZStack {
                            if let label = s.label, let img = previews.image(label: label, whole: s.whole, format: f) {
                                Image(decorative: img, scale: 1).resizable().scaledToFit()
                            } else if s.label != nil {
                                Rectangle().fill(Theme.surfaceSubtle)
                            } else {
                                Rectangle().strokeBorder(Theme.textModerate, style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                                Text("Not scanned").bodyStyle(12, color: Theme.textModerate)
                            }
                        }
                        .frame(width: w, height: h)
                        Toggle(isOn: Binding(get: { model.wantsImage(s.target.name, format: f) },
                                             set: { model.setImage($0, format: f, image: s.target.name) })) {
                            Text(f.rawValue).bodyStyle(12)
                        }
                        .toggleStyle(.checkbox)
                        .help(f.imageHelp)
                    }
                }
            }
        }
        .foregroundColor(Theme.textStrong)
    }
}

/// Right column of the Images tab: the record, where the images go, and how they are named
struct ImagesColumn: View {
    @EnvironmentObject var model: AppModel
    @ObservedObject var drafts: DraftSession
    @ObservedObject var jobs: JobQueue
    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            DraftHead(drafts: drafts)
            VStack(alignment: .leading, spacing: 16) {
                Text("Images · automatic").labelStyle(12)
                if drafts.isArchive {
                    FolderField(title: "Rips folder", url: drafts.archive.folder) { model.chooseArchiveFolder() }
                } else {
                    FolderField(title: "Images to (same folder as the videos)", url: model.videoFolder) { model.chooseExportFolder(.video) }
                }
                Text("Each ticked shape is a JPG of that side's label, the same picture as the video in that shape: 1:1 the label full frame, 3:4 and 9:16 the label big on the record's grooves, 4:3 and 16:9 the label as tall as the image with the grooves left and right (grooves from the whole-record scan). Named as the label: <name>.jpg, <name>_3x4.jpg, <name>_9x16.jpg, <name>_4x3.jpg, <name>_16x9.jpg\(drafts.isArchive ? ", in \(drafts.archive.folder.lastPathComponent)/Video/Photos 1x1, Photos 3x4, Photos 9x16, Photos 4x3, Photos 16x9" : ""). Rescanning a label remakes its images; unticking moves the image to the Trash.")
                    .bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
        }
        .padding(24)
        .frame(maxHeight: .infinity, alignment: .top)
    }
}

/// The Images tab's previews, drawn off the main thread once per label / whole scan / shape (and again when a scan changes)
@MainActor
final class ImagePreviews: ObservableObject {
    @Published private var images: [String: CGImage] = [:]
    private var pending: Set<String> = []
    func image(label: URL, whole: URL?, format: VideoFormat) -> CGImage? {
        func stamp(_ u: URL?) -> String {
            guard let u else { return "" }
            let d = (try? FileManager.default.attributesOfItem(atPath: u.path)[.modificationDate]) as? Date
            return u.path + ":" + String(d?.timeIntervalSince1970 ?? 0)
        }
        let key = [format.rawValue, stamp(label), stamp(whole)].joined(separator: "|")
        if let i = images[key] { return i }
        if !pending.contains(key) {
            pending.insert(key)
            Task.detached(priority: .userInitiated) {
                let img = VideoExport.stillImage(label: label, whole: whole, format: format)
                await MainActor.run { self.pending.remove(key); if let img { self.images[key] = img } }
            }
        }
        return nil
    }
}
