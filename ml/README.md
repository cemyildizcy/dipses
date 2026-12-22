# Training and testing the picker

Everything runs on one laptop GPU (RTX 5060, 8 GB). Data goes to `data/`, checkpoints to `checkpoints/`; both stay out of git.

```
python -m venv --system-site-packages .venv
.venv/Scripts/python -m pip install -r ml/requirements.txt      # PyTorch with CUDA must be there already
```

1. INSTANCE metadata: put `metadata.csv` of `instancecounts` and `instancenoise` (SeisBench repository) in `data/instance/`, then run `python ml/instance_index.py`. It keeps the columns we need and reads where each block of the remote file starts.
2. `python ml/fetch_instance.py` reads 12 GB instead of 186 GB, by byte range.
3. `python ml/train.py run2 25000 data=train+train2 seed=2` trains the published model (34 minutes). `run1` was a first try on 4,500 earthquakes (`python ml/train.py run1 15000`); `run2` has the lower dev loss.
4. `python ml/tune.py checkpoints/run2/best.pt` chooses all thresholds on INSTANCE dev, for all methods, into `ml/results/tuned.json`.
5. `python ml/build_turkiye_test.py test`, then `reviewed`, builds the Türkiye recordings (`smoke` is one other day, to try the code).
6. `python ml/turkiye_final.py` runs the test once, into `ml/results/turkiye-test.json`. The protocol is in `Verification.md`.
7. `python ml/failures.py` looks at the misses afterwards; it changes nothing.
8. `python ml/export_onnx.py checkpoints/run2/best.pt public/model/dipses.onnx` exports and compares with PyTorch.
9. `python ml/build_site_data.py` writes the recordings the website ships and the values its tests compare with.
