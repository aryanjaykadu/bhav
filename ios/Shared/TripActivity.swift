import ActivityKit
import Foundation

/// Mandi-day Live Activity: on the Lock Screen and in the Dynamic Island while the farmer travels to sell.
struct TripAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var price: Double          // ₹/q at the destination mandi (latest report)
        var netPerQ: Double        // money in hand per quintal after every cost
        var net: Double            // total money in hand
        var crowd: Double?         // arrivals vs this mandi's normal (2.0 = twice as crowded)
        var updated: Date
    }

    var crop: String
    var cropHi: String
    var market: String
    var qty: Double
    var startedAt: Date
}
