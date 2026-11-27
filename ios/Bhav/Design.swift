import SwiftUI
import UIKit

// Bhav's visual language on iOS 26:
//  • Liquid Glass only on the navigation layer (tab bar, toolbars, floating controls).
//  • Content sits on plain grouped surfaces, like Apple's own apps.
//  • Each crop owns a colour; the hero is a slowly breathing MeshGradient in that colour.
//  • Numbers are SF Pro Rounded and roll when they change.

/// The hero field behind the Today screen: a 3×3 mesh whose inner points drift slowly.
struct CropMesh: View {
    let crop: Crop
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: reduceMotion)) { ctx in
            let t = reduceMotion ? 0 : ctx.date.timeIntervalSinceReferenceDate
            MeshGradient(
                width: 3, height: 3,
                points: [
                    [0, 0], [0.5, 0], [1, 0],
                    [0, 0.5], [Float(0.5 + 0.12 * sin(t * 0.35)), Float(0.5 + 0.10 * cos(t * 0.27))], [1, 0.5],
                    [0, 1], [Float(0.5 + 0.08 * cos(t * 0.31)), 1], [1, 1],
                ],
                colors: crop.mesh,
                smoothsColors: true
            )
        }
        .animation(.smooth(duration: 0.8), value: crop)
    }
}

/// Big rupee figure in SF Pro Rounded that rolls digit by digit.
struct Money: View {
    let value: Double
    var suffix: String = ""
    var size: CGFloat = 44
    var weight: Font.Weight = .bold

    var body: some View {
        Text(Bhav.rupees(value) + suffix)
            .font(.system(size: size, weight: weight, design: .rounded).monospacedDigit())
            .contentTransition(.numericText(value: value))
            .animation(.snappy(duration: 0.45), value: value)
    }
}

/// Plain grouped surface for content (no glass on content).
struct Surface<Content: View>: View {
    var padding: CGFloat = 18
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 24, style: .continuous))
    }
}

struct SectionTitle: View {
    let title: String
    var detail: String? = nil

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title).font(.title3.weight(.bold))
            Spacer()
            if let detail { Text(detail).font(.subheadline).foregroundStyle(.secondary) }
        }
        .padding(.horizontal, 4)
    }
}

struct Pill: View {
    let text: String
    var color: Color = .secondary
    var icon: String? = nil

    var body: some View {
        HStack(spacing: 4) {
            if let icon { Image(systemName: icon) }
            Text(text)
        }
        .font(.caption.weight(.semibold))
        .padding(.horizontal, 9)
        .padding(.vertical, 4)
        .foregroundStyle(color)
        .background(color.opacity(0.14), in: .capsule)
    }
}

/// Cards rise and fade gently as they scroll in.
struct RiseIn: ViewModifier {
    func body(content: Content) -> some View {
        content.scrollTransition(.interactive, axis: .vertical) { view, phase in
            view
                .opacity(phase.isIdentity ? 1 : 0.4)
                .scaleEffect(phase.isIdentity ? 1 : 0.96)
                .offset(y: phase.value > 0 ? 12 * phase.value : 0)
        }
    }
}

extension View {
    func riseIn() -> some View { modifier(RiseIn()) }
}

struct ServerProblem: View {
    @Environment(AppStore.self) private var store
    let message: String

    var body: some View {
        ContentUnavailableView {
            Label(store.t("सर्वर से जुड़ नहीं पाए", "Can't reach the Bhav server"), systemImage: "wifi.exclamationmark")
        } description: {
            Text(message)
        } actions: {
            Button(store.t("फिर कोशिश करें", "Try again")) { Task { await store.boot() } }
                .buttonStyle(.glassProminent)
            Button(store.t("नमूना डेटा से देखें", "Use sample data")) {
                store.demo = true
                Task { await store.boot() }
            }
            .buttonStyle(.glass)
        }
    }
}

extension MandiRow {
    var crowdLabel: (String, String, Color)? {
        guard let x = arrival_x else { return nil }
        if x >= 2 { return ("भीड़ \(String(format: "%.1f", x))×", "Crowded \(String(format: "%.1f", x))×", .bhavWarning) }
        if x <= 0.5 { return ("कम आवक", "Light arrivals", .bhavGreen) }
        return nil
    }
}

extension Color {
    static let bhavRed = Color(hex: 0xD70015)
}

enum Haptic {
    static func tap() { UIImpactFeedbackGenerator(style: .soft).impactOccurred() }
}
