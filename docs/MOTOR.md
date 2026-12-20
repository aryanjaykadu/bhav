# Teach Bhav your machine

Motor check is an offline prototype in English and Hindi. It can compare a pump, tractor or other motor with its own earlier run. It cannot locate the source of a vibration, certify safety or establish which part failed.

<img src="img/bhav-result.png" width="285" alt="A simulated change shown in Hindi on the Android motor screen">

## First use

1. Open Motor check and choose a machine. Select Unit 1, 2 or 3 within a category. Each has separate part patterns and sound and motion references. Existing readings remain under Unit 1. Use the same unit on future visits. Clear saved views and per-part references before reassigning a unit.
2. With the machine off, photograph one visible external part from a safe distance. Keep guards in place. Centre a fan grille, finned case, bolted flange or belt drive. Check the suggestion or choose the part yourself. If unsure, use Whole machine. Never approach or operate equipment to obtain a reading.
3. Confirming a label teaches the phone an edge pattern. Try a second view if the angle changes. Forget view clears the selected part's patterns. The app keeps up to three per part. Photos in your device library remain under your control.
4. Only during an independently known normal run, use **Save normal run**. Leave the phone flat on a dry solid surface at a safe distance, never on equipment. Allow microphone and motion access. Keep people away from the microphone. Record the position, speed and load for next time.
5. Select the same category and part and compare under the same conditions. Review changes in sound and floor motion separately. Delete and replace a sound-only reference to add vibration. If a change repeats, have a qualified mechanic investigate. Follow the machine's safety instructions. See [OSHA on hazardous energy](https://www.osha.gov/control-hazardous-energy).

The app saves summaries and edge patterns on the device. Motor check has no upload endpoint. The separate slip reader can send images to a configured server. The installed Android app and downloaded HTML contain the model. Live browser microphone and motion support varies by browser, permissions and secure context. Use the installed app for offline sensors. Read-aloud needs a suitable installed voice.

## What the signals mean

- **Camera** processes a 64 × 64 centre crop. A 25 KB model file holds quantized weights for four convolutions and a linear classifier. An unfamiliar shape must agree across the original, flipped and rotated views with a softmax value of at least 0.90 each. This threshold has no calibrated probability interpretation. Low contrast, ambiguous personal matches and unknown shapes can result in a manual choice. Personal matching uses 256 normalized gradient bins, similarity above 0.92 and a lead of at least 0.05 over another part.
- **Sound** compares a four-second frequency profile with the saved reference. The 0–100 distance describes sound alone. An invalid recording prompts a retry. [Signal processing details](FIELD.md).
- **Motion** uses timestamps and all three accelerometer axes. It discards the first half second, subtracts gravity, measures RMS in thousandths of g and searches 4 Hz through the smaller of 40 Hz and 40% of the measured sample rate. It rejects weak, unstable, tilted and poorly sampled signals. A comparable peak with at least 1.65 times the prior RMS and an increase of at least 2 mg triggers a stronger vibration message. Sensor noise, aliasing, floor construction, nearby machines, position, speed and load can change these readings. Lack of measurable motion is common.
- **Advice** combines these comparisons with the confirmed part using rules. For example, stronger vibration near a motor with a selected finned case prompts a conversation about mounting or bearing wear. Many conditions share symptoms. See [Fluke on vibration causes](https://media.fluke.com/1c520740-0d99-4e4f-911e-b1060068ffe4_original%20file.pdf#page=2). These thresholds have no validation as fault detectors.

## Evidence and reproduction

Run `node --test tests/field.test.mjs tests/motor.test.mjs`. With Python, NumPy, PyTorch, OpenCV and Node installed, `python ml/verify_parts.py` replays 1,500 held-out generated shapes through the shipped JavaScript and creates four synthetic JPEG examples under build. Optional `python ml/parts.py` retrains on 15,000 generated shapes and replaces the model.

The shipped classifier suggested 749 of those 1,500 shapes and got 746 of the 749 suggestions right. This measures synthetic shape recognition only. An exploratory check on 12 unlabelled Wikimedia Commons photos of fans, motors, flanges and belt drives produced 11 abstentions and one unverified grille suggestion. After enrolment, all 12 matched their own two-pixel-shifted input in isolation. This checks small shifts of the same image only. Expect to teach the first view manually.

For a field trial, recruit consenting owners and a mechanic. Split tests by physical machine, capture different phones, angles, distances and normal loads, and record mechanic findings independently. Track false alerts, missed faults, unusable readings, incorrect labels and abstentions separately. Measure latency and peak memory on entry-level hardware. Never induce faults for a demonstration.
