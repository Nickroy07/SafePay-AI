# SafePay pre-payment review prototype

This offline ES module lets a host evaluate a decoded UPI payment request before showing its own confirmation screen. No Paytm SDK, access to the Paytm app, payment authorization or partner endorsement is included. A Paytm Mini App would be a separate user entry point. Running on ordinary Paytm scans requires an agreed interface with Paytm.

## Try it with synthetic data

Use Node 22 at the repository root. The build reads the shipped rule and numeric model code from `docs/index.html` so the prototype can share those checks without modifying the live page. Review any changes to the source boundaries before distributing a build.

```sh
node --test tests/pre-payment-review.mjs
node tests/regression.mjs
node integrations/build-review.mjs > review.mjs
```

Save the following example alongside the generated module as `example.mjs`, then run `node example.mjs`.

```js
import {createReviewer} from './review.mjs';

const review = await createReviewer();
const result = review({
  uri: 'upi://pay?pa=shop@demo&pn=Shop&am=315.75&cu=INR',
  expectedId: 'other@demo',
  bill: '315.74',
  intent: 'send'
});
console.log(result.warnings); // ['recipient-mismatch', 'amount-mismatch']
```

## Proposed host behavior

1. After a user initiates a scan, pass the decoded link and any independently supplied comparison values. Use decimal rupee strings for the bill. Omit unknown fields. Never use the QR as its own independent reference.
2. Render warnings and unchecked items before confirmation. For example, “The QR asks for a different amount than your bill. Check with the shop before paying.” Offer a way back to the scan. Recheck after any edit to the recipient, amount or intent.
3. Treat `invalid`, `warning`, `incomplete` and `review` as advisory states. None indicates that a payment is safe or approved. A text match cannot verify account ownership.
4. Keep authorization entirely inside the approved host. Do not pass PINs, OTPs, account credentials or raw device coordinates. Do not log payment requests or model inputs.

### Optional synthetic experiment

Pass an ArrayBuffer containing `docs/model/safepay-rf-100.bin` to `createReviewer` once. The module verifies a private copy and keeps the numeric model in memory. Use `context` only for offline experiments with 19 synthetic values, in the order of columns 2–20 of the existing samples. The amount comes from the QR. See the tests for examples. Missing context, unsupported amounts and unavailable weights produce a null score. Independent QR warnings remain active.

The score is experimental and uncalibrated. Real-world detection accuracy and false warnings have not been measured. Keep the classifier out of payment decisions pending validation.

## Request for a Paytm technical pilot

Could your Scan & Pay team provide a sandbox in which a user-initiated scan can run a local advisory check after decoding and before UPI authorization? We would start with synthetic QR fixtures and no live transfers. Please confirm the supported host interface, permitted fields, timeout and fallback requirements, and the security and privacy review process. We would like to measure latency and warning quality before considering a limited pilot.

[Paytm Mini App guide](https://business.paytm.com/docs/miniapps/integration-steps) · [Merchant checkout SDK](https://www.paytmpayments.com/docs/all-in-one-sdk)
