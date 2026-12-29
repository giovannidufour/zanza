import SwiftUI

/// Videos tab (0341, Gio 2026-12-28): one video from the record's clips in the order Gio picks (A+B as the admin's 0191,
/// B+A, A alone, A+C, C+A+B…), each clip on the label of its side, hard cuts, in one VideoFormat, made with Make video.
/// The Samples tab keeps its per-clip ticks (automatic); this tab is made on request, not kept in sync.
struct VideosPanel: View {
    @EnvironmentObject var model: AppModel
    @ObservedObject var drafts: DraftSession
    /// draft id → the clips picked, in order (slot names); nil = the default order (first of side A, then first of side B)
    @State private var picked: [String: [String]] = [:]
    @State private var format = VideoFormat.square

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if let d = drafts.draft {
                    let all = model.combinedCandidates()
                    let order = (picked[d.id] ?? model.combinedDefaults()).filter { n in all.contains { $0.name == n } }
                    if all.isEmpty {
                        Text("No clip ready: assign a clip in Samples (or write one) and scan the label of its side.")
                            .bodyStyle(14, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true)
                    } else {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Clips in the video").labelStyle(12)
                            ForEach(Array(order.enumerated()), id: \.offset) { i, name in
                                if let slot = all.first(where: { $0.name == name }) { row(i, slot, order, d.id) }
                            }
                            if order.isEmpty { Text("No clip yet: add one below.").bodyStyle(13, color: Theme.textModerate) }
                            Menu("Add clip") {
                                ForEach(all, id: \.name) { s in
                                    Button("\(s.label), \(clipFileName(s.name))") { picked[d.id] = order + [s.name] }
                                }
                            }
                            .menuStyle(.borderlessButton).fixedSize()
                        }
                        Picker("Format", selection: $format) { ForEach(VideoFormat.allCases) { Text($0.menuTitle).tag($0) } }
                            .frame(maxWidth: 320)
                        HStack(spacing: 12) {
                            Button("Make video") { model.makeVideo(order, format: format) }
                                .buttonStyle(ZButtonStyle(primary: true)).disabled(order.isEmpty)
                            if picked[d.id] != nil {
                                Button("Reset to A+B") { picked[d.id] = nil }.buttonStyle(ZButtonStyle(primary: false))
                            }
                        }
                        if !order.isEmpty {
                            let slots = order.compactMap { n in all.first { $0.name == n } }
                            Text("File: \(model.combinedURL(slots, format).lastPathComponent)").bodyStyle(12, color: Theme.textModerate)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                } else {
                    Text(drafts.isArchive ? "Pick a record on the left for its clips" : "Pick a draft on the left for its clips").bodyStyle(14, color: Theme.textModerate)
                }
                Rectangle().fill(Theme.divider).frame(height: 1)
                FreeVideoSection(free: model.freeVideo, drafts: drafts)   // 0357: any image + audio, no draft needed
            }
            .padding(24)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .foregroundColor(Theme.textStrong)
    }

    /// `video clip` row: its place, the clip, move up / down, remove
    func row(_ i: Int, _ slot: ClipTarget, _ order: [String], _ id: String) -> some View {
        HStack(spacing: 12) {
            Text("\(i + 1)").labelStyle(12, color: Theme.textModerate).frame(width: 24, alignment: .leading)
            VStack(alignment: .leading, spacing: 2) {
                Text("\(slot.label), Side \(slot.role.prefix(1).uppercased())").labelStyle(10, color: Theme.textModerate)
                Text(clipFileName(slot.name)).bodyStyle(13).fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            Button { move(order, i, -1, id) } label: { Image(systemName: "chevron.up") }.buttonStyle(.plain).disabled(i == 0).help("Move up")
            Button { move(order, i, 1, id) } label: { Image(systemName: "chevron.down") }.buttonStyle(.plain).disabled(i == order.count - 1).help("Move down")
            Button { var o = order; o.remove(at: i); picked[id] = o } label: {
                Image(systemName: "xmark").font(.system(size: 16, weight: .light)).frame(width: 24, height: 24)
            }.buttonStyle(.plain).help("Take it out of the video")
        }
        .padding(.horizontal, 8).padding(.vertical, 6)
        .overlay(Rectangle().stroke(Theme.divider, lineWidth: 1))
    }
    func move(_ order: [String], _ i: Int, _ by: Int, _ id: String) {
        var o = order; o.swapAt(i, i + by); picked[id] = o
    }
}

/// Right column of the Videos tab: the record, where the videos go, and how they are named
struct VideosColumn: View {
    @EnvironmentObject var model: AppModel
    @ObservedObject var drafts: DraftSession
    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            DraftHead(drafts: drafts)
            VStack(alignment: .leading, spacing: 16) {
                Text("Videos: on request").labelStyle(12)
                if drafts.isArchive {
                    FolderField(title: "Rips folder", url: drafts.archive.folder) { model.chooseArchiveFolder() }
                } else {
                    FolderField(title: "Videos to (same folder as the Samples videos)", url: model.videoFolder) { model.chooseExportFolder(.video) }
                }
                Text("One video from the clips above, in that order, each on the label of its side with a hard cut (3:4, 9:16, 4:3 and 16:9 on the record's grooves). Starts as the admin's A+B: the first clip of side A, then the first of side B. Made when you click Make video, not kept up to date: click again after a change. Shop names: <sku>_a1-b1_<slug>.mp4 plus the shape (_3x4, _9x16, _4x3, _16x9)\(drafts.isArchive ? "; Rips: <first clip> (A1+B1).mp4 in the shape's folder of Video" : ""). The per-clip videos stay in Samples. From an image and an audio file: the image is a 7\" scan cut to the whole record, its centre 3.8\" is the label; the audio is used as it is (no trim, no boost, no level); named as the audio file plus the shape, in \(drafts.isArchive ? "Rips/Video and its shape folders" : "Free videos inside the videos folder").")
                    .bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
        }
        .padding(24)
        .frame(maxHeight: .infinity, alignment: .top)
    }
}
