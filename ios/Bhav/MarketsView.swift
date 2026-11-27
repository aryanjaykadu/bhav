import SwiftUI
import MapKit

/// Every mandi within 160 km, ranked by money in hand. Rows zoom open into their detail.
struct MarketsView: View {
    @Environment(AppStore.self) private var store
    @State private var mapMode = false
    @State private var showStale = false
    @State private var selection: MandiRow?
    @Namespace private var zoom

    private var rows: [MandiRow] {
        let all = store.compare?.rows ?? []
        return showStale ? all : all.filter { !$0.stale }
    }

    var body: some View {
        NavigationStack {
            Group {
                if mapMode { map } else { list }
            }
            .navigationTitle(store.t("मंडियां", "Markets"))
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        withAnimation(.smooth) { mapMode.toggle() }
                    } label: {
                        Image(systemName: mapMode ? "list.bullet" : "map")
                            .contentTransition(.symbolEffect(.replace))
                    }
                }
                ToolbarSpacer(.fixed, placement: .topBarTrailing)
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Toggle(store.t("पुराने भाव भी दिखाएं", "Include older reports"), isOn: $showStale)
                    } label: {
                        Image(systemName: "line.3.horizontal.decrease")
                    }
                }
            }
            .navigationDestination(item: $selection) { r in
                MandiDetail(row: r)
                    .navigationTransition(.zoom(sourceID: r.id, in: zoom))
            }
            .refreshable { await store.refresh() }
        }
    }

    private var list: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 14) {
                if let c = store.compare { header(c) }
                if rows.isEmpty {
                    ContentUnavailableView(store.t("आज कोई ताज़ा भाव नहीं", "No fresh reports today"),
                                           systemImage: "clock.badge.exclamationmark",
                                           description: Text(store.t("फ़िल्टर से पुराने भाव देख सकते हैं।", "Use the filter to include older reports.")))
                        .padding(.top, 60)
                }
                ForEach(Array(rows.enumerated()), id: \.element.id) { i, r in
                    Button { selection = r } label: {
                        RankRow(rank: i + 1, row: r)
                            .padding(.vertical, 4)
                            .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 20, style: .continuous))
                    }
                    .buttonStyle(PressScale())
                    .matchedTransitionSource(id: r.id, in: zoom)
                    .riseIn()
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 30)
        }
        .background(Color(.systemGroupedBackground))
    }

    @ViewBuilder private func header(_ c: Compare) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(store.t("\(store.districtName) से 160 km के अंदर, \(Int(c.qty)) क्विंटल \(store.crop.hi)",
                         "Within 160 km of \(store.districtName), \(Int(c.qty)) q \(store.crop.rawValue.lowercased())"))
                .font(.subheadline)
                .foregroundStyle(.secondary)
            if c.quote_trap, let q = c.highest_quote {
                Label(store.t("सबसे ऊंचा भाव \(q.market) में है, पर भाड़े के बाद वह सबसे अच्छा नहीं।",
                              "\(q.market) quotes the highest price, but it isn't the best after freight."),
                      systemImage: "exclamationmark.triangle.fill")
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(Color.bhavWarning)
            }
            if let n = c.variety_outliers_excluded, n > 0 {
                Label(store.t("\(n) अलग किस्म के भाव हटाए", "\(n) variety outliers left out"), systemImage: "checkmark.shield")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
        .padding(.horizontal, 4)
        .padding(.top, 4)
    }

    private var map: some View {
        Map(initialPosition: .automatic, selection: $selection) {
            if let d = store.districtInfo {
                Marker(store.districtName, systemImage: "house.fill", coordinate: .init(latitude: d.lat, longitude: d.lon))
                    .tint(.blue)
            }
            ForEach(rows) { r in
                Annotation(r.market, coordinate: .init(latitude: r.lat, longitude: r.lon), anchor: .bottom) {
                    let best = r.id == store.compare?.best?.id
                    Text(Bhav.rupees(r.net_per_qtl))
                        .font(.system(.caption, design: .rounded).weight(.bold).monospacedDigit())
                        .padding(.horizontal, 9).padding(.vertical, 6)
                        .foregroundStyle(best ? store.crop.ink : .primary)
                        .glassEffect(best ? .regular.tint(store.crop.color).interactive() : .regular.interactive(), in: .capsule)
                        .onTapGesture { selection = r }
                }
                .tag(r)
            }
        }
        .mapStyle(.standard(elevation: .realistic, pointsOfInterest: .excludingAll))
        .mapControls { MapCompass(); MapScaleView() }
    }
}

/// One mandi: money in hand, the cost waterfall, road distance from Apple Maps, and what to do next.
struct MandiDetail: View {
    @Environment(AppStore.self) private var store
    @Environment(TripCenter.self) private var trip
    @Environment(\.modelContext) private var db
    let row: MandiRow
    @State private var road: Route?
    @State private var roadFailed = false
    @State private var logged = false
    @State private var showSaath = false
    @Namespace private var actions

    struct Route: Equatable { let km: Double; let minutes: Double }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(store.hindi ? row.district_hi : row.district_name)
                        .font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
                    Money(value: row.net, size: 50, weight: .heavy)
                    Text(store.t("\(Int(store.qty)) क्विंटल पर हाथ में · \(Bhav.rupees(row.net_per_qtl))/क्विंटल",
                                 "in hand for \(Int(store.qty)) q · \(Bhav.rupees(row.net_per_qtl))/q"))
                        .foregroundStyle(.secondary)
                }
                actionCluster
                Waterfall(row: row)
                distance
                if let p = row.pulse_14, p.count == 3 { range(p) }
                Text(store.t("स्रोत: Agmarknet, \(row.price_date) का भाव", "Source: Agmarknet, price of \(row.price_date)"))
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .padding(20)
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle(row.market)
        .navigationBarTitleDisplayMode(.inline)
        .task { await roadDistance() }
        .sheet(isPresented: $showSaath) { SaathView(target: row) }
        .sensoryFeedback(.success, trigger: logged)
    }

    // Floating glass actions that morph together.
    private var actionCluster: some View {
        GlassEffectContainer(spacing: 10) {
            HStack(spacing: 10) {
                let going = trip.current?.market == row.market
                Button {
                    Task {
                        if going { await trip.end() } else { await trip.start(row: row, crop: store.crop, qty: store.qty) }
                    }
                } label: {
                    Label(going ? store.t("यात्रा खत्म", "End trip") : store.t("यहां जा रहे हैं", "Going here"),
                          systemImage: going ? "flag.checkered" : "truck.box.fill")
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 50)
                }
                .buttonStyle(.glassProminent)
                .tint(store.crop.deep)
                .glassEffectID("go", in: actions)

                Button {
                    db.insert(Sale(crop: store.crop.rawValue, market: row.market, qty: store.qty, netPerQ: row.net_per_qtl,
                                   homePerQ: store.compare?.baseline?.net_per_qtl))
                    withAnimation(.bouncy) { logged = true }
                } label: {
                    Image(systemName: logged ? "checkmark" : "indianrupeesign")
                        .contentTransition(.symbolEffect(.replace))
                        .font(.headline)
                        .frame(width: 50, height: 50)
                }
                .buttonStyle(.glass)
                .disabled(logged)
                .glassEffectID("sold", in: actions)
                .accessibilityLabel(store.t("यहां बेचा", "I sold here"))

                Button { showSaath = true } label: {
                    Image(systemName: "person.3.fill").font(.headline).frame(width: 50, height: 50)
                }
                .buttonStyle(.glass)
                .glassEffectID("pool", in: actions)
                .accessibilityLabel(store.t("ट्रक साझा करें", "Share a truck"))
            }
        }
    }

    private var distance: some View {
        Surface {
            VStack(alignment: .leading, spacing: 12) {
                Label(store.t("रास्ता", "Route"), systemImage: "point.topleft.down.to.point.bottomright.curvepath.fill")
                    .font(.headline)
                HStack(alignment: .firstTextBaseline) {
                    if let road {
                        Text("\(Int(road.km)) km").font(.system(.title, design: .rounded).weight(.bold))
                        Text(store.t("सड़क से · \(Int(road.minutes)) मिनट", "by road · \(Int(road.minutes)) min")).foregroundStyle(.secondary)
                    } else if roadFailed {
                        Text("~\(Int(row.km)) km").font(.system(.title, design: .rounded).weight(.bold))
                        Text(store.t("अनुमान", "estimate")).foregroundStyle(.secondary)
                    } else {
                        ProgressView()
                    }
                }
                Text(store.t("भाड़ा \(row.vehicle.map { "\($0.trips)× " + (store.hindi ? $0.hi : $0.label) } ?? "") से \(Bhav.rupees(row.transport))",
                             "Freight \(Bhav.rupees(row.transport)) by \(row.vehicle.map { "\($0.trips)× \($0.label)" } ?? "")"))
                    .font(.subheadline).foregroundStyle(.secondary)
                Button(store.t("Apple Maps में रास्ता", "Directions in Apple Maps"), systemImage: "arrow.triangle.turn.up.right.diamond.fill") {
                    destination.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeDriving])
                }
                .buttonStyle(.glass)
            }
        }
    }

    private func range(_ p: [Double]) -> some View {
        Surface {
            VStack(alignment: .leading, spacing: 10) {
                Label(store.t("14 दिन बाद का दायरा", "Range in 14 days"), systemImage: "chart.line.uptrend.xyaxis")
                    .font(.headline)
                Gauge(value: row.level ?? row.price, in: min(p[0], row.price)...max(p[2], row.price)) {
                    EmptyView()
                } currentValueLabel: {
                    Text(Bhav.rupees(row.level ?? row.price))
                } minimumValueLabel: {
                    Text(Bhav.rupees(p[0])).font(.caption2)
                } maximumValueLabel: {
                    Text(Bhav.rupees(p[2])).font(.caption2)
                }
                .gaugeStyle(.linearCapacity)
                .tint(store.crop.gradient)
                Text(store.t("असली नतीजों में से करीब 80% इसी दायरे में आते हैं। आज का स्तर बिंदु पर।",
                             "About 80% of real outcomes land in this range. Today's level is marked."))
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private var destination: MKMapItem {
        let item = MKMapItem(location: CLLocation(latitude: row.lat, longitude: row.lon), address: nil)
        item.name = row.market
        return item
    }

    private func roadDistance() async {
        guard let home = store.districtInfo else { roadFailed = true; return }
        let req = MKDirections.Request()
        req.source = MKMapItem(location: CLLocation(latitude: home.lat, longitude: home.lon), address: nil)
        req.destination = destination
        req.transportType = .automobile
        do {
            let r = try await MKDirections(request: req).calculate()
            if let route = r.routes.first {
                withAnimation(.smooth) { road = Route(km: route.distance / 1000, minutes: route.expectedTravelTime / 60) }
            } else { roadFailed = true }
        } catch { roadFailed = true }
    }
}

/// Sale → every deduction → money in hand, as a horizontal waterfall.
struct Waterfall: View {
    @Environment(AppStore.self) private var store
    let row: MandiRow
    @State private var shown = false

    var body: some View {
        let parts: [(String, Double, Color)] = [
            (store.t("भाड़ा", "Freight"), row.transport, .orange),
            (store.t("आढ़त", "Commission"), row.commission, .pink),
            (store.t("मंडी शुल्क", "Market fee"), row.mandi_fee, .purple),
            (store.t("पल्लेदारी", "Labour"), row.labour, .teal),
        ]
        Surface {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Text(store.t("बिक्री", "Sale")).font(.headline)
                    Spacer()
                    Text(Bhav.rupees(row.gross)).font(.system(.headline, design: .rounded).monospacedDigit())
                }
                GeometryReader { geo in
                    HStack(spacing: 2) {
                        Rectangle().fill(store.crop.gradient)
                            .frame(width: shown ? geo.size.width * row.net / max(row.gross, 1) : 0)
                        ForEach(parts, id: \.0) { p in
                            Rectangle().fill(p.2.gradient)
                                .frame(width: shown ? max(2, geo.size.width * p.1 / max(row.gross, 1)) : 0)
                        }
                    }
                    .clipShape(.capsule)
                }
                .frame(height: 14)
                ForEach(parts, id: \.0) { p in
                    HStack {
                        Circle().fill(p.2).frame(width: 8, height: 8)
                        Text(p.0).foregroundStyle(.secondary)
                        Spacer()
                        Text("− " + Bhav.rupees(p.1)).monospacedDigit().foregroundStyle(.secondary)
                    }
                    .font(.subheadline)
                }
                Divider()
                HStack {
                    Circle().fill(store.crop.gradient).frame(width: 8, height: 8)
                    Text(store.t("हाथ में", "In hand")).font(.headline)
                    Spacer()
                    Text(Bhav.rupees(row.net)).font(.system(.headline, design: .rounded).monospacedDigit())
                }
            }
        }
        .onAppear { withAnimation(.spring(duration: 0.9, bounce: 0.2).delay(0.15)) { shown = true } }
    }
}
