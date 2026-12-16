import AppKit

/// One image position of the picked draft (0138): position = role = file name. `scanned` = its files are on disk.
struct Slot: Identifiable, Equatable {
    let id = UUID()          // follows the scan when rows are reordered
    var scanned: Bool
    var thumb: CGImage?
    static func == (a: Slot, b: Slot) -> Bool { a.id == b.id && a.scanned == b.scanned && a.thumb === b.thumb }
}

/// Sign-in state, draft search, the picked draft and its image slots.
final class DraftSession: ObservableObject {
    enum SignIn {
        case signedOut, codeSent(String), signedIn
        var isSignedIn: Bool { if case .signedIn = self { return true }; return false }
    }
    @Published var signIn: SignIn = Backend.shared.signedIn ? .signedIn : .signedOut
    @Published var busy = false
    @Published var error: String?

    @Published var query = "" { didSet { scheduleSearch() } }
    @Published var results: [DraftSummary] = []
    @Published var draft: DraftSummary?
    /// names of positions 1…N, from scan-targets (the app never builds a name)
    @Published var names: [ImageTarget] = []
    /// clip slots and tag data of the open draft (0141)
    @Published var clips: [ClipTarget] = []
    @Published var tags: DraftTags?
    /// slots per draft id once opened, for the media status of the rows (images, clips)
    @Published var slotCounts: [String: (images: Int, clips: Int)] = [:]
    /// what each opened draft needs for the automatic export (0144): kept after switching draft
    struct Cached { let draft: DraftSummary; let names: [ImageTarget]; let clips: [ClipTarget]; let tags: DraftTags? }
    var cache: [String: Cached] = [:]
    /// what is at each position (same count as names)
    @Published var slots: [Slot] = []
    @Published var target: Int?          // the next Scan fills it: the first empty position, or the one clicked (0225)
    /// Lightbox (Figma 2441:24959): index of the scan shown large, nil = closed
    @Published var lightbox: Int?

    weak var app: AppModel?

    // MARK: Environment (0218): Shop = admin drafts, Archive = Gio's own records (local, archive.json)

    enum Environment: String { case shop, archive }
    @Published private(set) var environment: Environment = Environment(rawValue: UserDefaults.standard.string(forKey: "environment") ?? "") ?? .shop
    let archive = ArchiveStore()
    var isArchive: Bool { environment == .archive }
    /// the search of the environment not shown (each one keeps its own; the selection is kept in UserDefaults)
    private var otherQuery = ""
    private var lastKey: String { isArchive ? "lastArchiveID" : "lastDraftID" }

    func switchEnvironment(_ env: Environment) {
        guard env != environment else { return }
        if app?.scanner.busy == true { app?.caption = "Wait for the scan to finish, then switch"; return }
        closeNewDraft(); addByHandOpen = false
        loadToken = UUID()
        draft = nil; names = []; slots = []; clips = []; tags = nil; target = nil; lightbox = nil; results = []; error = nil
        let q = otherQuery; otherQuery = query
        environment = env
        UserDefaults.standard.set(env.rawValue, forKey: "environment")
        restored = false
        query = q            // didSet searches (local filter in the Archive)
        search()
        if env == .archive { syncArchive() }   // 0222: the Personal collection of the admin
        if env == .archive, app?.tab == .price { app?.tab = .scans }
        if env == .shop, app?.tab == .info { app?.tab = .scans }   // Info is the Archive's (0223)
        app?.syncFileName()
        app?.caption = env == .archive ? "Archive: your records, the admin's Personal collection" : "Shop: admin drafts"
    }

    /// The Archive record of an id, nil for shop drafts
    func record(_ id: String?) -> ArchiveRecord? { archive.record(id) }
    /// Where the label scans (and, with `_original`, the whole-record originals) of a draft or record are
    func labelsFolder(_ id: String?) -> URL? {
        if ArchiveRecord.isArchive(id) { return archive.labels }
        return app?.folder
    }
    /// (folder, suffix) of the label and the whole-record scan of an image name: Label + Full scan, of the shop or of the Rips
    func imageFolders(_ id: String?) -> [(URL, String)] {
        if ArchiveRecord.isArchive(id) { return record(id) == nil ? [] : [(archive.labels, ""), (archive.fullScans, "")] }
        return [app?.folder, app?.originalsFolder].compactMap { $0 }.map { ($0, "") }
    }

    // MARK: New record (Archive, 0218): from Discogs, read once, nothing written on the server; or by hand

    @Published var addByHandOpen = false
    @Published var archiveDuplicate: (release: DiscogsResult, existing: [ArchiveRecord])?

    /// 0222: a new record is made in the admin's Personal collection (scanner-draft, then section personal), then
    /// added to archive.json with its listing; signed out it stays local and goes to the admin at the next sync
    func addRecord(from r: DiscogsResult, force: Bool = false) {
        if !force, case let list = archive.existing(discogsId: r.id), !list.isEmpty { archiveDuplicate = (r, list); return }
        creating = r.title; archiveDuplicate = nil; error = nil
        Task { @MainActor in
            do {
                let d = try await Backend.shared.discogsRelease(r.id)
                var rec = ArchiveStore.record(fromDiscogs: d)
                if rec.discogsId == nil { rec.discogsId = r.id }
                try? await self.linkToAdmin(&rec)   // a failure leaves it local: the next sync tries again
                let added = try self.archive.add(rec)
                self.creating = nil
                self.openRecord(added)
            } catch {
                self.creating = nil; self.error = error.localizedDescription
            }
        }
    }

    func addRecordByHand(_ r: ArchiveRecord) {
        Task { @MainActor in
            var rec = r
            try? await self.linkToAdmin(&rec)
            do { self.openRecord(try self.archive.add(rec)) } catch { self.error = error.localizedDescription }
        }
    }

    // MARK: Info tab (0223): the words of the open Archive record, from Discogs or by hand

    @Published var info = RecordForm()
    /// the record `info` was read from (and its words then): Save is on once the form differs
    @Published var infoOf: String?
    @Published var infoSaved = RecordForm()
    @Published var infoBusy: String?        // "Pulling from Discogs…", "Saving…"
    @Published var infoStatus: String?
    @Published var infoError: String?

    /// The form of the open record (read again when another record is open)
    func loadInfo() {
        guard let d = draft, let r = record(d.id) else { infoOf = nil; return }
        guard infoOf != d.id else { return }
        info = RecordForm(r); infoSaved = info; infoOf = d.id; infoStatus = nil; infoError = nil
    }
    var infoChanged: Bool { infoOf != nil && info != infoSaved }

    /// Fills the form from the Discogs release in its field (saved only with Save)
    func pullFromDiscogs() {
        guard let id = info.discogsId else { infoError = "Paste a Discogs release link or number first"; return }
        infoBusy = "Pulling from Discogs…"; infoError = nil
        Task { @MainActor in
            defer { self.infoBusy = nil }
            do {
                let d = try await Backend.shared.discogsRelease(id)
                var r = ArchiveStore.record(fromDiscogs: d)
                if r.discogsId == nil { r.discogsId = id }
                self.info = RecordForm(r)
                self.infoStatus = "From Discogs: check and save"
            } catch { self.infoError = "Discogs: \(error.localizedDescription)" }
        }
    }

    /// Save: the admin's Personal collection record first (nothing changes on this Mac if it fails), then this Mac's
    /// record and the Rips files of the record, renamed to the new names (tags rewritten by the next sync)
    func saveInfo() {
        guard let d = draft, let old = record(d.id), infoOf == d.id else { return }
        var new = info.record(base: old)
        let pulledGenres = info.genres != infoSaved.genres || new.discogsId != old.discogsId
        infoBusy = "Saving…"; infoError = nil; infoStatus = nil
        Task { @MainActor in
            defer { self.infoBusy = nil }
            do {
                try self.archive.assignCopy(&new, ignoring: old)   // before the admin: a failure here changes nothing anywhere
                if let id = old.listingId { try await Backend.shared.updatePersonal(id, new, was: old, genres: pulledGenres ? new.genres : nil) }
                let report = self.app?.renameRecord(from: old, to: &new) ?? []
                try self.archive.replace(new)
                self.archive.clearNames()
                self.info = RecordForm(new); self.infoSaved = self.info
                self.infoStatus = old.listingId == nil ? "Saved on this Mac (not in the admin yet)" : "Saved, in the admin too"
                if !report.isEmpty { self.infoError = report.joined(separator: " · ") }
                self.results = self.archive.search(self.query).map(\.summary)
                if let fresh = self.results.first(where: { $0.id == d.id }) { self.draft = fresh }
                self.cache[d.id] = nil
                self.refreshOpenRecord()
                self.app?.refreshDisk()
            } catch { self.infoError = "Not saved: \(error.localizedDescription)" }
        }
    }

    // MARK: Personal collection sync (0222): archive.json ↔ the admin's listings of section `personal`

    @Published var archiveSyncing = false

    /// Makes the admin listing of a record not in the admin yet: from its Discogs release (scanner-draft, as a shop
    /// draft, then section personal) or by hand (admin_save_listing)
    @MainActor func linkToAdmin(_ r: inout ArchiveRecord) async throws {
        guard r.listingId == nil, Backend.shared.signedIn else { return }
        if let did = r.discogsId, case let .created(id, sku) = try await Backend.shared.createDraft(releaseId: did, force: true) {
            r.listingId = id; r.sku = Int(sku)
            try await Backend.shared.makePersonal(id)
        } else {
            let made = try await Backend.shared.createPersonal(r)
            r.listingId = made.id; r.sku = made.sku
        }
    }

    /// Signed in: local records go to the admin once; the admin's Personal collection comes into archive.json (new
    /// records added with their Rips names; a record without files in the Rips takes the admin's artist, titles,
    /// label… so a photo-made "Untitled record" gets its names once Gio fills it in the admin)
    func syncArchive() {
        guard Backend.shared.signedIn, !archiveSyncing else { return }
        archiveSyncing = true
        Task { @MainActor in
            defer { self.archiveSyncing = false }
            do {
                // 1. records of this Mac not in the admin yet (a linked record whose listing left the Personal collection,
                //    deleted or moved to the Bargain crate, stays as it is on this Mac)
                for rec in self.archive.records where rec.listingId == nil {
                    var r = rec
                    try await self.linkToAdmin(&r)
                    try self.archive.replace(r)
                }
                // 2. the admin's records
                let fresh = try await Backend.shared.personalRecords()
                let disk = self.archive.filesOnDisk()
                for p in fresh {
                    var r = Self.record(from: p)
                    if let local = self.archive.records.first(where: { $0.listingId == p.id }) {
                        var u = local
                        u.sku = r.sku; u.photoKey = r.photoKey
                        if !self.archive.hasFiles(local, on: disk) {
                            u.discogsId = r.discogsId; u.artist = r.artist; u.title = r.title; u.label = r.label; u.catNo = r.catNo
                            u.year = r.year; u.format = r.format; u.genres = r.genres
                            if local.discogsId == r.discogsId && local.lines.count == r.lines.count {   // same pressing: keep its positions
                                u.lines = zip(r.lines, local.lines).map { ArchiveRecord.Line(position: $1.position, artist: $0.artist, title: $0.title) }
                            } else {
                                u.lines = await self.withPositions(r.lines, discogsId: r.discogsId)
                            }
                        }
                        if u != local {
                            if !self.archive.hasFiles(local, on: disk) {
                                try self.archive.assignCopy(&u)
                                // not the name cache: it is keyed by id and copy, and u has new words under the same ones
                                if (try? FileNamesJS.names(for: u, roles: 6))?.images.map(\.name) != (try? FileNamesJS.names(for: local, roles: 6))?.images.map(\.name) { self.archive.dropFetched(&u) }
                            }
                            try self.archive.replace(u)
                        }
                    } else {
                        r.lines = await self.withPositions(r.lines, discogsId: r.discogsId)
                        _ = try self.archive.add(r)
                    }
                }
                self.archive.clearNames()
                await self.fetchPhotos(fresh)
                if self.infoOf != nil && !self.infoChanged { self.infoOf = nil; self.loadInfo() }   // the Info form shows the synced words
                if self.isArchive { self.search(); if self.draft != nil { self.refreshOpenRecord() } }
                self.app?.refreshDisk()
            } catch {
                self.error = "Archive not synced with the admin: \(error.localizedDescription)"
            }
        }
    }

    /// The admin's photos (Take photos on the phone, 0220) as this Mac's scans: Label photo n → Rips/Label, Full
    /// original n → Rips/Full scan, both with the Rips name of role n, so the slots, the Push and the ID3 cover use
    /// them like a scan. Only where that role has no file yet: a scan on the Mac is never replaced.
    @MainActor private func fetchPhotos(_ fresh: [Backend.PersonalRecord]) async {
        var failed = 0, fetched = 0
        for p in fresh {
            guard var r = archive.records.first(where: { $0.listingId == p.id }) else { continue }
            let before = r
            let labels = p.photo_keys ?? [], fulls = p.original_keys ?? []
            guard !labels.isEmpty || !fulls.isEmpty, let n = try? FileNamesJS.names(for: r, roles: max(3, labels.count, fulls.count)) else { continue }
            for (keys, folder) in [(labels, archive.labels), (fulls, archive.fullScans)] {
                // 0225: a record scanned on this Mac is not filled from the admin: its photos there are this Mac's
                // pushed scans, gaps closed (a Label B pushed alone is the admin's photo 1, not Label A)
                let scanned = n.images.contains { img in
                    guard let f = file(named: img.name, in: folder) else { return false }
                    return !archive.isFetched(folder.lastPathComponent + "/" + f.lastPathComponent)
                }
                if scanned { continue }
                let dir = folder.lastPathComponent + "/"
                var done = Set(r.fetchedKeys ?? [])
                if r.fetchedKeys == nil {   // records fetched before 0236: what sits at a key's position is that key
                    for (i, key) in keys.enumerated() where i < n.images.count && file(named: n.images[i].name, in: folder) != nil { done.insert(dir + key) }
                }
                for (i, key) in keys.enumerated() where !done.contains(dir + key) {
                    // its own position, else the first free one (0236: after a reorder the positions moved)
                    let free = n.images.indices.filter { file(named: n.images[$0].name, in: folder) == nil }
                    guard let at = free.contains(i) ? i : free.first else { break }
                    let name = n.images[at].name
                    let ext = (key as NSString).pathExtension.isEmpty ? "jpg" : (key as NSString).pathExtension
                    let dest = folder.appendingPathComponent(name).appendingPathExtension(ext)
                    do {
                        try await Backend.shared.download(key: key, to: dest)
                        let size = (try? FileManager.default.attributesOfItem(atPath: dest.path))?[.size] as? Int ?? 0
                        r.fetched = (r.fetched ?? [:]).merging([folder.lastPathComponent + "/" + dest.lastPathComponent: size]) { $1 }
                        done.insert(dir + key)
                        fetched += 1
                    } catch { failed += 1 }
                }
                let others = (r.fetchedKeys ?? []).filter { !$0.hasPrefix(dir) }
                r.fetchedKeys = others + keys.map { dir + $0 }.filter(done.contains)
            }
            if r != before { try? archive.replace(r) }
        }
        if fetched > 0 { app?.caption = "\(fetched) phone photo\(fetched == 1 ? "" : "s") from the admin saved in Rips" }
        if failed > 0 { error = "\(failed) photo\(failed == 1 ? "" : "s") from the admin could not be downloaded" }
    }

    /// The Discogs positions (A1, B…) of the lines, read once: they decide Label A / B and the clip roles
    @MainActor func withPositions(_ lines: [ArchiveRecord.Line], discogsId: Int?) async -> [ArchiveRecord.Line] {
        guard let did = discogsId, let d = try? await Backend.shared.discogsRelease(did) else { return lines }
        let tracks = ArchiveStore.record(fromDiscogs: d).lines
        guard tracks.count == lines.count else { return lines }
        return zip(lines, tracks).map { ArchiveRecord.Line(position: $1.position, artist: $0.artist, title: $0.title) }
    }

    /// An admin record as an Archive record (added = the day it was made in the admin)
    static func record(from p: Backend.PersonalRecord) -> ArchiveRecord {
        let rel = p.release
        let lines = (rel?.lines ?? []).sorted { $0.position < $1.position }
            .map { ArchiveRecord.Line(position: "", artist: ($0.artist ?? "").trimmingCharacters(in: .whitespaces), title: ($0.title ?? "").trimmingCharacters(in: .whitespaces)) }
        let custom = (p.custom_title ?? "").trimmingCharacters(in: .whitespaces)
        let title = custom.isEmpty ? lines.map(\.title).filter { !$0.isEmpty }.joined(separator: " / ") : custom
        return ArchiveRecord(id: UUID(), added: String(p.created_at.prefix(10)), discogsId: rel?.discogs_release_id,
                             artist: lines.first?.artist ?? "", title: title, label: rel?.label ?? "", catNo: rel?.cat_no ?? "",
                             year: rel?.year_precision == "decade" ? nil : rel?.year, format: rel?.format ?? "", genres: rel?.genres ?? [],
                             lines: lines, listingId: p.id, sku: p.sku, photoKey: p.photo_keys?.first)
    }

    private func refreshOpenRecord() { load(roles: max(3, names.count)) }

    func openRecord(_ r: ArchiveRecord) {
        closeNewDraft(); addByHandOpen = false
        query = ""
        results = archive.search("").map(\.summary)
        app?.refreshDisk()
        if draft?.id != r.draftID { pick(r.summary) }
    }

    // MARK: New draft from Discogs (0145): pick a release, the backend makes the draft (as Memo → Create draft)

    @Published var newDraftOpen = false
    @Published var discogsQuery = "" { didSet { scheduleDiscogs() } }
    @Published var discogsResults: [DiscogsResult] = []
    @Published var discogsSearching = false
    @Published var creating: String?                       // release title while scanner-draft runs
    @Published var duplicate: (release: DiscogsResult, existing: [(id: String, sku: String, status: String)])?
    private var discogsTask: Task<Void, Never>?

    func openNewDraft() { newDraftOpen = true; addByHandOpen = false; discogsQuery = ""; discogsResults = []; duplicate = nil; archiveDuplicate = nil; creating = nil; error = nil }
    func closeNewDraft() { newDraftOpen = false; discogsTask?.cancel(); duplicate = nil; archiveDuplicate = nil; creating = nil }

    private func scheduleDiscogs() {
        discogsTask?.cancel()
        let q = discogsQuery.trimmingCharacters(in: .whitespaces)
        guard q.count >= 3 else { discogsResults = []; discogsSearching = false; return }
        discogsTask = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            self.discogsSearching = true
            let found = (try? await Backend.shared.discogsSearch(q)) ?? []
            guard !Task.isCancelled, self.discogsQuery.trimmingCharacters(in: .whitespaces) == q else { return }
            self.discogsResults = found; self.discogsSearching = false
        }
    }

    func create(from r: DiscogsResult, force: Bool = false) {
        creating = r.title; duplicate = nil; error = nil
        Task { @MainActor in
            do {
                switch try await Backend.shared.createDraft(releaseId: r.id, force: force) {
                case .created(let id, let sku):
                    self.creating = nil; self.closeNewDraft()
                    self.query = ""
                    await self.openDraft(id: id, sku: sku)
                case .existing(let list):
                    self.creating = nil; self.duplicate = (r, list)
                }
            } catch {
                self.creating = nil; self.error = error.localizedDescription
            }
        }
    }

    /// Select a draft by id: refresh the list, then pick it (its SKU is a sure search hit)
    @MainActor func openDraft(id: String, sku: String) async {
        closeNewDraft()
        let latest = (try? await Backend.shared.drafts(matching: "")) ?? []
        let bySKU = (try? await Backend.shared.drafts(matching: sku)) ?? []
        results = latest
        if let d = (latest + bySKU).first(where: { $0.id == id }) {
            if !results.contains(where: { $0.id == id }) { results.insert(d, at: 0) }
            pick(d)
        } else {
            app?.caption = "SKU \(sku) is not a draft (it may be published): open it in the admin"
        }
    }
    private var searchTask: Task<Void, Never>?

    // MARK: Sign in

    func sendCode(_ email: String) {
        run { try await Backend.shared.sendCode(to: email.trimmingCharacters(in: .whitespaces)); return { self.signIn = .codeSent(email) } }
    }
    func verify(_ code: String) {
        guard case .codeSent(let email) = signIn else { return }
        run {
            try await Backend.shared.verify(email: email, code: code.trimmingCharacters(in: .whitespaces))
            return { self.signIn = .signedIn; self.search(); if self.isArchive { self.syncArchive() } }
        }
    }
    func signOut() {
        Backend.shared.signOut()
        signIn = .signedOut
        if !isArchive { draft = nil; names = []; slots = []; results = []; target = nil }   // the Archive is local
    }

    // MARK: Search and pick

    private func scheduleSearch() {
        searchTask?.cancel()
        searchTask = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 300_000_000)
            if !Task.isCancelled { self.search() }
        }
    }

    func search() {
        let q = query
        if isArchive {   // local: archive.json, never the admin
            results = archive.search(q).map(\.summary)
            if let open = draft, let fresh = results.first(where: { $0.id == open.id }) { draft = fresh }
            restoreLastDraft()
            return
        }
        run {
            async let all = Backend.shared.drafts(matching: q)
            async let personal = Backend.shared.personalIDs()
            let skip = (try? await personal) ?? []   // 0222: the Personal collection is the Archive
            let found = (try await all).filter { !skip.contains($0.id) }
            return {
            guard self.query == q, !self.isArchive else { return }
            self.results = found
            self.app?.backfillOriginals()   // 0202: once per launch, signed in
            if let open = self.draft, let fresh = found.first(where: { $0.id == open.id }) { self.draft = fresh }   // renamed (0196)
            self.restoreLastDraft()
        } }
    }

    /// Picking a draft rebuilds the list from that draft only (bug 2026-11-22: the previous draft's scans stayed in the
    /// list under the new SKU's names). Nothing carries over: positions, thumbnails, target, undo, lightbox.
    func pick(_ d: DraftSummary) {
        guard d.id != draft?.id else { deselect(); return }   // clicking the selected row again deselects (0147)
        // a scan in progress belongs to the draft it was started for: switch only when it is saved
        if app?.scanner.busy == true { app?.caption = "Wait for the scan to finish, then pick the other draft"; return }
        loadToken = UUID()
        draft = d; names = []; slots = []; clips = []; tags = nil; target = nil; lightbox = nil
        UserDefaults.standard.set(d.id, forKey: lastKey)
        app?.syncFileName()
        let onDisk = scannedRoles(d)
        load(roles: max(3, onDisk.max() ?? 0))
    }

    /// 0228: deletes an Archive record: from the admin's Personal collection (photos and clips to its media trash) and
    /// from archive.json. Its files in the Rips folders stay on the Mac. One confirmation, no undo.
    func deleteRecord(_ d: DraftSummary) {
        guard let r = archive.record(d.id) else { return }
        if app?.scanner.busy == true && draft?.id == d.id { app?.caption = "Wait for the scan to finish"; return }
        if r.listingId != nil && !Backend.shared.signedIn { error = "Sign in under Shop to delete a record that is in the admin"; return }
        let a = NSAlert()
        a.messageText = "Delete “\(r.displayTitle.isEmpty ? "Untitled record" : r.displayTitle)”?"
        a.informativeText = (r.listingId != nil ? "It is deleted from the admin’s Personal collection, with its photos and samples there. " : "")
            + "Its files in the Rips folders stay on this Mac. This cannot be undone."
        a.alertStyle = .warning
        a.addButton(withTitle: "Delete"); a.addButton(withTitle: "Cancel")
        guard a.runModal() == .alertFirstButtonReturn else { return }
        Task { @MainActor in
            do {
                if let id = r.listingId { try await Backend.shared.deletePersonal(id) }
                if self.draft?.id == d.id { self.deselect() }
                try self.archive.remove(r.id)
                self.search()
                self.app?.caption = "Deleted \(r.displayTitle.isEmpty ? "the record" : r.displayTitle) · files in Rips kept"
                self.app?.refreshDisk()
            } catch {
                self.error = "Not deleted: \(error.localizedDescription)"
            }
        }
    }

    /// No draft: free scans (0147). The list and the search stay as they are.
    func deselect() {
        if app?.scanner.busy == true { app?.caption = "Wait for the scan to finish"; return }
        loadToken = UUID()
        draft = nil; names = []; slots = []; clips = []; tags = nil; target = nil; lightbox = nil
        UserDefaults.standard.removeObject(forKey: lastKey)
        app?.syncFileName()
        app?.caption = isArchive ? "Free scan: no record" : "Free scan: no draft"
    }

    /// The app starts on the draft selected last time (none if it was deselected)
    private var restored = false
    private func restoreLastDraft() {
        guard !restored, draft == nil, let id = UserDefaults.standard.string(forKey: lastKey) else { restored = true; return }
        restored = true
        if let d = results.first(where: { $0.id == id }) { pick(d) }
    }

    func changeDraft() { loadToken = UUID(); draft = nil; names = []; slots = []; clips = []; tags = nil; target = nil; lightbox = nil; search() }

    /// A load started for one draft never applies to another one picked meanwhile
    private var loadToken = UUID()

    func addImage() { load(roles: names.count + 1) }

    /// Update (0160): re-read the open draft (image names, clip slots, tags) and the list from the admin, for a draft
    /// edited in the admin while the app was open
    func refresh(silent: Bool = false) {
        if isArchive {   // the list and the open record again from archive.json, then the admin's Personal collection (0222)
            search()
            if draft != nil { load(roles: max(3, names.count)) }
            syncArchive()
            return
        }
        search()
        app?.pricing.reload(results.map(\.id))   // price and conditions too (0196)
        guard draft != nil else { return }
        load(roles: max(3, names.count))
        if !silent { app?.caption = "Draft updated from the admin" }
    }

    /// Fetch the names of positions 1…roles and read which ones already have files on disk
    private func load(roles: Int) {
        guard let d = draft else { return }
        let token = loadToken
        let rec = record(d.id)
        if ArchiveRecord.isArchive(d.id) && rec == nil { error = "This record is no longer in archive.json"; return }
        run {
            let detail: DraftInfo
            if let rec {   // Archive (0218): the names from file-names.js, the tags from the record; nothing from the server
                let n = try FileNamesJS.names(for: rec, roles: roles)
                detail = DraftInfo(images: n.images, clips: n.clips, tags: rec.tags)
            } else {
                detail = try await Backend.shared.detail(of: d.id, roles: roles)
            }
            let list = detail.images
            return {
                guard token == self.loadToken, self.draft?.id == d.id else { return }   // another draft was picked
                self.names = list
                self.clips = detail.clips; self.tags = detail.tags
                self.slotCounts[d.id] = (list.count, detail.clips.count)
                self.cache[d.id] = Cached(draft: d, names: list, clips: detail.clips, tags: detail.tags)
                self.app?.scheduleSync(d.id)   // tags may have changed on the server: rewrite what is out of date
                var s = self.slots
                while s.count < list.count { s.append(Slot(scanned: false, thumb: nil)) }
                if s.count > list.count { s = Array(s.prefix(list.count)) }
                for (i, n) in list.enumerated() where !s[i].scanned {
                    if let f = self.file(named: n.name, in: self.labelsFolder(d.id)) { s[i].scanned = true; s[i].thumb = Self.thumbnail(f) }
                }
                self.slots = s
                self.target = s.firstIndex { !$0.scanned }
                self.app?.syncFileName()
            }
        }
    }

    /// Roles of a draft (SKU names) or Rips record (its own names in Rips/Label) that have a label file
    func scannedRoles(_ d: DraftSummary) -> [Int] {
        guard let r = record(d.id) else { return scannedRoles(sku: d.skuText) }
        // the Rips Label folder is shared by every record: only this record's own names count
        let bases = Set((app?.disk.rips ?? [:]).keys.map { ($0 as NSString).deletingPathExtension })
        return (archive.names(r, roles: 12)?.images ?? []).filter { bases.contains($0.name) }.map(\.role)
    }

    /// Roles of this SKU that already have a label file in the labels folder ("<sku>_<n>_…")
    func scannedRoles(sku: String) -> [Int] {
        guard let items = app?.disk.labels.keys else { return [] }   // the disk index, not a folder listing per redraw
        return items.compactMap { f -> Int? in
            let p = f.split(separator: "_")
            return p.count >= 2 && p[0] == sku ? Int(p[1]) : nil
        }
    }
    func scannedCount(_ d: DraftSummary) -> Int { Set(scannedRoles(d)).count }

    // MARK: Scan, reorder, delete

    /// 0225 (Gio 2026-12-15): any empty position can be the next scan, e.g. Label B of a record kept for one side only
    func pickTarget(_ i: Int) {
        guard i < slots.count, !slots[i].scanned else { return }
        target = i
        app?.syncFileName()
    }
    var targetName: String? { target.flatMap { $0 < names.count ? names[$0].name : nil } }

    func saved(_ thumb: CGImage) {
        guard let t = target, t < slots.count else { return }
        slots[t].scanned = true; slots[t].thumb = thumb
        target = slots.firstIndex { !$0.scanned }
        if target == nil { addImage() }   // all filled: the next Scan gets a new row (4, 5…), no Add image button
        app?.syncFileName()
    }

    /// Drag-and-drop or right-click Move Up / Down: the scans move, the names stay with the positions, files are
    /// renamed at once. 0236: in the Archive the admin's downloaded copies keep counting as downloaded under their new
    /// names, and the record's admin listing gets the same new order of its photos.
    func move(from source: IndexSet, to destination: Int) {
        guard source.allSatisfy({ $0 < slots.count && slots[$0].scanned }) else { return }   // only scanned images move
        var s = slots
        s.move(fromOffsets: source, toOffset: destination)
        guard s.map(\.id) != slots.map(\.id) else { return }
        let old = slots
        let renamed = renameFiles(from: old, to: s)
        let targetID = target.map { slots[$0].id }
        slots = s
        target = targetID.flatMap { id in s.firstIndex { $0.id == id } } ?? s.firstIndex { !$0.scanned }
        app?.syncFileName()
        app?.refreshDisk()
        app?.caption = "Order changed: files renamed"
        if let rec = record(draft?.id) { archiveReordered(rec, renamed: renamed, old: old, new: s) }
    }

    /// Right-click Move Up / Move Down: one position, over empty positions too
    func moveScan(at i: Int, by delta: Int) {
        let to = i + delta
        guard i < slots.count, slots[i].scanned, to >= 0, to < slots.count else { return }
        move(from: IndexSet(integer: i), to: delta > 0 ? to + 1 : to)
    }

    /// 0236: after a reorder in the Archive. `fetched` follows the renamed files (else a downloaded admin photo would
    /// look like a scan: pushed back, names frozen). Then, signed in, the admin listing's photos take the order of the
    /// scanned positions: its photos are the record's scanned positions in order, gaps closed (scanner-push, 0225), so
    /// this only runs when the counts match; otherwise the order reaches the admin with Push and Replace.
    private func archiveReordered(_ rec: ArchiveRecord, renamed: [String: String], old: [Slot], new: [Slot]) {
        var r = rec
        if var f = r.fetched, !renamed.isEmpty {
            var next: [String: Int] = [:]
            for (rel, size) in f { next[renamed[rel] ?? rel] = size }
            f = next; r.fetched = f
            if r != rec { try? archive.replace(r) }
        }
        guard let listing = r.listingId else { return }
        guard Backend.shared.signedIn else {
            app?.caption = "Order changed: files renamed · signed out: the admin keeps the old order (sign in under Shop, then Push and Replace)"
            return
        }
        let before = old.filter(\.scanned).map(\.id), after = new.filter(\.scanned).map(\.id)
        let perm = after.compactMap { id in before.firstIndex(of: id) }   // new k-th photo = old perm[k]-th photo
        guard perm.count == before.count, perm != Array(before.indices) else { return }
        Task { @MainActor in
            do {
                let n = try await Backend.shared.reorderPhotos(listing, order: perm)
                self.app?.caption = n ? "Order changed: files renamed · admin photos reordered"
                                      : "Order changed: files renamed · the admin has other photos than this Mac: Push and Replace to send this order"
            } catch {
                self.error = "Admin photos not reordered: \(error.localizedDescription)"
            }
        }
    }

    /// Delete / × : both files of that position go to the Trash; the toast offers Undo (0149)
    func remove(at i: Int) {
        guard i < slots.count, i < names.count, slots[i].scanned, ofCurrentDraft(names[i].name) else { return }
        var t = Trashed()
        let labelFile = file(named: names[i].name, in: labelsFolder(draft?.id))
        for (folder, suffix) in folders { if let f = file(named: names[i].name + suffix, in: folder) { t.trash(f) } }
        let slotID = slots[i].id, thumb = slots[i].thumb, draftID = draft?.id
        slots[i].scanned = false; slots[i].thumb = nil
        target = slots.firstIndex { !$0.scanned }
        app?.syncFileName()
        app?.refreshDisk()
        app?.toasts.show("Moved to Trash: \(labelFile?.lastPathComponent ?? names[i].name)") { [weak self] in
            guard let self else { return nil }
            if let e = t.restore() { return e }
            if self.draft?.id == draftID, let k = self.slots.firstIndex(where: { $0.id == slotID }) {
                self.slots[k].scanned = true; self.slots[k].thumb = thumb
                self.target = self.slots.firstIndex { !$0.scanned }
                self.app?.syncFileName()
            }
            self.app?.refreshDisk()
            self.app?.scheduleSync()
            return nil
        }
    }

    /// The label file of a scanned position, full size
    func image(at i: Int) -> CGImage? {
        guard i < names.count, let f = file(named: names[i].name, in: labelsFolder(draft?.id)),
              let src = CGImageSourceCreateWithURL(f as CFURL, nil) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                                            kCGImageSourceThumbnailMaxPixelSize: 2000] as CFDictionary)
    }
    /// ← → in the lightbox: the previous / next scanned position
    func stepLightbox(_ d: Int) {
        guard let i = lightbox else { return }
        var j = i + d
        while j >= 0 && j < slots.count && !slots[j].scanned { j += d }
        if j >= 0 && j < slots.count { lightbox = j }
    }

    private var folders: [(URL, String)] { imageFolders(draft?.id) }

    /// Guard: only names of the current draft's SKU (or the open Rips record's own names) are ever renamed or trashed
    private func ofCurrentDraft(_ name: String) -> Bool {
        if ArchiveRecord.isArchive(draft?.id) { return record(draft?.id) != nil && !name.isEmpty && names.contains { $0.name == name } }
        guard let sku = draft?.skuText, !sku.isEmpty else { return false }
        return name.hasPrefix(sku + "_")
    }

    /// The file with this base name (any extension) in a folder
    func file(named base: String, in folder: URL?) -> URL? {
        guard let folder, let items = try? FileManager.default.contentsOfDirectory(atPath: folder.path) else { return nil }
        guard let f = items.first(where: { ($0 as NSString).deletingPathExtension == base }) else { return nil }
        return folder.appendingPathComponent(f)
    }

    /// Old order → new order: each scan's files take the name of their new position. Two passes through temporary
    /// names, so swapping 1 and 2 never overwrites a file.
    /// Returns what was renamed, "Label/<old file>" → "Label/<new file>" (folder name + file name)
    @discardableResult
    private func renameFiles(from old: [Slot], to new: [Slot]) -> [String: String] {
        let fm = FileManager.default
        var renamed: [String: String] = [:]
        for (folder, suffix) in folders {
            var moved: [(URL, String, String)] = []   // temp file → new base name, old file name
            for (newIndex, slot) in new.enumerated() where slot.scanned {
                guard let oldIndex = old.firstIndex(where: { $0.id == slot.id }), oldIndex != newIndex,
                      ofCurrentDraft(names[oldIndex].name), ofCurrentDraft(names[newIndex].name),
                      let f = file(named: names[oldIndex].name + suffix, in: folder) else { continue }
                let tmp = folder.appendingPathComponent(".zanza-move-\(UUID().uuidString).\(f.pathExtension)")
                if (try? fm.moveItem(at: f, to: tmp)) != nil { moved.append((tmp, names[newIndex].name + suffix, f.lastPathComponent)) }
            }
            for (tmp, base, was) in moved {
                let dest = folder.appendingPathComponent(base).appendingPathExtension(tmp.pathExtension)
                if (try? fm.moveItem(at: tmp, to: dest)) != nil {
                    renamed[folder.lastPathComponent + "/" + was] = folder.lastPathComponent + "/" + dest.lastPathComponent
                }
            }
        }
        return renamed
    }

    static func thumbnail(_ url: URL) -> CGImage? {
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                                            kCGImageSourceThumbnailMaxPixelSize: 160] as CFDictionary)
    }

    // MARK: Helpers

    /// Runs a backend call; the returned closure applies the result on the main thread
    private func run(_ work: @escaping () async throws -> (() -> Void)) {
        busy = true; error = nil
        Task {
            do {
                let apply = try await work()
                await MainActor.run { self.busy = false; apply() }
            } catch {
                await MainActor.run {
                    self.busy = false
                    self.error = error.localizedDescription
                    if case BackendError.signedOut = error { self.signIn = .signedOut }
                }
            }
        }
    }
}
