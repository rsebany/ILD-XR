# Model weights

Place checkpoints here (`*.pth` are gitignored). Download from the latest
[GitHub Release](https://github.com/rsebany/ILD-XR/releases), or copy from training.

| File | Role |
|------|------|
| `checkpoint_deployment.pt` | Preferred: paper-final notebook checkpoint, auto-detected |
| `hierarchical.pth` | Fallback: GroupNorm `HierarchicalEncoder3D` checkpoint |
| `resnet_18.pth` | Med3D ResNet-18 initialization (legacy/pretraining) |

`checkpoint_deployment.pt` is the raw state_dict saved by Section 9 of `02_hierarchical_training.ipynb` (`head_bin`/`head_hier`/`head_path`, `proj`, BatchNorm + Linear SE blocks). It is loaded into `PaperHierarchicalEncoder3D` and scored with the manuscript soft cascade. It can also be renamed to `hierarchical.pth`; detection is key-based, not filename-based.

Optional overrides: `ILD_DEPLOYMENT_WEIGHTS`, `ILD_HIERARCHICAL_WEIGHTS`, `ILD_MED3D_WEIGHTS`, `ILD_INFER_FOLD` (legacy encoder/softmax fold).

```bash
cd backend-api
python scripts/ai/check_weights.py
```

Do not commit `.pth` binaries.
