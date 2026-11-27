import SwiftUI
import Charts

/// Sell Planner: slide how much to sell today; the rest waits 7, 14 or 28 days.
/// The fan shows, for every split, the honest money range from Pulse's calibrated forecast.
struct PlannerView: View {
    @Environment(AppStore.self) private var store
    @State private var sellShare = 50.0
    @State private var horizon = 14
    @State private var initialised = ""

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    if let best = store.compare?.best, let hold = store.hold, let opt = hold.options.first(where: { $0.days == horizon }) {
                        planner(best: best, hold: hold, opt: opt)
                    } else if store.loading {
                        ProgressView().frame(maxWidth: .infinity, minHeight: 240)
                    } else {
                        ContentUnavailableView(store.t("योजना के लिए ताज़ा भाव चाहिए", "The planner needs fresh prices"),
                                               systemImage: "slider.horizontal.3",
                                               description: Text(store.t("इस फ़सल के लिए आसपास पर्याप्त ताज़ा रिकॉर्ड नहीं हैं।",
                                                                         "There aren't enough fresh records nearby for this crop.")))
                    }
                    PriceAlertCard()
                    SeasonCard()
                }
                .padding(20)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle(store.t("बेचने की योजना", "Sell planner"))
            .onChange(of: store.hold?.verdict, initial: true) { _, v in
                // Start the slider at Bhav's own suggestion, once per crop.
                guard let v, initialised != store.crop.rawValue else { return }
                initialised = store.crop.rawValue
                sellShare = v == "sell" ? 100 : v == "hold" ? 0 : 50
            }
        }
    }

    // MARK: the planner

    private struct Outcome: Identifiable { let share: Double; let low: Double; let mid: Double; let high: Double; var id: Double { share } }

    private func outcome(_ share: Double, best: MandiRow, opt: HoldOption) -> Outcome {
        let q = store.qty, now = q * share / 100, later = q - now
        let today = now * best.net_per_qtl
        return Outcome(share: share,
                       low: today + later * (best.net_per_qtl + opt.gain_low),
                       mid: today + later * (best.net_per_qtl + opt.gain_per_qtl),
                       high: today + later * (best.net_per_qtl + opt.gain_high))
    }

    @ViewBuilder private func planner(best: MandiRow, hold: Hold, opt: HoldOption) -> some View {
        let fan = stride(from: 0.0, through: 100.0, by: 5.0).map { outcome($0, best: best, opt: opt) }
        let now = outcome(sellShare, best: best, opt: opt)
        let sellQ = store.qty * sellShare / 100
        let v = Verdict.style(hold.verdict, store)

        VStack(alignment: .leading, spacing: 6) {
            Text(store.t("आपकी योजना से हाथ में", "Money in hand with your plan"))
                .font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
            Money(value: now.mid, size: 52, weight: .heavy)
            Text("\(Bhav.rupees(now.low)) – \(Bhav.rupees(now.high))")
                .font(.system(.title3, design: .rounded).weight(.semibold).monospacedDigit())
                .foregroundStyle(.secondary)
                .contentTransition(.numericText())
            Label(v.0, systemImage: v.1).font(.subheadline.weight(.semibold)).foregroundStyle(v.2)
                .padding(.top, 4)
        }

        Surface {
            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    split(store.t("आज बेचें", "Sell today"), sellQ, store.crop.deep)
                    Spacer()
                    split(store.t("\(horizon) दिन रुकें", "Hold \(horizon) days"), store.qty - sellQ, .secondary, trailing: true)
                }
                Slider(value: $sellShare, in: 0...100, step: 5) {
                    Text(store.t("आज कितना बेचें", "Share to sell today"))
                } minimumValueLabel: {
                    Image(systemName: "archivebox")
                } maximumValueLabel: {
                    Image(systemName: "indianrupeesign")
                }
                .tint(store.crop.deep)
                .sensoryFeedback(.selection, trigger: sellShare)
                Picker(store.t("कितने दिन", "How long"), selection: $horizon.animation(.smooth)) {
                    ForEach(hold.options) { o in Text(store.t("\(o.days) दिन", "\(o.days) days")).tag(o.days) }
                }
                .pickerStyle(.segmented)
            }
        }

        Surface {
            VStack(alignment: .leading, spacing: 10) {
                Text(store.t("हर बंटवारे पर पैसा", "Money for every split")).font(.headline)
                Chart {
                    ForEach(fan) { o in
                        AreaMark(x: .value("Sell today %", o.share), yStart: .value("Low", o.low), yEnd: .value("High", o.high))
                            .foregroundStyle(store.crop.color.opacity(0.18))
                            .interpolationMethod(.monotone)
                        LineMark(x: .value("Sell today %", o.share), y: .value("Expected", o.mid))
                            .foregroundStyle(store.crop.deep)
                            .interpolationMethod(.monotone)
                    }
                    RuleMark(x: .value("You", sellShare))
                        .foregroundStyle(Color.primary.opacity(0.25))
                        .lineStyle(StrokeStyle(lineWidth: 1, dash: [3, 3]))
                    PointMark(x: .value("You", sellShare), y: .value("Expected", now.mid))
                        .symbolSize(140)
                        .foregroundStyle(store.crop.deep)
                }
                .chartXScale(domain: 0...100)
                .chartYScale(domain: .automatic(includesZero: false))
                .chartXAxisLabel(store.t("आज बेचा (%)", "Sold today (%)"))
                .chartYAxis { AxisMarks(position: .leading) { v in
                    AxisGridLine()
                    AxisValueLabel { if let d = v.as(Double.self) { Text(Bhav.rupees(d / 1000) + "k") } }
                } }
                .frame(height: 220)
                .animation(.smooth, value: horizon)
                Text(store.t("पट्टी जितनी चौड़ी, जोखिम उतना ज़्यादा। पूरा आज बेचने पर कोई जोखिम नहीं।",
                             "The wider the band, the more risk you carry. Selling everything today carries none."))
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }

        Surface {
            VStack(alignment: .leading, spacing: 8) {
                Label(store.t("रुकने का खर्च", "Cost of waiting"), systemImage: "archivebox.fill").font(.headline)
                LabeledContent(store.t("भंडारण (\(hold.storage_hi ?? hold.storage ?? ""))", "Storage (\(hold.storage ?? ""))"),
                               value: Bhav.rupees(opt.storage_cost_per_qtl) + "/q")
                LabeledContent(store.t("सूखत/नुकसान", "Shrinkage"), value: "\(opt.shrink_pct.formatted())%")
                LabeledContent(store.t("\(horizon) दिन बाद भाव", "Price in \(horizon) days"),
                               value: "\(Bhav.rupees(opt.low))–\(Bhav.rupees(opt.high))")
            }
            .font(.subheadline)
        }
    }

    private func split(_ title: String, _ q: Double, _ color: Color, trailing: Bool = false) -> some View {
        VStack(alignment: trailing ? .trailing : .leading, spacing: 2) {
            Text(title).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            Text(store.t("\(Int(q.rounded())) क्विंटल", "\(Int(q.rounded())) q"))
                .font(.system(.title2, design: .rounded).weight(.bold).monospacedDigit())
                .foregroundStyle(color)
                .contentTransition(.numericText(value: q))
                .animation(.snappy, value: q)
        }
    }
}

/// District price history; drag the dashed line to set a price alert.
struct PriceAlertCard: View {
    @Environment(AppStore.self) private var store
    @State private var target: Double?
    @State private var dragging = false

    var body: some View {
        let hist = store.pulse?.history ?? []
        Surface {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Label(store.t("भाव अलर्ट", "Price alert"), systemImage: target == nil ? "bell" : "bell.badge.fill")
                        .font(.headline)
                        .symbolEffect(.wiggle, value: target != nil)
                    Spacer()
                    if let target {
                        Text(Bhav.rupees(target) + "/q").font(.system(.headline, design: .rounded).monospacedDigit())
                            .contentTransition(.numericText(value: target))
                        Button { setTarget(nil) } label: { Image(systemName: "xmark.circle.fill") }
                            .buttonStyle(.plain).foregroundStyle(.secondary)
                    }
                }
                if hist.count > 4 {
                    Chart {
                        ForEach(hist) { h in
                            LineMark(x: .value("Day", h.day), y: .value("₹/q", h.price))
                                .foregroundStyle(store.crop.color)
                                .interpolationMethod(.monotone)
                        }
                        if let target {
                            RuleMark(y: .value("Alert", target))
                                .foregroundStyle(store.crop.deep)
                                .lineStyle(StrokeStyle(lineWidth: dragging ? 2.5 : 1.5, dash: [5, 4]))
                        }
                    }
                    .chartYScale(domain: .automatic(includesZero: false))
                    .frame(height: 180)
                    .chartOverlay { proxy in
                        GeometryReader { geo in
                            Rectangle().fill(.clear).contentShape(.rect)
                                .gesture(DragGesture(minimumDistance: 0)
                                    .onChanged { v in
                                        guard let frame = proxy.plotFrame else { return }
                                        let y = v.location.y - geo[frame].origin.y
                                        if let price: Double = proxy.value(atY: y) {
                                            dragging = true
                                            target = (price / 10).rounded() * 10
                                        }
                                    }
                                    .onEnded { _ in dragging = false; setTarget(target) })
                        }
                    }
                    .sensoryFeedback(.selection, trigger: target)
                    Text(target == nil
                         ? store.t("चार्ट पर उंगली रखकर अपना भाव चुनें। कोई मंडी उसे छुए तो सूचना मिलेगी।",
                                   "Touch the chart to set your price. You'll be notified when any nearby mandi reaches it.")
                         : store.t("कोई भी पास की मंडी \(Bhav.rupees(target ?? 0)) छुए तो सूचना मिलेगी।",
                                   "You'll be notified when any nearby mandi reaches \(Bhav.rupees(target ?? 0))."))
                        .font(.footnote).foregroundStyle(.secondary)
                } else {
                    Text(store.t("इस ज़िले का इतिहास नहीं मिला", "No history for this district")).foregroundStyle(.secondary)
                }
            }
        }
        .task(id: store.crop) { target = Alerts.target(for: store.crop.rawValue) }
    }

    private func setTarget(_ v: Double?) {
        withAnimation(.snappy) { target = v }
        Alerts.setTarget(v, for: store.crop.rawValue)
        if v != nil { Task { await Alerts.requestPermission() } }
    }
}

/// Best and weakest month from seven years of UP monthly prices.
struct SeasonCard: View {
    @Environment(AppStore.self) private var store
    private let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    var body: some View {
        if let s = store.pulse?.season {
            Surface {
                VStack(alignment: .leading, spacing: 10) {
                    Label(store.t("साल का मौसम", "The year's rhythm"), systemImage: "calendar").font(.headline)
                    Chart(months, id: \.self) { m in
                        BarMark(x: .value("Month", m), y: .value("Index", s.index[m] ?? 1))
                            .foregroundStyle(m == s.best ? AnyShapeStyle(store.crop.gradient) : AnyShapeStyle(Color(.tertiarySystemFill)))
                            .cornerRadius(5)
                    }
                    .chartYScale(domain: .automatic(includesZero: false))
                    .chartYAxis(.hidden)
                    .frame(height: 130)
                    Text(store.t("सबसे अच्छा महीना \(s.best), सबसे कमज़ोर \(s.worst) · UP 2019–2026",
                                 "Best month \(s.best), weakest \(s.worst) · UP 2019–2026"))
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
        }
    }
}
