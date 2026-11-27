import SwiftUI
import Speech
import AVFoundation

struct ChatLine: Identifiable, Equatable {
    let id = UUID()
    let mine: Bool
    let text: String
}

/// Voice-first: hold the mic, speak Hindi; recognition runs on the phone. The server parses and computes.
struct AskView: View {
    @Environment(AppStore.self) private var store
    @State private var lines: [ChatLine] = []
    @State private var draft = ""
    @State private var busy = false
    @State private var listener = Listener()
    @State private var voice = Voice()

    private var suggestions: [String] {
        store.hindi
            ? ["50 क्विंटल आलू कहां बेचूं?", "धान अभी बेचूं या रुकूं?", "सरसों का MSP कितना है?"]
            : ["Where should I sell 50 quintal potato?", "Should I hold my paddy?", "What's the MSP for mustard?"]
    }

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 12) {
                        if lines.isEmpty { welcome }
                        ForEach(lines) { l in
                            bubble(l).id(l.id)
                                .transition(.asymmetric(insertion: .move(edge: .bottom).combined(with: .opacity), removal: .opacity))
                        }
                        if busy { TypingDots().padding(.leading, 6) }
                    }
                    .padding(20)
                    .animation(.smooth, value: lines)
                }
                .onChange(of: lines) { _, l in withAnimation { proxy.scrollTo(l.last?.id, anchor: .bottom) } }
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle(store.t("Bhav से पूछें", "Ask Bhav"))
            .safeAreaInset(edge: .bottom) { composer }
        }
    }

    private var welcome: some View {
        VStack(alignment: .leading, spacing: 16) {
            Image(systemName: "waveform.circle.fill")
                .font(.system(size: 56))
                .foregroundStyle(store.crop.gradient)
                .symbolEffect(.variableColor.iterative, options: .repeating)
            Text(store.t("अपनी बोली में पूछिए", "Ask the way you talk"))
                .font(.largeTitle.bold())
            Text(store.t("माइक दबाकर बोलिए। आवाज़ फ़ोन पर ही पहचानी जाती है।", "Tap the mic and speak. Speech is recognised on your phone."))
                .foregroundStyle(.secondary)
            VStack(alignment: .leading, spacing: 10) {
                ForEach(suggestions, id: \.self) { s in
                    Button { Task { await ask(s) } } label: {
                        Text(s).padding(.horizontal, 4)
                    }
                    .buttonStyle(.glass)
                }
            }
            .padding(.top, 6)
        }
        .padding(.top, 20)
    }

    private func bubble(_ l: ChatLine) -> some View {
        HStack {
            if l.mine { Spacer(minLength: 48) }
            Text(l.text.replacingOccurrences(of: "*", with: ""))
                .padding(.horizontal, 15).padding(.vertical, 11)
                .foregroundStyle(l.mine ? store.crop.ink : .primary)
                .background(l.mine ? AnyShapeStyle(store.crop.gradient) : AnyShapeStyle(Color(.secondarySystemGroupedBackground)),
                            in: .rect(cornerRadius: 22, style: .continuous))
                .textSelection(.enabled)
            if !l.mine { Spacer(minLength: 48) }
        }
    }

    private var composer: some View {
        GlassEffectContainer(spacing: 10) {
            HStack(alignment: .bottom, spacing: 10) {
                TextField(listener.isRecording ? store.t("सुन रहे हैं…", "Listening…") : store.t("पूछिए…", "Ask…"),
                          text: $draft, axis: .vertical)
                    .lineLimit(1...4)
                    .padding(.horizontal, 18).padding(.vertical, 14)
                    .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 26))
                    .onSubmit { Task { await ask(draft) } }
                if draft.trimmingCharacters(in: .whitespaces).isEmpty || listener.isRecording {
                    Button {
                        if listener.isRecording { listener.stop() } else { listener.start(hindi: store.hindi) { draft = $0 } }
                    } label: {
                        Image(systemName: listener.isRecording ? "stop.fill" : "mic.fill")
                            .font(.title3.weight(.semibold))
                            .foregroundStyle(listener.isRecording ? .white : store.crop.deep)
                            .contentTransition(.symbolEffect(.replace))
                            .symbolEffect(.pulse, options: .repeating, isActive: listener.isRecording)
                            .frame(width: 52, height: 52)
                    }
                    .glassEffect(listener.isRecording ? .regular.tint(.red).interactive() : .regular.interactive(), in: .circle)
                    .glassEffectID("action", in: ns)
                } else {
                    Button { Task { await ask(draft) } } label: {
                        Image(systemName: "arrow.up")
                            .font(.title3.weight(.bold))
                            .foregroundStyle(store.crop.ink)
                            .frame(width: 52, height: 52)
                    }
                    .glassEffect(.regular.tint(store.crop.deep).interactive(), in: .circle)
                    .glassEffectID("action", in: ns)
                }
            }
            .animation(.bouncy, value: draft.isEmpty)
            .animation(.bouncy, value: listener.isRecording)
        }
        .padding(.horizontal, 16)
        .padding(.bottom, 8)
        .sensoryFeedback(.start, trigger: listener.isRecording)
    }

    @Namespace private var ns

    private func ask(_ text: String) async {
        let q = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty, !busy else { return }
        listener.stop()
        draft = ""
        lines.append(ChatLine(mine: true, text: q))
        busy = true
        defer { busy = false }
        do {
            let r = try await store.api.ask(q, home: store.district, lang: store.answerLang, costs: store.costs)
            lines.append(ChatLine(mine: false, text: r.reply))
            if store.readAloud { voice.say(r.reply, hindi: store.answerLang != "en") }
        } catch {
            lines.append(ChatLine(mine: false, text: error.localizedDescription))
        }
    }
}

struct TypingDots: View {
    var body: some View {
        PhaseAnimator([0, 1, 2]) { phase in
            HStack(spacing: 5) {
                ForEach(0..<3) { i in
                    Circle().frame(width: 7, height: 7).opacity(i == phase ? 1 : 0.3)
                }
            }
            .padding(.horizontal, 14).padding(.vertical, 12)
            .background(Color(.secondarySystemGroupedBackground), in: .capsule)
        } animation: { _ in .easeInOut(duration: 0.3) }
        .foregroundStyle(.secondary)
    }
}

/// On-device speech recognition (hi-IN / en-IN) with live partial results.
@Observable
@MainActor
final class Listener {
    var isRecording = false
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?

    func start(hindi: Bool, onText: @escaping (String) -> Void) {
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized else { return }
            Task { @MainActor in self.begin(hindi: hindi, onText: onText) }
        }
    }

    private func begin(hindi: Bool, onText: @escaping (String) -> Void) {
        guard let rec = SFSpeechRecognizer(locale: Locale(identifier: hindi ? "hi-IN" : "en-IN")), rec.isAvailable else { return }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true, options: .notifyOthersOnDeactivation)
            let req = SFSpeechAudioBufferRecognitionRequest()
            req.shouldReportPartialResults = true
            if rec.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
            request = req
            let input = engine.inputNode
            input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { buf, _ in req.append(buf) }
            engine.prepare()
            try engine.start()
            isRecording = true
            task = rec.recognitionTask(with: req) { result, error in
                let text = result?.bestTranscription.formattedString
                let final = result?.isFinal ?? false
                Task { @MainActor in
                    if let text { onText(text) }
                    if error != nil || final { self.stop() }
                }
            }
        } catch {
            stop()
        }
    }

    func stop() {
        guard isRecording else { return }
        engine.stop()
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio()
        task?.cancel()
        request = nil
        task = nil
        isRecording = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}

/// Reads answers aloud with the system Hindi voice.
@MainActor
final class Voice {
    private let synth = AVSpeechSynthesizer()

    func say(_ text: String, hindi: Bool) {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
        synth.stopSpeaking(at: .immediate)
        let u = AVSpeechUtterance(string: text.replacingOccurrences(of: "*", with: ""))
        u.voice = AVSpeechSynthesisVoice(language: hindi ? "hi-IN" : "en-IN")
        u.rate = 0.48
        synth.speak(u)
    }
}
