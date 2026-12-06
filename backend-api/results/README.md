# Results artifacts

The JSON files in this directory are **legacy experiment artifacts** from the earlier grouped 5-fold / bootstrap protocol. They are retained for reproducibility of that exploration, but they are **not** the results reported in the manuscript.

For the final paper numbers, use:

- `shared/config/model-metadata.json` → `evaluation` block
- Root `README.md` → Results section

The manuscript's primary evidence is the patient-disjoint 70/30 holdout (patch F1 0.587, AUC 0.690; conditional branch macro-F1 0.752, conditional terminal macro-F1 0.420). The `checkpoint_deployment.pt` used by the released app is a post-holdout refinement and its outputs are not independent held-out evidence.
