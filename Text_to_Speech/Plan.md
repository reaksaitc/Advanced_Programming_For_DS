# Remaining Work and Research Plan

## Immediate verification

- Complete any browser checks marked unverified in Update.md: actual waveform/playback and download, reference preview, persistence/replay/delete/clear behavior, and desktop/tablet/mobile layouts.
- Retain one downloaded output as a manual regression example. Avoid repeated GPU smoke runs when a cached WAV is sufficient.
- Investigate the upstream tokenizer-regex warning in an isolated environment against the exact pinned tokenizer. Compare token IDs and known prompts before considering a configuration change; do not modify the working tokenizer in deployment without evidence.

## Speech quality

- Prioritize Khmer pronunciation, omitted words, inaccurate content and termination behavior. Curate documented failure cases and verify transcriptions with Khmer speakers.
- Expand evaluation beyond the four-sample preliminary CER measurement with a representative, held-out set and a specified Khmer text normalization protocol.
- Design consented human listening evaluation for intelligibility and MOS. Define a separate speaker-similarity protocol before making voice cloning quality claims.
- Treat validation/test token losses and subjective observations separately from speech accuracy and naturalness.

## Dataset quality and reproducibility

- Recover and version the original dataset preparation code and split manifests. Verify any transcription-grouped splitting claims before documenting them as fact.
- Audit speaker overlap; develop speaker-disjoint splits and assess duplicate/near-duplicate transcriptions, noisy audio and transcription alignment.
- Document source selection, licensing, speaker permissions, audio handling and Khmer normalization. Preserve provenance and avoid inventing preprocessing details.
- Broaden speaker/text coverage only after quality and licensing review. Keep evaluation material isolated from training.

## Engineering improvements

- Add durable, focused browser regression tests once suitable tooling is available; cover storage failure/quota handling, Strict Mode, source replacement and keyboard interaction.
- Consider IndexedDB metadata-only listing and lazy blob reads if the current bounded 20-entry history becomes insufficient. Cross-tab history synchronization is optional; no database server is planned.
- Add an explicit initialization retry workflow only if operational use requires it, with model cleanup and concurrency tests to prevent overlapping GPU loads.
- Consider a cancellable job protocol if request cancellation must stop already-running generation. The current synchronous model call deliberately remains unchanged.
- Review optional dependency peer warnings in a separate maintenance task. Do not upgrade the working application solely to silence warnings.
- For public hosting, separately design authentication, request limits, TLS, abuse prevention, retention and privacy controls. Current Compose deployment is loopback-only.

## Model optimization after evaluation

- Preserve FP32 until numerical stability is demonstrated. FP16 previously failed at checkpoint 525; quantization or precision changes require explicit approval.
- Profile only against a defined need and evaluation protocol. Avoid repeated model benchmarking without a decision it will inform.
- Evaluate sampling/termination changes, improved training data, longer training or alternative tuning methods in isolated experiments, preserving the current working checkpoint and cache.
- Record tradeoffs in latency, VRAM, pronunciation, content fidelity and speaker characteristics before adopting an optimization.

## Release discipline

- Do not retrain, publish model weights, delete checkpoints/cache volumes or push to GitHub as part of routine application maintenance.
- Complete base-model/audio-component/dataset license review before making the model public or redistributing derived weights.
- Keep research results and personal acknowledgments in README.md; retain a focused product interface.
