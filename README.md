# SafePay AI — Pre-Payment UPI Safety & Transaction Review

**Does the QR match the bill?** Verify UPI payment requests locally, inspect transparent rule-based warnings, and run a SHA-256 verified 100-tree Random Forest classifier — all in the browser with **zero build step**, **zero backend API**, and **zero UPI PIN collection**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-006654?style=for-the-badge)](https://nickroy07.github.io/SafePay-AI/)
[![Model Version](https://img.shields.io/badge/Model-rf--100--synth--v1-002970?style=for-the-badge)](#model-integrity--cryptographic-hashes)
[![No Backend](https://img.shields.io/badge/Architecture-Static%20HTML%20%2F%20Local%20Inference-112e2e?style=for-the-badge)](#architecture)

> **Independent Hackathon Prototype:** SafePay AI is **not** affiliated with, endorsed by, or live-integrated into Paytm or any bank. It cannot verify account ownership, authorise transfers, or determine payment status. An explicit handoff can open a compatible UPI app with reviewed details. The research classifier uses synthetic, rule-labelled data and reports **uncalibrated model scores**, not real-world fraud probabilities.

---

## Quick Links

- **Live App (Merged Motion + All 5 Tools):** [https://nickroy07.github.io/SafePay-AI/](https://nickroy07.github.io/SafePay-AI/)
- **Direct Tool Shortcuts:** [QR Check](https://nickroy07.github.io/SafePay-AI/#scan) · [AI Review](https://nickroy07.github.io/SafePay-AI/#review) · [GAN Lab](https://nickroy07.github.io/SafePay-AI/#generator) · [History](https://nickroy07.github.io/SafePay-AI/#history) · [Model evidence](https://nickroy07.github.io/SafePay-AI/#model)
- **Scenario 3 (Unavailable Model Safe Failure):** [Test `?model=unavailable`](https://nickroy07.github.io/SafePay-AI/?model=unavailable#review)
- **Standalone Scroll-Scrubbed Showcase:** [showcase.html](https://nickroy07.github.io/SafePay-AI/showcase.html)

---

## What SafePay AI Solves

Users routinely scan unfamiliar UPI QR codes or encounter suspicious refund/reward/KYC requests where:
- The QR embeds a **different recipient UPI ID** or **inflated bill amount**.
- A payment QR is disguised as a **refund, cashback, prize, or KYC request** (remember: UPI payment QRs *send* money — never enter a UPI PIN to receive money).
- An opaque risk warning gives **no explanation**, or silently falls back to "safe" when a model fails to load.

SafePay AI keeps **four separate checks independently understandable** instead of hiding behind an invented combined fraud probability:

1. **QR Validation (Local)** — Extracts self-reported UPI fields and compares them against your expected UPI ID and bill amount in integer paise.
2. **Rule-Engine Findings (Transparent, Non-AI)** — Deterministic checks for mismatches, missing fields, refund/reward/collect cues, UPI PIN/OTP requests, urgency/impersonation wording, and high-value amounts above the synthetic model ceiling.
3. **AI Assessment (100-Tree Random Forest)** — Runs pure-numeric, SHA-256 verified inference in the browser with path-based signal contributions.
4. **Recipient Verification (Explicit Partner Dependency)** — Clearly marked *unavailable in standalone prototype*; matching text does **not** prove bank account ownership.

---

## Features & Sections

| Section | Hash | What It Does |
| --- | --- | --- |
| **Motion Landing + Paytm Pilot** | `#home` | Scroll-scrubbed all-intra editorial video (1920×1080, 241 frames, 0.115 eased rAF scrub, SVG grain, chapter rail `01–04`, iOS unlock), plus a slide-over **Paytm 45-Day Pilot** drawer & copyable brief generator. |
| **QR Check** | `#scan` | Camera scan, image upload (up to 12 MB: PNG/JPG/WebP/BMP/GIF), or pasted UPI link. Uses native hardware **`BarcodeDetector`** where supported with a fast, white-backed multi-pass **`jsQR`** fallback (1.8s budget). Reads common UPI parameters (`cu=inr`, `am=` / `am=0.00`, `+` in VPA, `mc`, `mode`, `orgid`, `sign`, `tr`). |
| **AI Review** | `#review` | Review a scanned request or edit a sample. See the next step, QR and input warnings, a location comparison and a breakdown of the 100 trees. |
| **GAN Lab** | `#generator` | Edit any of 22 generated values, paste a whole array, restore the original or generate a new sample. Compare the original and edited scores using the same fixed forest. The experiment never replaces an AI review. |
| **Session History** | `#history` | In-memory history (up to 50 items, cleared on reload) with separate filter tabs (**All**, **QR checks**, **AI reviews**, **GAN lab**), timestamps, model version, masked UPI IDs (e.g., `pa***@demo`), single-row deletion (`×`), clear-all, and a **privacy notice before CSV export**. |
| **Model evidence** | `#model` | Exact 22-feature order, preprocessing notes, SHA-256 verification hashes, GAN training provenance, privacy guarantees, and explicit limitations. |

---

## Pre-payment safety gate

Open [QR check](https://nickroy07.github.io/SafePay-AI/#scan) and choose **Try ₹100 vs ₹200**. The receipt and gate show the expected amount, the QR amount and ₹100.00 more. The example cannot open a payment app.

1. Enter the intended amount, choose whether you are paying or receiving, and optionally enter the expected recipient UPI ID from a trusted source. These fields are available before and after scanning.
2. The gate compares integer paise and checks the UPI ID case-insensitively. A one-paise difference in either direction blocks handoff. Blank, absent and zero QR amounts are treated as open amounts. Enter a positive bill amount to proceed. Malformed amounts, duplicate fields and unsupported currencies are rejected.
3. The gate stops for refund, credential and pressure cues, receiving intent, mismatches and unsupported requests. Ask for a fresh QR or confirm the bill independently. A checkbox cannot override a failed check. Neither model controls eligibility. Text rules can miss scams or flag ordinary wording.
4. For eligible requests, check the recipient and amount independently, tick the confirmation and choose **Open UPI app**. SafePay parses the original QR again and checks the current inputs against the confirmed snapshot. Editing, leaving the scan screen, changing apps, rescanning or attempting a handoff invalidates the confirmation.
5. Check the registered recipient name and exact amount in the UPI app. The QR name is self-reported. Only the UPI app can take payment authorisation. SafePay cannot determine whether the app opened, whether money moved or whether the bank accepted a payment. Check payment status before retrying.

**Compatibility.** Handoff requires a browser and device with a handler for generic `upi://pay` links. Some mobile browsers, in-app webviews and desktop systems do not support this. Use the original QR on a supported phone and compare details again. A desktop check cannot protect a separate payment made outside SafePay.

**Scope.** SafePay constructs a fresh INR payment URI with the reviewed address, name and amount plus supported note and transaction fields. It does not forward arbitrary URLs, signatures, minimum-amount instructions or unknown parameters. These requests remain review-only, as do demo addresses, nameless requests and amounts above the prototype’s ₹10,00,000 limit. The app never requests a PIN or OTP.

[Payment safety guidance from NPCI](https://www.npci.org.in/fraud-awareness) · [Generic UPI intent overview](https://developers.google.com/pay/india/api/android/in-app-payments)

## Automatic QR review

[Try the scanner](https://nickroy07.github.io/SafePay-AI/#scan). Choose **Try an example** for a fictional request. No payment is initiated. You can turn off **Automatic review** to disable the text model, automatic paste submission and automatic Random Forest scoring. Basic QR validation and warnings remain active.

The embedded nearest-neighbour model compares short spans in the QR name and note against English, Hindi and Hinglish examples using character trigrams. It can flag wording about credentials, receiving money or pressure to pay. This runs on the device without a model download, API key or network request. The comparison rules check the independently entered details separately. Missing fields stay unknown.

The examples are hand-written. Unseen wording may be missed and ordinary messages can trigger warnings. The matching threshold is a similarity cutoff, not a fraud probability. A match cannot prove fraud, and a lack of matches cannot verify a recipient. If the text model fails, the receipt reports a partial review and retains the QR rules.

## Automatic 100-tree review and manual controls

With **Automatic review** on, the first valid scan loads the same-site numeric model, verifies its digest and runs three reference checks. Once the amount is known, the scanner shows the result and full report without requiring a button. A scan without a price immediately runs the text and QR checks. Entering a valid bill amount starts the numerical review. No amount is invented.

**Edit review inputs** opens the same result in AI Review. Changes recalculate the result and replace the current scan’s automatic history entry. Turn off **Automatic review** in QR check to use **Manual AI review** and **Run review**. Neither mode initiates payments.

**Interpretation:** The score is an experiment with synthetic assumptions. It cannot verify the recipient or predict the likelihood of real fraud. Keep the QR warnings and the score separate.


1. Start the camera with permission, upload an image or paste a complete UPI link. The result appears on the scan screen automatically. The receipt shows the supplied name, address and amount. Editing the bill, expected address or intent immediately updates the review. Clear details or start a new scan to remove the previous result.
2. A fixed QR amount stays read-only, even if the bill differs. When the amount is blank or zero, the review accepts a bill amount or manual entry. An absent amount cannot generate a score.
3. Check the assumptions before interpreting the result. The QR does not establish the recipient category, GPS location, fraud history or account activity. Only the amount enters the numerical model from the request. Other fields start from an editable synthetic example with *New payee* and *Normal* as assumptions. The independent amount-ratio feature retains an example value because its formula is undocumented.
4. Choose **Use my location** to compare your current device location automatically, or use *Unusual* or *High risk* as manual example inputs. The page runs the same forest again with only the location changed to *Normal*. It displays both scores even when they are identical. A separate warning remains visible regardless of score. The independent inconsistent-location flag can also trigger a warning.
5. A mismatch, PIN cue or refund warning remains visible even if the forest returns zero. Example payments, past reviews and the GAN lab cannot supply a verdict for a different QR. No raw name, note or UPI address is stored in review history.

## Optional device location

- Open **AI Review → Use my location** over HTTPS or localhost. Allow browser location, then choose **Set as my usual area** only if you are actually at a familiar place. The first comparison uses this reference and establishes no payment history. A QR cannot supply your position.
- Each subsequent **Run review** requests a fresh, one-time browser reading. There is no background watch. Allowing location does not allow a payment. The location belongs to the device, not the payee.
- A demo rule computes great-circle distance to the rounded reference. Its uncertainty allowance adds the accuracy of both readings and 800 m for rounding the centre to 0.01°. Inside the 5 km radius is *Normal*. Outside it is *Unusual*. Overlapping the boundary, accuracy worse than 1 km or a reading older than 60 seconds prevents automatic scoring. Denied or missing permission and timeouts also leave the category unset. Retry or turn off auto-check to use example inputs.
- Only the categorical input changes in the existing 22-feature classifier. A change of area also raises a separate warning, even if the model score remains unchanged. Distance alone never assigns *High risk* or the independent inconsistent-location flag. The radius is a demo heuristic, not a validated fraud threshold.
- The reference lives in tab memory by default. Opting into **Remember** stores the rounded reference, uncertainty and expiry on this browser for 30 days. Other pages on the same origin can access browser storage. Avoid saving on shared devices. **Pause auto-check** keeps the reference, **Forget area** removes it. To revoke browser permission use site settings.
- SafePay sends no coordinates in application requests, review exports or history. Location category is part of the model input and appears in review history and exports. The browser or operating system may use its own location services.

## Explicit Advisory States

SafePay AI **never** emits a low-risk verdict when inputs are invalid or model verification fails:

| State | Meaning |
| --- | --- |
| **Low observed risk** | Example with score ≤ 0.50 and no input warnings. *Still requires independent app verification.* |
| **Elevated risk signals** | Model score > 0.50. Specific warnings take priority in the heading. |
| **Insufficient information** | Missing, invalid, zero/negative, non-integer (where required), out-of-range, or > ₹10,00,000 inputs. No prediction issued. |
| **AI unavailable** | Classifier failed to load, timed out, or failed SHA-256 integrity verification. Never treated as safe. |

### Realistic High-Value Amount Handling (`₹0.01` to `₹10,00,000`)

The upstream synthetic dataset's amount column spans approximately `₹0.01` to `₹4,747.86`. Rather than clamping silently or dead-ending realistic Indian UPI amounts (like `₹10,000` or `₹50,000`):

- SafePay **preserves the exact INR amount** entered by the user (and never clamps values copied from QR Check).
- For `₹0.01` to `~₹4,747.86`: exact min–max scaling runs unchanged.
- For `> ~₹4,747.86` up to `₹10,00,000`: the model evaluates its amount feature at the upper training boundary (`1.0`), **and** a transparent rule-based warning explicitly flags the high-value amount above the synthetic ceiling and prompts independent verification.
- Truly invalid amounts (`0`, negative, `< ₹0.01`, `> ₹10,00,000`, `NaN`, empty) are strictly rejected with clean human-readable messages (**no raw 16-decimal dataset floats exposed**).

---

## Transparent Rule-Based Safety Layer

Evaluated separately from the Random Forest model:

- **Recipient mismatch** — QR UPI ID differs from expected UPI ID.
- **Amount mismatch** — QR amount differs from expected bill amount (integer paise comparison).
- **Invalid or unsupported UPI link** — Non-`upi://pay?`, `#` fragments, duplicate/malformed fields, hidden/bidi override characters (`U+202E`, etc.), non-INR currency, negative/malformed amounts.
- **Missing payment details** — Missing intent, payee name, expected UPI ID, or preset amount.
- **Refund, reward or collect cue** — User selects *Receive money or a refund*, or QR name/note mentions `refund`, `cashback`, `reward`, `prize`, `lottery`, `kyc`, `claim`, `collect`, etc.
- **UPI PIN / OTP request cue** — QR name/note mentions entering a PIN/MPIN/OTP.
- **Urgency or impersonation cue** — QR name/note mentions `urgent`, `immediately`, `police`, `cbi`, `customs`, `blocked`, `suspended`, `verify account`, `penalty`, `fine`, `last warning`, `customer care`, `helpdesk`, `digital arrest`.
- **High-value amount above synthetic domain** — Amount exceeds the model's synthetic training ceiling (~₹4,747).

Clear QR/rule warnings **always remain visible** in the Consolidated Safety Summary even if the AI model reports `Low observed risk`.

---

## Model evidence and local questions

Open [Model evidence](https://nickroy07.github.io/SafePay-AI/#model) and run the speed test. It measures the current device after warm-up, using 25 batches of 40 synthetic forest calls. The median and p95 describe per-call batch averages. Model startup, network, QR, location, UI rendering and language generation are separate. Save the JSON report to compare devices. It contains benchmark results and aggregate synthetic counts only.

| Test at score > 0.50 | True flags | Correct negatives | False alarms | Missed positives | Label agreement |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original synthetic data | 10,000 | 10,000 | 0 | 0 | 100% |
| Location shifted by one row | 5,890 | 9,934 | 66 | 4,110 | 79.12% |

**These are diagnostic tests on the source data. Real payment accuracy remains unknown.** The source may overlap model training. The stress test keeps original labels while substituting the next row’s location indicators, wrapping at the end. 10,535 of 20,000 categories change. This intentionally introduces inconsistent data. It demonstrates sensitivity to the location input and does not measure GPS accuracy. The real review threshold remains fixed. The slider only reads precomputed counts.

Run `node model/replay.mjs` with Node 22 or later to reproduce both sweeps. For offline use pass the pinned CSV and original model paths in that order. The script checks the source digest, verifies both model files, compares scores, tree outputs and contributions for every original record, then checks the evidence snapshot in the page.

### Why these models

- **Random Forest** handles tabular inputs, supports decision path inspection and fits in a small numeric artifact. This preserves the upstream predictor. No comparative claim of superior accuracy is implied.
- **GAN** produces editable synthetic test vectors. Its discriminator is used during training only. The lab has no role in payment scoring.
- **Local Q&A** uses the [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api) when available. After AI Review, choose a quick topic or type a short English question on a supported device. Only the question and fixed topic names go into the local model. Do not type sensitive data. The model selects a permitted topic ID. Review code constructs the answer from actual factors, warnings and scores. No generated payment instructions are rendered. First-time setup can require a large download after a click. Unsupported devices keep the quick topics. No remote inference fallback is configured.
- **Independent safeguards** cover QR mismatches, unusual device context and unsupported amounts. Location uses a consented device reading relative to a user-confirmed area. The model receives only the category. No safety warning can be dismissed by Q&A or a low score.

The parameter explorer lets you vary each of the 20 fields in isolation and inspect its mapping to 22 scaled inputs. Varying a single field can create unrealistic combinations. All comparisons stay separate from payment history.

Run `node tests/insights.cjs` with Playwright and Chrome (`CHROME_CHANNEL=chrome`) to test the evidence page, benchmark export, model cache and Q&A. A test double exercises the language model interface without downloading model weights. To check actual inference, open AI Review on a supported desktop, run a review, ask “How did VPN affect this?” and verify the selected topic, answer and unchanged score.

## Architecture

```text
docs/
├── index.html                  # Merged motion landing + full 5-section SafePay AI app (zero build step)
├── showcase.html               # Standalone scroll-scrubbed Paytm Pilot showcase
├── model/
│   └── safepay-rf-100.bin      # Self-hosted pure-numeric Random Forest (zero pickle opcodes, 1.15 MB raw / ~345 KB gzipped)
└── vendor/
    └── jsqr-1.4.0.js           # Vendored jsQR fallback decoder (Apache 2.0)

model/
├── export_numeric.mjs          # Reproducible extractor: verified .pkl → pure-numeric SPRF0001 binary
├── check.mjs                   # Integrity, parity, tamper-rejection & validation checker
├── train.cjs                   # Reproducible GAN generator trainer (100 → 128 → 22)
└── README.md                   # Detailed inference & retraining notes

tests/
├── review-lab.cjs             # Playwright checks for the review, lab, history and tour
├── regression.mjs              # Full automated regression suite (amounts, 22 features, RF, rules, GAN)
├── qr.cjs                      # Playwright offline QR test suite (12 checks, HTTP aborted)
└── paper-shop.png              # Fictional QR fixture (₹315.75)
```

### Model Loading Priority (Never Silent on Error)
1. **Self-hosted pure-numeric binary** (try a verified Cache Storage copy first, discard invalid bytes and retry the original URL) (`./model/safepay-rf-100.bin`) — SHA-256 verified via Web Crypto, zero Python pickle bytes.
2. **Pinned jsDelivr fallback** (brotli-compressed original artifact) — SHA-256 verified, numeric arrays only.
3. **Pinned GitHub Raw fallback** — SHA-256 verified, numeric arrays only.
4. **Manual local file upload** (`.bin` / `.pkl`) — strict byte-length + SHA-256 check, never unpickled.

On load, SafePay runs an automatic self-test verifying `100` trees, `41,362` nodes, and all 3 reference sample scores within `1e-6`. If any step fails, exact diagnostics are displayed and scoring stops cleanly.

---

## Model Integrity & Cryptographic Hashes

| Artifact | Size | SHA-256 |
| --- | --- | --- |
| `docs/model/safepay-rf-100.bin` (pure numeric, `SPRF0001`) | `1,158,552` bytes | `291e4284c56255ac65086efdcd481774ee5690b6fd8d29cc722d690aa872a499` |
| Upstream `best_rf_model (1).pkl` (scikit-learn 1.5.2) | `3,341,520` bytes | `5f19c2d2c38c12fd079f5276e945b3b9e966a69992438040e8ce8996f716e996` |
| Embedded GAN generator (`100 → 128 → 22`) | float32 weights | `787d64961fa6f54c42ed9a6f7662e1befb9903969995bc3915148b1671a421f7` |

- **Zero pickle deserialization:** Neither the browser nor Node scripts ever execute Python pickle instructions.
- **Content Security Policy (CSP):** Restricts script, style, font, media, and network origins strictly to required hosts.
- **Privacy by design:** No UPI PINs, OTPs, passwords, or bank account numbers are requested. Scanned QR images stay on-device. Session history masks VPAs and clears on reload. Exported CSVs trigger a privacy notice prior to download.

---

## Run Locally & Test

Requires **Node.js 22+** (and Python 3 for the local static server).

```bash
# 1. Serve the app locally (required for Web Crypto & camera access)
python -m http.server 8000 --bind 127.0.0.1 --directory docs
# Open http://127.0.0.1:8000/

# 2. Run model integrity, parity, tamper-rejection & validation checks
node model/check.mjs
# Offline check with a local copy of the pinned upstream artifact:
node model/check.mjs /path/to/best_rf_model.pkl

# 3. Run the full automated regression suite
node tests/regression.mjs
# Optional upstream parity check:
node tests/regression.mjs /path/to/best_rf_model.pkl

# 4. Run offline Playwright QR tests (12 checks, HTTP blocked)
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/qr.cjs
node tests/instant-review.cjs
node tests/auto-score.cjs
# Uses a test recorder at the app boundary. No payment app is opened.
node tests/payment-gate.cjs
node tests/review-lab.cjs
node tests/qr-review.cjs
node tests/device-location.cjs

# 5. Reproduce pure-numeric binary from the verified upstream .pkl
node model/export_numeric.mjs /path/to/best_rf_model.pkl
```

### Time a QR upload through AI Review

Run `node tests/qr-timing.cjs` from a checkout that matches the published app. This online test uses Google Chrome and Playwright (1.56.1 in CI). It compares the live HTML with `docs/index.html` before measuring.

The test uploads the fictional ₹315.75 QR from `tests/paper-shop.png` and supplies a different recipient and a ₹245.00 bill. Each review must show a fresh score, both mismatch warnings and the local question panel. The test also checks for horizontal overflow and uncaught page errors.

[Example GitHub Actions run on 20 December 2026](https://github.com/Nickroy07/SafePay-AI/actions/runs/50592015010)

| Chrome layout | Scan | Samples | Median | p95 |
| --- | --- | ---: | ---: | ---: |
| Desktop (1440 × 940) | First | 5 | 247.0 ms | 456.1 ms |
| Desktop (1440 × 940) | Repeat | 30 | 66.6 ms | 72.0 ms |
| Mobile emulation (390 × 844) | First | 5 | 216.3 ms | 250.0 ms |
| Mobile emulation (390 × 844) | Repeat | 30 | 66.8 ms | 68.6 ms |

For each layout, five fresh browser contexts each run one first scan and six repeats. Timing starts at the file input change event and ends after two animation frame callbacks give Chrome a chance to paint the result. It excludes initial page load, camera use and human input time. The log breaks out QR decoding and rules, review handoff and model readiness, DOM updates and the wait for frames.

These numbers describe one CI runner. Chrome emulates the mobile viewport and touch input on the same machine. Actual phone performance may differ. With just five first scans, the nearest-rank p95 is the slowest observation.

---

## Judge Demo Walkthrough (8 Scenarios)

1. **Normal QR payment** — Click *Try an example* (`₹250.00`), enter `sample.shop@demo` + `250.00` + *Pay someone* → all checks clear with independent verification reminder.
2. **QR mismatch** — Upload `tests/paper-shop.png` (`₹315.75`), enter `other@demo` + `250.00` → Recipient & Amount mismatch triggered clearly.
3. **Refund / PIN / Urgency scam** — Paste `upi://pay?pa=fake.kyc@demo&pn=Urgent%20KYC%20Refund&tn=Enter%20UPI%20PIN%20immediately&am=10000.00&cu=INR` and select *Receive money or a refund* → all 5 scam/mismatch rules trigger simultaneously.
4. **Genuine Random Forest prediction** — In **AI Review**, test *Verified payee* (`0.0000`, `Low observed risk`), *New payee* (`0.2593`), and *Flagged payee* (`1.0000`, above threshold) with individual tree outputs and plain-English path contributions. The blacklist warning on the second example remains visible even when its model score is low.
5. **High-value amount handling (`₹50,000`)** — Enter `50000` in Amount → genuine model runs at boundary `1.0` while the separate high-value rule prompts verification (never silently clamped or hidden).
6. **Unavailable model safe failure** — Click **Test unavailable model** (or open `?model=unavailable#review`) → `AI unavailable` across status, panel, and summary (never low risk); click **Retry verification** to restore.
7. **GAN Lab** — Choose **Run experiment** for a baseline. **Try a single edit** changes just the scaled amount and reruns both versions. Change a scaled input, rerun and compare both scores. **Reset edits** restores the original sample. **Generate new sample** draws an entirely new one. The GAN only generates numbers. The forest evaluates them, with no payment rules or production integration.
8. **History & Privacy** — Filter **QR checks** / **AI reviews** / **GAN lab**, confirm masked VPAs (`fa***@demo`), delete a single row (`×`), inspect the **CSV privacy notice**, and clear history.

---

## Proposed Paytm 45-Day Pilot *(Conceptual)*

Presented strictly as an **independent integration concept** — subject to Paytm approval, security review, and validation on real-world transaction data:

| Phase | Timeline | Scope |
| --- | --- | --- |
| **Shadow Evaluation** | Days 1–15 | Run URI parsing, rule checks, and validated scoring on approved test data with **zero user intervention** and zero payment blocking. |
| **Controlled Warning Experiment** | Days 16–35 | A/B test clear, non-accusatory warning copy on selected unfamiliar-payee and refund-cue flows with strict privacy guardrails. |
| **Evaluation & Readout** | Days 36–45 | Measure incremental risky-case detection vs. agreed baseline, false-positive rate, latency, availability, warning volume, and zero privacy/security incidents. |

---

## Known Limitations

- **Synthetic training data:** The upstream classifier is trained on rule-labelled, resampled synthetic records with position-assigned GAN labels and **no independent bank validation**.
- **Undocumented feature windows:** Exact units and time windows for several upstream synthetic features are not documented in the source notebooks.
- **No account-ownership verification:** Local QR decoding extracts self-reported strings; partner-side bank/UPI verification is required in production.
- **Session-only storage:** History lives in browser memory and clears on page reload or close.

---

## Attribution & Deployment

- **Deployment:** GitHub Pages serves `docs/` directly from `main` (no bundler or CI build step).
- **QR Decoder:** [jsQR 1.4.0](https://github.com/cozmo/jsQR/tree/8e6a036beafa7053dd44b1b76ac578d22b1b3311) (Apache 2.0 license inside `docs/vendor/jsqr-1.4.0.js`).
- **Upstream Classifier & Reference Notebooks:** [Shabopp/FraudDetectionUsingGAN](https://github.com/Shabopp/FraudDetectionUsingGAN/tree/5e910a8cb8f3d52a01fcba08b5c4e4e4bbe8f66a) (reused strictly as numeric weights after SHA-256 verification).
- **Author:** [Nickroy07](https://github.com/Nickroy07) — Independent hackathon prototype.
