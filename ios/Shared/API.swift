import Foundation

/// Values shared between the app, the widget, Siri and the Live Activity (App Group).
enum Shared {
    static let group = "group.in.bhav.app"
    static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    static var server: String {
        // Default comes from the BhavServer Info.plist key (set it to the deployed URL in project.yml).
        get { defaults.string(forKey: "server") ?? (Bundle.main.object(forInfoDictionaryKey: "BhavServer") as? String) ?? "http://localhost:8000" }
        set { defaults.set(newValue, forKey: "server") }
    }
    static var district: String {
        get { defaults.string(forKey: "district") ?? "Kannuj" }
        set { defaults.set(newValue, forKey: "district") }
    }
    static var crop: String {
        get { defaults.string(forKey: "crop") ?? "Potato" }
        set { defaults.set(newValue, forKey: "crop") }
    }
    static var qty: Double {
        get { let v = defaults.double(forKey: "qty"); return v > 0 ? v : 50 }
        set { defaults.set(newValue, forKey: "qty") }
    }
    /// Demo mode reads real responses captured from the server (27 Nov 2026) instead of the network.
    static var demo: Bool {
        get { defaults.bool(forKey: "demo") || UserDefaults.standard.bool(forKey: "demo") }
        set { defaults.set(newValue, forKey: "demo") }
    }

    /// Last good comparison, so the widget can draw instantly and offline.
    static func cache(_ c: Compare) {
        if let d = try? JSONEncoder().encode(c) { defaults.set(d, forKey: "compare.\(c.commodity)") }
    }
    static func cached(_ crop: String) -> Compare? {
        defaults.data(forKey: "compare.\(crop)").flatMap { try? JSONDecoder().decode(Compare.self, from: $0) }
    }
}

struct APIError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

/// Thin async client for the Bhav backend. Every rupee is computed on the server.
struct API {
    var base: String = Shared.server
    var demo: Bool = Shared.demo

    private func url(_ path: String, _ query: [String: String] = [:]) throws -> URL {
        let trimmed = base.trimmingCharacters(in: CharacterSet(charactersIn: "/ "))
        guard var c = URLComponents(string: trimmed + path) else { throw APIError(message: "Bad server address") }
        if !query.isEmpty { c.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) } }
        guard let u = c.url else { throw APIError(message: "Bad server address") }
        return u
    }

    private func send<T: Decodable>(_ req: URLRequest) async throws -> T {
        var r = req
        r.timeoutInterval = 40
        let (data, resp) = try await URLSession.shared.data(for: r)
        if let h = resp as? HTTPURLResponse, !(200..<300).contains(h.statusCode) {
            let detail = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["detail"] as? String
            throw APIError(message: detail ?? "Server error \(h.statusCode)")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }

    private func fixture<T: Decodable>(_ name: String) async throws -> T {
        guard let u = Bundle.main.url(forResource: name, withExtension: "json") else {
            throw APIError(message: "No demo data for this crop")
        }
        try? await Task.sleep(for: .milliseconds(250))
        return try JSONDecoder().decode(T.self, from: Data(contentsOf: u))
    }

    func get<T: Decodable>(_ path: String, _ query: [String: String] = [:]) async throws -> T {
        try await send(URLRequest(url: url(path, query)))
    }

    func post<T: Decodable, B: Encodable>(_ path: String, _ body: B) async throws -> T {
        var r = URLRequest(url: try url(path))
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.httpBody = try JSONEncoder().encode(body)
        return try await send(r)
    }

    // MARK: endpoints

    func meta() async throws -> Meta {
        if demo { return try await fixture("meta") }
        return try await get("/api/meta")
    }

    func compare(crop: String, qty: Double, home: String, costs: Costs = Costs()) async throws -> Compare {
        if demo {
            let c: Compare = try await fixture("compare_\(crop)")
            Shared.cache(c)
            return c
        }
        struct Body: Encodable { let commodity: String; let qty: Double; let home: String; let costs: Costs }
        let c: Compare = try await post("/api/compare", Body(commodity: crop, qty: qty, home: home, costs: costs))
        Shared.cache(c)
        return c
    }

    func hold(crop: String, market: String, qty: Double) async throws -> Hold {
        if demo { return try await fixture("hold_\(crop)") }
        return try await get("/api/hold", ["commodity": crop, "market": market, "qty": String(Int(qty))])
    }

    func pulse(crop: String, district: String) async throws -> Pulse {
        if demo { return try await fixture("pulse_\(crop)") }
        return try await get("/api/pulse", ["commodity": crop, "district": district])
    }

    func ask(_ text: String, home: String, lang: String, costs: Costs = Costs()) async throws -> AskReply {
        if demo { return try await fixture("ask") }
        struct Body: Encodable { let text: String; let home: String; let lang: String; let costs: Costs }
        return try await post("/api/ask", Body(text: text, home: home, lang: lang, costs: costs))
    }

    func slip(jpeg: Data) async throws -> SlipAudit {
        if demo { return try await fixture("slip") }
        struct Body: Encodable { let image_b64: String; let media_type: String }
        return try await post("/api/parchi", Body(image_b64: jpeg.base64EncodedString(), media_type: "image/jpeg"))
    }

    func sampleSlip() async throws -> SlipAudit {
        if demo { return try await fixture("slip") }
        return try await get("/api/parchi/sample")
    }

    func saath(crop: String, marketDistrict: String, home: String, mine: Double, neighbours: [Double]) async throws -> Saath {
        struct Body: Encodable { let commodity: String; let market_district: String; let home: String; let my_qty: Double; let neighbours: [Double] }
        if demo { return Saath.estimate(km: 56.1, district: marketDistrict, mine: mine, neighbours: neighbours) }
        return try await post("/api/saath", Body(commodity: crop, market_district: marketDistrict, home: home, my_qty: mine, neighbours: neighbours))
    }

    func lead(kind: String, phone: String, district: String, crop: String, qty: Double, note: String) async throws {
        struct Body: Encodable {
            let kind, phone, district, commodity, note: String
            let qty: Double
            let consent: Bool
        }
        struct OK: Decodable { let ok: Bool }
        if demo { try? await Task.sleep(for: .milliseconds(400)); return }
        let _: OK = try await post("/api/leads", Body(kind: kind, phone: phone, district: district, commodity: crop,
                                                       note: note, qty: qty, consent: true))
    }

    func atlas() async throws -> Atlas {
        if demo { return try await fixture("atlas") }
        return try await get("/api/atlas")
    }
}

extension Saath {
    /// Same vehicle maths as app/engine.py (best_transport), used only in demo mode.
    static func estimate(km: Double, district: String, mine: Double, neighbours: [Double]) -> Saath {
        let vehicles: [(String, String, Double, Double, Double)] = [
            ("Pickup", "पिकअप", 15, 18, 450), ("Tractor-trolley", "ट्रैक्टर-ट्रॉली", 40, 26, 700), ("Truck (10 t)", "ट्रक", 100, 48, 1600)]
        func best(_ q: Double) -> Ride {
            vehicles.map { v -> Ride in
                let trips = Int((q / v.2).rounded(.up))
                return Ride(label: v.0, hi: v.1, trips: trips, cost: (Double(trips) * max(v.4, v.3 * km)).rounded())
            }.min { $0.cost < $1.cost }!
        }
        let total = mine + neighbours.reduce(0, +)
        let alone = best(mine), pooled = best(total)
        let mineShare = (pooled.cost * mine / max(total, 1)).rounded()
        let everyoneAlone = ([mine] + neighbours).map { best($0).cost }.reduce(0, +)
        return Saath(market_district: district, km: km, farmers: 1 + neighbours.count, total_qty: total,
                     alone: alone, pooled: pooled, my_cost_alone: alone.cost, my_cost_pooled: mineShare,
                     my_saving: alone.cost - mineShare, my_saving_per_qtl: ((alone.cost - mineShare) / max(mine, 1) * 10).rounded() / 10,
                     village_saving: everyoneAlone - pooled.cost)
    }
}
