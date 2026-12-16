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
            if let status = model.pushAllStatus { PushAllRow(status: status) { model.pushAll() } }   // 0228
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
                            .contextMenu {
                                Button("Push and Replace Admin Files") { model.push(d, replace: true) }   // 0229
                                Button("Delete Record…") { drafts.deleteRecord(d) }   // 0228
                            }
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

/// The words of an Archive record as the `manual record form` edits them (0218 Add by hand, 0223 Info tab).
/// Tracks = side + title; "Artist - Title" when the track's artist is not the record's.
struct RecordForm: Equatable {
    struct Track: Identifiable, Equatable { var id = UUID(); var side: String; var title: String }
    var discogs = ""                 // Info tab: the Discogs release, URL or number
    var artist = ""
    var title = ""
    var label = ""
    var catNo = ""
    var year = ""
    var format = "7\""
    var tracks: [Track] = [Track(side: "A1", title: ""), Track(side: "B1", title: "")]
    var genres: [String] = []
    static let formats = ["7\"", "10\"", "12\"", "LP"]

    init() {}
    init(_ r: ArchiveRecord) {
        discogs = r.discogsId.map(String.init) ?? ""
        artist = r.artist; title = r.title; label = r.label; catNo = r.catNo
        year = r.year.map(String.init) ?? ""
        format = r.format.isEmpty ? "7\"" : r.format
        genres = r.genres
        tracks = r.lines.map { Track(side: $0.position, title: $0.artist.isEmpty || $0.artist == r.artist ? $0.title : "\($0.artist) - \($0.title)") }
        if tracks.isEmpty { tracks = [Track(side: "A1", title: ""), Track(side: "B1", title: "")] }
    }

    /// The Discogs release number in the field: "1234567", "r1234567" or a discogs.com/release/… URL
    var discogsId: Int? {
        let t = discogs.trimmingCharacters(in: .whitespaces)
        if let n = Int(t) { return n }
        if let r = t.range(of: #"(?:release/|^\[?r)(\d+)"#, options: .regularExpression) {
            return Int(t[r].filter(\.isNumber))
        }
        return nil
    }
    var isEmpty: Bool { title.trimmingCharacters(in: .whitespaces).isEmpty && artist.trimmingCharacters(in: .whitespaces).isEmpty }

    /// after A1, B1 → A2 … : the next number on the side of the last row
    func nextSide() -> String {
        guard let last = tracks.last?.side.uppercased(), let side = last.first, side.isLetter else { return "" }
        let n = Int(last.dropFirst()) ?? 1
        return "\(side)\(n + 1)"
    }

    /// The record with these words (id, copy, admin link and the rest stay those of `base`)
    func record(base: ArchiveRecord) -> ArchiveRecord {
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
        var r = base
        r.discogsId = discogs.trimmingCharacters(in: .whitespaces).isEmpty ? nil : (discogsId ?? base.discogsId)
        r.artist = a; r.title = title.trimmingCharacters(in: .whitespaces); r.label = label.trimmingCharacters(in: .whitespaces)
        r.catNo = c.lowercased() == "none" ? "" : c
        r.year = Int(year.trimmingCharacters(in: .whitespaces)); r.format = format; r.genres = genres; r.lines = lines
        return r
    }
}

/// `manual record form` fields (0218): Artist, Title, Label, Cat no + Year, Format, tracks (`manual track row`)
struct RecordFields: View {
    @Binding var form: RecordForm
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            field("Artist", $form.artist, "Prince Jazzbo")
            field("Title", $form.title, "Dub plate special")
            field("Label", $form.label, "White label")
            HStack(spacing: 12) {
                field("Cat no", $form.catNo, "none")
                field("Year", $form.year, "1978")
            }
            VStack(alignment: .leading, spacing: 4) {
                FieldLabel(text: "Format")
                Picker("", selection: $form.format) { ForEach(RecordForm.formats, id: \.self) { Text($0).tag($0) } }.labelsHidden()
            }
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 8) {
                    FieldLabel(text: "Side").frame(width: 56, alignment: .leading)
                    FieldLabel(text: "Track")
                }
                ForEach($form.tracks) { $t in   // `manual track row`
                    HStack(spacing: 8) {
                        TextField("A1", text: $t.side).textFieldStyle(.plain).font(Theme.body(16))
                            .padding(.horizontal, 8).frame(width: 56, height: 40).background(Theme.surfaceSubtle)
                        TextField("Title, or Artist - Title", text: $t.title).textFieldStyle(.plain).font(Theme.body(16))
                            .padding(.horizontal, 12).frame(height: 40).background(Theme.surfaceSubtle)
                        Button { form.tracks.removeAll { $0.id == t.id } } label: {
                            Image(systemName: "xmark").font(.system(size: 14, weight: .light)).frame(width: 24, height: 24).contentShape(Rectangle())
                        }.buttonStyle(.plain).help("Remove this track")
                    }
                }
                Text("Side and track make the clip slots (A1, B1…). A track by another artist: \"Artist - Title\".")
                    .bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true)
                Button("Add track") { form.tracks.append(.init(side: form.nextSide(), title: "")) }.buttonStyle(ZButtonStyle(primary: false))
            }
        }
    }

    func field(_ name: String, _ text: Binding<String>, _ placeholder: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            FieldLabel(text: name)
            TextField(placeholder, text: text).textFieldStyle(.plain).font(Theme.body(16))
                .padding(.horizontal, 12).frame(height: 40).background(Theme.surfaceSubtle)
        }
    }
}

/// `manual record form` (0218): a record that is not on Discogs
struct AddByHandPanel: View {
    @ObservedObject var drafts: DraftSession
    @State private var form = RecordForm()

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Add a record by hand").labelStyle(12, color: Theme.textModerate)
                Spacer()
                Button("Cancel") { drafts.addByHandOpen = false }.buttonStyle(ZButtonStyle(primary: false)).keyboardShortcut(.escape, modifiers: [])
            }
            ScrollView { RecordFields(form: $form) }
                .frame(maxHeight: .infinity)
            Button { add() } label: { Text("Add to archive").frame(maxWidth: .infinity) }
                .buttonStyle(ZButtonStyle())
                .disabled(form.isEmpty)
        }
    }

    func add() {
        var f = form; f.discogs = ""
        drafts.addRecordByHand(f.record(base: ArchiveRecord(id: UUID(), added: ArchiveStore.today(), discogsId: nil, artist: "", title: "",
                                                            label: "", catNo: "", year: nil, format: "", genres: [], lines: [])))
    }
}

/// Info tab, centre (0223, Figma "Scanner v4 - archive, info"): Discogs release + Pull from Discogs, then the
/// `manual record form` fields of the open record
struct InfoPanel: View {
    @ObservedObject var drafts: DraftSession
    var body: some View {
        Group {
            if let d = drafts.draft, drafts.record(d.id) != nil, drafts.infoOf == d.id {
                ScrollView {
                    VStack(alignment: .leading, spacing: 32) {
                        VStack(alignment: .leading, spacing: 16) {
                            Text("Discogs").labelStyle(16)
                            HStack(alignment: .bottom, spacing: 12) {
                                VStack(alignment: .leading, spacing: 4) {
                                    FieldLabel(text: "Discogs release")
                                    TextField("discogs.com/release/… or number", text: $drafts.info.discogs).textFieldStyle(.plain).font(Theme.body(16))
                                        .padding(.horizontal, 12).frame(height: 40).background(Theme.surfaceSubtle)
                                }
                                Button(drafts.infoBusy == "Pulling from Discogs…" ? "Pulling…" : "Pull from Discogs") { drafts.pullFromDiscogs() }
                                    .buttonStyle(ZButtonStyle(primary: false)).disabled(drafts.infoBusy != nil || drafts.info.discogsId == nil)
                            }
                            Text("Fills the fields below from that release; nothing is saved until Save.").bodyStyle(12, color: Theme.textModerate)
                        }
                        Rectangle().fill(Theme.divider).frame(height: 1)
                        VStack(alignment: .leading, spacing: 16) {
                            Text("Record").labelStyle(16)
                            RecordFields(form: $drafts.info)
                        }
                    }
                    .padding(24)
                }
            } else {
                Text("Pick a record on the left.").bodyStyle(14, color: Theme.textModerate).padding(24)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        }
        .onAppear { drafts.loadInfo() }
        .onChange(of: drafts.draft?.id) { _ in drafts.loadInfo() }
    }
}

/// Info tab, right column (0223): the record head, Save (admin + this Mac, files renamed), status
struct InfoColumn: View {
    @ObservedObject var drafts: DraftSession
    @EnvironmentObject var model: AppModel
    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            DraftHead(drafts: drafts)
            if drafts.draft != nil && drafts.infoOf != nil {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Saving renames this record's files in the Rips and rewrites the tags of its MP3 and WAV.")
                        .bodyStyle(12).fixedSize(horizontal: false, vertical: true)
                    Button { drafts.saveInfo() } label: { Text(drafts.infoBusy == "Saving…" ? "Saving…" : "Save").frame(maxWidth: .infinity) }
                        .buttonStyle(ZButtonStyle())
                        .keyboardShortcut("s", modifiers: .command)
                        .disabled(drafts.infoBusy != nil || !drafts.infoChanged || drafts.info.isEmpty)
                    if let d = drafts.draft, let r = drafts.record(d.id) {   // 0224
                        Button { model.moveToShop(r) } label: { Text(drafts.infoBusy == "Moving…" ? "Moving…" : "Move to Shop").frame(maxWidth: .infinity) }
                            .buttonStyle(ZButtonStyle(primary: false)).disabled(drafts.infoBusy != nil || r.listingId == nil)
                        Button { drafts.deleteRecord(d) } label: { Text("Delete record").frame(maxWidth: .infinity) }   // 0228 (Gio: a button, not only right-click)
                            .buttonStyle(ZButtonStyle(primary: false)).disabled(drafts.infoBusy != nil)
                    }
                    if let e = drafts.infoError { Text(e).bodyStyle(12, color: Theme.alert).fixedSize(horizontal: false, vertical: true) }
                    else if let s = drafts.infoStatus { Text(s).bodyStyle(12, color: Theme.textModerate).fixedSize(horizontal: false, vertical: true) }
                }
            }
            Spacer(minLength: 0)
        }
        .padding(24)
        .frame(maxHeight: .infinity, alignment: .top)
    }
}
