import SwiftUI
import SwiftData
import WidgetKit

@main
struct BhavApp: App {
    @State private var store = AppStore()
    @State private var trip = TripCenter()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .environment(trip)
                .preferredColorScheme(store.theme.scheme)
                .task { await store.boot() }
        }
        .modelContainer(for: Sale.self)
        .backgroundTask(.appRefresh(Alerts.taskID)) {
            await Alerts.check()
        }
        .onChange(of: phase) { _, p in if p == .background { Alerts.schedule() } }
    }
}

enum ThemeChoice: String, CaseIterable, Identifiable {
    case system, light, dark
    var id: String { rawValue }
    var scheme: ColorScheme? { self == .light ? .light : self == .dark ? .dark : nil }
}

/// App-wide state. The farmer profile lives in the App Group so the widget, Siri and alerts share it.
@Observable
@MainActor
final class AppStore {
    var server: String { didSet { Shared.server = server } }
    var district: String { didSet { Shared.district = district; WidgetCenter.shared.reloadAllTimelines() } }
    var crop: Crop { didSet { Shared.crop = crop.rawValue; WidgetCenter.shared.reloadAllTimelines() } }
    var qty: Double { didSet { Shared.qty = qty } }
    var demo: Bool { didSet { Shared.demo = demo } }
    var name: String { didSet { UserDefaults.standard.set(name, forKey: "name") } }
    var hindi: Bool { didSet { UserDefaults.standard.set(hindi, forKey: "hindi") } }
    var answerLang: String { didSet { UserDefaults.standard.set(answerLang, forKey: "answerLang") } }
    var theme: ThemeChoice { didSet { UserDefaults.standard.set(theme.rawValue, forKey: "theme") } }
    var readAloud: Bool { didSet { UserDefaults.standard.set(readAloud, forKey: "readAloud") } }
    var costs: Costs { didSet { saveCosts() } }

    var meta: Meta?
    var metaError: String?
    var compare: Compare?
    var hold: Hold?
    var pulse: Pulse?
    var loading = false
    var lastError: String?

    init() {
        let d = UserDefaults.standard
        server = Shared.server
        district = Shared.district
        crop = Crop(rawValue: Shared.crop) ?? .Potato
        qty = Shared.qty
        demo = Shared.demo
        name = d.string(forKey: "name") ?? ""
        hindi = d.object(forKey: "hindi") as? Bool ?? true
        answerLang = d.string(forKey: "answerLang") ?? "hi"
        theme = ThemeChoice(rawValue: d.string(forKey: "theme") ?? "") ?? .system
        readAloud = d.bool(forKey: "readAloud")
        costs = Costs(commission_pct: d.object(forKey: "commission") as? Double ?? 2,
                      mandi_fee_pct: d.object(forKey: "fee") as? Double ?? 1,
                      labour_per_qtl: d.object(forKey: "labour") as? Double ?? 8)
    }

    var api: API { API(base: server, demo: demo) }
    var districtInfo: District? { meta?.districts.first { $0.key == district } }
    var districtName: String { districtInfo.map { hindi ? $0.hi : $0.name } ?? district }
    var freshRows: [MandiRow] { compare?.rows.filter { !$0.stale } ?? [] }

    func t(_ hi: String, _ en: String) -> String { hindi ? hi : en }

    private func saveCosts() {
        let d = UserDefaults.standard
        d.set(costs.commission_pct, forKey: "commission")
        d.set(costs.mandi_fee_pct, forKey: "fee")
        d.set(costs.labour_per_qtl, forKey: "labour")
    }

    func boot() async {
        await loadMeta()
        await refresh()
    }

    func loadMeta() async {
        do { meta = try await api.meta(); metaError = nil }
        catch { metaError = error.localizedDescription }
    }

    /// Compare, Pulse and Hold for the current crop, in parallel where possible.
    func refresh() async {
        loading = true
        defer { loading = false }
        let api = self.api, c = crop.rawValue, q = qty, d = district, k = costs
        async let cmp = api.compare(crop: c, qty: q, home: d, costs: k)
        async let pls = try? api.pulse(crop: c, district: d)
        do {
            let r = try await cmp
            compare = r
            lastError = nil
            if let m = r.best?.market { hold = try? await api.hold(crop: c, market: m, qty: q) } else { hold = nil }
        } catch {
            lastError = error.localizedDescription
            compare = nil
            hold = nil
        }
        pulse = await pls
    }
}
