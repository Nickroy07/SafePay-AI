# SafePay inference

[Public review](https://nickroy07.github.io/SafePay-AI/) · [GAN lab](https://nickroy07.github.io/SafePay-AI/#generator) · [45-second tour](https://nickroy07.github.io/SafePay-AI/#demo)

The public page runs the **published classifier locally**. It sends no form values to an API. The site works without a prediction server. Model inputs can be downloaded as JSON. Use fictional examples and never include account details.

## Upstream and integrity

[Shabopp / FraudDetectionUsingGAN at 5e910a8cb8f3d52a01fcba08b5c4e4e4bbe8f66a](https://github.com/Shabopp/FraudDetectionUsingGAN/tree/5e910a8cb8f3d52a01fcba08b5c4e4e4bbe8f66a) contains the training notebooks, synthetic dataset and Flask application. Its Flask server uses a 100-tree Random Forest from AI_model_server_Flask/best_rf_model (1).pkl. The GAN was used during data preparation. It does not classify payments. Only the classifier weights were published in the upstream model folder.

* SHA-256 of the upstream classifier: `5f19c2d2c38c12fd079f5276e945b3b9e966a69992438040e8ce8996f716e996`.
* The pinned file is fetched from raw.githubusercontent.com, with a pinned jsDelivr fallback. A verified local file may also be selected. This project never executes pickle instructions or downloads the upstream virtual environment. Only little-endian child, feature, threshold and class arrays at offsets for this exact digest are read.
* Raw inputs follow the dataset order. Numerical fields use min–max scaling from the published 20,000 synthetic rows. The categorical baselines are recently_registered and high-risk. The vector order follows the upstream homepage request body, excluding Label. All 100 upstream example pairs matched within 1e-6. This is a preprocessing check only.
* Each tree compares a float32 input to a float64 threshold. The arithmetic mean of its class-1 leaf weights determines the result. The binary verdict changes above 0.5. Path contributions sum changes in class-1 weight along a path and average over the forest. They do not establish causation.

## Reproduction

Use Node 22 or later. Run `node model/check.mjs` to verify the model, example predictions, shape, malformed values and digest rejection. Supply a local copy of the upstream classifier as the next argument for an offline check. Never unpickle an untrusted file.

To reproduce the retrained generator use `node model/train.cjs path/to/fraud_dataset_Generator_using_numpy.csv generator.b64` with the [published synthetic CSV](https://github.com/Shabopp/FraudDetectionUsingGAN/tree/5e910a8cb8f3d52a01fcba08b5c4e4e4bbe8f66a/AI_model_Py_Scripts). The script prints the SHA-256 of the binary weights before base64 encoding. Our build produced `787d64961fa6f54c42ed9a6f7662e1befb9903969995bc3915148b1671a421f7`. Floating-point differences across platforms can change training.

The fresh generator follows the notebook's 100 → 128 → 22 architecture and 1,000 training steps with a 22 → 128 → 1 discriminator. The seeded split, JS implementation and optimiser numerics differ from the notebook. The public page embeds only these retrained generator weights. Its outputs are continuous test inputs, including fractional indicators. They are never passed off as real records or added to classifier training.

## Release and limits

Publish `docs/` from `main` with GitHub Pages. Run the checks before releasing changes. The research model uses resampled synthetic data and position-assigned GAN labels. It has no demonstrated accuracy for real payments. It does not authenticate users, read bank records, detect actual recipient identity, approve transfers or block them.