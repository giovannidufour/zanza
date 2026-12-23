import Foundation

/// Rips names (0218, Gio 2026-12-08): the files of records added with the first build (`1_slug.jpg`, `a1_slug.mp3`)
/// are renamed once to `Artist - Title [LABEL FORMAT]`, with their session assignments and export records, so they
/// stay attached to their record. Runs at launch (and with `--migrate-rips`, which then quits); never overwrites:
/// a file whose new name is taken stays as it is and is reported.
extension AppModel {
    @discardableResult
    func migrateRips() -> [String] {
        let store = drafts.archive
        guard store.records.contains(where: { $0.naming != 2 }) else { return [] }
        let fm = FileManager.default
        var report: [String] = []
        var taken = Set<String>()   // new names already given (Label / Mp3 share names by design: one set per kind)
        var takenClips = Set<String>()
        for r in store.records where r.naming == 2 {
            if let n = store.names(r, roles: 12) { taken.formUnion(n.images.map(\.name)); takenClips.formUnion(n.clips.map(\.name)) }
        }
        var records = store.records
        for (k, old) in records.enumerated() where old.naming != 2 {
            guard let before = store.names(old, roles: 12) else { report.append("\(old.displayTitle): names not readable"); continue }
            // the first copy number whose names are free
            var r = old; r.naming = 2
            var copy = 1, after: FileNamesJS.Out?
            repeat {
                r.copy = copy == 1 ? nil : copy
                after = store.names(r, roles: 12)
                copy += 1
            } while after.map({ $0.images.contains { taken.contains($0.name) } || $0.clips.contains { takenClips.contains($0.name) } }) ?? false
            guard let after else { report.append("\(old.displayTitle): new names not readable"); continue }
            taken.formUnion(after.images.map(\.name)); takenClips.formUnion(after.clips.map(\.name))

            func move(_ from: String, _ to: String, in dir: URL, only ext: String? = nil) {
                guard from != to, let items = try? fm.contentsOfDirectory(atPath: dir.path) else { return }
                for f in items where (f as NSString).deletingPathExtension == from && (ext == nil || (f as NSString).pathExtension == ext) {
                    let ext = (f as NSString).pathExtension
                    let target = dir.appendingPathComponent(ext.isEmpty ? to : to + "." + ext)
                    if fm.fileExists(atPath: target.path) { report.append("kept \(dir.lastPathComponent)/\(f): \(target.lastPathComponent) already exists"); continue }
                    do { try fm.moveItem(at: dir.appendingPathComponent(f), to: target) }
                    catch { report.append("kept \(dir.lastPathComponent)/\(f): \(error.localizedDescription)") }
                }
            }
            for (a, b) in zip(before.images, after.images) where a.role == b.role {
                move(a.name, b.name, in: store.labels); move(a.name, b.name, in: store.fullScans)
                for f in VideoFormat.allCases { move(a.name + f.suffix, b.name + f.suffix, in: f.ripsDir(store.video, image: true), only: "jpg") }   // side images 0254 (a video by that name is a clip's)
                if let t = sideImages.removeValue(forKey: a.name) { sideImages[b.name] = t }
            }
            for a in before.clips {
                guard let b = after.clips.first(where: { $0.line == a.line }) else { continue }
                for dir in [store.mp3, store.wav, store.video] { move(a.name, b.name, in: dir) }
                for f in VideoFormat.allCases where f != .square { move(a.name + f.suffix, b.name + f.suffix, in: f.ripsDir(store.video, image: false), only: "mp4") }   // 0255 folders   // 0251
                if let e = exports.removeValue(forKey: a.name) { exports[b.name] = e }
                for (file, s) in session.assignments where s.draftID == old.draftID && s.name == a.name { session.assignments[file]?.name = b.name }
            }
            records[k] = r
        }
        store.records = records
        store.clearNames()
        do { try store.save() } catch { report.append("archive.json not saved: \(error.localizedDescription)") }
        session.save()
        return report
    }

    /// 0223 Info tab: an Archive record's words changed: its Rips files (Label, Full scan, Mp3, Wav, Video), session
    /// assignments, export records and downloaded admin photos follow its new names. Two passes through temporary
    /// names (a swap never overwrites); a file whose new name is taken by another file stays and is reported.
    func renameRecord(from old: ArchiveRecord, to new: inout ArchiveRecord) -> [String] {
        let store = drafts.archive, fm = FileManager.default
        guard let before = try? FileNamesJS.names(for: old, roles: 12), let after = try? FileNamesJS.names(for: new, roles: 12) else {
            return ["names not readable: files not renamed"]
        }
        var moves: [(dir: URL, from: String, to: String)] = []   // file names with extension
        func plan(_ a: String, _ b: String, in dir: URL, only ext: String? = nil) {
            guard a != b, let items = try? fm.contentsOfDirectory(atPath: dir.path) else { return }
            for f in items where (f as NSString).deletingPathExtension == a && (ext == nil || (f as NSString).pathExtension == ext) {
                let ext = (f as NSString).pathExtension
                moves.append((dir, f, ext.isEmpty ? b : b + "." + ext))
            }
        }
        for (a, b) in zip(before.images, after.images) where a.role == b.role {
            plan(a.name, b.name, in: store.labels); plan(a.name, b.name, in: store.fullScans)
            for f in VideoFormat.allCases { plan(a.name + f.suffix, b.name + f.suffix, in: f.ripsDir(store.video, image: true), only: "jpg") }   // side images 0254
        }
        var clipMap: [String: String] = [:]
        for a in before.clips {
            guard let b = after.clips.first(where: { $0.line == a.line }) else { continue }
            clipMap[a.name] = b.name
            for dir in [store.mp3, store.wav, store.video] { plan(a.name, b.name, in: dir) }
            for f in VideoFormat.allCases where f != .square { plan(a.name + f.suffix, b.name + f.suffix, in: f.ripsDir(store.video, image: false), only: "mp4") }   // 0255 folders   // 0251
        }
        var report: [String] = []
        let movingFrom = Set(moves.map { $0.dir.appendingPathComponent($0.from).path })
        var staged: [(tmp: URL, to: URL, rel: (String, String))] = []
        for m in moves {
            let target = m.dir.appendingPathComponent(m.to)
            if fm.fileExists(atPath: target.path) && !movingFrom.contains(target.path) {
                report.append("kept \(m.dir.lastPathComponent)/\(m.from): \(m.to) already exists"); continue
            }
            let tmp = m.dir.appendingPathComponent(".zanza-rename-\(UUID().uuidString)")
            do { try fm.moveItem(at: m.dir.appendingPathComponent(m.from), to: tmp); staged.append((tmp, target, (m.dir.lastPathComponent + "/" + m.from, m.dir.lastPathComponent + "/" + m.to))) }
            catch { report.append("kept \(m.dir.lastPathComponent)/\(m.from): \(error.localizedDescription)") }
        }
        var fetched = new.fetched ?? [:]
        for s in staged {
            do {
                try fm.moveItem(at: s.tmp, to: s.to)
                if let size = fetched.removeValue(forKey: s.rel.0) { fetched[s.rel.1] = size }
            } catch {
                let back = s.tmp.deletingLastPathComponent().appendingPathComponent((s.rel.0 as NSString).lastPathComponent)
                try? fm.moveItem(at: s.tmp, to: back)
                report.append("kept \(s.rel.0): \(error.localizedDescription)")
            }
        }
        new.fetched = fetched.isEmpty ? nil : fetched
        for (a, b) in zip(before.images, after.images) where a.role == b.role && a.name != b.name {   // 0254 side image ticks
            if let t = sideImages.removeValue(forKey: a.name) { sideImages[b.name] = t }
        }
        for (a, b) in clipMap where a != b {
            if let e = exports.removeValue(forKey: a) { exports[b] = e }
            for (file, s) in session.assignments where s.draftID == old.draftID && s.name == a { session.assignments[file]?.name = b }
        }
        session.save()
        return report
    }

    /// `Zanza --migrate-rips`: rename the old Rips files and quit (prints what stayed as it was)
    @MainActor static func migrateIfAsked() {
        guard CommandLine.arguments.contains("--migrate-rips") else { return }
        let model = AppModel()
        let report = model.migrateRips()
        print(report.isEmpty ? "Rips: renamed, nothing kept" : report.joined(separator: "\n"))
        print(model.drafts.archive.records.map { "\($0.displayTitle) · naming \($0.naming ?? 1) · copy \($0.copy ?? 1)" }.joined(separator: "\n"))
        exit(0)
    }
}
