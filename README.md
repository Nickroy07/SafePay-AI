# SafePay AI

**Does the QR match the bill?** Check a payment request before switching to a UPI app.

[Open SafePay AI](https://nickroy07.github.io/SafePay-AI/) · [45-second walkthrough](https://nickroy07.github.io/SafePay-AI/#demo) · [AI review](https://nickroy07.github.io/SafePay-AI/#review) · [GAN lab](https://nickroy07.github.io/SafePay-AI/#generator)

## Try the QR checker

1. Choose **Try an example**. The request asks for ₹250.
2. Enter ₹245 as the bill amount to see the mismatch. Enter ₹250 to clear the amount warning.
3. Switch your intent to receiving money. SafePay explains why the same payment request is a problem if you expect a refund.

You can also upload [the fictional Paper Shop QR](tests/paper-shop.png) and enter ₹250. The request asks for ₹315.75, a difference of ₹65.75. Use one code per image. Never use real banking credentials for a demo.

## What each check tells you

| Feature | Input | Result |
| --- | --- | --- |
| QR checker | Camera, image or pasted UPI request, plus the amount and UPI ID you expect | Compares amounts in paise and checks the ID as text. The shop name is self-reported. |
| AI review | An example record or 22 scaled features | Shows the mean class-1 score across 100 trees, the individual votes and feature contributions. |
| GAN lab | Random input to a retrained generator | Produces a synthetic test vector. It does not train or update the classifier. |

The browser reads the QR locally. The AI model downloads separately and never receives scanned QR fields. No prediction API, account login or UPI PIN is needed. A match cannot verify bank account ownership. The project cannot initiate, approve or block payments.

## Run locally

Serve the static files from the project root with `python -m http.server 8000 --bind 127.0.0.1 --directory docs`. Open [localhost](http://127.0.0.1:8000/). Camera access needs localhost or HTTPS. The QR checker works without the model download.

For the browser tests, use Node.js 22 or later. In a clean checkout run

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/qr.cjs
```

The 12 checks run with HTTP requests blocked. For the model checks run `node model/check.mjs`. To use a local copy instead, pass its path as the next argument. See [model notes](model/) for the digest, preprocessing and retraining instructions.

## Deployment and attribution

GitHub Pages serves [docs/](docs/) from the main branch. The site has no build step. The [jsQR decoder](https://github.com/cozmo/jsQR/tree/8e6a036beafa7053dd44b1b76ac578d22b1b3311) includes its Apache 2.0 license in the [vendored file](docs/vendor/jsqr-1.4.0.js).

The classifier and reference notebooks come from [Shabopp/FraudDetectionUsingGAN](https://github.com/Shabopp/FraudDetectionUsingGAN/tree/5e910a8cb8f3d52a01fcba08b5c4e4e4bbe8f66a). The model uses synthetic training data. Its score has no demonstrated accuracy on real payments.

SafePay AI is an independent hackathon prototype.