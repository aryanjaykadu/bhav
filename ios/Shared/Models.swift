import Foundation

// Codable mirrors of the Bhav FastAPI responses (app/main.py). Every field the server
// may send as null is optional, and every number is decoded as Double.

struct District: Codable, Hashable, Identifiable {
    let key: String
    let name: String
    let hi: String
    let lat: Double
    let lon: Double
    var id: String { key }
}

struct CropInfo: Codable, Hashable {
    let name: String
    let hi: String
    let has_msp: Bool
}

struct HorizonMetric: Codable, Hashable {
    let skill_vs_naive_pct: Double?
    let p10_p90_coverage: Double?
    let mae_naive_rs: Double?
    let mae_model_rs: Double?
    let direction_accuracy_big_moves: Double?
}

struct Opportunity: Codable, Hashable {
    let median_gain_rs_q: Double?
    let median_gain_pct: Double?
    let share_home_is_best: Double?
}

struct Meta: Codable {
    let data_end: String
    let llm: Bool
    let pulse: Bool
    let rows: Int
    let markets: Int
    let districts: [District]
    let crops: [CropInfo]
    let stale_days: Int
    let model: [String: HorizonMetric]?
    let opportunity: [String: Opportunity]?
}

struct Vehicle: Codable, Hashable {
    let vehicle: String
    let label: String
    let hi: String
    let trips: Int
    let cost: Double
}

struct MandiRow: Codable, Hashable, Identifiable {
    let market: String
    let district: String
    let district_name: String
    let district_hi: String
    let lat: Double
    let lon: Double
    let km: Double
    let price: Double
    let level: Double?
    let price_date: String
    let age_days: Int
    let stale: Bool
    let arrival_x: Double?
    let surge: Bool
    let gross: Double
    let transport: Double
    let vehicle: Vehicle?
    let commission: Double
    let mandi_fee: Double
    let labour: Double
    let net: Double
    let net_per_qtl: Double
    let pulse_7: [Double]?
    let pulse_14: [Double]?
    let pulse_28: [Double]?
    var id: String { market + district }
}

struct Costs: Codable, Hashable {
    var commission_pct: Double = 2
    var mandi_fee_pct: Double = 1
    var labour_per_qtl: Double = 8
}

struct Compare: Codable {
    let commodity: String
    let commodity_hi: String
    let qty: Double
    let home: String
    let home_name: String
    let home_hi: String
    let rows: [MandiRow]
    let count_fresh: Int
    let count_stale: Int
    let best: MandiRow?
    let baseline: MandiRow?
    let highest_quote: MandiRow?
    let gain_vs_home: Double?
    let quote_trap: Bool
    let data_end: String
    let variety_outliers_excluded: Int?
}

struct HoldOption: Codable, Hashable, Identifiable {
    let days: Int
    let expected_price: Double
    let low: Double
    let high: Double
    let gain_per_qtl: Double
    let gain_low: Double
    let gain_high: Double
    let storage_cost_per_qtl: Double
    let shrink_pct: Double
    let total_gain: Double
    var id: Int { days }
}

struct PricePoint: Codable, Hashable, Identifiable {
    let date: String
    let price: Double
    let arrival_t: Double?
    var id: String { date }
    var day: Date { Bhav.day(date) }
}

struct Hold: Codable {
    let verdict: String          // hold | sell | split | abstain
    let reason: String?
    let market: String?
    let now_price: Double?
    let best: HoldOption?
    let options: [HoldOption]
    let storage: String?
    let storage_hi: String?
    let now_date: String?
    let history: [PricePoint]?
}

struct Saath: Codable {
    struct Ride: Codable { let label: String; let hi: String; let trips: Int; let cost: Double }
    let market_district: String
    let km: Double
    let farmers: Int
    let total_qty: Double
    let alone: Ride
    let pooled: Ride
    let my_cost_alone: Double
    let my_cost_pooled: Double
    let my_saving: Double
    let my_saving_per_qtl: Double
    let village_saving: Double
}

struct MSP: Codable, Hashable {
    let has_msp: Bool
    let price: Double?
    let season: String?
    let note: String?
    let note_hi: String?
}

struct Season: Codable, Hashable {
    let index: [String: Double]
    let best: String
    let worst: String
    let swing_pct: Double?
}

struct PulseMarket: Codable, Hashable, Identifiable {
    let market: String
    let price: Double
    let level: Double
    let date: String
    let arrival_x: Double?
    let p7: [Double]?
    let p14: [Double]?
    let p28: [Double]?
    var id: String { market }
}

struct Pulse: Codable {
    let commodity: String
    let district: District
    let history: [PricePoint]
    let markets: [PulseMarket]
    let season: Season?
    let msp: MSP
}

struct AskReply: Codable {
    struct Parsed: Codable { let commodity: String?; let qty: Double?; let home: String?; let parser: String? }
    let parsed: Parsed
    let reply: String
    let need: String?
    let explainer: String?
    let compare: Compare?
    let hold: Hold?
}

struct SlipFlag: Codable, Hashable, Identifiable {
    let level: String
    let en: String
    let hi: String
    var id: String { en }
}

struct SlipAudit: Codable {
    struct Slip: Codable {
        let legible: Bool
        let mandi_name: String?
        let commodity: String?
        let weight_quintal: Double?
        let bags: Double?
        let rate_rs_per_quintal: Double?
        let gross_amount: Double?
        let net_paid: Double?
        let buyer: String?
    }
    struct Official: Codable { let market: String?; let price: Double?; let gap_pct: Double? }
    let slip: Slip
    let flags: [SlipFlag]
    let official: Official?
    let estimated_shortfall_rs: Double?
    let verdict: String          // fair | check | unfair | illegible
    let sample: Bool?
}

struct AtlasDistrict: Codable, Hashable, Identifiable {
    let district: String
    let name: String
    let hi: String
    let lat: Double
    let lon: Double
    let score: Double
    let fresh_reports: Int?
    var id: String { district }
}

struct Atlas: Codable {
    struct Summary: Codable { let districts: Int; let below_msp_signals: Int; let surges: Int }
    struct Action: Codable, Hashable { let en: String?; let hi: String? }
    let data_end: String
    let districts: [AtlasDistrict]
    let summary: Summary
}

enum Bhav {
    static let isoDay: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()
    static func day(_ s: String) -> Date { isoDay.date(from: String(s.prefix(10))) ?? .distantPast }

    /// ₹1,23,456 — Indian digit grouping.
    static func rupees(_ v: Double) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.locale = Locale(identifier: "en_IN")
        f.maximumFractionDigits = 0
        return "₹" + (f.string(from: NSNumber(value: v.rounded())) ?? "\(Int(v))")
    }
}
