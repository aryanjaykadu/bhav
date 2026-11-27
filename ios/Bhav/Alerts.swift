import BackgroundTasks
import Foundation
import UserNotifications

/// Price alerts: the farmer drags a target onto the chart; a background refresh checks nearby mandis
/// and sends a local notification when one reaches it. Nothing leaves the phone except the price request.
enum Alerts {
    static let taskID = "in.bhav.app.price-check"

    static func target(for crop: String) -> Double? {
        let v = Shared.defaults.double(forKey: "alert.\(crop)")
        return v > 0 ? v : nil
    }

    static func setTarget(_ v: Double?, for crop: String) {
        if let v { Shared.defaults.set(v, forKey: "alert.\(crop)") } else { Shared.defaults.removeObject(forKey: "alert.\(crop)") }
        schedule()
    }

    static func requestPermission() async {
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
    }

    static func schedule() {
        let anyTarget = Crop.allCases.contains { target(for: $0.rawValue) != nil }
        guard anyTarget else { BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: taskID); return }
        let req = BGAppRefreshTaskRequest(identifier: taskID)
        req.earliestBeginDate = .now.addingTimeInterval(3 * 3600)
        try? BGTaskScheduler.shared.submit(req)
    }

    /// Runs in the background (and is safe to call any time).
    static func check() async {
        defer { schedule() }
        let api = API()
        for crop in Crop.allCases {
            guard let t = target(for: crop.rawValue),
                  let c = try? await api.compare(crop: crop.rawValue, qty: Shared.qty, home: Shared.district),
                  let hit = c.rows.filter({ !$0.stale && $0.price >= t }).max(by: { $0.net_per_qtl < $1.net_per_qtl })
            else { continue }
            let content = UNMutableNotificationContent()
            content.title = "\(crop.hi) \(Bhav.rupees(hit.price))/क्विंटल पहुंचा"
            content.body = "\(hit.market) में आपका भाव आ गया — भाड़ा काटकर \(Bhav.rupees(hit.net)) हाथ में।"
            content.sound = .default
            let req = UNNotificationRequest(identifier: "alert.\(crop.rawValue).\(hit.price_date)", content: content, trigger: nil)
            try? await UNUserNotificationCenter.current().add(req)
            setTarget(nil, for: crop.rawValue)        // one alert per target
        }
    }
}
