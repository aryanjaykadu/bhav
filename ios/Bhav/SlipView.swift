import SwiftUI
import PhotosUI
import VisionKit
import UIKit

/// Parchi: check the commission agent's slip. Live mode reads the numbers through the camera and checks
/// the arithmetic on the phone; the full audit (cuts, rate vs official price) runs on the server.
struct SlipView: View {
    @Environment(AppStore.self) private var store
    @State private var item: PhotosPickerItem?
    @State private var scanning = false
    @State private var audit: SlipAudit?
    @State private var busy = false
    @State private var error: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    intro
                    GlassEffectContainer(spacing: 12) {
                        VStack(spacing: 12) {
                            Button { scanning = true } label: {
                                Label(store.t("लाइव स्कैन", "Scan live"), systemImage: "camera.viewfinder")
                                    .font(.headline)
                                    .frame(maxWidth: .infinity, minHeight: 54)
                            }
                            .buttonStyle(.glassProminent)
                            .tint(store.crop.deep)
                            .disabled(!LiveScanner.available)
                            HStack(spacing: 12) {
                                PhotosPicker(selection: $item, matching: .images) {
                                    Label(store.t("गैलरी से", "From photos"), systemImage: "photo.on.rectangle")
                                        .frame(maxWidth: .infinity, minHeight: 46)
                                }
                                .buttonStyle(.glass)
                                Button { Task { await run { try await store.api.sampleSlip() } } } label: {
                                    Label(store.t("नमूना पर्ची", "Sample slip"), systemImage: "doc.text")
                                        .frame(maxWidth: .infinity, minHeight: 46)
                                }
                                .buttonStyle(.glass)
                            }
                        }
                    }
                    if busy {
                        HStack(spacing: 10) {
                            ProgressView()
                            Text(store.t("पर्ची जांच रहे हैं…", "Checking the slip…")).foregroundStyle(.secondary)
                        }
                    }
                    if let error {
                        Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(Color.bhavWarning).font(.subheadline)
                    }
                    if let audit { AuditCard(audit: audit).transition(.move(edge: .bottom).combined(with: .opacity)) }
                }
                .padding(20)
                .animation(.smooth, value: audit?.verdict)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle(store.t("पर्ची जांच", "Slip check"))
            .onChange(of: item) { _, new in
                guard let new else { return }
                Task {
                    if let data = try? await new.loadTransferable(type: Data.self), let img = UIImage(data: data) { await send(img) }
                }
            }
            .fullScreenCover(isPresented: $scanning) {
                LiveScanSheet { img in
                    scanning = false
                    if let img { Task { await send(img) } }
                }
            }
        }
    }

    private var intro: some View {
        VStack(alignment: .leading, spacing: 8) {
            Image(systemName: "doc.text.viewfinder")
                .font(.system(size: 44))
                .foregroundStyle(store.crop.gradient)
                .symbolEffect(.breathe, options: .repeating)
            Text(store.t("आढ़ती की पर्ची पर कैमरा रखें", "Point the camera at the agent's slip"))
                .font(.title2.bold())
            Text(store.t("फ़ोन वहीं जोड़-घटाव और बोरी बनाम वज़न जांचता है। पूरी जांच हर कटौती और सरकारी भाव से तुलना करती है, और बताती है कितने रुपये कम मिले।",
                         "The phone checks the arithmetic and bags against weight on the spot. The full audit checks every cut against the limits and the rate against the official price, and shows any shortfall in rupees."))
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
    }

    private func send(_ img: UIImage) async {
        let side = max(img.size.width, img.size.height)
        let k = min(1, 1600 / max(side, 1))
        let scaled = img.preparingThumbnail(of: CGSize(width: img.size.width * k, height: img.size.height * k)) ?? img
        guard let jpeg = scaled.jpegData(compressionQuality: 0.8) else { return }
        await run { try await store.api.slip(jpeg: jpeg) }
    }

    private func run(_ f: () async throws -> SlipAudit) async {
        busy = true; error = nil
        defer { busy = false }
        do {
            let a = try await f()
            withAnimation(.smooth) { audit = a }
        } catch { self.error = error.localizedDescription }
    }
}

struct AuditCard: View {
    @Environment(AppStore.self) private var store
    let audit: SlipAudit

    private var style: (String, Color, String) {
        switch audit.verdict {
        case "fair": (store.t("पर्ची ठीक है", "The slip looks fair"), .bhavGreen, "checkmark.seal.fill")
        case "unfair": (store.t("पर्ची में गड़बड़", "The slip looks unfair"), .bhavRed, "exclamationmark.octagon.fill")
        case "illegible": (store.t("पर्ची पढ़ी नहीं गई", "Couldn't read the slip"), .gray, "eye.slash")
        default: (store.t("जांच लें", "Worth a second look"), .bhavWarning, "exclamationmark.triangle.fill")
        }
    }

    var body: some View {
        Surface {
            VStack(alignment: .leading, spacing: 14) {
                Label(style.0, systemImage: style.2)
                    .font(.title3.bold())
                    .foregroundStyle(style.1)
                    .symbolEffect(.bounce, value: audit.verdict)
                if let s = audit.estimated_shortfall_rs, s > 0 {
                    VStack(alignment: .leading, spacing: 0) {
                        Money(value: s, size: 44, weight: .heavy).foregroundStyle(style.1)
                        Text(store.t("कम मिले (अनुमान)", "short-paid (estimate)")).foregroundStyle(.secondary)
                    }
                }
                ForEach(audit.flags) { f in
                    HStack(alignment: .top, spacing: 10) {
                        Image(systemName: f.level == "high" ? "exclamationmark.circle.fill" : "info.circle.fill")
                            .foregroundStyle(f.level == "high" ? Color.bhavRed : Color.bhavWarning)
                        Text(store.hindi ? f.hi : f.en).font(.subheadline)
                    }
                }
                Divider()
                Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 8) {
                    row(store.t("मंडी", "Mandi"), audit.slip.mandi_name)
                    row(store.t("वज़न", "Weight"), audit.slip.weight_quintal.map { "\($0.formatted()) q" })
                    row(store.t("बोरी", "Bags"), audit.slip.bags.map { "\(Int($0))" })
                    row(store.t("पर्ची का भाव", "Slip rate"), audit.slip.rate_rs_per_quintal.map { Bhav.rupees($0) + "/q" })
                    row(store.t("सरकारी भाव", "Official price"), audit.official?.price.map { Bhav.rupees($0) + "/q" })
                    row(store.t("मिला", "Paid"), audit.slip.net_paid.map(Bhav.rupees))
                }
                .font(.subheadline)
                if audit.sample == true { Pill(text: store.t("नमूना पर्ची", "Sample slip"), icon: "doc.text") }
            }
        }
    }

    @ViewBuilder private func row(_ k: String, _ v: String?) -> some View {
        if let v {
            GridRow {
                Text(k).foregroundStyle(.secondary)
                Text(v).monospacedDigit()
            }
        }
    }
}

// MARK: - Live scanner

/// Numbers the camera sees, assigned to slip fields; arithmetic checked on the phone.
@Observable
@MainActor
final class SlipReading {
    enum Field: String, CaseIterable, Identifiable { case bags, weight, rate, paid; var id: String { rawValue } }
    var seen: [Double] = []
    var values: [Field: Double] = [:]
    var active: Field = .bags
    private static let number = try! Regex(#"[0-9]+(?:\.[0-9]+)?"#)

    func see(_ text: String) {
        let cleaned = text.replacingOccurrences(of: ",", with: "")
            .applyingTransform(.toLatin, reverse: false) ?? text   // Devanagari digits → Latin
        for m in cleaned.matches(of: Self.number) {
            guard let v = Double(cleaned[m.range]), v >= 1, !seen.contains(v) else { continue }
            seen.insert(v, at: 0)
        }
        seen = Array(seen.prefix(14))
    }

    func assign(_ v: Double) {
        values[active] = v
        if let next = Field.allCases.first(where: { values[$0] == nil }) { active = next }
    }

    /// (label hi, label en, ok?)
    var checks: [(String, String, Bool)] {
        var out: [(String, String, Bool)] = []
        if let b = values[.bags], let w = values[.weight] {
            let expected = b * 0.5            // one bori = 50 kg = 0.5 q
            let ok = abs(w - expected) / max(expected, 0.1) < 0.03
            out.append(("\(Int(b)) बोरी ≈ \(expected.formatted()) क्विंटल; पर्ची में \(w.formatted())",
                        "\(Int(b)) bags ≈ \(expected.formatted()) q; slip says \(w.formatted())", ok))
        }
        if let w = values[.weight], let r = values[.rate], let p = values[.paid] {
            let gross = w * r
            let cut = (gross - p) / max(gross, 1) * 100
            let ok = cut <= 6
            out.append(("भाव × वज़न = \(Bhav.rupees(gross)); कटौती \(Int(cut.rounded()))%",
                        "Rate × weight = \(Bhav.rupees(gross)); cuts \(Int(cut.rounded()))%", ok))
        }
        return out
    }
}

enum LiveScanner {
    @MainActor static var available: Bool { DataScannerViewController.isSupported && DataScannerViewController.isAvailable }
}

struct LiveScanSheet: View {
    @Environment(AppStore.self) private var store
    @State private var reading = SlipReading()
    @State private var scanner: DataScannerViewController?
    var done: (UIImage?) -> Void

    var body: some View {
        ZStack(alignment: .bottom) {
            ScannerView(reading: reading, scanner: $scanner).ignoresSafeArea()
            panel
        }
        .overlay(alignment: .topTrailing) {
            Button(role: .close) { done(nil) }
                .buttonStyle(.glass)
                .padding()
        }
    }

    private var panel: some View {
        GlassEffectContainer(spacing: 10) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 8) {
                    ForEach(SlipReading.Field.allCases) { f in
                        let on = reading.active == f
                        Button { reading.active = f } label: {
                            VStack(spacing: 2) {
                                Text(label(f)).font(.caption2.weight(.semibold))
                                Text(reading.values[f].map { $0.formatted() } ?? "—")
                                    .font(.system(.callout, design: .rounded).weight(.bold).monospacedDigit())
                                    .contentTransition(.numericText())
                            }
                            .frame(maxWidth: .infinity, minHeight: 48)
                        }
                        .buttonStyle(.plain)
                        .glassEffect(on ? .regular.tint(store.crop.color.opacity(0.6)).interactive() : .regular.interactive(),
                                     in: .rect(cornerRadius: 16))
                    }
                }
                Text(store.t("ऊपर खाना चुनें, फिर नीचे सही संख्या दबाएं", "Pick a field, then tap the matching number"))
                    .font(.caption).foregroundStyle(.secondary)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(reading.seen, id: \.self) { v in
                            Button(v.formatted()) {
                                withAnimation(.snappy) { reading.assign(v) }
                            }
                            .font(.system(.body, design: .rounded).weight(.semibold).monospacedDigit())
                            .buttonStyle(.glass)
                            .transition(.scale.combined(with: .opacity))
                        }
                    }
                    .animation(.snappy, value: reading.seen)
                }
                ForEach(Array(reading.checks.enumerated()), id: \.offset) { _, c in
                    Label(store.t(c.0, c.1), systemImage: c.2 ? "checkmark.circle.fill" : "exclamationmark.triangle.fill")
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(c.2 ? Color.bhavGreen : Color.bhavWarning)
                }
                Button {
                    Task {
                        let img = try? await scanner?.capturePhoto()
                        done(img)
                    }
                } label: {
                    Label(store.t("पूरी जांच", "Full audit"), systemImage: "checkmark.shield.fill")
                        .font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 50)
                }
                .buttonStyle(.glassProminent)
                .tint(store.crop.deep)
            }
            .padding(16)
        }
        .sensoryFeedback(.success, trigger: reading.checks.count)
        .padding(12)
    }

    private func label(_ f: SlipReading.Field) -> String {
        switch f {
        case .bags: store.t("बोरी", "Bags")
        case .weight: store.t("वज़न (q)", "Weight (q)")
        case .rate: store.t("भाव ₹/q", "Rate ₹/q")
        case .paid: store.t("मिला ₹", "Paid ₹")
        }
    }
}

struct ScannerView: UIViewControllerRepresentable {
    let reading: SlipReading
    @Binding var scanner: DataScannerViewController?

    func makeUIViewController(context: Context) -> DataScannerViewController {
        let vc = DataScannerViewController(recognizedDataTypes: [.text()], qualityLevel: .accurate,
                                           recognizesMultipleItems: true, isHighFrameRateTrackingEnabled: false,
                                           isHighlightingEnabled: true)
        vc.delegate = context.coordinator
        try? vc.startScanning()
        DispatchQueue.main.async { scanner = vc }
        return vc
    }

    func updateUIViewController(_ vc: DataScannerViewController, context: Context) {}

    static func dismantleUIViewController(_ vc: DataScannerViewController, coordinator: Coordinator) { vc.stopScanning() }

    func makeCoordinator() -> Coordinator { Coordinator(reading: reading) }

    final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        let reading: SlipReading
        init(reading: SlipReading) { self.reading = reading }

        func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
            feed(addedItems)
        }
        func dataScanner(_ dataScanner: DataScannerViewController, didUpdate updatedItems: [RecognizedItem], allItems: [RecognizedItem]) {
            feed(updatedItems)
        }
        private func feed(_ items: [RecognizedItem]) {
            for i in items {
                if case .text(let t) = i { MainActor.assumeIsolated { reading.see(t.transcript) } }
            }
        }
    }
}
