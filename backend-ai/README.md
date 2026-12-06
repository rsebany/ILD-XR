# backend-ai

PyTorch models for ILD-XR (lungmask R231 + 3D ResNet-18 with 3 Softmax heads).

Loaded by **`backend-api`** at runtime — no separate install.

| Path | Purpose |
|------|---------|
| `models/med3d_encoder.py` | `PaperHierarchicalEncoder3D` (paper-final `checkpoint_deployment.pt`) and legacy `HierarchicalEncoder3D` |
| `preprocessing/` | lungmask + HU helpers |
| `config.py` | Patch size, stride, cascade thresholds |

Weights live in `backend-api/weights/` — see [weights README](../backend-api/weights/README.md).

**To run the web app**, use the root [README](../README.md). Training notebooks: [`Notebooks/`](../Notebooks/).
