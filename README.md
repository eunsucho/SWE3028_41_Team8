# Dupilog Model Training

[한국어](README.ko.md)

This branch holds the code we used to train and export the scalp analysis model of [Dupilog](https://github.com/eunsucho/SWE3028_41_Team8/tree/ui), an Android app that reads a USB microscope photo of your scalp. The app runs the model on the phone, so the last step here is a TFLite file.

It was built by Team 8 for SWE3028 Capstone Design Project, 2026. The dataset and the trained weights are not in this repository.

## What the model does

One photo goes in, and two things come out:

- **Scalp or not.** A single logit. The app only goes on to the symptoms if the photo looks like a scalp.
- **Six symptoms, four levels each (0 to 3).** Fine scaling, oiliness, redness between follicles, follicular redness with pustules, dandruff and hair loss.

Both come from one shared backbone, PVT-v2-b0 (timm), with a head for each. Input is 480 x 640, the original resolution of the microscope photo. The model that went into the app is 6.9 MB as TFLite and reaches a mean QWK of 0.704 over the six symptoms on our test set.

## Files

| File | What it does |
| --- | --- |
| [train.py](train.py) | Trains the scalp head and the severity heads together. Writes `best.pt`, logs, predictions and `test_report.json` to `runs/<name>/` |
| [losses.py](losses.py) | Loss choices: `ce`, `nuls` (non-uniform label smoothing), `corn` (ordinal), plus an optional cost-matrix term and the `flat` / `hier` head layouts |
| [run.sh](run.sh) | Runs a queue of experiments one after another in the background and skips the ones that already finished |
| [summarize.py](summarize.py) | Collects every `test_report.json` into a comparison table, `results.md` |
| [calibrate.py](calibrate.py) | Fits a per-symptom calibration on the validation set and finds the three grade cut points that maximize QWK. Writes `calib.json` |
| [infer.py](infer.py) | Scalp check, calibrated probabilities, grade, score and uncertainty band for one photo |
| [export_tflite.py](export_tflite.py) | Converts `best.pt` to TFLite in fp32, fp16 and int8 (dynamic, or static with `--int8-static`) |
| [eval_tflite.py](eval_tflite.py) | Compares each TFLite file with the PyTorch model: accuracy, agreement and CPU speed |
| [check_images.py](check_images.py) | Checks photos from the real device: does the scalp check change with flips, brightness or zoom, and are repeated shots consistent |
| [filters.py](filters.py) | Hand-made filters for hair, glare and color maps on the original photo |
| [maps_gpu.py](maps_gpu.py) | The same maps as `filters.py`, computed on the GPU in batches, usable as extra input channels |
| [synth_ops.py](synth_ops.py) | Hair-preserving synthesis used by `--mix hairmix` |

## How it is trained

The labels are the six symptom grades of the AI Hub scalp dataset, plus negative images that are not scalps (textures, skin, plain hair). Negatives have no symptom label, so they only count for the scalp head.

- **Loss.** The best setting uses `nuls` with sigma 0.8 and a cost-matrix term with lambda 2. A grade next to the true one is penalized less than a grade far away.
- **Hair-preserving synthesis (`hairmix`).** A hair mask from one photo is pasted over the scalp of another photo that has a rarer grade. The label is the second photo's, except hair loss, which is left out because the hair density is mixed.
- **Robust scalp check.** A second, strongly augmented view (zoom, flip, brightness, color shift, blur) is used for the scalp head only, with a lower weight and label smoothing. The symptom losses use the original view only, because zooming changes what a grade means.
- **Model selection.** Early stopping on the mean QWK of the six symptoms.

`run.sh` defines the experiments, for example `base_ce`, `cost_nuls_l2_s0.8`, `hairmix_p0.5` and `hairmix_p0.5_scalpaug`. The last one is the setting we used for the app.

## From grade to score

1. The probabilities of the four levels are calibrated with vector scaling, fitted on the validation set.
2. The expected grade `E = sum k * p_k` (0 to 3) is computed.
3. The grade is how many of the three cut points `E` passes. Because the cut points come from `calib.json`, the score and the grade never disagree.
4. The score runs from 100 (good) to 0. In the default `unified` mode the cut points of every symptom sit at 75, 50 and 25, so "below 75" means grade 1 or worse for all of them. `--score-mode linear` uses `100 * (1 - E/3)` instead.
5. The band is `E` plus or minus the standard deviation of the calibrated distribution. A wide band means the model is unsure.

## Running it

You need Python with PyTorch and a GPU. The scripts import `timm`, `albumentations`, `opencv-python`, `scikit-image`, `scipy`, `pandas` and `numpy`. Conversion also needs `litert-torch` and `ai-edge-quantizer`, and `eval_tflite.py` needs `ai-edge-litert`. There is no requirements file yet.

The scripts expect `dataset_mtl/{train,val,test}/` and `dataset_mtl/labels.csv` one folder above. The script that builds them, `build_dataset_mtl.py`, is not in this branch.

```bash
./run.sh                                   # default queue, in the background
EXPS="hairmix_p0.5_scalpaug" ./run.sh      # only one experiment
tail -f logs/train.log
python summarize.py                        # results.md
```

After training:

```bash
python calibrate.py runs/hairmix_p0.5_scalpaug
python infer.py runs/hairmix_p0.5_scalpaug photo.jpg
python export_tflite.py runs/hairmix_p0.5_scalpaug --n-calib 256
python eval_tflite.py runs/hairmix_p0.5_scalpaug
```

The TFLite model takes a float32 `[1, 480, 640, 3]` RGB image in 0 to 255 after shades-of-gray color correction and resizing. ImageNet normalization is inside the model. It returns severity logits `[1, 6, 4]` and a scalp logit `[1]`. The app applies `calib.json` itself. The int8 static model has int8 input and output, so the app has to use the scale and zero point of the interpreter.

Comments and docstrings in the code are in Korean.

## Team

Team 8: [Cho Eunsu](https://github.com/eunsucho), [Oh Geunwan](https://github.com/skhdsmr), [Im Gyeongtaek](https://github.com/KTaek)

---

Dupilog gives general health information. It does not replace medical diagnosis or treatment.
