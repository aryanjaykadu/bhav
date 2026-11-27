import SwiftUI
import SwiftData
import Charts
import MapKit

// MARK: - Saath: pool neighbours into one vehicle

struct SaathView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    var target: MandiRow? = nil
    @State private var neighbours: [Double] = [30]
    @State private var result: Saath?
    @State private var booking = false

    private var row: MandiRow? { target ?? store.compare?.best }

    var body: some View {
        NavigationStack {
            Form {
                if let row {
                    Section {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(store.t("आपका भाड़ा प्रति क्विंटल", "Your freight per quintal")).font(.subheadline).foregroundStyle(.secondary)
                            HStack(alignment: .firstTextBaseline, spacing: 10) {
                                if let r = result {
                                    Money(value: r.my_cost_pooled / max(store.qty, 1), suffix: "/q", size: 44, weight: .heavy)
                                    Text(Bhav.rupees(r.my_cost_alone / max(store.qty, 1)))
                                        .strikethrough()
                                        .font(.system(.title3, design: .rounded).monospacedDigit())
                                        .foregroundStyle(.secondary)
                                } else { ProgressView() }
                            }
                            if let r = result, r.my_saving > 0 {
                                Text(store.t("आप \(Bhav.rupees(r.my_saving)) बचाते हैं · पूरा गांव \(Bhav.rupees(r.village_saving))",
                                             "You save \(Bhav.rupees(r.my_saving)) · the village saves \(Bhav.rupees(r.village_saving))"))
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(Color.bhavGreen)
                                    .contentTransition(.numericText())
                            }
                        }
                        .listRowBackground(Color.clear)
                    }
                    Section(store.t("आप", "You")) {
                        LabeledContent(store.t("मात्रा", "Quantity"), value: store.t("\(Int(store.qty)) क्विंटल", "\(Int(store.qty)) q"))
                        LabeledContent(store.t("मंडी", "Mandi"), value: row.market)
                    }
                    Section {
                        ForEach(neighbours.indices, id: \.self) { i in
                            Stepper(value: $neighbours[i], in: 5...500, step: 5) {
                                LabeledContent(store.t("पड़ोसी \(i + 1)", "Neighbour \(i + 1)"),
                                               value: store.t("\(Int(neighbours[i])) क्विंटल", "\(Int(neighbours[i])) q"))
                            }
                        }
                        .onDelete { neighbours.remove(atOffsets: $0) }
                        Button(store.t("पड़ोसी जोड़ें", "Add a neighbour"), systemImage: "person.badge.plus") {
                            withAnimation { neighbours.append(20) }
                        }
                    } header: {
                        Text(store.t("साथ चलने वाले", "Riding together"))
                    }
                    if let r = result {
                        Section(store.t("गाड़ी", "Vehicle")) {
                            LabeledContent(store.t("अकेले", "Alone"), value: "\(r.alone.trips)× \(store.hindi ? r.alone.hi : r.alone.label)")
                            LabeledContent(store.t("साथ में", "Together"), value: "\(r.pooled.trips)× \(store.hindi ? r.pooled.hi : r.pooled.label)")
                        }
                    }
                    Section {
                        Button(store.t("यह गाड़ी बुक करें", "Book this vehicle"), systemImage: "truck.box.badge.clock") { booking = true }
                        ShareLink(item: invite(row), preview: SharePreview("Bhav · साथ")) {
                            Label(store.t("WhatsApp पर पड़ोसियों को बुलाएं", "Invite neighbours on WhatsApp"), systemImage: "paperplane.fill")
                        }
                    }
                }
            }
            .navigationTitle(store.t("साथ भेजें", "Share a truck"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(role: .close) { dismiss() } } }
            .task(id: neighbours) { await load() }
            .sheet(isPresented: $booking) {
                LeadSheet(kind: "truck", note: "Saath: \(row?.market ?? "") · \(Int(store.qty + neighbours.reduce(0, +))) q · \(neighbours.count + 1) farmers")
                    .presentationDetents([.medium])
            }
            .sensoryFeedback(.increase, trigger: neighbours.count)
        }
    }

    private func load() async {
        guard let row else { return }
        let r = try? await store.api.saath(crop: store.crop.rawValue, marketDistrict: row.district, home: store.district,
                                           mine: store.qty, neighbours: neighbours)
        withAnimation(.snappy) { result = r }
    }

    private func invite(_ row: MandiRow) -> String {
        "कल \(row.market) मंडी \(store.crop.hi) ले जा रहा हूं। साथ में एक गाड़ी करें तो सबका भाड़ा कम होगा। आपके पास कितना \(store.crop.hi) है? — Bhav ऐप"
    }
}

// MARK: - Kamai: the season ledger

@Model
final class Sale {
    var date: Date
    var crop: String
    var market: String
    var qty: Double
    var netPerQ: Double
    var homePerQ: Double?

    init(date: Date = .now, crop: String, market: String, qty: Double, netPerQ: Double, homePerQ: Double?) {
        self.date = date; self.crop = crop; self.market = market; self.qty = qty; self.netPerQ = netPerQ; self.homePerQ = homePerQ
    }

    var total: Double { qty * netPerQ }
    var extra: Double { homePerQ.map { max(0, (netPerQ - $0) * qty) } ?? 0 }
}

struct LedgerView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var db
    @Query(sort: \Sale.date, order: .reverse) private var sales: [Sale]

    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(store.t("इस मौसम Bhav से ज़्यादा कमाई", "Extra earned with Bhav this season"))
                            .font(.subheadline).foregroundStyle(.secondary)
                        Money(value: sales.reduce(0) { $0 + $1.extra }, size: 48, weight: .heavy)
                            .foregroundStyle(Color.bhavGreen)
                        Text(store.t("कुल बिक्री \(Bhav.rupees(sales.reduce(0) { $0 + $1.total })) · \(sales.count) सौदे",
                                     "Total sold \(Bhav.rupees(sales.reduce(0) { $0 + $1.total })) · \(sales.count) sales"))
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                    .listRowBackground(Color.clear)
                }
                if sales.count > 1 {
                    Section {
                        Chart(Array(sales.reversed())) { s in
                            BarMark(x: .value("Date", s.date, unit: .day), y: .value("Extra", s.extra))
                                .foregroundStyle(Color.bhavGreen.gradient)
                                .cornerRadius(4)
                        }
                        .frame(height: 140)
                    }
                }
                Section(store.t("सौदे", "Sales")) {
                    if sales.isEmpty {
                        Text(store.t("किसी मंडी में \"₹\" बटन दबाकर बिक्री दर्ज करें।", "Log a sale with the ₹ button on any mandi."))
                            .foregroundStyle(.secondary)
                    }
                    ForEach(sales) { s in
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(s.market).font(.headline)
                                Text("\((Crop(rawValue: s.crop)?.name(store.hindi)) ?? s.crop) · \(Int(s.qty)) q · \(s.date.formatted(date: .abbreviated, time: .omitted))")
                                    .font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            VStack(alignment: .trailing, spacing: 2) {
                                Text(Bhav.rupees(s.total)).font(.system(.body, design: .rounded).weight(.semibold).monospacedDigit())
                                if s.extra > 0 { Text("+" + Bhav.rupees(s.extra)).font(.caption.weight(.semibold)).foregroundStyle(Color.bhavGreen) }
                            }
                        }
                    }
                    .onDelete { idx in for i in idx { db.delete(sales[i]) } }
                }
            }
            .navigationTitle(store.t("कमाई", "Kamai"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button(role: .close) { dismiss() } }
                if !sales.isEmpty, let image = wrapped {
                    ToolbarItem(placement: .topBarLeading) {
                        ShareLink(item: image, preview: SharePreview(store.t("मेरी कमाई", "My season"), image: image)) {
                            Image(systemName: "square.and.arrow.up")
                        }
                    }
                }
            }
        }
    }
}

extension LedgerView {
    /// "Kisan Wrapped": the season in one shareable card.
    @MainActor var wrapped: Image? {
        let extra = sales.reduce(0) { $0 + $1.extra }
        let total = sales.reduce(0) { $0 + $1.total }
        let qty = sales.reduce(0) { $0 + $1.qty }
        let best = sales.max { $0.extra < $1.extra }
        let card = VStack(alignment: .leading, spacing: 18) {
            Text("भाव · मेरा मौसम").font(.system(size: 22, weight: .black, design: .rounded)).opacity(0.85)
            VStack(alignment: .leading, spacing: 0) {
                Text("सही मंडी चुनकर ज़्यादा कमाए").font(.headline)
                Text(Bhav.rupees(extra)).font(.system(size: 64, weight: .heavy, design: .rounded).monospacedDigit())
                    .minimumScaleFactor(0.5).lineLimit(1)
            }
            HStack(spacing: 22) {
                VStack(alignment: .leading) { Text("\(Int(qty))").font(.title.bold()); Text("क्विंटल बेचा").font(.caption) }
                VStack(alignment: .leading) { Text("\(sales.count)").font(.title.bold()); Text("सौदे").font(.caption) }
                VStack(alignment: .leading) { Text(Bhav.rupees(total)).font(.title.bold()).minimumScaleFactor(0.6); Text("कुल बिक्री").font(.caption) }
            }
            if let best { Text("सबसे अच्छा सौदा: \(best.market)").font(.subheadline.weight(.semibold)) }
            Text("Agmarknet के सरकारी भाव से · Bhav ऐप").font(.caption).opacity(0.75)
        }
        .foregroundStyle(.white)
        .padding(28)
        .frame(width: 380, alignment: .leading)
        .background(MeshGradient(width: 3, height: 3,
                                 points: [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.4, 0.6], [1, 0.5], [0, 1], [0.5, 1], [1, 1]],
                                 colors: Crop.Paddy.mesh))
        .clipShape(.rect(cornerRadius: 32, style: .continuous))
        let r = ImageRenderer(content: card)
        r.scale = 3
        return r.uiImage.map { Image(uiImage: $0) }
    }
}

// MARK: - Bhav Card: a price card made for the village WhatsApp group

struct BhavCard: View {
    let crop: Crop
    let district: String
    let rows: [MandiRow]
    let date: String
    let qty: Double

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("भाव").font(.system(size: 30, weight: .black, design: .rounded))
                Spacer()
                Text(date).font(.subheadline.weight(.semibold)).opacity(0.85)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text("\(crop.hi) · \(district) के पास").font(.title2.bold())
                Text("\(Int(qty)) क्विंटल पर भाड़ा, आढ़त, शुल्क काटकर हाथ में").font(.subheadline).opacity(0.85)
            }
            VStack(spacing: 10) {
                ForEach(Array(rows.prefix(3).enumerated()), id: \.offset) { i, r in
                    HStack {
                        Text("\(i + 1)").font(.headline.monospacedDigit())
                            .frame(width: 30, height: 30)
                            .background(.white.opacity(i == 0 ? 0.35 : 0.18), in: .circle)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(r.market).font(.headline).lineLimit(1)
                            Text("\(Int(r.km)) km · \(Bhav.rupees(r.price))/क्विं.").font(.caption).opacity(0.85)
                        }
                        Spacer()
                        Text(Bhav.rupees(r.net_per_qtl) + "/q").font(.system(.title3, design: .rounded).weight(.heavy).monospacedDigit())
                    }
                }
            }
            Text("Agmarknet के सरकारी भाव से · Bhav ऐप").font(.caption).opacity(0.75)
        }
        .foregroundStyle(crop.ink)
        .padding(24)
        .frame(width: 360)
        .background(MeshGradient(width: 3, height: 3,
                                 points: [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.55, 0.45], [1, 0.5], [0, 1], [0.5, 1], [1, 1]],
                                 colors: crop.mesh))
        .clipShape(.rect(cornerRadius: 32, style: .continuous))
    }
}

struct ShareCardSheet: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.displayScale) private var scale

    var body: some View {
        NavigationStack {
            VStack(spacing: 24) {
                let card = BhavCard(crop: store.crop, district: store.districtInfo?.hi ?? store.district,
                                    rows: store.freshRows, date: store.compare?.data_end ?? "", qty: store.qty)
                card
                    .shadow(color: store.crop.color.opacity(0.4), radius: 30, y: 16)
                    .rotation3DEffect(.degrees(4), axis: (x: 1, y: -1, z: 0))
                if let image = render(card) {
                    ShareLink(item: image, preview: SharePreview("Bhav · \(store.crop.hi)", image: image)) {
                        Label(store.t("गांव के ग्रुप में भेजें", "Send to the village group"), systemImage: "paperplane.fill")
                            .font(.headline)
                            .frame(maxWidth: .infinity, minHeight: 52)
                    }
                    .buttonStyle(.glassProminent)
                    .tint(store.crop.deep)
                    .padding(.horizontal, 24)
                }
                Text(store.t("एक कार्ड, पूरे गांव का भाव।", "One card, the whole village knows the price."))
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color(.systemGroupedBackground))
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(role: .close) { dismiss() } } }
        }
    }

    @MainActor private func render(_ card: BhavCard) -> Image? {
        let r = ImageRenderer(content: card)
        r.scale = scale
        return r.uiImage.map { Image(uiImage: $0) }
    }
}

// MARK: - Atlas: the government view

struct AtlasView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var atlas: Atlas?
    @State private var picked: AtlasDistrict?

    var body: some View {
        NavigationStack {
            Map(initialPosition: .region(MKCoordinateRegion(center: .init(latitude: 26.9, longitude: 80.9),
                                                            span: .init(latitudeDelta: 6.5, longitudeDelta: 8.5)))) {
                ForEach(atlas?.districts ?? []) { d in
                    Annotation(store.hindi ? d.hi : d.name, coordinate: .init(latitude: d.lat, longitude: d.lon)) {
                        Circle()
                            .fill(color(d.score).gradient)
                            .frame(width: 12 + min(d.score, 60) / 2.5, height: 12 + min(d.score, 60) / 2.5)
                            .overlay(Circle().stroke(.white.opacity(0.9), lineWidth: 1.5))
                            .shadow(color: color(d.score).opacity(0.5), radius: 6)
                            .onTapGesture { picked = d }
                    }
                }
            }
            .mapStyle(.standard(elevation: .realistic, pointsOfInterest: .excludingAll))
            .safeAreaInset(edge: .bottom) {
                if let a = atlas {
                    GlassEffectContainer(spacing: 10) {
                        HStack(spacing: 10) {
                            stat("\(a.summary.districts)", store.t("ज़िले", "districts"))
                            stat("\(a.summary.below_msp_signals)", store.t("MSP से नीचे", "below MSP"))
                            stat("\(a.summary.surges)", store.t("आवक की भीड़", "arrival surges"))
                        }
                    }
                    .padding()
                }
            }
            .navigationTitle(store.t("एटलस", "Atlas"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(role: .close) { dismiss() } } }
            .task { atlas = try? await store.api.atlas() }
            .sheet(item: $picked) { d in
                VStack(alignment: .leading, spacing: 8) {
                    Text(store.hindi ? d.hi : d.name).font(.title2.bold())
                    Gauge(value: min(d.score, 60), in: 0...60) { Text(store.t("संकट", "Distress")) }
                        .gaugeStyle(.accessoryLinear)
                        .tint(Gradient(colors: [.bhavGreen, .yellow, .bhavRed]))
                    Text(store.t("संकट स्कोर \(Int(d.score)) · ताज़ा रिपोर्ट \(d.fresh_reports ?? 0)",
                                 "Distress score \(Int(d.score)) · fresh reports \(d.fresh_reports ?? 0)"))
                        .foregroundStyle(.secondary)
                }
                .padding(24)
                .frame(maxWidth: .infinity, alignment: .leading)
                .presentationDetents([.height(190)])
            }
        }
    }

    private func color(_ s: Double) -> Color {
        s >= 40 ? .bhavRed : s >= 20 ? .bhavWarning : s >= 8 ? .yellow : .bhavGreen
    }

    private func stat(_ n: String, _ l: String) -> some View {
        VStack(spacing: 2) {
            Text(n).font(.system(.title2, design: .rounded).weight(.bold).monospacedDigit())
            Text(l).font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
        .glassEffect(.regular, in: .rect(cornerRadius: 22))
    }
}
