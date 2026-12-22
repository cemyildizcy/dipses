# Training and testing the picker

Everything runs on one laptop GPU (RTX 5060, 8 GB). Data goes to `data/`, checkpoints to `checkpoints/`; both stay out of git.

```
python -m venv --system-site-packages .venv
.venv/Scripts/python -m pip install -r ml/requirements.txt      # PyTorch with CUDA must be there already
```

1. INSTANCE metadata: put `metadata.csv` of `instancecounts` and `instancenoise` (SeisBench repository) in `data/instance/`, then run `python ml/instance_index.py`. It keeps the columns we need and reads where each block of the remote file starts.
2. `python ml/fetch_instance.py` reads 12 GB instead of 186 GB, by byte range.
3. `python ml/train.py run1 15000` trains.
4. `python ml/tune.py checkpoints/run1/best.pt` chooses all thresholds on INSTANCE dev, for all methods, into `ml/results/tuned.json`.
5. `python ml/build_turkiye_test.py smoke`, then `test`, builds the Türkiye recordings.
6. `python ml/turkiye_final.py` runs the test once, into `ml/results/turkiye-test.json`. The protocol is in `Verification.md`.
7. `python ml/export_onnx.py checkpoints/run1/best.pt OUT.onnx` exports and compares with PyTorch.
