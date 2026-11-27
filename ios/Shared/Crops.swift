import SwiftUI

/// The six Bhav crops, each with its identity colour (design/tokens.json → crop).
enum Crop: String, CaseIterable, Identifiable, Codable {
    case Potato, Wheat, Paddy, Mustard, Onion, Tomato
    var id: String { rawValue }

    var hi: String {
        switch self {
        case .Potato: "आलू"
        case .Wheat: "गेहूं"
        case .Paddy: "धान"
        case .Mustard: "सरसों"
        case .Onion: "प्याज़"
        case .Tomato: "टमाटर"
        }
    }

    var symbol: String {
        switch self {
        case .Potato: "circle.hexagongrid.fill"
        case .Wheat: "laurel.leading"
        case .Paddy: "leaf.fill"
        case .Mustard: "camera.macro"
        case .Onion: "drop.fill"
        case .Tomato: "circle.circle.fill"
        }
    }

    var color: Color { Color(hex: hexes.0) }
    var gradient: LinearGradient {
        LinearGradient(colors: [Color(hex: hexes.1), Color(hex: hexes.2)], startPoint: .topLeading, endPoint: .bottomTrailing)
    }
    var ink: Color { self == .Mustard ? Color(hex: 0x2B2100) : .white }

    private var hexes: (UInt32, UInt32, UInt32) {
        switch self {
        case .Potato: (0xB66A2E, 0xE39A5B, 0x9A5320)
        case .Wheat: (0xC98A0B, 0xF4C24A, 0xB97A08)
        case .Paddy: (0x24934B, 0x4CC97A, 0x17703A)
        case .Mustard: (0xB88C00, 0xFFE15A, 0xE0A800)
        case .Onion: (0xB8325E, 0xEE7FA2, 0x9C2350)
        case .Tomato: (0xD13A26, 0xFF7B5C, 0xB42614)
        }
    }

    func name(_ hindi: Bool) -> String { hindi ? hi : rawValue }

    var light: Color { Color(hex: hexes.1) }
    var deep: Color { Color(hex: hexes.2) }

    /// 3×3 palette for the hero MeshGradient: the crop's light → deep tones, warmed by a sunrise corner.
    var mesh: [Color] {
        let sun = Color(hex: 0xFFD27A)
        return [light, light.mix(with: sun, by: 0.35), sun.mix(with: light, by: 0.4),
                color, light.mix(with: deep, by: 0.5), light,
                deep, deep.mix(with: color, by: 0.5), color]
    }
}

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB,
                  red: Double((hex >> 16) & 0xFF) / 255,
                  green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255,
                  opacity: opacity)
    }
    static let bhavGreen = Color(hex: 0x1E7F4B)
    static let bhavWarning = Color(hex: 0xB25E00)
}
