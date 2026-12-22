"""Export a checkpoint to ONNX and check that ONNX Runtime gives the PyTorch result.

Usage: python ml/export_onnx.py checkpoints/RUN/best.pt OUT.onnx
"""
import sys, numpy as np, onnx, onnxruntime as ort, torch
from model import N
from pick import load

net = load(sys.argv[1], "cpu")
torch.onnx.export(net, (torch.randn(2, 3, N) * 1000,), sys.argv[2], input_names=["counts"], output_names=["prob"], opset_version=17,
                  dynamic_axes={"counts": {0: "batch"}, "prob": {0: "batch"}}, dynamo=False)
onnx.checker.check_model(sys.argv[2])
s = ort.InferenceSession(sys.argv[2], providers=["CPUExecutionProvider"]); r = np.random.default_rng(0); worst = 0
for scale in (1, 1e3, 1e6):
    x = (r.normal(size=(5, 3, N)) * scale + 5 * scale).astype(np.float32); x[0, 1] = 0
    with torch.no_grad(): a = net(torch.from_numpy(x)).numpy()
    worst = max(worst, float(np.abs(a - s.run(None, {"counts": x})[0]).max()))
print("largest difference PyTorch - ONNX Runtime:", worst); assert worst < 1e-4
