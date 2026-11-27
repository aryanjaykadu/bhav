import ActivityKit
import Foundation
import SwiftUI

/// Starts, refreshes and ends the mandi-day Live Activity.
@Observable
@MainActor
final class TripCenter {
    struct Current: Equatable { let market: String; let netPerQ: Double }
    var current: Current?
    private var activity: Activity<TripAttributes>?

    init() {
        if let a = Activity<TripAttributes>.activities.first {
            activity = a
            current = Current(market: a.attributes.market, netPerQ: a.content.state.netPerQ)
        }
    }

    func start(row: MandiRow, crop: Crop, qty: Double) async {
        await end()
        let attrs = TripAttributes(crop: crop.rawValue, cropHi: crop.hi, market: row.market, qty: qty, startedAt: .now)
        let state = TripAttributes.ContentState(price: row.price, netPerQ: row.net_per_qtl, net: row.net,
                                                crowd: row.arrival_x, updated: .now)
        withAnimation(.smooth) { current = Current(market: row.market, netPerQ: row.net_per_qtl) }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        do {
            activity = try Activity.request(attributes: attrs,
                                            content: ActivityContent(state: state, staleDate: .now.addingTimeInterval(6 * 3600)))
        } catch {
            activity = nil
        }
    }

    /// Re-read the mandi from the latest comparison and push it to the Lock Screen.
    func refresh(from compare: Compare?) async {
        guard let a = activity, let row = compare?.rows.first(where: { $0.market == a.attributes.market }) else { return }
        let state = TripAttributes.ContentState(price: row.price, netPerQ: row.net_per_qtl, net: row.net,
                                                crowd: row.arrival_x, updated: .now)
        await a.update(ActivityContent(state: state, staleDate: .now.addingTimeInterval(6 * 3600)))
        current = Current(market: row.market, netPerQ: row.net_per_qtl)
    }

    func end() async {
        if let a = activity { await a.end(nil, dismissalPolicy: .immediate) }
        activity = nil
        withAnimation(.smooth) { current = nil }
    }
}
