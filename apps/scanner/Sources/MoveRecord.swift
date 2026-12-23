import AppKit

/// Decision 0224: a record moves between the Archive (the admin's Personal collection, Rips names) and the Shop (a
/// shop draft, SKU names). In the admin only drafts move (a personal record is never public). On this Mac the files
/// are COPIED (Gio 2026-12-15, "i file si duplicano per ora"): label and whole-record scans, MP3, WAV and videos get
/// the other side's names in the other side's folders; the originals stay where they were. A copy never overwrites.
/// The clips assigned in the Samples session follow the record (an assignment has one slot).
extension AppModel {
    /// Archive → Shop: the listing becomes a shop draft, the Rips files are copied with SKU names, the record leaves archive.json
    func moveToShop(_ r: ArchiveRecord) {
        guard let id = r.listingId else { drafts.infoError = "This record is not in the admin yet: sign in under Shop and open the Archive"; return }
        guard confirmMove(title: "Move “\(r.displayTitle)” to the Shop?",
                          text: "It becomes a shop draft in the admin (give it a price, then publish it). Its files are copied to the Shop folders with SKU names; the Rips keep theirs.") else { return }
        drafts.infoBusy = "Moving…"; drafts.infoError = nil
        Task { @MainActor in
            defer { self.drafts.infoBusy = nil }
            do {
                try await Backend.shared.setSection(id, to: "sale")
                let rips = try FileNamesJS.names(for: r, roles: 12)
                let shop = try await Backend.shared.detail(of: id, roles: max(3, rips.images.count))
                let store = self.drafts.archive
                var report: [String] = []
                for (a, b) in self.pairs(rips.images, shop.images) {
                    report += self.copy(a, from: store.labels, to: b, in: self.folder)
                    report += self.copy(a, from: store.fullScans, to: b, in: self.originalsFolder)
                    if let t = self.sideImages[a], self.sideImages[b] == nil { self.sideImages[b] = t }   // 0254: the ticks follow; the images are made there
                }
                for (a, b) in self.clipPairs(rips.clips, shop.clips) {
                    if let e = self.exports[a.name], self.exports[b.name] == nil { self.exports[b.name] = e }   // written: complete there too
                    let dirs = self.clipDirs(b.name)
                    report += self.copy(a.name, from: store.mp3, to: b.name, in: dirs.mp3)
                    report += self.copy(a.name, from: store.wav, to: b.name, in: dirs.wav)
                    report += self.copy(a.name, from: store.video, to: b.name, in: dirs.video)
                    for f in VideoFormat.allCases where f != .square { report += self.copy(a.name + f.suffix, from: f.ripsDir(store.video, image: false), to: b.name + f.suffix, in: dirs.video) }   // 0255   // 0251
                    self.reassign(from: r.draftID, slot: a.name, toDraft: id, sku: r.sku.map { String(format: "%05d", $0) } ?? "", clip: b)
                }
                store.records.removeAll { $0.id == r.id }
                try store.save()
                self.session.save()
                self.drafts.deselect()
                self.drafts.search()
                self.refreshDisk()
                self.caption = "Moved to the Shop as a draft" + (r.sku.map { " · SKU " + String(format: "%05d", $0) } ?? "") + (report.isEmpty ? "" : " · " + report.joined(separator: " · "))
            } catch { self.drafts.infoError = "Not moved: \(error.localizedDescription)" }
        }
    }

    /// Shop → Archive: a shop draft becomes a Personal collection record, its SKU-named files are copied to the Rips
    func moveToArchive(_ d: DraftSummary) {
        guard !ArchiveRecord.isArchive(d.id) else { return }
        guard confirmMove(title: "Move “\(d.title)” to the Archive?",
                          text: "It becomes a record of your Personal collection in the admin (never for sale; its price stays saved). Its files are copied to the Rips with Rips names; the Shop folders keep theirs.") else { return }
        pricing.error = nil
        drafts.busy = true
        Task { @MainActor in
            defer { self.drafts.busy = false }
            do {
                let shop = try await Backend.shared.detail(of: d.id, roles: 12)
                try await Backend.shared.setSection(d.id, to: "personal")
                guard let p = try await Backend.shared.personalRecords().first(where: { $0.id == d.id }) else {
                    throw BackendError.server("The record is not in the Personal collection")
                }
                var rec = DraftSession.record(from: p)
                rec.lines = await self.drafts.withPositions(rec.lines, discogsId: rec.discogsId)
                let store = self.drafts.archive
                let added = try store.add(rec)
                let rips = try FileNamesJS.names(for: added, roles: 12)
                var report: [String] = []
                for (a, b) in self.pairs(shop.images, rips.images) {
                    report += self.copy(a, from: self.folder, to: b, in: store.labels)
                    report += self.copy(a, from: self.originalsFolder, to: b, in: store.fullScans)
                    if let t = self.sideImages[a], self.sideImages[b] == nil { self.sideImages[b] = t }   // 0254: the ticks follow; the images are made there
                }
                for (a, b) in self.clipPairs(shop.clips, rips.clips) {
                    if let e = self.exports[a.name], self.exports[b.name] == nil { self.exports[b.name] = e }
                    let dirs = self.clipDirs(a.name)
                    report += self.copy(a.name, from: dirs.mp3, to: b.name, in: store.mp3)
                    report += self.copy(a.name, from: dirs.wav, to: b.name, in: store.wav)
                    report += self.copy(a.name, from: dirs.video, to: b.name, in: store.video)
                    for f in VideoFormat.allCases where f != .square { report += self.copy(a.name + f.suffix, from: dirs.video, to: b.name + f.suffix, in: f.ripsDir(store.video, image: false)) }   // 0255   // 0251
                    self.reassign(from: d.id, slot: a.name, toDraft: added.draftID, sku: "", clip: b)
                }
                self.session.save()
                self.drafts.deselect()
                self.drafts.search()
                self.refreshDisk()
                self.caption = "Moved to the Archive" + (report.isEmpty ? "" : " · " + report.joined(separator: " · "))
            } catch { self.drafts.error = "Not moved: \(error.localizedDescription)" }
        }
    }

    private func confirmMove(title: String, text: String) -> Bool {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = text
        alert.addButton(withTitle: "Move")
        alert.addButton(withTitle: "Cancel")
        return alert.runModal() == .alertFirstButtonReturn
    }

    /// Images by role: (name here, name there)
    private func pairs(_ from: [ImageTarget], _ to: [ImageTarget]) -> [(String, String)] {
        from.compactMap { a in to.first { $0.role == a.role }.map { (a.name, $0.name) } }
    }
    /// Clip slots by line, else by role (a1, b1…)
    private func clipPairs(_ from: [ClipTarget], _ to: [ClipTarget]) -> [(ClipTarget, ClipTarget)] {
        from.compactMap { a in (to.first { $0.line != nil && $0.line == a.line } ?? to.first { $0.role == a.role }).map { (a, $0) } }
    }

    /// Copies every file named `base`.* in `dir` to `newBase`.* in `dest`; never overwrites
    private func copy(_ base: String, from dir: URL, to newBase: String, in dest: URL) -> [String] {
        let fm = FileManager.default
        guard let items = try? fm.contentsOfDirectory(atPath: dir.path) else { return [] }
        var report: [String] = []
        for f in items where (f as NSString).deletingPathExtension == base {
            let ext = (f as NSString).pathExtension
            let target = dest.appendingPathComponent(ext.isEmpty ? newBase : newBase + "." + ext)
            if fm.fileExists(atPath: target.path) { report.append("kept \(dest.lastPathComponent)/\(target.lastPathComponent) (already there)"); continue }
            do {
                try fm.createDirectory(at: dest, withIntermediateDirectories: true)
                try fm.copyItem(at: dir.appendingPathComponent(f), to: target)
            } catch { report.append("\(f) not copied: \(error.localizedDescription)") }
        }
        return report
    }

    /// The Samples session clip assigned to `slot` of a record now belongs to the same line of the other side
    private func reassign(from draftID: String, slot: String, toDraft: String, sku: String, clip: ClipTarget) {
        for (file, a) in session.assignments where a.draftID == draftID && a.name == slot {
            session.assignments[file] = Assignment(draftID: toDraft, sku: sku, role: clip.role, label: clip.label, name: clip.name,
                                                   wav: a.wav, video: a.video, formats: a.formats, artist: a.artist, title: a.title)
        }
    }
}
