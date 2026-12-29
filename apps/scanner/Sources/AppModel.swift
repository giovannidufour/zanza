import AppKit
import Combine
import SwiftUI

/// The app's state: names to scan, settings, preview and the selection square.
final class AppModel: ObservableObject {
    let scanner = ScannerController()
    /// The admin link (0138): sign in, picked draft, image positions
    let drafts = DraftSession()
    /// The Samples tab (0141)
    let session = SessionModel()
    /// Price and conditions of the drafts (0196)
    let pricing = PricingModel()
    enum Tab { case scans, samples, images, videos, price, info }
    @Published var tab: Tab = .scans { didSet { session.active = tab == .samples; if tab != .samples { session.stop() } } }
    /// Export and Push to admin run here, one at a time, in the background (0143)
    let jobs = JobQueue()
    /// Videos tab: video from an image and an audio file (0357)
    let freeVideo = FreeVideo()
    /// Removal feedback with Undo (0149)
    let toasts = ToastCenter()
    /// What is on disk, read in the background when something changes (rows used to list folders on every redraw)
    /// `rips`: the files of the Rips Label folder (0218, name → size:date); `ripsExported`: MP3 / WAV in the Rips;
    /// `archiveThumbs`: Label A of each Rips record, by record id
    struct DiskIndex { var labels: [String: String] = [:]; var exported: Set<String> = []; var rips: [String: String] = [:]; var ripsExported: Set<String> = []; var archiveThumbs: [String: CGImage] = [:] }
    @Published var disk = DiskIndex()
    func refreshDisk() {
        let labels = folder, wav = wavFolder, mp3 = mp3Folder
        let store = drafts.archive
        let ripsLabels = store.labels, ripsAudio = [store.mp3, store.wav]
        // Label A's name of each record (file-names.js runs here, on the main thread, cached)
        // 0225: Label A, else Label B (a record kept for side B only)
        let labelA: [(String, [String])] = store.records.compactMap { r in store.names(r).map { (r.id.uuidString, Array($0.images.prefix(2).map(\.name))) } }
        diskGeneration += 1
        let generation = diskGeneration
        // one refresh at a time, in order (bug 2026-12-16: at launch many refreshes ran at once, each making every
        // Archive thumbnail again, and the Shop rows showed "0 images" until they were done)
        diskQueue.async {
            guard generation == self.currentGeneration() else { return }   // a newer refresh is queued: skip this one
            let (oldThumbs, oldRips) = DispatchQueue.main.sync { (self.disk.archiveThumbs, self.disk.rips) }
            let fm = FileManager.default
            var idx = DiskIndex()
            // 1. the file lists (fast): published at once, with the thumbnails there are
            for f in (try? fm.contentsOfDirectory(atPath: labels.path)) ?? [] where !f.hasPrefix(".") {
                let a = try? fm.attributesOfItem(atPath: labels.appendingPathComponent(f).path)
                idx.labels[f] = "\((a?[.size] as? Int) ?? 0):\(Int((a?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0))"
            }
            for dir in [wav, mp3] {
                for f in (try? fm.contentsOfDirectory(atPath: dir.path)) ?? [] where f.hasSuffix(".wav") || f.hasSuffix(".mp3") {
                    idx.exported.insert((f as NSString).deletingPathExtension)
                }
            }
            // the Rips folders only: never read by the shop's code (Push, backfill)
            for f in (try? fm.contentsOfDirectory(atPath: ripsLabels.path)) ?? [] where !f.hasPrefix(".") {
                let a = try? fm.attributesOfItem(atPath: ripsLabels.appendingPathComponent(f).path)
                idx.rips[f] = "\((a?[.size] as? Int) ?? 0):\(Int((a?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0))"
            }
            for dir in ripsAudio {
                for f in (try? fm.contentsOfDirectory(atPath: dir.path)) ?? [] where f.hasSuffix(".wav") || f.hasSuffix(".mp3") {
                    idx.ripsExported.insert((f as NSString).deletingPathExtension)
                }
            }
            let byBase = Dictionary(idx.rips.keys.map { (($0 as NSString).deletingPathExtension, $0) }, uniquingKeysWith: { a, _ in a })
            var todo: [(String, String)] = []
            for (id, names) in labelA {   // the row thumbnail, made again only when that file changed
                guard let file = names.lazy.compactMap({ byBase[$0] }).first else { continue }
                if let t = oldThumbs[id], oldRips[file] == idx.rips[file] { idx.archiveThumbs[id] = t } else { todo.append((id, file)) }
            }
            DispatchQueue.main.async { if generation == self.diskGeneration { self.disk = idx; self.diskLoaded = true } }
            // 2. the missing thumbnails (slow), then published again
            guard !todo.isEmpty else { return }
            for (id, file) in todo {
                if let t = DraftSession.thumbnail(ripsLabels.appendingPathComponent(file)) { idx.archiveThumbs[id] = t }
            }
            DispatchQueue.main.async { if generation == self.diskGeneration { self.disk.archiveThumbs = idx.archiveThumbs } }
        }
    }
    private var diskGeneration = 0
    /// false until the first disk read is done: the rows show no counts and no Push yet (not "0", "Push 4")
    @Published var diskLoaded = false
    private let diskQueue = DispatchQueue(label: "disk-index", qos: .utility)
    private func currentGeneration() -> Int { DispatchQueue.main.sync { diskGeneration } }
    private var forward: [AnyCancellable] = []
    /// per draft id: the slot files last pushed to the admin (synced = the same now), 0142
    @Published var pushed: [String: [String]] = (UserDefaults.standard.dictionary(forKey: "pushed") as? [String: [String]]) ?? [:] {
        didSet { UserDefaults.standard.set(pushed, forKey: "pushed") }
    }
    @Published var wavFolder: URL = UserDefaults.standard.url(forKey: "wavFolder")
        ?? FileManager.default.urls(for: .musicDirectory, in: .userDomainMask)[0].appendingPathComponent("Zanza samples/WAV") {
        didSet { UserDefaults.standard.set(wavFolder, forKey: "wavFolder"); refreshDisk(); scheduleSync() }
    }
    @Published var mp3Folder: URL = UserDefaults.standard.url(forKey: "mp3Folder")
        ?? FileManager.default.urls(for: .musicDirectory, in: .userDomainMask)[0].appendingPathComponent("Zanza samples/MP3") {
        didSet { UserDefaults.standard.set(mp3Folder, forKey: "mp3Folder"); refreshDisk(); scheduleSync() }
    }
    /// Square videos of the clips with Video ticked (0177)
    @Published var videoFolder: URL = UserDefaults.standard.url(forKey: "videoFolder")
        ?? FileManager.default.urls(for: .moviesDirectory, in: .userDomainMask)[0].appendingPathComponent("Zanza videos") {
        didSet { UserDefaults.standard.set(videoFolder, forKey: "videoFolder"); scheduleSync() }
    }

    @Published var steps: [ScanStep] = []
    /// Saved scans, shown as thumbnails in the steps
    @Published var thumbs: [UUID: CGImage] = [:]
    @Published var currentID: UUID?
    @Published var fileName = ""
    @Published var caption = "Press Preview: a quick scan of the area of the record"

    @Published var preset: SizePreset = SizePreset(rawValue: UserDefaults.standard.string(forKey: "preset") ?? "") ?? .record7 {
        didSet { UserDefaults.standard.set(preset.rawValue, forKey: "preset"); resetSelectionIfNeeded() }
    }
    @Published var dpi: Int = UserDefaults.standard.object(forKey: "dpi") as? Int ?? 600 {
        didSet { UserDefaults.standard.set(dpi, forKey: "dpi") }
    }
    @Published var format: FileFormat = FileFormat(rawValue: UserDefaults.standard.string(forKey: "format") ?? "") ?? .jpeg {
        didSet { UserDefaults.standard.set(format.rawValue, forKey: "format") }
    }
    @Published var folder: URL = UserDefaults.standard.url(forKey: "folder")
        ?? FileManager.default.urls(for: .picturesDirectory, in: .userDomainMask)[0].appendingPathComponent("Zanza scans") {
        didSet { UserDefaults.standard.set(folder, forKey: "folder"); refreshDisk() }
    }
    /// Where the whole-record originals are archived
    @Published var originalsFolder: URL = UserDefaults.standard.url(forKey: "originalsFolder")
        ?? FileManager.default.urls(for: .picturesDirectory, in: .userDomainMask)[0].appendingPathComponent("Zanza scans/Originals") {
        didSet { UserDefaults.standard.set(originalsFolder, forKey: "originalsFolder") }
    }

    static func dpiSteps(supported: [Int]) -> [Int] {
        let main = [150, 300, 600, 1200, 2400].filter { supported.contains($0) }
        return main.isEmpty ? [150, 300, 600, 1200, 2400] : main
    }
    /// a saved setting not in the list snaps to the nearest step
    static func nearest(_ v: Int, in list: [Int]) -> Int { list.min { abs($0 - v) < abs($1 - v) } ?? v }

    /// angle before the last "Turn by itself", for ⌘Z
    @Published var angleBeforeTurn: CGFloat?
    @Published var turning = false
    /// Grid and "up" figure on the guide while the Turn slider is held
    @Published var turnAids = false
    /// set for one update: the preview animates to the new centre (Center)
    var animateCenter = false

    /// Last preview and the glass area it shows (mm, origin = corner of the glass)
    @Published var preview: CGImage?
    @Published var previewZone = CGRect(x: 0, y: 0, width: 216, height: 297)
    /// Selection square: centre in mm (glass coordinates) and clockwise angle in radians
    @Published var center = CGPoint(x: 108, y: 108)
    @Published var angle: CGFloat = 0

    private var lastClipboard = -1

    init() {
        drafts.app = self
        session.inJob = { [weak self] f in self?.jobs.uses(f) ?? false }
        jobs.onIdle = { [weak self] in self?.session.flushPendingRemovals(); self?.refreshDisk() }
        session.onChange = { [weak self] in self?.scheduleSync() }
        pricing.onTitleChanged = { [weak self] in self?.drafts.search() }
        // draft rows read jobs and session (progress, push state, counts): redraw them when those change
        refreshDisk()
        forward = [jobs.objectWillChange.sink { [weak self] _ in self?.objectWillChange.send() },
                   session.objectWillChange.sink { [weak self] _ in self?.objectWillChange.send() },
                   pricing.objectWillChange.sink { [weak self] _ in self?.objectWillChange.send() },
                   drafts.archive.objectWillChange.sink { [weak self] _ in self?.objectWillChange.send() },
                   drafts.$environment.sink { [weak self] _ in self?.objectWillChange.send() },
                   // the price chip of every listed draft (0196): read the terms of drafts not read yet (never Archive records)
                   drafts.$results.sink { [weak self] list in self?.pricing.load(list.map(\.id).filter { !ArchiveRecord.isArchive($0) }) }]
        previewZone = zone(for: preset)
        center = CGPoint(x: previewZone.midX, y: previewZone.midY)
        // Rips files of the first build get the new names once (0218); --migrate-rips runs it itself to print the report
        if !CommandLine.arguments.contains("--migrate-rips") {
            let report = migrateRips()
            if !report.isEmpty { caption = "Rips renamed, " + report.joined(separator: ", ") }
        }
    }

    var current: ScanStep? { steps.first { $0.id == currentID } }
    var sku: String? { steps.first?.sku }
    /// "gregory isaacs why did you leave", from label A's slug (the names only carry slugs)
    var recordTitle: String? {
        guard let s = (steps.first { $0.role == "1" } ?? steps.first)?.slug, !s.isEmpty else { return nil }
        return s.replacingOccurrences(of: "-", with: " ")
    }
    var sideMM: CGFloat? { preset.sideMM }

    func zone(for preset: SizePreset) -> CGRect {
        let g = scanner.glassMM
        return CGRect(x: 0, y: 0, width: min(preset.zoneMM.width, g.width), height: min(preset.zoneMM.height, g.height))
    }

    private func resetSelectionIfNeeded() {
        let z = zone(for: preset)
        if z != previewZone { previewZone = z; preview = nil; caption = "Press Preview: a quick scan of the area of the record" }
        if preset.sideMM == nil { angle = 0 }
        clampCenter()
    }

    /// The guide's centre stays on the glass
    func clampCenter() {
        center.x = min(max(center.x, previewZone.minX), previewZone.maxX)
        center.y = min(max(center.y, previewZone.minY), previewZone.maxY)
    }

    // MARK: Names

    /// Reads names from the clipboard. `onlyIfNew`: when the app comes to the front, take them only if they changed.
    @discardableResult
    func pasteNames(onlyIfNew: Bool = false) -> Bool {
        let pb = NSPasteboard.general
        if onlyIfNew && pb.changeCount == lastClipboard { return false }
        lastClipboard = pb.changeCount
        guard let text = pb.string(forType: .string) else { return false }
        let found = Names.parse(text)
        guard !found.isEmpty else {
            if !onlyIfNew { caption = "No file names on the clipboard: copy them in the admin (Edit listing → File names)" }
            return false
        }
        if onlyIfNew && found.map(\.name) == steps.map(\.name) { return false }
        if scanner.busy { return false }
        if let sku = found[0].sku, sku == steps.first?.sku {
            // same record: add the new roles (or the new name of a role), keep what is already scanned and ticked
            for f in found {
                if let i = steps.firstIndex(where: { $0.role == f.role }) { if !steps[i].done { steps[i].name = f.name } }
                else { steps.append(f) }
            }
            steps.sort { (Int($0.role) ?? 99) < (Int($1.role) ?? 99) }
            if let s = steps.first(where: { $0.role == found[0].role }) { select(s) }
        } else {
            steps = found
            select(found[0])
        }
        caption = found.count == 1 ? "1 name pasted" : "\(found.count) names pasted"
        return true
    }

    enum ExportKind { case mp3, wav, video }
    func chooseExportFolder(_ kind: ExportKind) {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true; panel.canChooseFiles = false; panel.canCreateDirectories = true
        panel.prompt = "Choose"
        panel.message = kind == .mp3 ? "Folder for the MP3 320" : kind == .wav ? "Folder for the WAV" : "Folder for the videos"
        panel.directoryURL = kind == .mp3 ? mp3Folder : kind == .wav ? wavFolder : videoFolder
        if panel.runModal() == .OK, let u = panel.url {
            switch kind { case .mp3: mp3Folder = u; case .wav: wavFolder = u; case .video: videoFolder = u }
        }
    }

    /// Clips of a draft for its row: assigned in the session or already exported (WAV of that SKU)
    func clipCount(_ d: DraftSummary) -> Int {
        if let r = drafts.record(d.id) {   // Rips: assigned to it, or an MP3 / WAV of one of its clip names
            var names = Set(session.assignments.values.filter { $0.draftID == d.id }.map(\.name))
            for c in drafts.archive.names(r)?.clips ?? [] where disk.ripsExported.contains(c.name) { names.insert(c.name) }
            return names.count
        }
        let sku = d.skuText
        var names = Set(session.assignments.values.filter { $0.sku == sku }.map(\.name))
        for f in disk.exported where f.hasPrefix(sku + "_") {
            let parts = f.split(separator: "_")
            if parts.count > 1, Int(parts[1]) == nil { names.insert(f) }
        }
        return names.count
    }

    // MARK: Automatic export (0144): the exported files mirror each draft's clip assignments

    /// What was last written for a clip slot: the inputs' fingerprint, with/without WAV, complete = tags and cover
    /// `videoHash`: inputs of a video made later from the written file (0234: no session clip)
    /// `formats` (0251): the 3:4 / 9:16 videos made, format raw value → inputs' fingerprint (1:1 stays `video` / `videoHash`)
    struct ExportRecord: Codable { var hash: String; var wav: Bool; var complete: Bool; var missing: String?; var video: Bool? = false; var videoHash: String? = nil
        var formats: [String: String]? = nil }
    @Published var exports: [String: ExportRecord] = {   // slot name → record
        (UserDefaults.standard.data(forKey: "exports").flatMap { try? JSONDecoder().decode([String: ExportRecord].self, from: $0) }) ?? [:]
    }() { didSet { UserDefaults.standard.set(try? JSONEncoder().encode(exports), forKey: "exports") } }
    /// 0234: the Video tick of a slot that has only its written WAV / MP3 (session clip gone, days later): slot name → ticked.
    /// Not set = ticked if a video was already made for it.
    @Published var writtenVideo: [String: Bool] = {
        (UserDefaults.standard.data(forKey: "writtenVideo").flatMap { try? JSONDecoder().decode([String: Bool].self, from: $0) }) ?? [:]
    }() { didSet { UserDefaults.standard.set(try? JSONEncoder().encode(writtenVideo), forKey: "writtenVideo") } }
    func wantsWrittenVideo(_ name: String) -> Bool { writtenVideo[name] ?? (exports[name]?.video ?? false) }
    func setWrittenVideo(_ on: Bool, slot name: String) { writtenVideo[name] = on; scheduleSync() }
    /// 0251: the 3:4 / 9:16 ticks of a slot that has only its written files: slot name → ticked formats (raw values).
    /// Not set = ticked if that video was already made for it.
    @Published var writtenFormats: [String: [String]] = {
        (UserDefaults.standard.data(forKey: "writtenFormats").flatMap { try? JSONDecoder().decode([String: [String]].self, from: $0) }) ?? [:]
    }() { didSet { UserDefaults.standard.set(try? JSONEncoder().encode(writtenFormats), forKey: "writtenFormats") } }
    func wantsWrittenVideo(_ name: String, format f: VideoFormat) -> Bool {
        if f == .square { return wantsWrittenVideo(name) }
        return writtenFormats[name].map { $0.contains(f.rawValue) } ?? (exports[name]?.formats?[f.rawValue] != nil)
    }
    func setWrittenVideo(_ on: Bool, format f: VideoFormat, slot name: String) {
        if f == .square { setWrittenVideo(on, slot: name); return }
        var set = Set(writtenFormats[name] ?? VideoFormat.allCases.filter { $0 != .square && exports[name]?.formats?[$0.rawValue] != nil }.map(\.rawValue))
        if on { set.insert(f.rawValue) } else { set.remove(f.rawValue) }
        writtenFormats[name] = VideoFormat.allCases.map(\.rawValue).filter { set.contains($0) }
        scheduleSync()
    }
    /// The tick of a format on a slot: from its session clip, or (0234) from its written files
    func wantsVideo(_ name: String, format f: VideoFormat) -> Bool {
        session.clip(assignedTo: name) != nil ? session.wantsVideo(format: f, slot: name) : wantsWrittenVideo(name, format: f)
    }
    func setVideo(_ on: Bool, format f: VideoFormat, slot name: String) {
        if session.clip(assignedTo: name) != nil { session.setVideo(on, format: f, slot: name); scheduleSync() } else { setWrittenVideo(on, format: f, slot: name) }
    }
    /// A slot already written to the folders (MP3 / WAV), from the disk index: no file reads while drawing
    func isWritten(_ name: String) -> Bool { disk.exported.contains(name) || disk.ripsExported.contains(name) }
    private var dirty: Set<String> = []
    private var syncTimer: Timer?

    /// Debounced: rewrite what is out of date for a draft (the open one by default)
    func scheduleSync(_ draftID: String? = nil) {
        guard let id = draftID ?? drafts.draft?.id else { return }
        dirty.insert(id)
        syncTimer?.invalidate()
        syncTimer = Timer.scheduledTimer(withTimeInterval: 0.4, repeats: false) { [weak self] _ in
            guard let self else { return }
            for id in self.dirty where !self.jobs.isActive(id, .export) { self.dirty.remove(id); self.sync(id) }
        }
    }

    private struct Planned { let clip: SessionClip; let slot: ClipTarget; let tags: AudioExport.Tags; let cover: URL?; let wav: Bool; let video: Bool; let hash: String }
    /// A video made by itself, the MP3 / WAV untouched: 1:1 from the file already written (0234, no session clip), or a
    /// 3:4 / 9:16 (0251) from the session clip (its trim, boosted like the MP3) or from the written file (already levelled)
    private struct PlannedVideo { let slot: ClipTarget; let source: URL; var trimStart: Double = 0; var trimEnd: Double = 0; var levelled = true
        let label: URL; let whole: URL?; let format: VideoFormat; let out: URL; let hash: String }
    /// 0254: a side image to make (missing, or older than its label / whole-record scan)
    private struct PlannedImage { let side: String; let label: URL; let whole: URL?; let format: VideoFormat; let out: URL }

    /// Where a clip slot's files go: the shop's MP3 / WAV / video folders, or for a Rips name (no SKU) Rips/Mp3, Wav, Video (0218)
    struct ClipDirs { let mp3: URL; let wav: URL; let video: URL }
    func clipDirs(_ name: String) -> ClipDirs {
        if !isShopName(name) { let a = drafts.archive; return ClipDirs(mp3: a.mp3, wav: a.wav, video: a.video) }
        return ClipDirs(mp3: mp3Folder, wav: wavFolder, video: videoFolder)
    }
    func videoURL(_ name: String) -> URL { clipDirs(name).video.appendingPathComponent(name).appendingPathExtension("mp4") }
    /// 0251: <name>.mp4 (1:1), <name>_3x4.mp4, <name>_9x16.mp4
    func videoURL(_ name: String, _ f: VideoFormat) -> URL { formatDir(name, f, image: false).appendingPathComponent(name + f.suffix).appendingPathExtension("mp4") }
    /// Where a shape goes: Shop = the videos folder; Rips = Video/Videos 3x4, Videos 9x16, Photos 1x1… (0255), 1:1 videos in Video
    func formatDir(_ name: String, _ f: VideoFormat, image: Bool) -> URL {
        let base = clipDirs(name).video
        return isShopName(name) ? base : f.ripsDir(base, image: image)
    }

    // MARK: Side images (0254): per label side, one tick per shape, independent of the clips and videos
    /// label image name (Label A / Label B of a record) → ticked formats (raw values)
    @Published var sideImages: [String: [String]] = {
        (UserDefaults.standard.data(forKey: "sideImages").flatMap { try? JSONDecoder().decode([String: [String]].self, from: $0) }) ?? [:]
    }() { didSet { UserDefaults.standard.set(try? JSONEncoder().encode(sideImages), forKey: "sideImages") } }
    func wantsImage(_ name: String, format f: VideoFormat) -> Bool { sideImages[name]?.contains(f.rawValue) ?? false }
    func setImage(_ on: Bool, format f: VideoFormat, image name: String) {
        var set = Set(sideImages[name] ?? [])
        if on { set.insert(f.rawValue) } else { set.remove(f.rawValue) }
        sideImages[name] = VideoFormat.allCases.map(\.rawValue).filter { set.contains($0) }
        scheduleSync()
    }
    /// The open record's side (1 = A, 2 = B): its label image name, label scan and whole-record scan (Images tab)
    func sideScans(_ role: Int) -> (target: ImageTarget, label: URL?, whole: URL?)? {
        guard let id = drafts.draft?.id, let c = drafts.cache[id], let n = c.names.first(where: { $0.role == role }) else { return nil }
        let fulls = ArchiveRecord.isArchive(id) ? drafts.archive.fullScans : originalsFolder
        return (n, drafts.file(named: n.name, in: drafts.labelsFolder(id)), drafts.file(named: n.name, in: fulls))
    }
    /// <label name>.jpg (1:1), <label name>_3x4.jpg, <label name>_9x16.jpg, in the videos folder (Shop) or Rips/Video
    func imageURL(_ name: String, _ f: VideoFormat) -> URL { formatDir(name, f, image: true).appendingPathComponent(name + f.suffix).appendingPathExtension("jpg") }
    /// "Show in Finder" of an export job
    func exportFolder(_ id: String) -> URL {
        if ArchiveRecord.isArchive(id) { return drafts.archive.mp3 }
        return mp3Folder
    }

    /// Plans the writes of one draft: assigned clips whose inputs changed (or whose files are gone); WAVs and videos unticked go
    private func plan(_ id: String) -> (writes: [Planned], videos: [PlannedVideo], images: [PlannedImage], dropImages: [(String, VideoFormat)], adopt: [(String, String)], dropWAV: [String], dropVideo: [String], dropFormats: [(String, VideoFormat)])? {
        guard let c = drafts.cache[id] else { return nil }
        let sku = c.draft.skuText
        let rec = drafts.record(id)
        if ArchiveRecord.isArchive(id) && rec == nil { return nil }
        let labels = drafts.labelsFolder(id)
        func labelFile(_ role: Int) -> URL? { c.names.first { $0.role == role }.flatMap { drafts.file(named: $0.name, in: labels) } }
        let labelA = labelFile(1), labelB = labelFile(2)
        // 0251: 3:4 and 9:16 put the grooves of the side's whole-record scan (same name in Full scan / the originals folder) around the label
        let fullsFolder = ArchiveRecord.isArchive(id) ? drafts.archive.fullScans : originalsFolder
        func wholeScan(_ slot: ClipTarget) -> URL? {
            let role = slot.role.lowercased().first == "b" ? 2 : 1
            return c.names.first { $0.role == role }.flatMap { drafts.file(named: $0.name, in: fullsFolder) }
        }
        func modStamp(_ u: URL) -> String { (try? FileManager.default.attributesOfItem(atPath: u.path)[.modificationDate] as? Date).map { "\(Int($0.timeIntervalSince1970))" } ?? "" }
        var writes: [Planned] = [], videos: [PlannedVideo] = [], adopt: [(String, String)] = [], dropWAV: [String] = [], dropVideo: [String] = []
        var dropFormats: [(String, VideoFormat)] = []
        for slot in c.clips {
            // 0251: the 3:4 / 9:16 videos, each by itself, from the session clip or else from the written file
            let side = slot.role.lowercased().first == "b" ? labelB : labelA
            let sessionClip = session.clip(assignedTo: slot.name), written = sessionClip == nil ? writtenClip(slot.name) : nil
            for f in VideoFormat.allCases where f != .square {
                let old = exports[slot.name]?.formats?[f.rawValue]
                guard wantsVideo(slot.name, format: f) else { if old != nil { dropFormats.append((slot.name, f)) }; continue }
                guard let label = side, sessionClip != nil || written != nil else { continue }   // never a video without its label
                let whole = wholeScan(slot)
                let source = sessionClip.map { "clip:\($0.file)|\($0.trimStart)|\($0.trimEnd)" } ?? "written:\(written!.path):\(modStamp(written!))"
                let hash = [f.rawValue, source, "\(label.lastPathComponent):\(modStamp(label))",
                            whole.map { "full:\($0.lastPathComponent):\(modStamp($0))" } ?? "", clipDirs(slot.name).video.path].joined(separator: "|")
                let out = videoURL(slot.name, f), there = FileManager.default.fileExists(atPath: out.path)
                // made from the session clip, which is gone now: the file is kept as it is (as 0234 keeps the 1:1)
                if sessionClip == nil, there, old?.hasPrefix(f.rawValue + "|clip:") == true { continue }
                guard old != hash || !there else { continue }
                if let clip = sessionClip {
                    videos.append(PlannedVideo(slot: slot, source: clip.url, trimStart: clip.trimStart, trimEnd: clip.trimEnd, levelled: false,
                                               label: label, whole: whole, format: f, out: out, hash: hash))
                } else if let w = written {
                    videos.append(PlannedVideo(slot: slot, source: w, label: label, whole: whole, format: f, out: out, hash: hash))
                }
            }
            guard let clip = sessionClip else {
                // 0234: no session clip, but the clip is written: its Video tick makes the video from that file
                guard let source = writtenClip(slot.name) else { continue }
                let old = exports[slot.name]
                if wantsWrittenVideo(slot.name) {
                    guard let label = side else { continue }   // never a video without its label
                    let stamp = (try? FileManager.default.attributesOfItem(atPath: source.path)[.modificationDate] as? Date).map { "\(Int($0.timeIntervalSince1970))" } ?? ""
                    let hash = ["written", source.path, stamp, "\(label.lastPathComponent):\(disk.labels[label.lastPathComponent] ?? disk.rips[label.lastPathComponent] ?? "")",
                                clipDirs(slot.name).video.path].joined(separator: "|")
                    let there = FileManager.default.fileExists(atPath: videoURL(slot.name).path)
                    // a video made with the session clip (0177) is kept as it is: only a later change remakes it
                    if there && old?.video == true && old?.videoHash == nil { adopt.append((slot.name, hash)); continue }
                    if old?.videoHash != hash || !there {
                        videos.append(PlannedVideo(slot: slot, source: source, label: label, whole: nil, format: .square, out: videoURL(slot.name), hash: hash))
                    }
                } else if old?.video == true { dropVideo.append(slot.name) }
                continue
            }
            let wav = session.wantsWAV(slot: slot.name), video = session.wantsVideo(slot: slot.name)
            var t = AudioExport.Tags()
            t.title = slot.title ?? ""; t.artist = slot.artist ?? ""
            t.album = c.tags?.album ?? c.draft.title; t.albumArtist = c.tags?.album_artist ?? ""
            t.label = c.tags?.label ?? ""; t.year = c.tags?.year.map(String.init) ?? ""
            // comment: the SKU, or for an Archive record the date it was added (0218)
            t.genre = (c.tags?.genres ?? []).joined(separator: ", "); t.track = slot.label; t.comment = rec?.added ?? sku
            let dirs = clipDirs(slot.name)
            let coverStamp = side.map { "\($0.lastPathComponent):\(disk.labels[$0.lastPathComponent] ?? "")" } ?? "none"
            let hash = [clip.file, "\(clip.trimStart)", "\(clip.trimEnd)", t.title, t.artist, t.album, t.albumArtist, t.label,
                        t.year, t.genre, t.track, t.comment, coverStamp, wav ? "wav" : "", dirs.mp3.path, dirs.wav.path,
                        video ? "video:" + dirs.video.path : ""].joined(separator: "|")
            let mp3 = dirs.mp3.appendingPathComponent(slot.name).appendingPathExtension("mp3")
            let old = exports[slot.name]
            let videoGone = video && side != nil && !FileManager.default.fileExists(atPath: videoURL(slot.name).path)
            if old?.hash != hash || !FileManager.default.fileExists(atPath: mp3.path) || videoGone {
                writes.append(Planned(clip: clip, slot: slot, tags: t, cover: side, wav: wav, video: video, hash: hash))
            }
            if !wav, old?.wav == true { dropWAV.append(slot.name) }
            if !video, old?.video == true { dropVideo.append(slot.name) }
        }
        // 0254: the side images, by themselves: made when missing or older than their scans, unticked ones to the Trash
        var images: [PlannedImage] = [], dropImages: [(String, VideoFormat)] = []
        func modDate(_ u: URL) -> Date? { (try? FileManager.default.attributesOfItem(atPath: u.path)[.modificationDate]) as? Date }
        for role in [1, 2] {
            guard let n = c.names.first(where: { $0.role == role }) else { continue }
            let label = role == 1 ? labelA : labelB
            let whole = c.names.first { $0.role == role }.flatMap { drafts.file(named: $0.name, in: fullsFolder) }
            for f in VideoFormat.allCases {
                let out = imageURL(n.name, f), made = modDate(out)
                guard wantsImage(n.name, format: f) else { if made != nil { dropImages.append((n.name, f)) }; continue }
                guard let label else { continue }   // never an image without its label
                let inputs = [label] + (f.grooves ? [whole].compactMap { $0 } : [])
                if made == nil || inputs.contains(where: { (modDate($0) ?? .distantPast) > made! }) {
                    images.append(PlannedImage(side: n.label, label: label, whole: f.grooves ? whole : nil, format: f, out: out))
                }
            }
        }
        return (writes, videos, images, dropImages, adopt, dropWAV, dropVideo, dropFormats)
    }

    func sync(_ id: String) {
        guard let p = plan(id), let c = drafts.cache[id] else { return }
        for name in p.dropWAV {   // WAV unticked: that WAV goes to the Trash, the toast offers Undo
            var t = Trashed()
            t.trash(clipDirs(name).wav.appendingPathComponent(name).appendingPathExtension("wav"))
            let old = exports[name]
            exports[name]?.wav = false
            let label = c.clips.first { $0.name == name }?.label ?? name
            if !t.moves.isEmpty {
                toasts.show("\(label) WAV moved to Trash") { [weak self] in
                    guard let self else { return nil }
                    if let e = t.restore() { return e }
                    self.exports[name] = old          // same fingerprint: no rewrite
                    self.session.setWAV(true, slot: name)
                    self.refreshDisk()
                    return nil
                }
            }
        }
        for name in p.dropVideo {   // Video unticked: the video goes to the Trash, Undo ticks it again (0177)
            var t = Trashed()
            t.trash(videoURL(name))
            let old = exports[name]
            exports[name]?.video = false
            let label = c.clips.first { $0.name == name }?.label ?? name
            if !t.moves.isEmpty {
                toasts.show("\(label) video moved to Trash") { [weak self] in
                    guard let self else { return nil }
                    if let e = t.restore() { return e }
                    self.exports[name] = old
                    if self.session.clip(assignedTo: name) != nil { self.session.setVideo(true, slot: name) } else { self.setWrittenVideo(true, slot: name) }
                    return nil
                }
            }
        }
        for (name, f) in p.dropFormats {   // 0251: a format unticked: that video goes to the Trash, Undo ticks it again
            var t = Trashed()
            t.trash(videoURL(name, f))
            let old = exports[name]
            exports[name]?.formats?[f.rawValue] = nil
            let label = c.clips.first { $0.name == name }?.label ?? name
            if !t.moves.isEmpty {
                toasts.show("\(label) \(f.rawValue) video moved to Trash") { [weak self] in
                    guard let self else { return nil }
                    if let e = t.restore() { return e }
                    self.exports[name] = old
                    self.setVideo(true, format: f, slot: name)
                    return nil
                }
            }
        }
        for (name, f) in p.dropImages {   // 0254: a side image unticked: to the Trash, Undo ticks it again
            var t = Trashed()
            t.trash(imageURL(name, f))
            let side = c.names.first { $0.name == name }?.label ?? name
            if !t.moves.isEmpty {
                toasts.show("\(side) \(f.rawValue) image moved to Trash") { [weak self] in
                    guard let self else { return nil }
                    if let e = t.restore() { return e }
                    self.setImage(true, format: f, image: name)
                    return nil
                }
            }
        }
        for (k, h) in p.adopt { exports[k]?.videoHash = h }
        guard !p.writes.isEmpty || !p.videos.isEmpty || !p.images.isEmpty else { return }
        let writes = p.writes, videos = p.videos, images = p.images, tagsKnown = c.tags != nil
        let dirsOf = Dictionary(writes.map { ($0.slot.name, clipDirs($0.slot.name)) }, uniquingKeysWith: { a, _ in a })
        let showFolder = exportFolder(id)
        if ArchiveRecord.isArchive(id) { try? drafts.archive.makeFolders() }
        // the activity bar names the job: SKU, or the Archive record's title
        let jobName = ArchiveRecord.isArchive(id) ? c.draft.title : c.draft.skuText
        let steps = Double(writes.count + videos.count + images.count)
        jobs.enqueue(draftID: id, sku: jobName, kind: .export, files: Set(writes.map(\.clip.file))) { progress in
            var done: [(String, ExportRecord)] = []
            for (n, w) in writes.enumerated() {
                progress(Double(n) / steps, "clip \(n + 1) of \(writes.count)")
                var tags = w.tags
                tags.cover = AudioExport.cover(from: w.cover)
                let dirs = dirsOf[w.slot.name]!
                try AudioExport.export(source: w.clip.url, trimStart: w.clip.trimStart, trimEnd: w.clip.trimEnd, name: w.slot.name, tags: tags,
                                       wavFolder: w.wav ? dirs.wav : nil, mp3Folder: dirs.mp3)
                // the square video (0177): only with the label scan of that side, never a video without its label
                var madeVideo = false
                if w.video, let label = w.cover {
                    progress((Double(n) + 0.5) / steps, "video \(w.slot.label)")
                    try VideoExport.write(source: w.clip.url, trimStart: w.clip.trimStart, trimEnd: w.clip.trimEnd, label: label,
                                          to: dirs.video.appendingPathComponent(w.slot.name).appendingPathExtension("mp4"), format: .square)
                    madeVideo = true
                }
                let side = w.slot.role.lowercased().first == "b" ? "Label B" : "Label A"
                let missing = tags.cover == nil ? "\(w.slot.label) needs the \(side) scan" + (w.video ? " (MP3 cover and video)" : "")
                    : (!tagsKnown ? "\(w.slot.label): tags not loaded" : nil)
                done.append((w.slot.name, ExportRecord(hash: w.hash, wav: w.wav, complete: missing == nil, missing: missing, video: madeVideo)))
            }
            // 0234: videos from the written files, and 0251's 3:4 / 9:16 videos; the audio files untouched
            var made: [(String, VideoFormat, String)] = []
            let videosFolder = videos.first?.out.deletingLastPathComponent()
            for (n, v) in videos.enumerated() {
                progress(Double(writes.count + n) / steps, "video \(v.slot.label)")
                try VideoExport.write(source: v.source, trimStart: v.trimStart, trimEnd: v.trimEnd, label: v.label, whole: v.whole, to: v.out,
                                      format: v.format, levelled: v.levelled)
                made.append((v.slot.name, v.format, v.hash))
            }
            for (n, im) in images.enumerated() {   // 0254
                progress(Double(writes.count + videos.count + n) / steps, "image \(im.side) \(im.format.rawValue)")
                try VideoExport.writeStill(label: im.label, whole: im.whole, to: im.out, format: im.format)
            }
            let finished = done, madeVideos = made
            await MainActor.run {
                for (k, r) in finished {   // the 3:4 / 9:16 records stay: those videos have their own fingerprints (0251)
                    var r = r; r.formats = self.exports[k]?.formats
                    self.exports[k] = r
                }
                for (k, f, h) in madeVideos {
                    var r = self.exports[k] ?? ExportRecord(hash: "", wav: false, complete: true)
                    if f == .square { r.video = true; r.videoHash = h } else { r.formats = (r.formats ?? [:]).merging([f.rawValue: h]) { _, n in n } }
                    self.exports[k] = r
                }
                self.refreshDisk()
                self.scheduleSync(id)   // anything changed while writing gets its turn
            }
            let noCover = done.compactMap { $0.1.missing }
            let what = [done.isEmpty ? nil : "\(done.count) clip\(done.count == 1 ? "" : "s")",
                        made.isEmpty ? nil : "\(made.count) video\(made.count == 1 ? "" : "s")",
                        images.isEmpty ? nil : "\(images.count) image\(images.count == 1 ? "" : "s")"].compactMap { $0 }.joined(separator: " and ")
            return ((made.isEmpty || !done.isEmpty ? "Exported " : "Made ") + what + (noCover.isEmpty ? "" : ", " + noCover.joined(separator: ", ")),
                    videosFolder.flatMap { made.isEmpty || !done.isEmpty ? nil : $0 } ?? showFolder)
        }
    }

    // MARK: Videos tab (0341, Gio 2026-12-28; first the A+B of 0328, as the admin's 0191): one video from clips in any order
    /// The clips that can go in a video: assigned (session clip) or already written, with the label scan of their side
    func combinedCandidates() -> [ClipTarget] { drafts.clips.filter { combinedPart($0) != nil } }
    /// A clip slot as a part of the video: the session clip (its trim, boosted as the MP3) or the written file (levelled),
    /// on the label of its side, with that side's whole-record scan for the grooves
    func combinedPart(_ slot: ClipTarget) -> VideoExport.Part? {
        guard let id = drafts.draft?.id, let c = drafts.cache[id] else { return nil }
        let role = slot.role.lowercased().first == "b" ? 2 : 1
        guard let n = c.names.first(where: { $0.role == role }), let label = drafts.file(named: n.name, in: drafts.labelsFolder(id)) else { return nil }
        let whole = drafts.file(named: n.name, in: ArchiveRecord.isArchive(id) ? drafts.archive.fullScans : originalsFolder)
        if let clip = session.clip(assignedTo: slot.name) {
            return VideoExport.Part(source: clip.url, trimStart: clip.trimStart, trimEnd: clip.trimEnd, levelled: false, label: label, whole: whole)
        }
        return writtenClip(slot.name).map { VideoExport.Part(source: $0, levelled: true, label: label, whole: whole) }
    }
    /// Default order as the admin's A+B: the first clip of side A, then the first of side B (typically vocal, then version)
    func combinedDefaults() -> [String] {
        let all = combinedCandidates()
        guard let first = (all.first { $0.role.lowercased().first == "a" } ?? all.first)?.name else { return [] }
        let then = (all.first { $0.role.lowercased().first == "b" && $0.name != first } ?? all.first { $0.name != first })?.name
        return [first] + (then.map { [$0] } ?? [])
    }
    /// Shop: <sku>_<role>-<role>…_<slug of the first>[_3x4…].mp4 (one clip: the clip's own name, as its Samples video; two:
    /// the admin's A+B name); Rips: "<first clip name> (A1+B1)" (one clip: its own name)
    func combinedURL(_ slots: [ClipTarget], _ f: VideoFormat) -> URL {
        let first = slots[0], bits = first.name.split(separator: "_", maxSplits: 2).map(String.init)
        var name = first.name
        if slots.count > 1 {
            if isShopName(first.name), bits.count == 3 {
                let roles = slots.map { s -> String in let b = s.name.split(separator: "_", maxSplits: 2).map(String.init); return b.count == 3 ? b[1] : s.role.lowercased() }
                name = [bits[0], roles.joined(separator: "-"), bits[2]].joined(separator: "_")
            } else {
                name = "\(first.name) (\(slots.map { $0.label }.joined(separator: "+")))"
            }
        }
        return formatDir(first.name, f, image: false).appendingPathComponent(name + f.suffix).appendingPathExtension("mp4")
    }
    /// Made once on request (not kept in sync, as the admin's A+B): a second click remakes it over the old file
    func makeVideo(_ names: [String], format f: VideoFormat) {
        guard let id = drafts.draft?.id, let c = drafts.cache[id], !names.isEmpty else { return }
        let slots = names.compactMap { n in drafts.clips.first { $0.name == n } }
        let parts = slots.compactMap(combinedPart)
        guard parts.count == names.count else { return }
        let out = combinedURL(slots, f)
        if ArchiveRecord.isArchive(id) { try? drafts.archive.makeFolders() }
        let jobName = ArchiveRecord.isArchive(id) ? c.draft.title : c.draft.skuText
        let what = slots.map(\.label).joined(separator: "+")
        jobs.enqueue(draftID: id, sku: jobName, kind: .export, files: []) { progress in
            progress(0, "video \(what) \(f.rawValue)")
            try VideoExport.write(parts: parts, to: out, format: f)
            return ("Made video \(what) \(f.rawValue): \(out.lastPathComponent)", out.deletingLastPathComponent())
        }
    }

    /// x on a clip slot: unassign, and its exported files go to the Trash; Undo puts both back (0149)
    func unassignClip(_ name: String) {
        var t = Trashed()
        let dirs = clipDirs(name)
        let hadWAV = t.trash(dirs.wav.appendingPathComponent(name).appendingPathExtension("wav"))
        t.trash(dirs.mp3.appendingPathComponent(name).appendingPathExtension("mp3"))
        var hadVideo = t.trash(videoURL(name))
        for f in VideoFormat.allCases where f != .square { if t.trash(videoURL(name, f)) { hadVideo = true } }
        let record = exports[name]
        let assignment = session.assignments.first { $0.value.name == name }
        exports[name] = nil
        session.unassign(slot: name)
        refreshDisk()
        let label = drafts.clips.first { $0.name == name }?.label ?? name
        let files = ["MP3", hadWAV ? "WAV" : nil, hadVideo ? "video" : nil].compactMap { $0 }
        let list = files.count > 1 ? files.dropLast().joined(separator: ", ") + " and " + files.last! : files[0]
        toasts.show("\(label) unassigned, \(list) moved to Trash") { [weak self] in
            guard let self else { return nil }
            if let e = t.restore() { return e }
            self.exports[name] = record
            if let a = assignment { self.session.assign(a.key, to: a.value) }
            self.refreshDisk()
            return nil
        }
    }

    // MARK: Media status (0144): none = red, partial = orange, some = green

    enum MediaState { case none, partial, complete }
    struct Media { let count: Int; let state: MediaState; let note: String }

    func imageMedia(_ d: DraftSummary) -> Media {
        if !diskLoaded { return Media(count: 0, state: .none, note: "Reading the folders…") }
        let roles = Set(drafts.scannedRoles(d))
        var missing = [roles.contains(1) ? nil : "Label A", roles.contains(2) ? nil : "Label B"].compactMap { $0 }
        if roles.isEmpty { return Media(count: 0, state: .none, note: "No scans yet") }
        // 0225: an Archive record may keep one side only: a label is missing only when that side has a clip
        if let r = drafts.record(d.id), let n = drafts.archive.names(r) {
            let assigned = Set(session.assignments.values.filter { $0.draftID == d.id }.map(\.name))
            let sides = Set(n.clips.filter { assigned.contains($0.name) || disk.ripsExported.contains($0.name) }.map { $0.role.lowercased().first == "b" ? 2 : 1 })
            missing = sides.subtracting(roles).sorted().map { $0 == 1 ? "Label A" : "Label B" }
        }
        return Media(count: roles.count, state: missing.isEmpty ? .complete : .partial,
                     note: missing.isEmpty ? "\(roles.count) scan\(roles.count == 1 ? "" : "s")" + (roles.isSuperset(of: [1, 2]) ? ", both labels" : "") : "Missing: " + missing.joined(separator: ", "))
    }

    func clipMedia(_ d: DraftSummary) -> Media {
        if !diskLoaded { return Media(count: 0, state: .none, note: "Reading the folders…") }
        let sku = d.skuText
        let rec = drafts.record(d.id)
        if ArchiveRecord.isArchive(d.id) && rec == nil { return Media(count: 0, state: .none, note: "Not in archive.json") }
        // Rips names have no SKU (0218): the record's own clip names; shop names "<sku>_a1_…"
        let own = Set(rec.flatMap { drafts.archive.names($0)?.clips.map(\.name) } ?? [])
        let assigned = Set(session.assignments.values.filter { rec != nil ? $0.draftID == d.id : $0.sku == sku }.map(\.name))
        let written = Set(exports.keys.filter { rec != nil ? own.contains($0) : $0.hasPrefix(sku + "_") })
            .union(rec != nil ? own.intersection(disk.ripsExported) : disk.exported.filter { $0.hasPrefix(sku + "_") })   // 0224: files without a record
        let all = assigned.union(written)
        if all.isEmpty { return Media(count: 0, state: .none, note: "No clips yet") }
        var notes: [String] = []
        for n in all.sorted() {
            let parts = clipFileName(n).split(separator: "_")
            let role = (rec != nil ? parts.first : parts.dropFirst().first).map { $0.uppercased() } ?? n
            if let r = exports[n] { if let m = r.missing { notes.append(m) } }
            else if !(disk.exported.contains(n) || disk.ripsExported.contains(n)) { notes.append("\(role) not written yet") }
        }
        if jobs.isActive(d.id, .export) { notes.append("writing…") }
        return Media(count: all.count, state: notes.isEmpty ? .complete : .partial,
                     note: notes.isEmpty ? "\(all.count) clips complete" : notes.joined(separator: ", "))
    }

    // MARK: Push to admin (0142)

    /// What a draft would push now, as comparable strings: its scans (Labels folder, by SKU) and its assigned clips
    func pushItems(sku: String) -> [String] {
        var items: [String] = []
        for f in disk.labels.keys.sorted() where f.hasPrefix(sku + "_") {
            let p = f.split(separator: "_"); guard p.count > 1, Int(p[1]) != nil else { continue }
            items.append("img:\(f):\(disk.labels[f]!)")
        }
        let assigned = Set(session.assignments.values.filter { $0.sku == sku }.map(\.name))
        for (file, a) in session.assignments.sorted(by: { $0.value.name < $1.value.name }) where a.sku == sku {
            let c = session.clips.first { $0.file == file }
            items.append("clip:\(a.name):\(file):\(c?.trimStart ?? 0):\(c?.trimEnd ?? 0)")
        }
        // 0224: a clip already written (MP3 / WAV in the folders) whose session clip is gone is pushed from that file
        for name in disk.exported.sorted() where name.hasPrefix(sku + "_") && !assigned.contains(name) { items.append("file:\(name)") }
        return items
    }

    /// 0222: an Archive record pushes to its Personal collection listing: its Rips label scans (by its own names) and
    /// the clips assigned to it
    func pushItems(_ d: DraftSummary) -> [String] {
        guard ArchiveRecord.isArchive(d.id) else { return pushItems(sku: d.skuText) }
        guard let rec = drafts.record(d.id), rec.listingId != nil, let n = drafts.archive.names(rec, roles: 12) else { return [] }
        var byBase: [String: String] = [:]
        for f in disk.rips.keys { byBase[(f as NSString).deletingPathExtension] = f }
        var items: [String] = []
        // the admin's own photos downloaded into the Rips (0222) are already in the admin: never pushed back
        for img in n.images { if let f = byBase[img.name], !drafts.archive.isFetched("Label/" + f) { items.append("img:\(f):\(disk.rips[f]!)") } }
        for (file, a) in session.assignments.sorted(by: { $0.value.name < $1.value.name }) where a.draftID == d.id {
            let c = session.clips.first { $0.file == file }
            items.append("clip:\(a.name):\(file):\(c?.trimStart ?? 0):\(c?.trimEnd ?? 0)")
        }
        let assigned = Set(session.assignments.values.filter { $0.draftID == d.id }.map(\.name))
        for c in n.clips where disk.ripsExported.contains(c.name) && !assigned.contains(c.name) { items.append("file:\(c.name)") }   // 0224
        return items
    }

    enum PushState { case none, push, pushing, synced, failed(String) }
    func pushState(_ d: DraftSummary) -> PushState {
        // 0222: an Archive record is pushed once it has its listing in the admin (Personal collection)
        if ArchiveRecord.isArchive(d.id) && drafts.record(d.id)?.listingId == nil { return .none }
        if !diskLoaded { return .none }   // the folders are not read yet
        if jobs.isActive(d.id, .push) { return .pushing }
        let now = pushItems(d)
        if now.isEmpty { return .none }
        if let j = jobs.jobs.last(where: { $0.draftID == d.id && $0.kind == .push }), case .failed(let m) = j.state, pushed[d.id] != now { return .failed(m) }
        return pushed[d.id] == now ? .synced : .push
    }

    /// What one push sends: the draft's scanned images by role and its assigned clips by line (0142)
    struct PushPlan {
        let draft: DraftSummary
        /// the admin listing the files go to: the draft itself, or the Archive record's Personal collection listing (0222)
        let target: String
        let images: [(role: Int, url: URL)]
        let clips: [(line: Int, url: URL, trim: Double, trimEnd: Double, label: String)]
        let missingLines: Int
        let snapshot: [String]
        /// private copies of the scans (0193): renaming, rescanning or trashing a scan while the push runs never changes what it sends
        let copies: URL?
        var isEmpty: Bool { images.isEmpty && clips.isEmpty }
        var files: Set<String> { Set(clips.map { $0.url.lastPathComponent }) }
        /// the copies go once the push has ended (done, failed or cancelled)
        func discard() { if let copies { try? FileManager.default.removeItem(at: copies) } }
        /// false once a push used them: a Retry plans again from the scans as they are then
        var hasCopies: Bool { copies.map { FileManager.default.fileExists(atPath: $0.path) } ?? true }
    }

    /// Copies the scans a push sends into a folder of its own, at the moment the push is planned (0193). APFS makes the
    /// copy a clone, so it costs nothing; the session clips need no copy: a running job keeps them from the Trash (`uses`).
    private static func copyScans(_ images: [(role: Int, url: URL)]) throws -> (images: [(role: Int, url: URL)], folder: URL?) {
        guard !images.isEmpty else { return (images, nil) }
        let fm = FileManager.default
        let dir = fm.temporaryDirectory.appendingPathComponent("zanza-push-\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        do {
            let copied = try images.map { img -> (role: Int, url: URL) in
                let to = dir.appendingPathComponent(img.url.lastPathComponent)
                try fm.copyItem(at: img.url, to: to)
                return (img.role, to)
            }
            return (copied, dir)
        } catch { try? fm.removeItem(at: dir); throw error }
    }

    /// The plan of a draft. The open draft uses what the app shows; any other draft reads its image names and clip
    /// lines from scan-targets, so it never has to be opened first (0165).
    @MainActor func pushPlan(_ d: DraftSummary) async throws -> PushPlan {
        let sku = d.skuText
        var names = drafts.names, slots = drafts.clips
        let rec = drafts.record(d.id)
        if ArchiveRecord.isArchive(d.id) {   // 0222: the Rips names of the record, its Rips Label folder
            guard let rec, rec.listingId != nil else { throw ScanError.message("This record is not in the admin yet: open the Archive signed in to sync it") }
            if drafts.draft?.id != d.id || names.isEmpty {
                let n = try FileNamesJS.names(for: rec, roles: max(3, drafts.scannedRoles(d).max() ?? 0))
                names = n.images; slots = n.clips
            }
        } else if drafts.draft?.id != d.id || names.isEmpty {
            let detail = try await Backend.shared.detail(of: d.id, roles: max(3, drafts.scannedRoles(sku: sku).max() ?? 0))
            names = detail.images; slots = detail.clips
        }
        let labels = rec != nil ? drafts.archive.labels : folder
        let found: [(role: Int, url: URL)] = names.compactMap { n in drafts.file(named: n.name, in: labels).map { (n.role, $0) } }
        let clips: [(line: Int, url: URL, trim: Double, trimEnd: Double, label: String)] = slots.compactMap { slot in
            guard let line = slot.line else { return nil }
            // "Clip A1 · Artist - Title" for the confirm dialog, never a bare "A"
            let track = [slot.artist, slot.title].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " - ")
            let label = "Clip \(slot.label)" + (track.isEmpty ? "" : ", \(track)")
            if let c = session.clip(assignedTo: slot.name) { return (line, c.url, c.trimStart, c.trimEnd, label) }
            // 0224: no session clip (moved record, cleared session): the file already written, WAV first. It is
            // already trimmed and has the +8 dB of 0157; the push only levels it for the web (web-level.js sets a
            // loudness target, it adds no gain of its own on top), never the boost again
            if let f = writtenClip(slot.name) { return (line, f, 0, 0, label) }
            return nil
        }
        let missingLines = slots.filter { $0.line == nil && session.clip(assignedTo: $0.name) != nil }.count
        // snapshot and copies in the same main-actor step: no rename or rescan can fall between them
        let snapshot = pushItems(d)
        let (images, copies) = try Self.copyScans(found)
        return PushPlan(draft: d, target: rec?.listingId ?? d.id, images: images, clips: clips, missingLines: missingLines, snapshot: snapshot, copies: copies)
    }

    /// The WAV, else the MP3 320, already written for a clip slot
    func writtenClip(_ name: String) -> URL? {
        let dirs = clipDirs(name), fm = FileManager.default
        return [dirs.wav.appendingPathComponent(name).appendingPathExtension("wav"), dirs.mp3.appendingPathComponent(name).appendingPathExtension("mp3")]
            .first { fm.fileExists(atPath: $0.path) }
    }

    /// What a push would replace in the admin, as readable names ("Label A", "Clip A1 · …")
    struct PushCheck { let replaced: [String]; let added: [String]; let has: (photos: [Int], clips: [Int]) }
    static func photoName(_ r: Int) -> String { r == 1 ? "Label A" : r == 2 ? "Label B" : "Other photo \(r)" }
    func check(_ plan: PushPlan) async throws -> PushCheck {
        let has = try await Backend.shared.adminHas(plan.target)
        let replaced = plan.images.map(\.role).filter { has.photos.contains($0) }.map(Self.photoName)
            + plan.clips.filter { has.clips.contains($0.line) }.map(\.label)
        let added = plan.images.map(\.role).filter { !has.photos.contains($0) }.map(Self.photoName)
            + plan.clips.filter { !has.clips.contains($0.line) }.map(\.label)
        return PushCheck(replaced: replaced, added: added, has: has)
    }

    /// Upload and attach one plan. `fill` = keep what the admin has: those files are not even uploaded (0165).
    func send(_ plan: PushPlan, fill: Bool, has: (photos: [Int], clips: [Int]), progress: JobQueue.Progress) async throws -> String {
        defer { plan.discard() }
        let images = fill ? plan.images.filter { !has.photos.contains($0.role) } : plan.images
        let clips = fill ? plan.clips.filter { !has.clips.contains($0.line) } : plan.clips
        // Every image and clip is made and uploaded on its own task, a few at a time (0198): the clips' levelling
        // (web-level.js) and LAME run while the photos upload, instead of one file after the other.
        enum Item { case photo(role: Int, url: URL), clip(line: Int, url: URL, trim: Double, trimEnd: Double) }
        struct Done { let index: Int; let key: String }
        let items = images.map { Item.photo(role: $0.role, url: $0.url) }
            + clips.map { Item.clip(line: $0.line, url: $0.url, trim: $0.trim, trimEnd: $0.trimEnd) }
        let total = Double(max(1, items.count))
        func make(_ item: Item) async throws -> String {
            switch item {
            case let .photo(_, url):
                let img = try AudioExport.image(url)
                let key = try await Backend.shared.upload(try AudioExport.webp(from: img, long: 1600), kind: "photo", contentType: "image/webp")
                try await withThrowingTaskGroup(of: Void.self) { sizes in
                    for w in [200, 400, 800] {
                        sizes.addTask {
                            _ = try await Backend.shared.upload(try AudioExport.webp(from: img, width: w), kind: "photo", contentType: "image/webp", of: key, width: w)
                        }
                    }
                    try await sizes.waitForAll()
                }
                return key
            case let .clip(_, url, trim, trimEnd):
                let mp3 = try AudioExport.mp3(source: url, trimStart: trim, trimEnd: trimEnd, kbps: 128, web: true)
                return try await Backend.shared.upload(mp3, kind: "sample", contentType: "audio/mpeg")
            }
        }
        // 3 at a time: a long 96 kHz side needs a few hundred MB while it is levelled
        let width = min(3, max(1, ProcessInfo.processInfo.activeProcessorCount - 1))
        var keys = [String?](repeating: nil, count: items.count), finished = 0
        progress(0, "\(items.count) file\(items.count == 1 ? "" : "s")")
        try await withThrowingTaskGroup(of: Done.self) { group in
            var next = 0
            while next < min(width, items.count) {
                let i = next, item = items[i]; next += 1
                group.addTask { Done(index: i, key: try await make(item)) }
            }
            while let done = try await group.next() {
                keys[done.index] = done.key; finished += 1
                progress(Double(finished) / total, "\(finished) of \(items.count) file\(items.count == 1 ? "" : "s")")
                if next < items.count {
                    let i = next, item = items[i]; next += 1
                    group.addTask { Done(index: i, key: try await make(item)) }
                }
            }
        }
        // the admin gets them in the plan's order, whatever finished first
        var photoKeys: [(role: Int, key: String)] = [], clipKeys: [(line: Int, key: String)] = []
        for (item, key) in zip(items, keys) {
            guard let key else { continue }
            switch item {
            case let .photo(role, _): photoKeys.append((role, key))
            case let .clip(line, _, _, _): clipKeys.append((line, key))
            }
        }
        if !photoKeys.isEmpty || !clipKeys.isEmpty {
            progress(0.98, "attaching")
            try await Backend.shared.attach(plan.target, photos: photoKeys, clips: clipKeys, mode: fill ? "fill" : "replace")
        }
        await MainActor.run { self.pushed[plan.draft.id] = plan.snapshot }
        var r = "Pushed \(photoKeys.count) image\(photoKeys.count == 1 ? "" : "s") and \(clipKeys.count) clip\(clipKeys.count == 1 ? "" : "s")"
        // the whole-record originals of this SKU (0202): kept with the listing, never shown; a failure never fails the push
        // (the backfill at the next launch sends them)
        // an Archive record's Full scans stay in the Rips (no SKU in their names, 0218)
        if ArchiveRecord.isArchive(plan.draft.id) { return r }
        progress(0.99, "originals")
        let originals = await MainActor.run { self.originalsFolder }
        do {
            let o = try await Originals.sync(folder: originals, sku: plan.draft.skuText)
            if o.uploaded > 0 { r += ", \(o.uploaded) original\(o.uploaded == 1 ? "" : "s")" }
            if !o.failed.isEmpty { r += ", originals not uploaded: " + o.failed.joined(separator: ", ") }
        } catch { r += ", originals not uploaded: \(error.localizedDescription)" }
        let kept = (plan.images.count - images.count) + (plan.clips.count - clips.count)
        if kept > 0 { r += ", \(kept) kept as in the admin" }
        if plan.missingLines > 0 { r += ", \(plan.missingLines) clip(s) skipped: no line yet (scan-targets)" }
        return r
    }

    /// Push to admin (row button): upload (WebP + sizes, MP3 128) and attach. 0229 (Gio 2026-12-16): what the admin
    /// already has is never replaced by default and nothing is asked: only new photos and clips go up (scanner-push
    /// mode fill). `replace` = the row's right-click "Push and Replace Admin Files". Works on any listed draft (0165).
    func push(_ d: DraftSummary, replace: Bool = false) {
        guard !jobs.isActive(d.id, .push) else { return }
        let archive = ArchiveRecord.isArchive(d.id)
        let sku = archive ? (drafts.record(d.id)?.sku).map { String(format: "%05d", $0) } ?? "" : d.skuText
        let files = Set(session.assignments.filter { archive ? $0.value.draftID == d.id : $0.value.sku == sku }.map(\.key))
        jobs.enqueue(draftID: d.id, sku: archive ? "Archive" : sku, kind: .push, files: files) { progress in
            progress(0, "reading the draft")
            let plan = try await self.pushPlan(d)
            guard !plan.isEmpty else { plan.discard(); return ("Nothing to push", nil) }
            progress(0, "checking the admin")
            let c: PushCheck
            do { c = try await self.check(plan) } catch { plan.discard(); throw error }
            return (try await self.send(plan, fill: !replace, has: c.has, progress: progress), nil)
        }
    }

    // MARK: Originals backfill (0202)

    private var originalsChecked = false
    /// Once per launch, signed in: every original of the Originals folder whose listing exists (any status) and that
    /// is not online yet goes up, on the push lane (one job, only when there is something to send)
    func backfillOriginals() {
        guard !originalsChecked, Backend.shared.signedIn else { return }
        originalsChecked = true
        let folder = originalsFolder
        Task { @MainActor in
            do {
                let files = Originals.files(in: folder)
                guard !files.isEmpty else { return }
                let listings = try await Backend.shared.originals(skus: Array(Set(files.map(\.sku))))
                let todo = Originals.pending(files, ledger: Originals.ledger(in: folder), listings: listings)
                guard !todo.isEmpty else { return }
                self.jobs.enqueue(draftID: "originals", sku: "", kind: .push) { progress in
                    let r = try await Originals.sync(folder: folder) { done, total in
                        progress(Double(done) / Double(max(1, total)), "\(done) of \(total) originals")
                    }
                    if !r.failed.isEmpty && r.uploaded == 0 { throw ScanError.message(r.summary) }
                    return (r.summary, nil)
                }
            } catch {
                self.originalsChecked = false   // try again at the next sign-in or draft search
            }
        }
    }

    // MARK: Push all (0165)

    /// Listed drafts a Push all would send: push or failed. Synced, empty and already queued ones are skipped.
    var pushAllPending: [DraftSummary] {
        return drafts.results.filter { d in
            switch pushState(d) { case .push, .failed: return true; default: return false }
        }
    }
    /// true while Push all checks the admin before queueing (the button reads "Checking…")
    @Published var pushAllChecking = false
    /// the drafts of the last Push all, for "1 of 3 · 2 waiting"
    @Published var pushAllBatch: [String] = []

    /// Check every pending draft, ask ONCE if any already has files in the admin (replace, or keep and add only
    /// what is missing), then queue one push job per draft in list order (0143).
    func pushAll() {
        let list = pushAllPending
        guard !list.isEmpty, !pushAllChecking else { return }
        pushAllChecking = true
        Task { @MainActor in
            defer { self.pushAllChecking = false }
            var items: [(plan: PushPlan, check: PushCheck)] = []
            var failures: [String] = []
            for d in list {
                do {
                    let plan = try await self.pushPlan(d)
                    if plan.isEmpty { plan.discard(); continue }
                    do { items.append((plan, try await self.check(plan))) } catch { plan.discard(); throw error }
                } catch { failures.append("SKU \(d.skuText): \(error.localizedDescription)") }
            }
            guard !items.isEmpty else {
                self.caption = failures.isEmpty ? "Nothing to push" : "Push all: " + failures.joined(separator: ", ")
                return
            }
            let fill = true   // 0229: never replace what the admin has, no question
            self.pushAllBatch = items.map(\.plan.draft.id)
            for it in items {
                let plan = it.plan, has = it.check.has
                self.jobs.enqueue(draftID: plan.draft.id, sku: plan.draft.skuText, kind: .push, files: plan.files) { progress in
                    let p = plan.hasCopies ? plan : try await self.pushPlan(plan.draft)   // Retry: plan again
                    return (try await self.send(p, fill: fill, has: has, progress: progress), nil)
                }
            }
            if !failures.isEmpty { self.caption = "Push all: " + failures.joined(separator: ", ") }
        }
    }

    /// The `push all` row (Figma 2519:7929): ready | pushing | failed | synced, nil = hidden
    struct PushAllStatus { enum State { case ready, pushing, failed, synced }; let state: State; let summary: String; let button: String?; let count: Int }
    var pushAllStatus: PushAllStatus? {
        // 0228: Push all in the Archive too (records linked to the Personal collection)
        let listed = drafts.results
        guard !listed.isEmpty else { return nil }
        let states = listed.map { pushState($0) }
        let synced = states.filter { if case .synced = $0 { return true }; return false }.count
        let failed = states.filter { if case .failed = $0 { return true }; return false }.count
        let pending = pushAllPending.count
        let active = pushAllBatch.filter { jobs.isActive($0, .push) }.count
        let noun = drafts.isArchive ? "record" : "draft"
        if pushAllChecking { return PushAllStatus(state: .pushing, summary: "Checking \(pending) \(noun)\(pending == 1 ? "" : "s")", button: "Pushing…", count: 0) }
        if active > 0 {
            let total = pushAllBatch.count, waiting = active - 1
            return PushAllStatus(state: .pushing, summary: "\(total - active + 1) of \(total)" + (waiting > 0 ? ", \(waiting) waiting" : ""), button: "Pushing…", count: 0)
        }
        if failed > 0 {
            let pushedNow = pushAllBatch.filter { id in listed.first { $0.id == id }.map { if case .synced = pushState($0) { return true }; return false } ?? false }.count
            var s = "\(failed) push\(failed == 1 ? "" : "es") failed"
            if pushedNow > 0 { s += ", \(pushedNow) pushed" }
            if pending > failed { s += ", \(pending - failed) to push" }
            return PushAllStatus(state: .failed, summary: s, button: pending == failed ? "Retry \(failed)" : "Push \(pending)", count: pending)
        }
        if pending > 0 {
            return PushAllStatus(state: .ready, summary: "\(pending) to push" + (synced > 0 ? ", \(synced) synced" : ""), button: "Push \(pending)", count: pending)
        }
        if synced > 0 { return PushAllStatus(state: .synced, summary: "All \(synced) synced", button: nil, count: 0) }
        return nil
    }

    // MARK: Level notes, one time (0226)

    /// Adds the level note to every WAV and MP3 already in the Shop and Rips audio folders (Gio: "una tantum")
    func addLevelNotes() {
        let a = NSAlert()
        a.messageText = "Add the level note to the audio files already written?"
        a.informativeText = "Every WAV and MP3 in the Shop and Rips audio folders without a note gets: “\(AudioExport.backfillNote)”. The audio is not touched; files that have a note stay as they are. From then on they are never boosted a second time."
        a.addButton(withTitle: "Add Notes"); a.addButton(withTitle: "Cancel")
        guard a.runModal() == .alertFirstButtonReturn else { return }
        let folders = [mp3Folder, wavFolder, drafts.archive.mp3, drafts.archive.wav]
        caption = "Adding level notes…"
        DispatchQueue.global(qos: .userInitiated).async {
            let r = AudioExport.addLevelNotes(in: folders)
            DispatchQueue.main.async {
                var s = "Level notes: \(r.added) file\(r.added == 1 ? "" : "s") noted"
                if r.had > 0 { s += ", \(r.had) already had one" }
                if !r.skipped.isEmpty { s += ", not changed: " + r.skipped.prefix(5).joined(separator: ", ") + (r.skipped.count > 5 ? " +\(r.skipped.count - 5)" : "") }
                self.caption = s
            }
        }
    }

    // MARK: Session: remove and clear (0141)

    /// Clear: no confirmation, a toast with Undo (0149)
    func clearSession() {
        let n = session.clips.count
        let undo = session.clear(keeping: { self.jobs.uses($0) })
        toasts.show("Session cleared (\(n) clip\(n == 1 ? "" : "s"))", undo: undo)
    }

    /// With a draft picked, the file name is the name of the target position (from the admin)
    func syncFileName() {
        guard drafts.draft != nil else { fileName = nextFreeName(); return }   // free scan (0147)
        fileName = drafts.targetName ?? ""
        if drafts.targetName == nil { caption = "All positions scanned: Add image for another photo" }
    }

    func select(_ step: ScanStep) {
        currentID = step.id
        fileName = step.name
    }

    func addPhoto() {
        guard let name = Names.nextPhoto(after: steps) else { return }
        let s = ScanStep(name: name)
        steps.append(s)
        select(s)
    }

    /// The Archive folder (0218): archive.json and one folder per record
    func chooseArchiveFolder() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true; panel.canChooseFiles = false; panel.canCreateDirectories = true
        panel.prompt = "Choose"
        panel.message = "Rips folder: archive.json, Label, Full scan, Mp3, Wav, Video (never a shop folder)"
        panel.directoryURL = drafts.archive.folder
        if panel.runModal() == .OK, let u = panel.url {
            let shop = [folder, originalsFolder, mp3Folder, wavFolder, videoFolder].map { $0.standardizedFileURL.path }
            let p = u.standardizedFileURL.path
            if shop.contains(where: { p == $0 || p.hasPrefix($0 + "/") || $0.hasPrefix(p + "/") }) {
                caption = "The Rips folder cannot be a shop folder, inside one, or contain one"
                return
            }
            drafts.deselect()
            drafts.archive.folder = u
            drafts.search()
            refreshDisk()
        }
    }

    func chooseFolder(originals: Bool = false) {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true; panel.canChooseFiles = false; panel.canCreateDirectories = true
        panel.prompt = "Choose"
        panel.message = originals ? "Folder for the originals (whole record)" : "Folder for the label images (4\")"
        panel.directoryURL = originals ? originalsFolder : folder
        if panel.runModal() == .OK, let url = panel.url { if originals { originalsFolder = url } else { folder = url } }
    }

    // MARK: Preview and scan

    var previewDPI: Int {
        scanner.resolutions.filter { $0 >= 50 }.min() ?? scanner.resolutions.min() ?? 75
    }

    func runPreview() {
        resetSelectionIfNeeded()
        let zone = previewZone
        caption = "Preview…"
        scanner.scan(areaMM: zone, dpi: previewDPI) { [weak self] result in
            guard let self else { return }
            switch result {
            case .success(let img):
                self.preview = img
                self.caption = self.preset.sideMM == nil
                    ? "Whole glass: Scan saves everything you see"
                    : "Drag the record so the spindle hole sits in the middle (arrows to fine-tune, [ ] to turn, Return to scan). The dashed square is the \(self.preset == .record7 ? "3.8" : "4")\" label"
            case .failure(let e):
                self.caption = (e as? ScanError).map { if case .cancelled = $0 { return "Preview cancelled" }; return e.localizedDescription } ?? e.localizedDescription
            }
        }
    }

    /// "Turn by itself" (a one-shot button since Gio 2026-11-23: moving the image by hand never turns it again):
    /// reads the label in the preview around the guide's centre and turns the record upright, in the background
    func turnFromPreview() {
        guard let img = preview, sideMM != nil, !turning else { return }
        let k = CGFloat(img.width) / previewZone.width
        let c = CGPoint(x: (center.x - previewZone.minX) * k, y: (center.y - previewZone.minY) * k)
        let current = angle, labelMM = preset.labelMM
        turning = true
        DispatchQueue.global(qos: .userInitiated).async {
            let a = AutoTurn.angle(in: img, centerPx: c, sidePx: labelMM * k, current: current)
            DispatchQueue.main.async {
                self.turning = false
                if let a { self.angleBeforeTurn = current; self.animateCenter = true; self.angle = a; self.caption = "Turned by the label text: ⌘Z to undo" }
                else { self.caption = "Couldn't read the label: turn it by hand" }
            }
        }
    }

    func undoTurn() {
        guard let a = angleBeforeTurn else { return }
        animateCenter = true; angle = a; angleBeforeTurn = nil; caption = "Turn undone"
    }

    /// Center (⌘E): finds the record's outer edge on the preview and puts its centre on the guide's centre; angle kept
    func centerRecord() {
        guard let img = preview, sideMM != nil else { caption = "Press Preview first"; return }
        DispatchQueue.global(qos: .userInitiated).async {
            let c = AutoCenter.recordCenter(in: img)
            DispatchQueue.main.async {
                guard let c else { self.caption = "Couldn't find the record edge: drag it by hand"; return }
                let k = self.previewZone.width / CGFloat(img.width)   // mm per preview pixel
                self.animateCenter = true
                self.center = CGPoint(x: self.previewZone.minX + c.x * k, y: self.previewZone.minY + c.y * k)
                self.caption = "Record centred: fine-tune with the arrows"
            }
        }
    }

    /// The glass area to scan: the box around the turned square (or the whole zone)
    var scanArea: CGRect {
        guard let side = sideMM else { return previewZone }
        let r = side / 2 * (abs(cos(angle)) + abs(sin(angle)))
        return CGRect(x: center.x - r, y: center.y - r, width: 2 * r, height: 2 * r)
    }

    func runScan() {
        let name = Names.clean(fileName)
        guard !name.isEmpty else { caption = "Give the file a name first"; return }
        let area = scanArea.intersection(CGRect(origin: .zero, size: scanner.glassMM))
        let side = sideMM, angle = self.angle, center = self.center
        let dpi = AppModel.nearest(self.dpi, in: AppModel.dpiSteps(supported: scanner.resolutions))   // a main step only
        caption = "Scanning \(name).\(format.ext)"
        scanner.scan(areaMM: area, dpi: dpi) { [weak self] result in
            guard let self else { return }
            switch result {
            case .failure(let e): self.caption = e.localizedDescription
            case .success(let img):
                self.preview = ImageOutput.refresh(preview: self.preview, zone: self.previewZone, scan: img, area: area)
                guard let side else { self.save(original: img, label: nil, dpi: dpi); return }
                self.caption = "Cutting the label…"
                let labelMM = self.preset.labelMM   // 3.5" for a 7", 4" for 10" / 12" (0153)
                // reading the label (OCR) and cutting two squares out of a ~25 MP scan: off the main thread
                DispatchQueue.global(qos: .userInitiated).async {
                    let scale = CGFloat(img.width) / area.width   // px per mm, as scanned
                    let c = CGPoint(x: (center.x - area.minX) * scale, y: (center.y - area.minY) * scale)
                    let angle = angle   // the angle set on the preview: a scan never turns by itself
                    let original = ImageOutput.straighten(img, centerPx: c, sidePx: side * scale, angle: angle)
                    let label = ImageOutput.straighten(img, centerPx: c, sidePx: labelMM * scale, angle: angle)
                    DispatchQueue.main.async {
                        guard let original, let label else { self.caption = "Could not cut the squares out of the scan"; return }
                        // The name is read now, so it can still be changed while the scanner runs
                        self.save(original: original, label: label, dpi: dpi)
                    }
                }
            }
        }
    }

    /// Label (4") in Save to, original (whole record) in Originals; whole glass = one file in Save to.
    // MARK: Free scans (0147): no draft selected

    struct FreeScan: Identifiable { var id: String { name }; let name: String; let label: URL; let original: URL?; let thumb: CGImage? }
    @Published var freeScans: [FreeScan] = []      // this session
    @Published var freeLightbox: URL?
    var freeFolder: URL { folder.appendingPathComponent("Free scans", isDirectory: true) }
    var freeOriginals: URL { originalsFolder.appendingPathComponent("Free scans", isDirectory: true) }

    /// scan_<yyyy-mm-dd>_<hhmm>, then _2, _3… when taken: a free scan never overwrites
    func nextFreeName(base: String? = nil) -> String {
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd_HHmm"; f.locale = Locale(identifier: "en_US_POSIX")
        let root = base ?? "scan_" + f.string(from: Date())
        func taken(_ n: String) -> Bool {
            let file = n + "." + format.ext
            return FileManager.default.fileExists(atPath: freeFolder.appendingPathComponent(file).path)
                || FileManager.default.fileExists(atPath: freeOriginals.appendingPathComponent(file).path)
                || freeScans.contains { $0.name == n }
        }
        if !taken(root) { return root }
        var i = 2
        while taken("\(root)_\(i)") { i += 1 }
        return "\(root)_\(i)"
    }

    /// Clear list (0154): empties the session list only; the files stay in Free scans, the next name is unchanged
    func clearFreeList() {
        let kept = freeScans
        guard !kept.isEmpty else { return }
        freeScans = []
        toasts.show("List cleared, \(kept.count) scan\(kept.count == 1 ? "" : "s") kept in Free scans") { [weak self] in
            guard let self else { return nil }
            self.freeScans = kept + self.freeScans
            return nil
        }
    }

    func trashFreeScan(_ s: FreeScan) {
        var t = Trashed()
        for u in [s.label, s.original].compactMap({ $0 }) { t.trash(u) }
        let index = freeScans.firstIndex { $0.name == s.name } ?? freeScans.count
        freeScans.removeAll { $0.name == s.name }
        if drafts.draft == nil { fileName = nextFreeName() }
        toasts.show("Moved to Trash: \(s.label.lastPathComponent)") { [weak self] in
            guard let self else { return nil }
            if let e = t.restore() { return e }
            self.freeScans.insert(s, at: min(index, self.freeScans.count))
            if self.drafts.draft == nil { self.fileName = self.nextFreeName() }
            return nil
        }
    }

    private func save(original: CGImage, label: CGImage?, dpi: Int) {
        let free = drafts.draft == nil
        // a Rips record (0218): label in Rips/Label, whole record in Rips/Full scan
        let rec = free ? nil : drafts.record(drafts.draft?.id)
        // a free scan: the typed name, made unique (never overwrites), in the "Free scans" subfolders
        let name = free ? nextFreeName(base: Names.clean(fileName)) : Names.clean(fileName)
        let fm = FileManager.default
        let file = name + "." + format.ext
        let labelDir = free ? freeFolder : (rec != nil ? drafts.archive.labels : folder)
        let origDir = free ? freeOriginals : (rec != nil ? drafts.archive.fullScans : originalsFolder)
        let main = labelDir.appendingPathComponent(file)
        let archive = label == nil ? nil : origDir.appendingPathComponent(file)
        do {
            try fm.createDirectory(at: labelDir, withIntermediateDirectories: true)
            if archive != nil { try fm.createDirectory(at: origDir, withIntermediateDirectories: true) }
            let existing = [main, archive].compactMap { $0 }.filter { fm.fileExists(atPath: $0.path) }
            if !existing.isEmpty {
                let alert = NSAlert()
                alert.messageText = "\(file) already exists"
                alert.informativeText = "Replace it with this scan? (" + existing.map { $0.deletingLastPathComponent().lastPathComponent }.joined(separator: " and ") + ")"
                alert.addButton(withTitle: "Replace")
                alert.addButton(withTitle: "Cancel")
                if alert.runModal() != .alertFirstButtonReturn { caption = "Not saved: the file already exists"; return }
            }
            let fmt = format, folderName = labelDir.lastPathComponent, origName = origDir.lastPathComponent
            let labelInches = preset == .record7 ? "3.8" : "4"
            caption = "Saving \(file)…"
            DispatchQueue.global(qos: .userInitiated).async {   // JPEG / TIFF encoding of large images: not on the main thread
                do {
                    try ImageOutput.write(label ?? original, to: main, format: fmt, dpi: dpi)
                    if let archive { try ImageOutput.write(original, to: archive, format: fmt, dpi: dpi) }
                    let thumb = DraftSession.thumbnail(main)
                    DispatchQueue.main.async {
                        self.caption = archive == nil
                            ? "Saved in \(folderName): \(file)"
                            : "Saved \(file): \(labelInches)\" label in \(folderName), whole record in \(origName)"
                        self.refreshDisk()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.scheduleSync() }   // a label scan is a cover
                        if free {
                            self.freeScans.append(FreeScan(name: name, label: main, original: archive, thumb: thumb ?? label ?? original))
                            if self.drafts.draft == nil { self.fileName = self.nextFreeName() }
                        } else if self.drafts.draft != nil, name == self.drafts.targetName {
                            self.drafts.saved(thumb ?? (label ?? original))
                        } else {
                            if let step = self.steps.first(where: { $0.name == name }) { self.thumbs[step.id] = thumb ?? label ?? original }
                            self.advance(after: name)
                        }
                    }
                } catch {
                    DispatchQueue.main.async { self.caption = error.localizedDescription }
                }
            }
        } catch {
            caption = error.localizedDescription
        }
    }

    private func advance(after name: String) {
        if let i = steps.firstIndex(where: { $0.name == name }) { steps[i].done = true }
        else if let sku = Names.parse(name).first?.sku, sku == steps.first?.sku || steps.isEmpty {
            // a typed name of this record: show it in the list as scanned
            var s = ScanStep(name: name); s.done = true; steps.append(s)
            steps.sort { (Int($0.role) ?? 99) < (Int($1.role) ?? 99) }
        }
        if let next = steps.first(where: { !$0.done }) { select(next) }
        else if !steps.isEmpty { addPhoto() }
    }
}

/// Two or more radio buttons in an NSAlert accessory: one on at a time
final class RadioGroup: NSObject {
    var buttons: [NSButton] = []
    @objc func pick(_ sender: NSButton) { for b in buttons { b.state = b === sender ? .on : .off } }
}
