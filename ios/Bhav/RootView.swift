import SwiftUI

enum AppTab: String, Hashable { case today, markets, plan, slip, ask }

/// iOS 26 tab bar (Liquid Glass, shrinks on scroll). Ask is the search-role tab, set apart.
/// The glass accessory above the bar shows the live mandi trip, or today's best deal.
struct RootView: View {
    @Environment(AppStore.self) private var store
    @Environment(TripCenter.self) private var trip
    @State private var tab: AppTab = AppTab(rawValue: UserDefaults.standard.string(forKey: "startTab") ?? "") ?? .today
    @AppStorage("onboarded") private var onboarded = false

    var body: some View {
        TabView(selection: $tab) {
            Tab(store.t("आज", "Today"), systemImage: "sun.horizon.fill", value: .today) { TodayView(tab: $tab) }
            Tab(store.t("मंडियां", "Markets"), systemImage: "map.fill", value: .markets) { MarketsView() }
            Tab(store.t("योजना", "Plan"), systemImage: "slider.horizontal.3", value: .plan) { PlannerView() }
            Tab(store.t("पर्ची", "Slip"), systemImage: "doc.text.viewfinder", value: .slip) { SlipView() }
            Tab(store.t("पूछें", "Ask"), systemImage: "waveform", value: .ask, role: .search) { AskView() }
        }
        .tint(store.crop.deep)
        .tabBarMinimizeBehavior(.onScrollDown)
        .tabViewBottomAccessory { Accessory() }
        .sensoryFeedback(.selection, trigger: tab)
        .fullScreenCover(isPresented: Binding(get: { !onboarded }, set: { if !$0 { onboarded = true } })) {
            OnboardingView { onboarded = true }
        }
    }
}

/// The strip above the tab bar. It adapts to the bar's inline (minimised) placement.
struct Accessory: View {
    @Environment(AppStore.self) private var store
    @Environment(TripCenter.self) private var trip
    @Environment(\.tabViewBottomAccessoryPlacement) private var placement

    var body: some View {
        HStack(spacing: 10) {
            if let t = trip.current {
                Image(systemName: "truck.box.fill")
                    .symbolEffect(.pulse, options: .repeating)
                    .foregroundStyle(store.crop.deep)
                Text(t.market).lineLimit(1)
                Spacer(minLength: 4)
                Text(Bhav.rupees(t.netPerQ) + "/q").font(.subheadline.weight(.semibold).monospacedDigit())
            } else if let best = store.compare?.best {
                Image(systemName: store.crop.symbol).foregroundStyle(store.crop.deep)
                if placement != .inline { Text(best.market).lineLimit(1) }
                Spacer(minLength: 4)
                Text(Bhav.rupees(best.net_per_qtl) + "/q")
                    .font(.subheadline.weight(.semibold).monospacedDigit())
                    .contentTransition(.numericText(value: best.net_per_qtl))
            } else {
                ProgressView().controlSize(.small)
                Text(store.t("भाव ला रहे हैं", "Fetching prices")).foregroundStyle(.secondary)
                Spacer()
            }
        }
        .font(.subheadline)
        .padding(.horizontal, 16)
        .animation(.smooth, value: store.compare?.best?.id)
    }
}
