"""Sliding-window Softmax cascade — supports both legacy & hierarchical models."""
from __future__ import annotations

import gc
import os
from pathlib import Path
from typing import Optional, Tuple

import numpy as np
import torch
import torch.nn.functional as F
from scipy import ndimage
from tqdm import tqdm

from services.ai import bootstrap
from services.ai.config import DEVICE, logger
from services.ai.constants import (
    _CLS_PATCH_SIZE,
    _INFER_DENSE_STRIDE,
    _INFER_MAX_PATCHES,
    _MIN_PATCH_LUNG_FRAC_CLS,
    _NUM_CLASSES,
    _VOL_SMOOTH_SIZE,
    CASCADE_PATH_THRESH,
    CASCADE_PROB_THRESH,
)

__all__ = ["softmax_cascade_inference", "patient_cascade_binary", "paper_cascade_probs"]


# Paper cascade label order: [Normal, Emphysema, Fibrosis, Ground Glass,
# Micronodules, Consolidation]. Pathology-head order is
# [Emphysema, Fibrosis, Ground Glass, Micronodules, Consolidation].
_PAPER_FIBROTIC_PATH_IDX = (1, 4)            # Fibrosis, Consolidation
_PAPER_NONFIB_PATH_IDX = (0, 2, 3)           # Emphysema, Ground Glass, Micronodules
_PAPER_CANON_IDX = {
    "Normal": 0,
    "Emphysema": 1,
    "Fibrosis": 2,
    "Ground Glass": 3,
    "Micronodules": 4,
    "Consolidation": 5,
}
_PAPER_CASCADE_RULE = "P(pattern) = P(ILD) x P(branch|ILD) x P(pattern|branch)"


def _renorm_rows(a: np.ndarray, eps: float = 1e-8) -> np.ndarray:
    s = a.sum(axis=1, keepdims=True)
    return np.divide(a, s, out=np.zeros_like(a, dtype=np.float64), where=s > eps)


def paper_cascade_probs(
    bin_p: np.ndarray, hier_p: np.ndarray, path_p: np.ndarray
) -> np.ndarray:
    """Exact soft cascade from 02_hierarchical_training.ipynb (cell 16).

    Returns a (N, 6) probability array in the manuscript's CANONICAL order.
    No hard gate is applied at any intermediate stage.
    """
    bin_p = np.asarray(bin_p, dtype=np.float64).reshape(-1)
    hier_p = np.asarray(hier_p, dtype=np.float64).reshape(-1, 3)
    path_p = np.asarray(path_p, dtype=np.float64).reshape(-1, 5)
    if not (len(bin_p) == len(hier_p) == len(path_p)):
        raise ValueError("bin/hier/path head predictions must have the same batch size")

    p_norm = 1.0 - bin_p
    branch = _renorm_rows(hier_p[:, [1, 2]])  # P(Fibrotic/NonFibrotic | ILD)
    p_fib = bin_p * branch[:, 0]
    p_non = bin_p * branch[:, 1]

    pf = _renorm_rows(path_p[:, list(_PAPER_FIBROTIC_PATH_IDX)])
    pn = _renorm_rows(path_p[:, list(_PAPER_NONFIB_PATH_IDX)])

    out = np.zeros((len(bin_p), 6), dtype=np.float64)
    out[:, 0] = p_norm
    for j, canon in enumerate(("Fibrosis", "Consolidation")):
        out[:, _PAPER_CANON_IDX[canon]] = p_fib * pf[:, j]
    for j, canon in enumerate(("Emphysema", "Ground Glass", "Micronodules")):
        out[:, _PAPER_CANON_IDX[canon]] = p_non * pn[:, j]
    return _renorm_rows(out)


def _env_int(name: str, default: int) -> int:
    """Parse a positive-or-zero int from env; fall back to default on missing/invalid."""
    raw = os.environ.get(name)
    if raw is None or not str(raw).strip():
        return default
    try:
        return int(str(raw).strip())
    except ValueError:
        logger.warning("Invalid %s=%r; using default %d", name, raw, default)
        return default


def _resolve_max_patches(explicit: int) -> int:
    """Honor ILD_INFER_MAX_PATCHES when caller left the module default (notebook parity)."""
    if explicit != _INFER_MAX_PATCHES:
        return explicit
    return _env_int("ILD_INFER_MAX_PATCHES", _INFER_MAX_PATCHES)


def patient_cascade_binary(
    pathology_fraction: float,
    mean_ild_prob: float,
    *,
    path_thresh: float = CASCADE_PATH_THRESH,
    prob_thresh: float = CASCADE_PROB_THRESH,
) -> int:
    """Patient-level ILD call: pathology_fraction >= path_thresh OR mean_ild_prob >= prob_thresh.

    Voxel pathology maps remain plain Softmax argmax; this rule is only for patient binary.
    """
    return int(pathology_fraction >= path_thresh or mean_ild_prob >= prob_thresh)


def _is_cuda_runtime_failure(exc: Exception) -> bool:
    if isinstance(exc, torch.cuda.OutOfMemoryError):
        return True
    msg = str(exc).lower()
    cuda_keywords = (
        "cuda error", "cublas", "cudnn", "cuda out of memory",
        "no cuda gpu", "cuda device", "cuda unavailable",
        "cuda kernel", "device-side assert", "cuda runtime",
        "cufft", "cusolver", "cusparse",
    )
    return any(kw in msg for kw in cuda_keywords)


def _smooth_volume_labels(
    labels: np.ndarray, lung_mask: np.ndarray, size: int = _VOL_SMOOTH_SIZE
) -> np.ndarray:
    if size < 2:
        return labels
    lung = lung_mask > 0.5
    if not lung.any():
        return labels
    vol = labels.copy()
    vol[~lung] = 0
    filtered = ndimage.median_filter(vol, size=size)
    out = labels.copy()
    out[lung] = filtered[lung]
    out[~lung] = 0
    return out.astype(np.uint8)


def _extract_patch(
    volume: np.ndarray, origin: Tuple[int, int, int], patch_size: Tuple[int, int, int]
) -> np.ndarray:
    oz, oy, ox = origin
    pd, ph, pw = patch_size
    z1 = min(volume.shape[0], oz + pd)
    y1 = min(volume.shape[1], oy + ph)
    x1 = min(volume.shape[2], ox + pw)
    patch = volume[oz:z1, oy:y1, ox:x1]
    if patch.shape != (pd, ph, pw):
        out = np.zeros((pd, ph, pw), dtype=volume.dtype)
        out[: patch.shape[0], : patch.shape[1], : patch.shape[2]] = patch
        return out
    return patch


def softmax_cascade_inference(
    ct_norm: np.ndarray,
    lung_mask: np.ndarray,
    encoder_weights: Path,
    softmax_weights: Optional[Path] = None,
    *,
    device: str = DEVICE,
    patch_size: Tuple[int, int, int] = _CLS_PATCH_SIZE,
    stride: Tuple[int, int, int] = _INFER_DENSE_STRIDE,
    max_patches: int = _INFER_MAX_PATCHES,
    cascade_stats: Optional[dict] = None,
) -> np.ndarray:
    """Dense Softmax classification inside a lungmask-preprocessed volume.

    Supports three modes (auto-detected from the checkpoint keys):
      1. Paper deployment: ``checkpoint_deployment.pt`` from 02_hierarchical_training.ipynb
         (ResNet3DHeads with head_bin/head_hier/head_path). Uses the exact manuscript
         soft cascade P(pattern) = P(ILD) x P(branch|ILD) x P(pattern|branch).
      2. Hierarchical: ``hierarchical.pth`` (HierarchicalEncoder3D with binary_head etc.)
      3. Legacy: encoder_weights (Med3DPathologyEncoder3D) + softmax_weights (separate head)

    Returns uint8 volume (Z,Y,X) with 6-class labels (0=Normal, 1-5=pathology).
    Voxel maps use plain argmax after count-weighted voting and a median filter (k=3).
    When ``cascade_stats`` is provided, it is filled with pathology_fraction,
    mean_ild_prob, patient_binary_ild from the app's exploratory dual-threshold rule,
    plus the detected checkpoint kind and cascade rule.
    """
    ct_norm = np.asarray(ct_norm, dtype=np.float32)
    lung_mask = (np.asarray(lung_mask) > 0.5).astype(np.float32)
    if ct_norm.ndim != 3:
        raise ValueError(f"Expected ct_norm (D,H,W), got {ct_norm.shape}")

    effective_max_patches = _resolve_max_patches(max_patches)
    # Notebook parity (01_hierarchical_ild): periodic CUDA cleanup during long Softmax.
    cleanup_every = _env_int("ILD_INFER_CLEANUP_EVERY", 64)
    if effective_max_patches < _INFER_MAX_PATCHES:
        logger.warning(
            "Softmax max_patches=%d < published OP %d - incomplete lung coverage "
            "can lower recall/precision; use full %d for clinical uploads",
            effective_max_patches,
            _INFER_MAX_PATCHES,
            _INFER_MAX_PATCHES,
        )
    logger.info(
        "Softmax cascade start: max_patches=%d cleanup_every=%d device=%s "
        "decision=path_frac>=%.3f OR mean_ild>=%.2f",
        effective_max_patches,
        cleanup_every,
        device,
        CASCADE_PATH_THRESH,
        CASCADE_PROB_THRESH,
    )

    def _run(device_name: str) -> np.ndarray:
        # Detect checkpoint type before loading the model.
        is_paper = bootstrap.is_paper_deployment_checkpoint(encoder_weights)
        ckpt = torch.load(str(encoder_weights), map_location="cpu", weights_only=False)
        is_hierarchical = isinstance(ckpt, dict) and any(
            k in ckpt.get("model", ckpt) for k in ("binary_head.0.weight", "binary_head.1.weight")
        )
        del ckpt

        if is_paper:
            logger.info("Loading paper deployment checkpoint (ResNet3DHeads, 3-head soft cascade)")
            model = bootstrap.build_paper_hierarchical_model()
            bootstrap.load_paper_deployment_checkpoint(model, encoder_weights)
            model.to(device_name).eval()
            _infer = _paper_infer
            model_ref = model
            checkpoint_kind = "paper_deployment"
            cascade_rule = _PAPER_CASCADE_RULE
        elif is_hierarchical:
            logger.info("Loading HierarchicalEncoder3D checkpoint")
            model = bootstrap.HierarchicalEncoder3D()
            bootstrap.load_hierarchical_checkpoint(model, encoder_weights)
            model.to(device_name).eval()
            _infer = _hierarchical_infer
            model_ref = model
            checkpoint_kind = "hierarchical"
            cascade_rule = "binary x pathology (no branch factor; legacy app cascade)"
        else:
            logger.info("Loading legacy Med3DPathologyEncoder3D + separate head")
            if softmax_weights is None:
                raise FileNotFoundError("softmax_weights required for legacy checkpoint mode")
            encoder = bootstrap.Med3DPathologyEncoder3D()
            bootstrap.load_encoder_from_checkpoint(encoder, encoder_weights)
            head = bootstrap.build_softmax_head()
            bootstrap.load_softmax_head_from_checkpoint(
                head, softmax_weights, encoder_ckpt=encoder_weights
            )
            encoder.to(device_name).eval()
            head.to(device_name).eval()
            _infer = _legacy_infer
            model_ref = (encoder, head)
            checkpoint_kind = "legacy"
            cascade_rule = "6-class Softmax argmax"

        d, h, w = ct_norm.shape
        pd, ph, pw = patch_size
        vote = np.zeros((_NUM_CLASSES, d, h, w), dtype=np.float32)
        weight = np.zeros((d, h, w), dtype=np.float32)

        coords = np.argwhere(lung_mask > 0.5)
        if len(coords) == 0:
            if cascade_stats is not None:
                cascade_stats.clear()
                cascade_stats.update(
                    {
                        "pathology_fraction": 0.0,
                        "mean_ild_prob": 0.0,
                        "patient_binary_ild": 0,
                        "decision_rule": (
                            f"path_frac>={CASCADE_PATH_THRESH} OR "
                            f"mean_ild_prob>={CASCADE_PROB_THRESH}"
                        ),
                        "checkpoint_kind": checkpoint_kind,
                        "cascade_rule": cascade_rule,
                    }
                )
            return np.zeros((d, h, w), dtype=np.uint8)

        z0, y0, x0 = coords.min(axis=0)
        z1, y1, x1 = coords.max(axis=0) + 1
        zs = list(range(max(0, z0 - pd // 2), max(1, min(d, z1) - pd + 1), stride[0])) or [0]
        ys = list(range(max(0, y0 - ph // 2), max(1, min(h, y1) - ph + 1), stride[1])) or [0]
        xs = list(range(max(0, x0 - pw // 2), max(1, min(w, x1) - pw + 1), stride[2])) or [0]

        processed = 0
        with torch.no_grad():
            for oz in tqdm(zs, desc="Softmax patches", leave=False):
                for oy in ys:
                    for ox in xs:
                        if processed >= effective_max_patches:
                            break
                        lung_crop = _extract_patch(lung_mask, (oz, oy, ox), patch_size)
                        if float(lung_crop.mean()) < _MIN_PATCH_LUNG_FRAC_CLS:
                            continue
                        patch = _extract_patch(ct_norm, (oz, oy, ox), patch_size)
                        proba = _infer(patch, model_ref, device_name)
                        dd, hh, ww = lung_crop.shape
                        inside = lung_crop > 0.5
                        for c in range(_NUM_CLASSES):
                            vote[c, oz : oz + dd, oy : oy + hh, ox : ox + ww][inside] += float(proba[c])
                        weight[oz : oz + dd, oy : oy + hh, ox : ox + ww][inside] += 1.0
                        processed += 1
                        if (
                            cleanup_every > 0
                            and device_name.startswith("cuda")
                            and processed % cleanup_every == 0
                        ):
                            torch.cuda.empty_cache()

        mask = np.zeros((d, h, w), dtype=np.uint8)
        inside = lung_mask > 0.5
        if inside.any():
            probs = vote[:, inside] / np.maximum(weight[inside], 1e-6)
            mask[inside] = np.argmax(probs, axis=0).astype(np.uint8)
            mean_ild_prob = float(np.mean(1.0 - probs[0]))
            path_frac = float(np.mean(mask[inside] > 0))
        else:
            mean_ild_prob = 0.0
            path_frac = 0.0

        if _VOL_SMOOTH_SIZE >= 2:
            mask = _smooth_volume_labels(mask, lung_mask, size=_VOL_SMOOTH_SIZE)
            if inside.any():
                path_frac = float(np.mean(mask[inside] > 0))

        if cascade_stats is not None:
            cascade_stats.clear()
            cascade_stats.update(
                {
                    "pathology_fraction": path_frac,
                    "mean_ild_prob": mean_ild_prob,
                    "patient_binary_ild": patient_cascade_binary(path_frac, mean_ild_prob),
                    "decision_rule": (
                        f"path_frac>={CASCADE_PATH_THRESH} OR "
                        f"mean_ild_prob>={CASCADE_PROB_THRESH}"
                    ),
                    "checkpoint_kind": checkpoint_kind,
                    "cascade_rule": cascade_rule,
                }
            )

        logger.info(
            "Softmax cascade: processed=%d lung_voxels=%d path_frac=%.4f mean_ild=%.4f patient_bin=%s",
            processed,
            int(inside.sum()),
            path_frac,
            mean_ild_prob,
            cascade_stats.get("patient_binary_ild") if cascade_stats else "n/a",
        )
        del model_ref
        gc.collect()
        return mask.astype(np.uint8)

    try:
        return _run(device)
    except (RuntimeError, torch.cuda.CudaError) as exc:
        if device.startswith("cuda") and _is_cuda_runtime_failure(exc):
            logger.warning("CUDA softmax inference failed (%s); retrying on CPU", exc)
            try:
                torch.cuda.empty_cache()
            except Exception:
                pass
            return _run("cpu")
        raise


def _paper_infer(
    patch: np.ndarray, model: torch.nn.Module, device_name: str
) -> np.ndarray:
    """Paper deployment inference: 3 heads -> manuscript soft cascade -> 6-class proba."""
    tensor = torch.from_numpy(patch).unsqueeze(0).unsqueeze(0).float().to(device_name)
    with torch.no_grad():
        out = model(tensor)
        bin_p = F.softmax(out["bin"], dim=1)[:, 1]  # P(ILD)
        hier_p = F.softmax(out["hier"], dim=1)
        path_p = F.softmax(out["path"], dim=1)
    proba = paper_cascade_probs(
        bin_p.cpu().numpy(), hier_p.cpu().numpy(), path_p.cpu().numpy()
    )[0]
    return proba.astype(np.float32)


def _hierarchical_infer(
    patch: np.ndarray, model: torch.nn.Module, device_name: str
) -> np.ndarray:
    """Run HierarchicalEncoder3D on a single patch, return 6-class proba."""
    tensor = torch.from_numpy(patch).unsqueeze(0).unsqueeze(0).float().to(device_name)
    feat = model.extract_features(tensor)

    # Binary head: Normal (0) vs ILD (1-5)
    bin_logits = model.binary_head(feat)
    bin_proba = F.softmax(bin_logits, dim=1)  # [1, 2] -> [Normal, ILD]
    p_ild = float(bin_proba[0, 1].item())

    # Path head: 5-class pathology (only meaningful when ILD)
    path_logits = model.path_head(feat)
    path_proba = F.softmax(path_logits, dim=1)[0]  # [5]

    # Build 6-class probability: [Normal, Emphysema, Fibrosis, GGO, Micronodules, Consolidation]
    proba_6 = np.zeros(6, dtype=np.float32)
    proba_6[0] = 1.0 - p_ild  # Normal = not ILD
    proba_6[1:6] = path_proba.cpu().numpy() * p_ild  # scale pathology by ILD probability
    return proba_6


def _legacy_infer(
    patch: np.ndarray, model_ref: Tuple[torch.nn.Module, torch.nn.Module], device_name: str
) -> np.ndarray:
    """Run legacy Med3DPathologyEncoder3D + separate head."""
    encoder, head = model_ref
    tensor = torch.from_numpy(patch).unsqueeze(0).unsqueeze(0).float().to(device_name)
    feat = encoder(tensor)
    return F.softmax(head(feat), dim=1).cpu().numpy()[0]
