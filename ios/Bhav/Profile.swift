import SwiftUI

struct SettingsView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        @Bindable var s = store
        NavigationStack {
            Form {
                Section {
                    HStack(spacing: 14) {
                        Image(systemName: store.crop.symbol)
                            .font(.title2)
                            .foregroundStyle(store.crop.ink)
                            .frame(width: 56, height: 56)
                            .background(store.crop.gradient, in: .circle)
                        VStack(alignment: .leading) {
                            TextField(store.t("आपका नाम", "Your name"), text: $s.name).font(.title3.weight(.semibold))
                            Text(store.districtName).foregroundStyle(.secondary)
                        }
                    }
                }
                Section(store.t("खेती", "Farm")) {
                    DistrictPicker(selection: $s.district)
                    Picker(store.t("मुख्य फ़सल", "Main crop"), selection: $s.crop) {
                        ForEach(Crop.allCases) { Label($0.name(store.hindi), systemImage: $0.symbol).tag($0) }
                    }
                    VStack(alignment: .leading) {
                        LabeledContent(store.t("आम मात्रा", "Usual quantity"), value: store.t("\(Int(store.qty)) क्विंटल", "\(Int(store.qty)) q"))
                        Slider(value: $s.qty, in: 5...500, step: 5).tint(store.crop.deep)
                    }
                }
                Section {
                    costRow(store.t("आढ़त", "Commission"), $s.costs.commission_pct, 0...10, 0.5, "%")
                    costRow(store.t("मंडी शुल्क", "Market fee"), $s.costs.mandi_fee_pct, 0...5, 0.5, "%")
                    costRow(store.t("पल्लेदारी", "Labour"), $s.costs.labour_per_qtl, 0...50, 1, " ₹/q")
                } header: {
                    Text(store.t("आपके खर्च", "Your costs"))
                } footer: {
                    Text(store.t("हर मंडी का \"हाथ में\" इन्हीं से बनता है।", "Every mandi's money in hand uses these."))
                }
                Section(store.t("भाषा और आवाज़", "Language and voice")) {
                    Picker(store.t("ऐप की भाषा", "App language"), selection: $s.hindi) {
                        Text("हिन्दी").tag(true)
                        Text("English").tag(false)
                    }
                    .pickerStyle(.segmented)
                    Picker(store.t("जवाब की भाषा", "Answer language"), selection: $s.answerLang) {
                        Text("हिन्दी").tag("hi")
                        Text("English").tag("en")
                        Text("भोजपुरी").tag("bho")
                        Text("अवधी").tag("awa")
                    }
                    Toggle(store.t("जवाब पढ़कर सुनाएं", "Read answers aloud"), isOn: $s.readAloud)
                }
                Section(store.t("दिखावट", "Appearance")) {
                    Picker(store.t("थीम", "Theme"), selection: $s.theme) {
                        Text(store.t("सिस्टम", "System")).tag(ThemeChoice.system)
                        Text(store.t("हल्का", "Light")).tag(ThemeChoice.light)
                        Text(store.t("गहरा", "Dark")).tag(ThemeChoice.dark)
                    }
                    .pickerStyle(.segmented)
                }
                Section {
                    Toggle(store.t("नमूना डेटा (27 नवंबर)", "Sample data (27 Nov)"), isOn: $s.demo)
                    if !store.demo {
                        TextField("http://192.168.1.10:8000", text: $s.server)
                            .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    }
                    if let m = store.meta {
                        LabeledContent(store.t("डेटा", "Data"), value: "\(m.rows.formatted()) · \(m.markets) mandis · \(m.data_end)")
                        LabeledContent("Claude", value: m.llm ? store.t("चालू", "On") : store.t("बंद (नियम)", "Off (rules)"))
                    } else if let e = store.metaError {
                        Text(e).font(.footnote).foregroundStyle(.red)
                    }
                } header: {
                    Text(store.t("सर्वर", "Server"))
                }
                Section {
                    Text(store.t("भाव: Agmarknet (DMI), UPAG, data.gov.in — सरकारी ओपन डेटा लाइसेंस। हर रुपया कोड में गिना जाता है; AI सिर्फ़ भाषा संभालता है।",
                                 "Prices: Agmarknet (DMI), UPAG, data.gov.in — Government Open Data License – India. Every rupee is computed in code; AI only handles language."))
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            .navigationTitle(store.t("प्रोफ़ाइल", "Profile"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button(role: .confirm) {
                        Task { await store.boot() }
                        dismiss()
                    }
                }
            }
        }
    }

    private func costRow(_ label: String, _ v: Binding<Double>, _ r: ClosedRange<Double>, _ step: Double, _ unit: String) -> some View {
        Stepper(value: v, in: r, step: step) {
            LabeledContent(label, value: v.wrappedValue.formatted(.number.precision(.fractionLength(0...1))) + unit)
        }
    }
}

struct DistrictPicker: View {
    @Environment(AppStore.self) private var store
    @Binding var selection: String

    var body: some View {
        Picker(store.t("ज़िला", "District"), selection: $selection) {
            ForEach(store.meta?.districts ?? []) { d in Text(store.hindi ? d.hi : d.name).tag(d.key) }
            if store.meta == nil { Text(selection).tag(selection) }
        }
        .pickerStyle(.navigationLink)
    }
}

/// First run on the crop's breathing colour field: language → you → your farm.
struct OnboardingView: View {
    @Environment(AppStore.self) private var store
    var done: () -> Void
    @State private var page = 0

    var body: some View {
        @Bindable var s = store
        ZStack {
            CropMesh(crop: store.crop).ignoresSafeArea()
            VStack(spacing: 0) {
                TabView(selection: $page) {
                    welcome.tag(0)
                    you(s: $s).tag(1)
                    farm(s: $s).tag(2)
                }
                .tabViewStyle(.page(indexDisplayMode: .always))
                Button {
                    if page < 2 { withAnimation(.smooth) { page += 1 } } else {
                        Task { await store.boot() }
                        done()
                    }
                } label: {
                    Text(page < 2 ? store.t("आगे", "Continue") : store.t("शुरू करें", "Start"))
                        .font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 54)
                }
                .buttonStyle(.glassProminent)
                .tint(store.crop.deep)
                .padding(.horizontal, 24)
                .padding(.bottom, 20)
                .sensoryFeedback(.impact(weight: .light), trigger: page)
            }
        }
        .foregroundStyle(store.crop.ink)
        .onChange(of: store.demo) { Task { await store.loadMeta() } }
    }

    private var welcome: some View {
        VStack(alignment: .leading, spacing: 14) {
            Spacer()
            Text("भाव").font(.system(size: 96, weight: .black, design: .rounded))
            Text(store.t("सही भाव। सही समय।", "The right price, at the right time."))
                .font(.title.weight(.bold))
            Text(store.t("हर पास की मंडी, भाड़ा और आढ़त काटकर — हाथ में कितना आएगा, यही Bhav बताता है।",
                         "Every nearby mandi, after freight and commission — Bhav tells you what reaches your hand."))
                .font(.title3)
                .opacity(0.9)
            Picker("", selection: Binding(get: { store.hindi }, set: { store.hindi = $0 })) {
                Text("हिन्दी").tag(true)
                Text("English").tag(false)
            }
            .pickerStyle(.segmented)
            .padding(.top, 10)
            Spacer().frame(height: 60)
        }
        .padding(.horizontal, 28)
    }

    private func you(s: Bindable<AppStore>) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            Spacer()
            Text(store.t("आपका नाम?", "What should we call you?")).font(.largeTitle.bold())
            TextField(store.t("नाम", "Name"), text: s.name)
                .font(.title2.weight(.semibold))
                .padding(18)
                .glassEffect(.regular, in: .rect(cornerRadius: 22))
            Text(store.t("आपकी फ़सल", "Your crop")).font(.title3.bold()).padding(.top, 8)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
                ForEach(Crop.allCases) { c in
                    Button { withAnimation(.smooth) { store.crop = c } } label: {
                        VStack(spacing: 6) {
                            Image(systemName: c.symbol).font(.title2)
                            Text(c.name(store.hindi)).font(.subheadline.weight(.semibold))
                        }
                        .frame(maxWidth: .infinity, minHeight: 78)
                    }
                    .buttonStyle(.plain)
                    .glassEffect(store.crop == c ? .regular.tint(c.deep).interactive() : .regular.interactive(), in: .rect(cornerRadius: 20))
                }
            }
            .sensoryFeedback(.selection, trigger: store.crop)
            Spacer().frame(height: 50)
        }
        .padding(.horizontal, 28)
    }

    private func farm(s: Bindable<AppStore>) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            Spacer()
            Text(store.t("आपकी मंडी का इलाका", "Where you farm")).font(.largeTitle.bold())
            VStack(spacing: 0) {
                Picker(store.t("ज़िला", "District"), selection: s.district) {
                    ForEach(store.meta?.districts ?? []) { d in Text(store.hindi ? d.hi : d.name).tag(d.key) }
                    if store.meta == nil { Text(store.district).tag(store.district) }
                }
                .pickerStyle(.menu)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(18)
                Divider().opacity(0.4)
                VStack(alignment: .leading) {
                    Text(store.t("आम मात्रा: \(Int(store.qty)) क्विंटल", "Usual quantity: \(Int(store.qty)) q"))
                        .font(.headline)
                        .contentTransition(.numericText())
                    Slider(value: s.qty, in: 5...500, step: 5)
                }
                .padding(18)
            }
            .glassEffect(.regular, in: .rect(cornerRadius: 22))
            Toggle(store.t("सर्वर नहीं है? नमूना डेटा से देखें", "No server? Explore with sample data"), isOn: s.demo)
                .padding(18)
                .glassEffect(.regular, in: .rect(cornerRadius: 22))
            Spacer().frame(height: 50)
        }
        .padding(.horizontal, 28)
    }
}
