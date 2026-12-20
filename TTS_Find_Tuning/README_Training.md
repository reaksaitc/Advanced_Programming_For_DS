# Khmer Spark-TTS — Full Fine-Tuning

An experimental Khmer text-to-speech (TTS) project that adapts Spark-TTS 0.5B to Khmer using full language-model fine-tuning. The training notebook covers data preparation, discrete audio tokenization, resumable training, checkpoint evaluation, and private model publication. The separately developed **KhmerVoice AI** application demonstrates reference-conditioned speech generation through a Next.js frontend and FastAPI backend.

**Developer:** DIN REAKSA · Institute of Technology of Cambodia

## 1. Objectives

- Adapt an open-weight speech generation model to Khmer text.
- Construct a reproducible prompt–completion dataset from two Khmer speech sources.
- Fine-tune all language-model parameters while keeping the original audio codec fixed.
- Recover training across Google Colab runtime interruptions using verified checkpoints.
- Compare checkpoints, evaluate held-out data, and prepare the selected model for local GPU inference.

## 2. Notebook and workflow

[Khmer_TTS_Find_Tuning.ipynb](Khmer_TTS_Find_Tuning.ipynb) is the final 62-cell Colab notebook. The GitHub copy retains the original cell source and removes saved outputs, execution counts, and transient metadata to avoid distributing embedded audio or authentication-session output. The measured results below were taken from the original executed notebook.

| Notebook cells (1-based positions) | Purpose |
|---|---|
| 1–9 | Project setup, dependencies, model and codec initialization, dataset inspection and token validation |
| 10–15 | Resumable audio tokenization, sample-ID repair, dataset grouping and final split |
| 16–41 | Trainer setup, training segments, recovery, checkpoint verification and completion at step 600 |
| 42–49 | Validation loss, generation comparison and targeted stability checks |
| 50–57 | Held-out evaluation, generation, manual transcription and CER |
| 58–62 | Authentication, private inference-file upload, verification and model card |

**Note:** This notebook records an iterative research workflow, including superseded splitting and recovery cells. It is not intended to be executed blindly with “Run all”. Some cells require checkpoints or dataset caches from earlier sessions; the final cells perform remote writes to the author's private model repository.

## 3. Model architecture

| Component | Configuration |
|---|---|
| Base model | [unsloth/Spark-TTS-0.5B](https://huggingface.co/unsloth/Spark-TTS-0.5B) |
| Language model | Qwen2 |
| Trainable language-model parameters | 506,634,112 |
| Fine-tuning | Full fine-tuning, not LoRA |
| Audio tokenizer / decoder | Original Spark-TTS BiCodec |
| Audio feature extraction | Wav2Vec2 |
| Audio sample rate | 16,000 Hz |
| Training precision | FP32 |
| Training GPU | NVIDIA Tesla T4 (Google Colab) |

```mermaid
flowchart TD
    A[Khmer text] --> C[Reference-conditioned prompt]
    B[Reference audio] --> D[Wav2Vec2 and BiCodec]
    D --> E[Global voice tokens]
    E --> C
    C --> F[Fine-tuned Qwen2 language model]
    F --> G[Generated semantic audio tokens]
    E --> H[Original BiCodec decoder]
    G --> H
    H --> I[16 kHz speech waveform]
```

During training, Khmer text and global voice tokens form the prompt. The target completion contains semantic audio tokens and the end-of-sequence token. Completion-only loss trains the language model to predict the speech representation rather than the prompt. The original audio components are used for tokenization and reconstruction, not fine-tuned.

## 4. Dataset preparation

| Source | Samples used |
|---|---:|
| [Khmer Speech Dataset](https://huggingface.co/datasets/rinabuoy/khmer-speech-dataset) | 2,000 |
| [OpenSLR Khmer TTS ASR](https://huggingface.co/datasets/djsamseng/openslr-khmer-tts-asr) | 2,906 |
| **Total** | **4,906** |

The first source is a selected 2,000-sample subset, not a claim about the full upstream dataset size. Audio is processed using the original codec at its target sample rate. The notebook validates audio tokens against the language-model vocabulary and maintains a resumable tokenization cache.

### Final split

| Split | Khmer Speech | OpenSLR | Total | Share |
|---|---:|---:|---:|---:|
| Train | 1,799 | 2,611 | 4,410 | 89.89% |
| Validation | 96 | 140 | 236 | 4.81% |
| Test | 105 | 155 | 260 | 5.30% |
| **Total** | **2,000** | **2,906** | **4,906** | **100%** |

The final split uses 4,507 normalized transcription groups with selected split seed `3471`. Identical normalized transcriptions are kept within the same split; the notebook checks that no exact normalized transcription overlaps across splits. Both sources are represented in every split. Speaker and paragraph overlap are allowed, so this is not a speaker-independent evaluation.

## 5. Training configuration

| Setting | Value |
|---|---|
| Training steps | 600 |
| Per-device batch size | 1 |
| Gradient accumulation | 8 |
| Effective batch size | 8 |
| Initial learning rate | 5e-5 |
| Optimizer | AdamW 8-bit |
| Scheduler | Linear |
| Warmup steps | 20 |
| Model context configuration | 2,048 |
| Trainer maximum sequence length | 1,536 |
| Training seed | 3407 |
| Completion-only loss | Enabled |
| Gradient checkpointing | Enabled |
| Precision | FP32 |

The original run was resumed across Colab sessions. The final recovery resumed from checkpoint 525 and completed step 600. Backups for steps 575 and 600 passed SHA-256 verification. The final recovery session reported 726.4471 seconds; this is not the total training time.

## 6. Evaluation and checkpoint selection

### Validation comparison (236 samples)

| Checkpoint | Validation loss ↓ | Perplexity ↓ |
|---:|---:|---:|
| 475 | 5.410096 | 223.653095 |
| 525 | 5.394146 | 220.114187 |
| 575 | 5.385817 | 218.288384 |
| **600** | **5.384209** | **217.937577** |

Perplexity is calculated as `exp(loss)`. The values describe prediction of semantic audio tokens, not direct measures of speech naturalness or intelligibility.

Checkpoint 600 was selected because it achieved the lowest observed validation loss and was preferred in preliminary subjective listening. The improvement from step 575 was small (0.001608 loss). The selection does not establish statistically significant improvement in speech quality.

### Generation comparison

Five validation sentences were generated for each of three checkpoints with reference conditioning.

| Checkpoint | Mean audio duration (s) | Mean generation time (s) | Mean RTF | Token-limit hits |
|---:|---:|---:|---:|---:|
| 525 | 4.292 | 15.232 | 3.736 | 0/5 |
| 575 | 4.448 | 7.998 | 1.778 | 0/5 |
| 600 | 7.284 | 14.934 | 1.918 | 1/5 |

RTF is generation time divided by audio duration, averaged over samples. Timing is exploratory and may be affected by warm-up and generated length. In a targeted retest of the problematic sentence using three seeds, both checkpoints 575 and 600 reached EOS in all three trials, with no token-limit hits. This does not guarantee stability on unseen text.

### Final held-out evaluation

| Metric | Validation | Test |
|---|---:|---:|
| Samples | 236 | 260 |
| Loss | 5.384209 | 5.396530 |
| Perplexity | 217.937577 | 220.639396 |

Test–validation loss gap: **0.012321**. Similar token losses are encouraging, but do not demonstrate high-quality speech or speaker-independent generalization.

### Preliminary character error rate (CER)

Four generated test utterances were manually transcribed. Text was normalized using NFC and whitespace, punctuation, and selected invisible separators were removed before computing character-level edit distance.

| Sample | Character errors | Reference characters | CER |
|---:|---:|---:|---:|
| 1 | 30 | 36 | 83.33% |
| 2 | 14 | 61 | 22.95% |
| 3 | 28 | 33 | 84.85% |
| 4 | 76 | 100 | 76.00% |
| **Overall** | **148** | **230** | **64.35%** |

Overall CER = 148 / 230 × 100. This is a limited, preliminary estimate on four utterances, not the entire 260-sample test set. High CER indicates that pronunciation and content preservation still require substantial improvement.

## 7. Reproduction guide

1. Open the notebook in Google Colab and select a GPU runtime (the original run used a Tesla T4).
2. Mount Google Drive. Adjust `PROJECT_DIR` to your own storage location; the original notebook uses `/content/drive/MyDrive/ADV/TTS_Fine_Tuning`.
3. Review the setup cells and the recovery environment before installing dependencies. The final recovery used Transformers 4.57.6, Datasets 4.3.0, TRL 0.22.2, Unsloth 2026.12.9 and Hugging Face Hub 0.36.2.
4. For a fresh training run, initialize the model and codec, process the datasets, use the corrected normalized-transcription split, and initialize the trainer. Skip recovery cells that require the author's existing checkpoints.
5. For a resumed run, restore the original verified dataset and complete checkpoint (including optimizer, scheduler and trainer state). Follow the recovery cells appropriate to that checkpoint rather than re-running all training segments.
6. For evaluation, use the verified checkpoints and held-out split. Do not use the test set for model selection.
7. The final upload cells target the author's private Hugging Face repository. Skip them unless you intentionally want to publish your own authorized checkpoint to your own repository. Never embed access tokens in notebook source.

Expected Drive directories include `01_Datasets`, `02_Models`, `03_Training`, and `04_Evaluation`. Dataset caches, training checkpoints, and audio recordings are not distributed with this notebook. Reproduction requires downloading authorized upstream resources and rebuilding or restoring those artifacts.

## 8. Model publication and deployment

- Model: [reaksaitc/Khmer-Spark-TTS](https://huggingface.co/reaksaitc/Khmer-Spark-TTS) (private; authorized access required).
- Selected checkpoint: **600**.
- Pinned inference revision: `641ca51eecfdf681dadf708df9147b6ebf89edc9`.
- Ten inference files were uploaded and their sizes verified. The original BiCodec and Wav2Vec2 assets are required separately.

The local KhmerVoice AI demo uses Next.js, FastAPI, WaveSurfer, Docker Compose, CUDA and FP32 inference. It supports experimental default-voice TTS and reference-conditioned generation, audio preview, WAV playback/download, and local generation history. Deployment documentation belongs in the application README; this file documents the training notebook and research results.

## 9. Limitations and responsible use

- Experimental model with high preliminary CER; generated speech can omit or mispronounce words.
- Limited subjective listening and generation tests; no formal MOS or speaker-similarity evaluation.
- Speaker overlap between splits; unseen-speaker performance is not established.
- Occasional early termination or excessive generation length.
- FP16 inference at checkpoint 525 previously produced numerical instability; FP32 was retained for deployment.
- Use only reference recordings with the speaker's permission. Do not use synthesized audio for deception or unauthorized impersonation.
- The trained model remains private pending review of base-model and dataset redistribution terms. This repository does not grant additional rights to upstream datasets, voices, or model weights.

## 10. Acknowledgments

- [SparkAudio / Spark-TTS](https://github.com/SparkAudio/Spark-TTS)
- [Unsloth](https://github.com/unslothai/unsloth)
- Hugging Face and the Khmer speech dataset contributors
- Institute of Technology of Cambodia
