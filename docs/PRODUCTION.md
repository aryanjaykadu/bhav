# Bhav production validation

## Real datasets and reproducible training

The market downside tree was retrained using the existing Agmarknet-derived panel. The held-out results were unchanged: 53,051 training cases, 6,623 test cases, Brier score 0.11242 versus 0.12911 crop baseline, ROC AUC 0.7812.

The potato screen uses the [Potatoes Dataset](https://zenodo.org/records/17494608), Dominik Štursa, Petr Dolezel and Jakub Ksiažek (CC BY 4.0). Download dataset_potatoes.zip from the record and verify MD5 6e75a6ed39e929ee646dd002767531e7.

```sh
python ml/train_produce.py build/potatoes.zip
```

The four-class MLP uses colour means and standard deviations over an 8 by 8 grid, a 32-unit hidden layer, class-balanced fitting and an 85% softmax threshold. An exact decoded-image hash audit revealed overlapping images in published splits. The trainer prioritizes test, then validation, then training and removes 2,851 duplicates. Test3 contains no remaining unique images after this procedure. Scores are reported on unique retained images; near-duplicate and source-device effects can remain.

| Split | Images | Balanced accuracy | Coverage at threshold | Accuracy among retained |
|---|---:|---:|---:|---:|
| Training | 635 | 94.57% | 54.02% | 98.83% |
| Validation | 254 | 74.92% | 46.46% | 88.14% |
| Test1 | 230 | 73.00% | 41.74% | 88.54% |
| Test2 | 175 | 58.22% | 48.00% | 69.05% |

The JavaScript runtime reproduced 85 correct responses out of 96 selected predictions on the 230-image Test1 set. The additional photo-quality gate would reject six of those selected images. The approximately 105 KB model runs locally and presents a research suggestion beside the existing contrast screen. The score is uncalibrated. The test data comprises industrial conveyor images and the current app uses centre crops of handheld photos. Real phone images from different farms, lighting conditions and potato varieties must be collected and independently annotated before commercial grading.

The sound benchmark uses the [MIMII course subset](https://github.com/WSU-AI-in-ME/ai-in-me-1/tree/main/data/mimii), from [MIMII 1.0](https://zenodo.org/records/3384388), Purohit et al. (2019). Extract recordings by type/machine/condition. The normal recording classifier scored 27.01% balanced accuracy on held-out machine IDs (130 accepted and selected recordings), compared with a four-class chance baseline of 25%. A separate single-fan anomaly experiment fitted a reference to 17 normal recordings and chose its threshold on six normal validation recordings. Six normal and 15 anomalous accepted recordings were held out, yielding ROC AUC 0.9333 and balanced accuracy 88.33%. Five of the 20 anomalous recordings failed the runtime quality gate. This is a single-machine, small-sample result; it supports further evaluation of personal acoustic references. Neither benchmark is used to diagnose pump faults. Existing personal reference comparison remains available.

```sh
node ml/audio_features.mjs build/mimii > build/mimii-features.json
python ml/train_sound.py build/mimii-features.json
```

Actual motor part photographs and paired vibration measurements remain needed to establish fault and part-recognition performance.

## Device verification

The revised signed ARM APK launched in airplane mode on Android API 37, with cold activity launch time 2,352 ms. The emulator increased its requested 2 GB RAM allocation to 4 GB; measured system memory was 4,005,308 KiB. Dashboard proportional set size was 203,682 KiB (about 199 MiB), and after choosing a real damaged-potato test image through the Android photo picker it was 211,106 KiB (about 206 MiB). The Hindi dashboard, collective, procurement, twin and passport screens rendered. The model produced a damage-pattern suggestion for the selected image. Physical 2 GB device, actual field-camera and battery tests remain outstanding.

## Marketplace

The SQLite-backed API serializes updates, persists mutually accepted price and quantity agreements, and restricts records to their two participants. Contact exchange is optional and owner-controlled. Cancellation removes stored contacts. Agreements expire after 90 days; contacts expire after seven days. The server cleans expired records on the next board request. The server supports Docker with persistent storage configured in render.yaml. A public HTTPS host, verified accounts, moderation and real payments require deployment and provider configuration. The GitHub Pages and installed offline editions retain example listings and private drafts.
