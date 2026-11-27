import AppIntents

extension Crop: AppEnum {
    static var typeDisplayRepresentation: TypeDisplayRepresentation { "Crop" }
    static var caseDisplayRepresentations: [Crop: DisplayRepresentation] {
        [.Potato: "Potato (आलू)", .Wheat: "Wheat (गेहूं)", .Paddy: "Paddy (धान)",
         .Mustard: "Mustard (सरसों)", .Onion: "Onion (प्याज़)", .Tomato: "Tomato (टमाटर)"]
    }
}

/// "Hey Siri, Bhav aaj ka bhav" — works from Siri, Spotlight, the Action button and Shortcuts
/// without opening the app. Uses the farmer's saved district and quantity.
struct BestMandiIntent: AppIntent {
    static var title: LocalizedStringResource = "Best mandi today"
    static var description = IntentDescription("Which mandi puts the most money in hand today, after freight and fees.")

    @Parameter(title: "Crop")
    var crop: Crop?

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let c = crop?.rawValue ?? Shared.crop
        let r = try await API().compare(crop: c, qty: Shared.qty, home: Shared.district)
        guard let best = r.best else {
            return .result(dialog: "आसपास \(r.commodity_hi) का कोई ताज़ा भाव नहीं मिला।")
        }
        let gain = (r.gain_vs_home ?? 0) > 0 ? " घर की मंडी से \(Bhav.rupees(r.gain_vs_home ?? 0)) ज़्यादा।" : ""
        return .result(dialog: "\(Int(r.qty)) क्विंटल \(r.commodity_hi) के लिए \(best.market) सबसे अच्छी है — भाड़ा काटकर \(Bhav.rupees(best.net)) हाथ में।\(gain)")
    }
}

struct BhavShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: BestMandiIntent(),
                    phrases: ["\(.applicationName) aaj ka bhav",
                              "Best mandi on \(.applicationName)",
                              "\(.applicationName) में आज का भाव"],
                    shortTitle: "Best mandi",
                    systemImageName: "indianrupeesign.circle.fill")
    }
}
