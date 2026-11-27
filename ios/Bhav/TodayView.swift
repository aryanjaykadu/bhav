import SwiftUI
import Charts

struct TodayView: View {
    @Environment(AppStore.self) private var store
    @Environment(TripCenter.self) private var trip
    @Binding var tab: AppTab
    @State private var sheet: TodaySheet?
    @Namespace private var cropNS

    enum TodaySheet: String, Identifiable { case settings, saath, ledger, atlas, card; var id: String { rawValue } }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 0) {
                    hero
                    VStack(alignment: .leading, spacing: 26) {
                        cropRail
                        if let err = store.lastError, store.compare == nil {
                            ServerProblem(message: err)
                        } else {
                            if let hold = store.hold { verdict(hold) }
                            topMandis
                            tools
                            evidence
                        }
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 22)
                    .padding(.bottom, 40)
                }
            }
            .background(Color(.systemGroupedBackground))
            .ignoresSafeArea(edges: .top)
            .refreshable { await store.refresh() }
            .onChange(of: store.compare?.data_end) { Task { await trip.refresh(from: store.compare) } }
            .task(id: "\(store.crop.rawValue)|\(store.district)|\(Int(store.qty))|\(store.demo)") { await store.refresh() }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button { sheet = .card } label: { Image(systemName: "square.and.arrow.up") }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button { sheet = .settings } label: { Image(systemName: "person.crop.circle") }
                }
            }
            .sheet(item: $sheet) { s in
                switch s {
                case .settings: SettingsView()
                case .saath: SaathView()
                case .ledger: LedgerView()
                case .atlas: AtlasView()
                case .card: ShareCardSheet()
                }
            }
        }
    }

    // MARK: hero — the crop's own colour field, the answer in one glance

    private var hero: some View {
        let crop = store.crop
        let best = store.compare?.best
        return ZStack(alignment: .bottomLeading) {
            CropMesh(crop: crop)
            LinearGradient(colors: [.black.opacity(0), .black.opacity(0.18)], startPoint: .top, endPoint: .bottom)
            VStack(alignment: .leading, spacing: 10) {
                Text(greeting)
                    .font(.subheadline.weight(.semibold))
                    .opacity(0.85)
                Text(crop.name(store.hindi))
                    .font(.system(size: 34, weight: .heavy, design: .rounded))
                    .contentTransition(.opacity)
                if let best {
                    VStack(alignment: .leading, spacing: 2) {
                        Money(value: best.net, size: 58, weight: .heavy)
                            .minimumScaleFactor(0.6)
                            .lineLimit(1)
                        Text(store.t("हाथ में · \(Int(store.qty)) क्विंटल · \(best.market)",
                                     "in hand · \(Int(store.qty)) q · \(best.market)"))
                            .font(.callout.weight(.medium))
                            .lineLimit(1)
                            .opacity(0.9)
                    }
                    if let g = store.compare?.gain_vs_home, g > 0 {
                        Pill(text: store.t("घर की मंडी से \(Bhav.rupees(g)) ज़्यादा", "\(Bhav.rupees(g)) more than home"),
                             color: crop.ink, icon: "arrow.up.right")
                    }
                } else if store.compare != nil {
                    Text(store.t("आसपास आज कोई ताज़ा भाव नहीं", "No fresh reports nearby today"))
                        .font(.title3.weight(.semibold))
                } else {
                    ProgressView().tint(crop.ink).padding(.vertical, 20)
                }
                spark
            }
            .foregroundStyle(crop.ink)
            .padding(.horizontal, 22)
            .padding(.bottom, 22)
        }
        .frame(height: 430)
        .clipShape(UnevenRoundedRectangle(bottomLeadingRadius: 36, bottomTrailingRadius: 36, style: .continuous))
        .animation(.smooth(duration: 0.6), value: crop)
    }

    private var greeting: String {
        let h = Calendar.current.component(.hour, from: .now)
        let hi = h < 12 ? "सुप्रभात" : h < 17 ? "नमस्ते" : "शुभ संध्या"
        let en = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"
        let who = store.name.isEmpty ? "" : ", \(store.name)"
        return store.t(hi + who, en + who) + " · " + store.districtName
    }

    @ViewBuilder private var spark: some View {
        if let h = store.pulse?.history.suffix(90), h.count > 4 {
            Chart(Array(h)) { p in
                AreaMark(x: .value("Day", p.day), y: .value("₹/q", p.price))
                    .foregroundStyle(.linearGradient(colors: [store.crop.ink.opacity(0.28), store.crop.ink.opacity(0)],
                                                     startPoint: .top, endPoint: .bottom))
                    .interpolationMethod(.catmullRom)
                LineMark(x: .value("Day", p.day), y: .value("₹/q", p.price))
                    .foregroundStyle(store.crop.ink)
                    .lineStyle(StrokeStyle(lineWidth: 2.2, lineCap: .round))
                    .interpolationMethod(.catmullRom)
            }
            .chartXAxis(.hidden)
            .chartYAxis(.hidden)
            .chartYScale(domain: .automatic(includesZero: false))
            .frame(height: 70)
            .transition(.opacity)
        }
    }

    // MARK: crop rail — coins you can flick through

    private var cropRail: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 14) {
                ForEach(Crop.allCases) { c in
                    let on = store.crop == c
                    Button {
                        withAnimation(.snappy) { store.crop = c }
                    } label: {
                        VStack(spacing: 6) {
                            ZStack {
                                Circle().fill(c.gradient)
                                Image(systemName: c.symbol)
                                    .font(.title3.weight(.semibold))
                                    .foregroundStyle(c.ink)
                                    .symbolEffect(.bounce, value: on)
                            }
                            .frame(width: 58, height: 58)
                            .overlay {
                                if on {
                                    Circle().stroke(c.deep, lineWidth: 3).padding(-5)
                                        .matchedGeometryEffect(id: "ring", in: cropNS)
                                }
                            }
                            .scaleEffect(on ? 1.06 : 1)
                            Text(c.name(store.hindi))
                                .font(.caption.weight(on ? .bold : .medium))
                                .foregroundStyle(on ? .primary : .secondary)
                        }
                        .padding(.vertical, 6)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 6)
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.viewAligned)
        .scrollClipDisabled()
        .sensoryFeedback(.selection, trigger: store.crop)
    }

    // MARK: hold / sell / split

    private func verdict(_ h: Hold) -> some View {
        let (title, icon, color) = Verdict.style(h.verdict, store)
        return Button { tab = .plan } label: {
            Surface {
                HStack(spacing: 14) {
                    Image(systemName: icon)
                        .font(.title2)
                        .foregroundStyle(.white)
                        .frame(width: 48, height: 48)
                        .background(color.gradient, in: .rect(cornerRadius: 14, style: .continuous))
                    VStack(alignment: .leading, spacing: 3) {
                        Text(title).font(.headline)
                        Text(Verdict.detail(h, store)).font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(.tertiary)
                }
            }
        }
        .buttonStyle(.plain)
        .riseIn()
    }

    // MARK: top three mandis

    @ViewBuilder private var topMandis: some View {
        let rows = Array(store.freshRows.prefix(3))
        if !rows.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                SectionTitle(title: store.t("आज की टॉप मंडियां", "Top mandis today"),
                             detail: store.t("भाड़ा काटकर", "after freight"))
                Surface(padding: 6) {
                    VStack(spacing: 0) {
                        ForEach(Array(rows.enumerated()), id: \.element.id) { i, r in
                            Button { tab = .markets } label: { RankRow(rank: i + 1, row: r) }
                                .buttonStyle(.plain)
                            if i < rows.count - 1 { Divider().padding(.leading, 58) }
                        }
                    }
                }
            }
            .riseIn()
        }
    }

    // MARK: tools

    private var tools: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionTitle(title: store.t("औज़ार", "Tools"))
            Grid(horizontalSpacing: 12, verticalSpacing: 12) {
                GridRow {
                    tool("truck.box.fill", store.t("साथ भेजें", "Share a truck"), store.t("भाड़ा बांटें", "Split freight"), .orange) { sheet = .saath }
                    tool("indianrupeesign.circle.fill", store.t("कमाई", "Kamai"), store.t("मौसम का हिसाब", "Season ledger"), .green) { sheet = .ledger }
                }
                GridRow {
                    tool("square.and.arrow.up.fill", store.t("भाव कार्ड", "Bhav Card"), store.t("गांव के ग्रुप में", "For the village group"), .teal) { sheet = .card }
                    tool("globe.asia.australia.fill", store.t("एटलस", "Atlas"), store.t("अफ़सरों के लिए", "For officials"), .indigo) { sheet = .atlas }
                }
            }
        }
        .riseIn()
    }

    private func tool(_ icon: String, _ title: String, _ sub: String, _ tint: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 10) {
                Image(systemName: icon)
                    .font(.title2)
                    .foregroundStyle(tint.gradient)
                    .symbolRenderingMode(.hierarchical)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.headline).foregroundStyle(.primary)
                    Text(sub).font(.caption).foregroundStyle(.secondary)
                }
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 22, style: .continuous))
        }
        .buttonStyle(PressScale())
    }

    @ViewBuilder private var evidence: some View {
        if let o = store.meta?.opportunity?[store.crop.rawValue], let gain = o.median_gain_rs_q, let share = o.share_home_is_best {
            Text(store.t("एक साल के Agmarknet डेटा में, 150 km के अंदर की सबसे अच्छी मंडी ने भाड़ा काटकर भी औसतन \(Bhav.rupees(gain))/क्विंटल ज़्यादा दिया। घर की मंडी सिर्फ़ \(Int(share * 100))% दिन सबसे अच्छी थी।",
                         "Across a year of Agmarknet data, the best mandi within 150 km paid a median \(Bhav.rupees(gain))/q more after freight. Home was best on only \(Int(share * 100))% of days."))
                .font(.footnote)
                .foregroundStyle(.secondary)
                .padding(.horizontal, 4)
        }
    }
}

/// Buttons that sink slightly under the finger.
struct PressScale: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.96 : 1)
            .animation(.snappy(duration: 0.2), value: configuration.isPressed)
    }
}

struct RankRow: View {
    @Environment(AppStore.self) private var store
    let rank: Int
    let row: MandiRow

    var body: some View {
        HStack(spacing: 14) {
            Text("\(rank)")
                .font(.system(.headline, design: .rounded).monospacedDigit())
                .frame(width: 34, height: 34)
                .foregroundStyle(rank == 1 ? store.crop.ink : .primary)
                .background(rank == 1 ? AnyShapeStyle(store.crop.gradient) : AnyShapeStyle(Color(.tertiarySystemFill)), in: .circle)
            VStack(alignment: .leading, spacing: 3) {
                Text(row.market).font(.body.weight(.semibold)).lineLimit(1)
                HStack(spacing: 6) {
                    Text("\(Int(row.km)) km · \(Bhav.rupees(row.price))/q")
                    if let c = row.crowdLabel { Pill(text: store.t(c.0, c.1), color: c.2) }
                }
                .font(.caption)
                .foregroundStyle(.secondary)
            }
            Spacer(minLength: 6)
            VStack(alignment: .trailing, spacing: 1) {
                Text(Bhav.rupees(row.net_per_qtl))
                    .font(.system(.body, design: .rounded).weight(.bold).monospacedDigit())
                Text(store.t("हाथ में/क्विं.", "in hand/q")).font(.caption2).foregroundStyle(.secondary)
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 10)
        .contentShape(.rect)
    }
}

@MainActor
enum Verdict {
    static func style(_ v: String, _ s: AppStore) -> (String, String, Color) {
        switch v {
        case "hold": (s.t("रुकना फ़ायदेमंद", "Holding pays"), "clock.arrow.circlepath", .bhavGreen)
        case "sell": (s.t("आज बेचें", "Sell today"), "arrow.up.forward.circle.fill", .bhavRed)
        case "split": (s.t("आधा अभी, आधा बाद में", "Sell some now, some later"), "circle.lefthalf.filled", .bhavWarning)
        default: (s.t("अभी कहना मुश्किल", "Can't tell yet"), "questionmark.circle", .gray)
        }
    }

    static func detail(_ h: Hold, _ s: AppStore) -> String {
        switch h.verdict {
        case "hold": s.t("कम अनुमान पर भी रुकने से फ़ायदा। योजना देखें।", "Even the low end beats selling today. Open the plan.")
        case "sell": s.t("ऊंचे अनुमान पर भी भंडारण का खर्च नहीं निकलता।", "Even the high end doesn't cover storage and shrinkage.")
        case "split": s.t("भाव किसी भी तरफ़ जा सकता है — स्लाइडर से बांटें।", "The range crosses zero — split it with the slider.")
        default: s.t("इस मंडी के पर्याप्त ताज़ा रिकॉर्ड नहीं।", "Not enough fresh records for this mandi.")
        }
    }
}
