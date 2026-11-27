import WidgetKit
import SwiftUI
import ActivityKit

// MARK: - Today's deal widget (Home Screen + Lock Screen)

struct DealEntry: TimelineEntry {
    let date: Date
    let crop: Crop
    let market: String?
    let netPerQ: Double?
    let gain: Double?
    let dataEnd: String?
}

struct DealProvider: TimelineProvider {
    func placeholder(in context: Context) -> DealEntry {
        DealEntry(date: .now, crop: .Potato, market: "Sitapur APMC", netPerQ: 650, gain: 240, dataEnd: "27 Nov")
    }

    func getSnapshot(in context: Context, completion: @escaping (DealEntry) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        Task { completion(await load()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<DealEntry>) -> Void) {
        Task {
            let e = await load()
            // Agmarknet updates through the day; refresh every 3 hours.
            completion(Timeline(entries: [e], policy: .after(.now.addingTimeInterval(3 * 3600))))
        }
    }

    private func load() async -> DealEntry {
        let crop = Crop(rawValue: Shared.crop) ?? .Potato
        let fresh = Shared.demo ? nil : try? await API().compare(crop: crop.rawValue, qty: Shared.qty, home: Shared.district)
        guard let r = fresh ?? Shared.cached(crop.rawValue) else {
            return DealEntry(date: .now, crop: crop, market: nil, netPerQ: nil, gain: nil, dataEnd: nil)
        }
        return DealEntry(date: .now, crop: crop, market: r.best?.market, netPerQ: r.best?.net_per_qtl,
                         gain: r.gain_vs_home, dataEnd: r.data_end)
    }
}

struct DealWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: DealEntry

    var body: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Label("\(entry.crop.hi) · भाव", systemImage: entry.crop.symbol).font(.caption.bold())
                Text(entry.market ?? "—").font(.caption).lineLimit(1)
                if let n = entry.netPerQ { Text(Bhav.rupees(n) + "/q").font(.headline.monospacedDigit()) }
            }
            .widgetAccentable()
        case .accessoryInline:
            Text("\(entry.crop.hi) \(entry.netPerQ.map { Bhav.rupees($0) } ?? "—") · \(entry.market ?? "")")
        default:
            VStack(alignment: .leading, spacing: 3) {
                HStack {
                    Image(systemName: entry.crop.symbol)
                    Text(entry.crop.hi).font(.caption.weight(.bold))
                    Spacer()
                    if family == .systemMedium, let d = entry.dataEnd { Text(d).font(.caption2).opacity(0.8) }
                }
                Spacer(minLength: 0)
                if let n = entry.netPerQ, let m = entry.market {
                    Text(Bhav.rupees(n))
                        .font(.system(size: 30, weight: .heavy, design: .rounded).monospacedDigit())
                        .minimumScaleFactor(0.6)
                        .contentTransition(.numericText(value: n))
                    Text("हाथ में / क्विंटल").font(.caption2).opacity(0.85)
                    Text(m).font(.footnote.weight(.semibold)).lineLimit(1)
                    if family == .systemMedium, let g = entry.gain, g > 0 {
                        Text("घर की मंडी से \(Bhav.rupees(g)) ज़्यादा").font(.caption.weight(.semibold))
                    }
                } else {
                    Text("ताज़ा भाव नहीं").font(.footnote)
                }
            }
            .foregroundStyle(entry.crop.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct BhavDealWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "BhavDeal", provider: DealProvider()) { entry in
            DealWidgetView(entry: entry)
                .containerBackground(for: .widget) {
                    MeshGradient(width: 3, height: 3,
                                 points: [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.6, 0.4], [1, 0.5], [0, 1], [0.5, 1], [1, 1]],
                                 colors: entry.crop.mesh)
                }
        }
        .configurationDisplayName("Today's deal")
        .description("Best mandi and money in hand for your crop.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

// MARK: - Mandi-day Live Activity (Lock Screen + Dynamic Island)

struct TripLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TripAttributes.self) { context in
            let crop = Crop(rawValue: context.attributes.crop) ?? .Potato
            HStack(spacing: 14) {
                Image(systemName: "truck.box.fill")
                    .font(.title2)
                    .foregroundStyle(crop.ink)
                    .frame(width: 48, height: 48)
                    .background(crop.gradient, in: .rect(cornerRadius: 14, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(context.attributes.cropHi) → \(context.attributes.market)").font(.headline).lineLimit(1)
                    Text("आज \(Bhav.rupees(context.state.price))/क्विं. · \(crowdText(context.state.crowd))")
                        .font(.caption).foregroundStyle(.secondary)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 0) {
                    Text(Bhav.rupees(context.state.net))
                        .font(.system(.title3, design: .rounded).weight(.heavy).monospacedDigit())
                        .contentTransition(.numericText(value: context.state.net))
                    Text("हाथ में").font(.caption2).foregroundStyle(.secondary)
                }
            }
            .padding(16)
            .activityBackgroundTint(nil)
        } dynamicIsland: { context in
            let crop = Crop(rawValue: context.attributes.crop) ?? .Potato
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.attributes.cropHi, systemImage: "truck.box.fill").font(.caption.bold()).foregroundStyle(crop.light)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(Bhav.rupees(context.state.netPerQ) + "/q").font(.caption.bold().monospacedDigit())
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(context.attributes.market).font(.headline).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text("हाथ में \(Bhav.rupees(context.state.net))").font(.title3.bold().monospacedDigit())
                        Spacer()
                        Text(crowdText(context.state.crowd)).font(.caption).foregroundStyle(.secondary)
                    }
                }
            } compactLeading: {
                Image(systemName: "truck.box.fill").foregroundStyle(crop.light)
            } compactTrailing: {
                Text(Bhav.rupees(context.state.netPerQ)).font(.caption2.bold().monospacedDigit())
            } minimal: {
                Image(systemName: "indianrupeesign").foregroundStyle(crop.light)
            }
        }
    }

    private func crowdText(_ x: Double?) -> String {
        guard let x else { return "आवक सामान्य" }
        if x >= 2 { return "भीड़ \(String(format: "%.1f", x))× ज़्यादा" }
        if x <= 0.5 { return "कम आवक" }
        return "आवक सामान्य"
    }
}

@main
struct BhavWidgets: WidgetBundle {
    var body: some Widget {
        BhavDealWidget()
        TripLiveActivity()
    }
}
