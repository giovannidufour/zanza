import AppKit
import JavaScriptCore

/// Archive environment (decision 0218): Gio's own records, ripped with the same tools as the shop drafts, kept on the
/// Mac only. `archive.json` in the Archive folder lists them; each record has a folder of its own
/// (`<Artist> - <Title>/`) holding its label scans, whole-record originals, MP3, WAV and videos. Nothing here is ever
/// sent to the admin or read by Push / the originals backfill.
struct ArchiveRecord: Codable, Identifiable, Equatable {
    struct Line: Codable, Equatable { var position: String; var artist: String; var title: String }
    var id: UUID
    var folder: String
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
        ?? FileManager.default.urls(for: .musicDirectory, in: .userDomainMask)[0].appendingPathComponent("Archive") {
        didSet { UserDefaults.standard.set(folder, forKey: "archiveFolder"); load() }
    }
    @Published private(set) var records: [ArchiveRecord] = []
    @Published var error: String?

    init() { load() }

    var file: URL { folder.appendingPathComponent("archive.json") }

    func load() {
        guard let d = try? Data(contentsOf: file) else { records = []; return }
        do { records = try JSONDecoder().decode([ArchiveRecord].self, from: d) }
        catch { records = []; self.error = "archive.json could not be read: \(error.localizedDescription)" }
    }

    private func save() throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let enc = JSONEncoder(); enc.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        try enc.encode(records).write(to: file, options: .atomic)
    }

    func record(_ draftID: String?) -> ArchiveRecord? {
        guard let id = draftID, ArchiveRecord.isArchive(id) else { return nil }
        return records.first { $0.draftID == id }
    }
    func recordFolder(_ r: ArchiveRecord) -> URL { folder.appendingPathComponent(r.folder, isDirectory: true) }

    /// newest first; every word of the query in the record
    func search(_ query: String) -> [ArchiveRecord] {
        let words = query.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil)
            .split(whereSeparator: \.isWhitespace).map(String.init)
        let list = records.enumerated().sorted { a, b in a.element.added != b.element.added ? a.element.added > b.element.added : a.offset > b.offset }.map(\.element)
        guard !words.isEmpty else { return list }
        return list.filter { r in let h = r.haystack; return words.allSatisfy { h.contains($0) } }
    }

    func existing(discogsId: Int) -> [ArchiveRecord] { records.filter { $0.discogsId == discogsId } }

    /// Adds a record: its folder `<Artist> - <Title>` (second copy " (2)"), created now, then archive.json
    func add(_ r: ArchiveRecord) throws -> ArchiveRecord {
        var r = r
        if records.contains(where: { $0.id == r.id }) { r.id = UUID() }
        let base = Self.folderName(r.displayTitle.isEmpty ? "Untitled" : r.displayTitle)
        var name = base, n = 2
        let fm = FileManager.default
        while records.contains(where: { $0.folder.lowercased() == name.lowercased() }) || fm.fileExists(atPath: folder.appendingPathComponent(name).path) {
            name = "\(base) (\(n))"; n += 1
        }
        r.folder = name
        try fm.createDirectory(at: folder.appendingPathComponent(name, isDirectory: true), withIntermediateDirectories: true)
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
        return ArchiveRecord(id: UUID(), folder: "", added: today(), discogsId: d["releaseId"] as? Int, artist: artist, title: str("title"),
                             label: str("label"), catNo: str("catNo"), year: d["year"] as? Int, format: format,
                             genres: styles.isEmpty ? genres : styles, lines: lines)
    }
}

/// The shop's naming rule (`packages/file-names/file-names.js`, copied into Resources by build.sh) run in
/// JavaScriptCore, without SKU: `<role>_<slug>` (0218). The app never builds a name in Swift.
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
        let positions = r.lines.map(\.position)
        var images: [ImageTarget] = []
        for role in 1...max(3, roles) {
            let n = lib.invokeMethod("imageName", withArguments: ["", lines, positions, role])?.toString() ?? ""
            images.append(ImageTarget(role: role, label: role == 1 ? "Label A" : role == 2 ? "Label B" : "Other photo", name: n))
        }
        let rows = (lib.invokeMethod("fileNames", withArguments: ["", lines, positions])?.toArray() as? [[String: Any]]) ?? []
        if let failure { throw ScanError.message("file-names.js: \(failure)") }
        // clip names carry the record folder ("<folder>/a1_slug"): unique across records (two copies share a slug) and,
        // under the Archive folder, the path of the files themselves
        let clips: [ClipTarget] = rows.compactMap { row in
            guard let key = row["key"] as? String, key.hasPrefix("line-"), let i = Int(key.dropFirst(5)),
                  let role = row["role"] as? String, let name = row["name"] as? String else { return nil }
            let l = i < r.lines.count ? r.lines[i] : nil
            let artist = (l?.artist.isEmpty == false ? l?.artist : r.lines.first?.artist).flatMap { $0.isEmpty ? nil : $0 } ?? r.artist
            return ClipTarget(role: role.lowercased(), label: role, name: r.folder + "/" + name, artist: artist, title: l?.title ?? "", line: i + 1)
        }
        return Out(images: images, clips: clips)
    }
}

/// The file name part of a clip slot name ("<folder>/a1_slug" → "a1_slug"); shop names have no folder
func clipFileName(_ name: String) -> String { (name as NSString).lastPathComponent }
