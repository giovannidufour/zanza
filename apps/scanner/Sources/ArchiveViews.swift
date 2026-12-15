import SwiftUI

/// `environment switch` (0218, Figma `archive · components`): Shop | Archive at the top of the left column;
/// selected = primary (black), the other secondary. ⇧⌘1 / ⇧⌘2.
struct EnvironmentSwitch: View {
    @ObservedObject var drafts: DraftSession
    var body: some View {
        HStack(spacing: 0) {
            Button { drafts.switchEnvironment(.shop) } label: { Text("Shop").frame(maxWidth: .infinity) }
                .buttonStyle(ZButtonStyle(primary: !drafts.isArchive))
                .keyboardShortcut("1", modifiers: [.command, .shift])
                .help("Shop: admin drafts (⇧⌘1)")
            Button { drafts.switchEnvironment(.archive) } label: { Text("Archive").frame(maxWidth: .infinity) }
                .buttonStyle(ZButtonStyle(primary: drafts.isArchive))
                .keyboardShortcut("2", modifiers: [.command, .shift])
                .help("Archive: your records, the admin's Personal collection (⇧⌘2)")
        }
    }
}

/// Left column in the Archive: Records (search over archive.json), New record (Discogs / by hand)
struct ArchiveColumn: View {
    @ObservedObject var drafts: DraftSession
    @ObservedObject var archive: ArchiveStore
    @EnvironmentObject var model: AppModel
    init(drafts: DraftSession) { self.drafts = drafts; self.archive = drafts.archive }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if drafts.addByHandOpen { AddByHandPanel(drafts: drafts) }
            else if drafts.newDraftOpen { NewRecordPanel(drafts: drafts) }
            else { list }
            if let e = drafts.error ?? archive.error { Text(e).bodyStyle(12, color: Theme.alert).fixedSize(horizontal: false, vertical: true) }
        }
    }

    var list: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("Records").labelStyle(12, color: Theme.textModerate)
                Spacer()
                Button("New record") { drafts.openNewDraft() }.buttonStyle(ZButtonStyle(primary: false))
                    .keyboardShortcut("n", modifiers: .command)
            }
            HStack {
                TextField("Artist, title, label, cat. no.", text: $drafts.query).textFieldStyle(.plain).font(Theme.body(16))
                Image(systemName: "magnifyingglass").foregroundColor(Theme.textModerate)
            }
            .padding(.horizontal, 12).frame(height: 40).background(Theme.surfaceSubtle)
            Text(caption).labelStyle(10, color: Theme.textModerate)
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(drafts.results) { d in
                        let open = drafts.draft?.id == d.id
                        let rec = archive.record(d.id)
                        DraftResult(draft: d, scanned: drafts.scannedCount(d), imageSlots: drafts.slotCounts[d.id]?.images ?? 3,
                                    clips: model.clipCount(d), clipSlots: drafts.slotCounts[d.id]?.clips, selected: open,
                                    imageMedia: model.imageMedia(d), clipMedia: model.clipMedia(d), price: nil,
                                    push: model.pushState(d), onPush: { model.push(d) }, job: model.jobs.latest(for: d.id).flatMap { $0.seen ? nil : $0 }, jobs: model.jobs,
                                    kicker: rec?.kicker ?? "", thumb: rec.flatMap { model.disk.archiveThumbs[$0.id.uuidString] })
                            .onTapGesture { drafts.pick(d); model.jobs.markSeen(d.id) }
                            .background(open ? Theme.surfaceHover : Color.clear)
                            .overlay(Rectangle().stroke(open ? Theme.divider : Color.clear, lineWidth: 1))
                    }
                    if archive.records.isEmpty {
                        Text("No records yet. New record adds one from Discogs, or by hand, to the admin's Personal collection; its photos from the phone come here too.")
                            .bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true).padding(.vertical, 8)
                    }
                }
            }
            .frame(maxHeight: .infinity)
        }
        .onAppear { if drafts.results.isEmpty { drafts.search() }; drafts.syncArchive() }   // 0222: once per visit
    }

    var caption: String {
        if drafts.archiveSyncing { return "Syncing with the admin…" }
        let total = archive.records.count
        if drafts.query.trimmingCharacters(in: .whitespaces).isEmpty { return total == 1 ? "1 record" : "\(total) records" }
        return "\(drafts.results.count) of \(total) records match “\(drafts.query)”"
    }
}

/// `new draft panel` with the Archive's words (0218): Discogs search → one click reads the release and adds the record.
/// 0222: the record is made in the admin's Personal collection too. No results → Add by hand.
struct NewRecordPanel: View {
    @ObservedObject var drafts: DraftSession
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("New record from Discogs").labelStyle(12, color: Theme.textModerate)
                Spacer()
                Button("Cancel") { drafts.closeNewDraft() }.buttonStyle(ZButtonStyle(primary: false)).keyboardShortcut(.escape, modifiers: [])
            }
            HStack {
                TextField("Artist, title, label or cat. no.", text: $drafts.discogsQuery).textFieldStyle(.plain).font(Theme.body(16))
                Image(systemName: "magnifyingglass").foregroundColor(Theme.textModerate)
            }
            .padding(.horizontal, 12).frame(height: 40).background(Theme.surfaceSubtle)
            let typed = drafts.discogsQuery.trimmingCharacters(in: .whitespaces).count >= 3
            if !drafts.signIn.isSignedIn {
                Text("Discogs is searched through the admin: sign in under Shop first. A record not on Discogs can be added by hand.")
                    .bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true)
            }
            if let t = drafts.creating {
                Text("Adding \(t) to the archive…").bodyStyle(12, color: Theme.textModerate)
            } else if let dup = drafts.archiveDuplicate {
                VStack(alignment: .leading, spacing: 8) {
                    Text(dup.release.title).bodyStyle(14)
                    if let first = dup.existing.first {
                        Text("Already in the archive (added \(ArchiveStore.short(first.added)))" + (dup.existing.count > 1 ? ", \(dup.existing.count) copies." : "."))
                            .bodyStyle(12).fixedSize(horizontal: false, vertical: true)
                    }
                    HStack(spacing: 8) {
                        if let first = dup.existing.first {
                            Button("Open it") { drafts.openRecord(first) }.buttonStyle(ZButtonStyle(primary: false))
                        }
                        Button("Add another copy") { drafts.addRecord(from: dup.release, force: true) }.buttonStyle(ZButtonStyle())
                    }
                }
                .padding(12).background(Theme.surfaceHover).overlay(Rectangle().stroke(Theme.divider, lineWidth: 1))
            } else if !typed {
                Text("Type at least 3 characters").bodyStyle(12, color: Theme.textModerate)
            } else if drafts.discogsSearching {
                Text("Searching Discogs…").bodyStyle(12, color: Theme.textModerate)
            } else if drafts.discogsResults.isEmpty {
                Text("No release found. Try the catalogue number, or fewer words.").bodyStyle(12, color: Theme.textModerate)
            } else {
                Text("\(drafts.discogsResults.count) release\(drafts.discogsResults.count == 1 ? "" : "s") on Discogs · click one to add it to the archive")
                    .bodyStyle(12, color: Theme.textModerate)
            }
            // `new draft panel` boolean `add by hand` (no results, or not signed in)
            if drafts.creating == nil && drafts.archiveDuplicate == nil && !drafts.discogsSearching && drafts.discogsResults.isEmpty {
                Button("Add by hand") { drafts.addByHandOpen = true }.buttonStyle(ZButtonStyle(primary: false))
                    .help("A record that is not on Discogs (white label, dubplate)")
            }
            if drafts.creating == nil && drafts.archiveDuplicate == nil {
                ScrollView {
                    VStack(spacing: 0) {
                        ForEach(drafts.discogsResults) { r in
                            HStack(alignment: .top, spacing: 12) {
                                ZStack {
                                    Rectangle().fill(Theme.surfaceSubtle)
                                    if let t = r.thumb, let u = URL(string: t), !t.isEmpty {
                                        AsyncImage(url: u) { $0.resizable().scaledToFill() } placeholder: { Color.clear }
                                    }
                                }
                                .frame(width: 40, height: 40).clipped()
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(r.title).bodyStyle(14).fixedSize(horizontal: false, vertical: true)
                                    if let m = r.meta, !m.isEmpty { Text(m).bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true) }
                                }
                                Spacer(minLength: 0)
                            }
                            .padding(.vertical, 8).padding(.horizontal, 12)
                            .contentShape(Rectangle())
                            .onTapGesture { drafts.addRecord(from: r) }
                            .help("Add this release to the archive")
                        }
                    }
                }
                .frame(maxHeight: .infinity)
                if !drafts.discogsResults.isEmpty { Text("Data from Discogs").bodyStyle(10, color: Theme.textModerate) }
            }
        }
    }
}

/// `manual record form` (0218): a record that is not on Discogs. Tracks = side + title; "Artist - Title" when the
/// track's artist is not the record's.
struct AddByHandPanel: View {
    @ObservedObject var drafts: DraftSession
    struct Track: Identifiable { let id = UUID(); var side: String; var title: String }
    @State private var artist = ""
    @State private var title = ""
    @State private var label = ""
    @State private var catNo = ""
    @State private var year = ""
    @State private var format = "7\""
    @State private var tracks: [Track] = [Track(side: "A1", title: ""), Track(side: "B1", title: "")]
    static let formats = ["7\"", "10\"", "12\"", "LP"]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Add a record by hand").labelStyle(12, color: Theme.textModerate)
                Spacer()
                Button("Cancel") { drafts.addByHandOpen = false }.buttonStyle(ZButtonStyle(primary: false)).keyboardShortcut(.escape, modifiers: [])
            }
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    field("Artist", $artist, "Prince Jazzbo")
                    field("Title", $title, "Dub plate special")
                    field("Label", $label, "White label")
                    HStack(spacing: 12) {
                        field("Cat no", $catNo, "none")
                        field("Year", $year, "1978")
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        FieldLabel(text: "Format")
                        Picker("", selection: $format) { ForEach(Self.formats, id: \.self) { Text($0).tag($0) } }.labelsHidden()
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(spacing: 8) {
                            FieldLabel(text: "Side").frame(width: 56, alignment: .leading)
                            FieldLabel(text: "Track")
                        }
                        ForEach($tracks) { $t in   // `manual track row`
                            HStack(spacing: 8) {
                                TextField("A1", text: $t.side).textFieldStyle(.plain).font(Theme.body(16))
                                    .padding(.horizontal, 8).frame(width: 56, height: 40).background(Theme.surfaceSubtle)
                                TextField("Title, or Artist - Title", text: $t.title).textFieldStyle(.plain).font(Theme.body(16))
                                    .padding(.horizontal, 12).frame(height: 40).background(Theme.surfaceSubtle)
                                Button { tracks.removeAll { $0.id == t.id } } label: {
                                    Image(systemName: "xmark").font(.system(size: 14, weight: .light)).frame(width: 24, height: 24).contentShape(Rectangle())
                                }.buttonStyle(.plain).help("Remove this track")
                            }
                        }
                        Text("Side and track make the clip slots (A1, B1…). A track by another artist: \"Artist - Title\".")
                            .bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true)
                        Button("Add track") { tracks.append(Track(side: nextSide(), title: "")) }.buttonStyle(ZButtonStyle(primary: false))
                    }
                }
            }
            .frame(maxHeight: .infinity)
            Button { add() } label: { Text("Add to archive").frame(maxWidth: .infinity) }
                .buttonStyle(ZButtonStyle())
                .disabled(title.trimmingCharacters(in: .whitespaces).isEmpty && artist.trimmingCharacters(in: .whitespaces).isEmpty)
        }
    }

    func field(_ name: String, _ text: Binding<String>, _ placeholder: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            FieldLabel(text: name)
            TextField(placeholder, text: text).textFieldStyle(.plain).font(Theme.body(16))
                .padding(.horizontal, 12).frame(height: 40).background(Theme.surfaceSubtle)
        }
    }

    /// after A1, B1 → A2 … : the next number on the side of the last row
    func nextSide() -> String {
        guard let last = tracks.last?.side.uppercased(), let side = last.first, side.isLetter else { return "" }
        let n = Int(last.dropFirst()) ?? 1
        return "\(side)\(n + 1)"
    }

    func add() {
        let a = artist.trimmingCharacters(in: .whitespaces)
        let lines: [ArchiveRecord.Line] = tracks.compactMap { t in
            let raw = t.title.trimmingCharacters(in: .whitespaces)
            guard !raw.isEmpty else { return nil }
            var lineArtist = a, lineTitle = raw
            if let r = raw.range(of: " - ") {   // "Artist - Title": a track of its own artist
                let who = raw[..<r.lowerBound].trimmingCharacters(in: .whitespaces), what = raw[r.upperBound...].trimmingCharacters(in: .whitespaces)
                if !who.isEmpty && !what.isEmpty { lineArtist = who; lineTitle = what }
            }
            return .init(position: t.side.trimmingCharacters(in: .whitespaces).uppercased(), artist: lineArtist, title: lineTitle)
        }
        let c = catNo.trimmingCharacters(in: .whitespaces)
        let rec = ArchiveRecord(id: UUID(), added: ArchiveStore.today(), discogsId: nil, artist: a,
                                title: title.trimmingCharacters(in: .whitespaces), label: label.trimmingCharacters(in: .whitespaces),
                                catNo: c.lowercased() == "none" ? "" : c, year: Int(year.trimmingCharacters(in: .whitespaces)),
                                format: format, genres: [], lines: lines)
        drafts.addRecordByHand(rec)
    }
}
