import AppKit
import JavaScriptCore

/// Archive environment (decision 0218): Gio's own records, ripped with the same tools as the shop drafts, kept on the
/// Mac only. The Rips folder (default ~/Desktop/Rips, next to Shop) holds `archive.json` and the same folders as the
/// shop: Label, Full scan, Mp3, Wav, Video, flat. Names: `Artist - Title [LABEL FORMAT]` (file-names.js ripNames);
/// a second copy of a record gets ` (2)` on every name (`copy`, fixed when the record is added). Nothing here is ever sent to the admin or read by
/// Push / the originals backfill.
struct ArchiveRecord: Codable, Identifiable, Equatable {
    struct Line: Codable, Equatable { var position: String; var artist: String; var title: String }
    var id: UUID
    /// 2, 3… for another copy of a record already in the Rips: ` (2)` at the end of every file name; nil = the first
    var copy: Int? = nil
    /// 2 = `Artist - Title [LABEL FORMAT]` (Gio 2026-12-08); nil = the first build's `<role>_<slug>` (renamed by migrate())
    var naming: Int? = nil
    var added: String              // yyyy-mm-dd
    var discogsId: Int?
    var artist: String
    var title: String
    var label: String
    var catNo: String
    var year: Int?
    var format: String             // 7", 10", 12", LP or ""
    var genres: [String]
    var lines: [Line]

    /// the id the shared machinery (DraftSession, jobs, session assignments) knows it by
    var draftID: String { ArchiveRecord.prefix + id.uuidString }
    static let prefix = "archive:"
    static func isArchive(_ id: String?) -> Bool { id?.hasPrefix(prefix) ?? false }

    var displayTitle: String { [artist, title].filter { !$0.isEmpty }.joined(separator: " - ") }
    /// "7\" · added 2026-11-02" (first line of the row and of the head)
    var kicker: String { [format.isEmpty ? nil : format, "added \(added)"].compactMap { $0 }.joined(separator: " · ") }
    var summary: DraftSummary { DraftSummary(id: draftID, sku: nil, title: displayTitle, cat_no: catNo.isEmpty ? nil : catNo, photo_key: nil) }
    /// as the shop's tags (scan-targets): album = label + format, album artist "Gio"
    var tags: DraftTags {
        let album = [label.trimmingCharacters(in: .whitespaces), format].filter { !$0.isEmpty }.joined(separator: " ")
        return DraftTags(album: album.isEmpty ? displayTitle : album, album_artist: "Gio", label: label.isEmpty ? nil : label,
                         cat_no: catNo.isEmpty ? nil : catNo, year: year, genres: genres, record: displayTitle, format: format.isEmpty ? nil : format)
    }
    /// the words the Records search looks in
    var haystack: String {
        ([artist, title, label, catNo, format, year.map(String.init) ?? "", added] + lines.flatMap { [$0.artist, $0.title] })
            .joined(separator: " ").folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil)
    }
}

final class ArchiveStore: ObservableObject {
    @Published var folder: URL = UserDefaults.standard.url(forKey: "archiveFolder")
        ?? FileManager.default.urls(for: .desktopDirectory, in: .userDomainMask)[0].appendingPathComponent("Rips") {
        didSet { UserDefaults.standard.set(folder, forKey: "archiveFolder"); load() }
    }
    @Published var records: [ArchiveRecord] = []
    @Published var error: String?

    init() { load() }

    var file: URL { folder.appendingPathComponent("archive.json") }

    func load() {
        guard let d = try? Data(contentsOf: file) else { records = []; return }
        do { records = try JSONDecoder().decode([ArchiveRecord].self, from: d) }
        catch { records = []; self.error = "archive.json could not be read: \(error.localizedDescription)" }
    }

    func save() throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let enc = JSONEncoder(); enc.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        try enc.encode(records).write(to: file, options: .atomic)
    }

    func record(_ draftID: String?) -> ArchiveRecord? {
        guard let id = draftID, ArchiveRecord.isArchive(id) else { return nil }
        return records.first { $0.draftID == id }
    }
    /// The Rips subfolders, as the shop's (Gio 2026-12-08)
    var labels: URL { folder.appendingPathComponent("Label", isDirectory: true) }
    var fullScans: URL { folder.appendingPathComponent("Full scan", isDirectory: true) }
    var mp3: URL { folder.appendingPathComponent("Mp3", isDirectory: true) }
    var wav: URL { folder.appendingPathComponent("Wav", isDirectory: true) }
    var video: URL { folder.appendingPathComponent("Video", isDirectory: true) }
    var subfolders: [URL] { [labels, fullScans, mp3, wav, video] }
    func makeFolders() throws { for f in subfolders { try FileManager.default.createDirectory(at: f, withIntermediateDirectories: true) } }

    /// The names of a record (cached: file-names.js runs once per record and role count)
    private var nameCache: [String: FileNamesJS.Out] = [:]
    func names(_ r: ArchiveRecord, roles: Int = 6) -> FileNamesJS.Out? {
        let key = "\(r.id.uuidString):\(r.copy ?? 1):\(r.naming ?? 1):\(roles)"
        if let n = nameCache[key] { return n }
        guard let n = try? FileNamesJS.names(for: r, roles: roles) else { return nil }
        nameCache[key] = n
        return n
    }

    /// newest first; every word of the query in the record
    func search(_ query: String) -> [ArchiveRecord] {
        let words = query.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil)
            .split(whereSeparator: \.isWhitespace).map(String.init)
        let list = records.enumerated().sorted { a, b in a.element.added != b.element.added ? a.element.added > b.element.added : a.offset > b.offset }.map(\.element)
        guard !words.isEmpty else { return list }
        return list.filter { r in let h = r.haystack; return words.allSatisfy { h.contains($0) } }
    }

    func existing(discogsId: Int) -> [ArchiveRecord] { records.filter { $0.discogsId == discogsId } }

    func clearNames() { nameCache = [:] }

    /// Adds a record to archive.json. Its copy number is the first that gives names no other record has and no file in
    /// the Rips folders has (never overwrite: a second copy of the same release gets `_2`)
    func add(_ r: ArchiveRecord) throws -> ArchiveRecord {
        var r = r
        if records.contains(where: { $0.id == r.id }) { r.id = UUID() }
        r.naming = 2
        try makeFolders()
        let fm = FileManager.default
        var taken = Set<String>()
        for other in records { if let n = names(other) { taken.formUnion(n.images.map(\.name) + n.clips.map(\.name)) } }
        for f in subfolders { for file in (try? fm.contentsOfDirectory(atPath: f.path)) ?? [] { taken.insert((file as NSString).deletingPathExtension) } }
        var copy = 1
        while true {
            r.copy = copy == 1 ? nil : copy
            guard let n = names(r) else { throw ScanError.message("file-names.js is missing from the app: rebuild it with build.sh.") }
            if (n.images.map(\.name) + n.clips.map(\.name)).allSatisfy({ !taken.contains($0) }) { break }
            copy += 1
        }
        records.append(r)
        do { try save() } catch { records.removeAll { $0.id == r.id }; throw error }
        return r
    }

    /// Characters macOS (and Finder) cannot take in a folder name; never a leading dot; at most 120 characters
    static func folderName(_ s: String) -> String {
        var t = s.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-")
            .components(separatedBy: .controlCharacters).joined()
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespaces)
        while t.hasPrefix(".") { t.removeFirst() }
        if t.count > 120 { t = String(t.prefix(120)).trimmingCharacters(in: .whitespaces) }
        return t.isEmpty ? "Untitled" : t
    }

    static func today() -> String {
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
        return f.string(from: Date())
    }
    /// "2 Nov" (the duplicate note, as Figma)
    static func short(_ added: String) -> String {
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
        guard let d = f.date(from: added) else { return added }
        let o = DateFormatter(); o.dateFormat = "d MMM"; o.locale = Locale(identifier: "en_US_POSIX")
        let y = DateFormatter(); y.dateFormat = "yyyy"
        return y.string(from: d) == y.string(from: Date()) ? o.string(from: d) : added
    }

    // MARK: From Discogs

    /// The record from discogs-lookup { releaseId } (same fields the admin reads)
    static func record(fromDiscogs d: [String: Any]) -> ArchiveRecord {
        func str(_ k: String) -> String { (d[k] as? String)?.trimmingCharacters(in: .whitespaces) ?? "" }
        let artist = str("artistCredit").isEmpty ? str("artist") : str("artistCredit")
        let fmt = d["format"] as? [String: Any]
        let desc = (fmt?["descriptions"] as? [String]) ?? []
        // as listing-draft.js formatOf: LP first, then 7" / 10" / 12"
        let format = desc.contains("LP") ? "LP" : (["7\"", "10\"", "12\""].first { desc.contains($0) } ?? "")
        let styles = (d["styles"] as? [String]) ?? [], genres = (d["genres"] as? [String]) ?? []
        let tracks = (d["tracks"] as? [[String: Any]]) ?? []
        let lines: [ArchiveRecord.Line] = tracks.compactMap { t in
            let title = ((t["title"] as? String) ?? "").trimmingCharacters(in: .whitespaces)
            guard !title.isEmpty else { return nil }
            let credit = ((t["artistCredit"] as? String) ?? "").trimmingCharacters(in: .whitespaces)
            let a = credit.isEmpty ? ((t["artist"] as? String) ?? "") : credit
            return .init(position: ((t["position"] as? String) ?? "").uppercased(), artist: a.trimmingCharacters(in: .whitespaces), title: title)
        }
        return ArchiveRecord(id: UUID(), added: today(), discogsId: d["releaseId"] as? Int, artist: artist, title: str("title"),
                             label: str("label"), catNo: str("catNo"), year: d["year"] as? Int, format: format,
                             genres: styles.isEmpty ? genres : styles, lines: lines)
    }
}

/// The naming rules of `packages/file-names/file-names.js` (copied into Resources by build.sh) run in JavaScriptCore:
/// Rips names `Artist - Title [LABEL FORMAT]` (ripNames, 0218); the first build's `<role>_<slug>` only to rename old
/// files. The app never builds a name in Swift.
enum FileNamesJS {
    private static let source: String? = Bundle.main.url(forResource: "file-names", withExtension: "js")
        .flatMap { try? String(contentsOf: $0, encoding: .utf8) }

    struct Out { let images: [ImageTarget]; let clips: [ClipTarget] }

    static func names(for r: ArchiveRecord, roles: Int) throws -> Out {
        guard let source else { throw ScanError.message("file-names.js is missing from the app: rebuild it with build.sh.") }
        guard let ctx = JSContext() else { throw ScanError.message("JavaScriptCore is not available") }
        var failure: String?
        ctx.exceptionHandler = { _, e in failure = e?.toString() }
        ctx.evaluateScript(source)
        guard let lib = ctx.objectForKeyedSubscript("HighmuzikFileNames"), !lib.isUndefined else {
            throw ScanError.message("file-names.js did not load: \(failure ?? "?")")
        }
        let lines = r.lines.map { ["artist": $0.artist, "title": $0.title] }
        func artistOf(_ i: Int) -> String {
            let l = i < r.lines.count ? r.lines[i] : nil
            return (l?.artist.isEmpty == false ? l?.artist : r.lines.first?.artist).flatMap { $0.isEmpty ? nil : $0 } ?? r.artist
        }
        if r.naming == 2 {
            let rec: [String: Any] = ["artist": r.artist, "title": r.title, "label": r.label, "format": r.format]
            let out = lib.invokeMethod("ripNames", withArguments: [rec, lines, r.lines.map(\.position), max(3, roles), r.copy ?? 1])
            if let failure { throw ScanError.message("file-names.js: \(failure)") }
            let imgs = (out?.objectForKeyedSubscript("images")?.toArray() as? [[String: Any]]) ?? []
            let cls = (out?.objectForKeyedSubscript("clips")?.toArray() as? [[String: Any]]) ?? []
            guard !imgs.isEmpty else { throw ScanError.message("file-names.js has no ripNames: rebuild the app with build.sh.") }
            let images = imgs.compactMap { o -> ImageTarget? in
                guard let role = (o["role"] as? NSNumber)?.intValue, let n = o["name"] as? String else { return nil }
                return ImageTarget(role: role, label: role == 1 ? "Label A" : role == 2 ? "Label B" : "Other photo", name: n)
            }
            let clips = cls.compactMap { o -> ClipTarget? in
                guard let i = (o["line"] as? NSNumber)?.intValue, let role = o["role"] as? String, let n = o["name"] as? String else { return nil }
                return ClipTarget(role: role.lowercased(), label: role, name: n, artist: artistOf(i), title: i < r.lines.count ? r.lines[i].title : "", line: i + 1)
            }
            return Out(images: images, clips: clips)
        }
        let suffix = (r.copy ?? 1) > 1 ? "_\(r.copy!)" : ""
        let positions = r.lines.map(\.position)
        var images: [ImageTarget] = []
        for role in 1...max(3, roles) {
            let n = lib.invokeMethod("imageName", withArguments: ["", lines, positions, role])?.toString() ?? ""
            images.append(ImageTarget(role: role, label: role == 1 ? "Label A" : role == 2 ? "Label B" : "Other photo", name: n + suffix))
        }
        let rows = (lib.invokeMethod("fileNames", withArguments: ["", lines, positions])?.toArray() as? [[String: Any]]) ?? []
        if let failure { throw ScanError.message("file-names.js: \(failure)") }
        let clips: [ClipTarget] = rows.compactMap { row in
            guard let key = row["key"] as? String, key.hasPrefix("line-"), let i = Int(key.dropFirst(5)),
                  let role = row["role"] as? String, let name = row["name"] as? String else { return nil }
            return ClipTarget(role: role.lowercased(), label: role, name: name + suffix, artist: artistOf(i), title: i < r.lines.count ? r.lines[i].title : "", line: i + 1)
        }
        return Out(images: images, clips: clips)
    }
}

/// The file name of a clip slot (kept for the views; Rips names are plain since the flat layout)
func clipFileName(_ name: String) -> String { (name as NSString).lastPathComponent }
/// A shop name starts with the 5-digit SKU (0136); a Rips name never does (0218)
func isShopName(_ name: String) -> Bool { name.range(of: #"^\d{5}_"#, options: .regularExpression) != nil }
