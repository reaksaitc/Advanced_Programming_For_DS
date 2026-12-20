# KhmerVoice AI

**A focused Khmer speech studio with reference-conditioned voice synthesis.**

KhmerVoice AI turns short Khmer text into downloadable speech using a fine-tuned Spark-TTS 0.5B model. A Next.js interface connects to a GPU-backed FastAPI service, with local generation history and a real audio waveform.

> Experimental research model. Pronunciation and content accuracy remain limited. Listen to generated speech before using or sharing it; the project does not claim production-grade speech accuracy or verified speaker similarity.

## Demo and features

Open **http://localhost:8080** after deployment. The studio supports:

- Text to Speech with a default Khmer reference voice, without an upload.
- Voice Cloning with a temporary WAV recording, preview, duration/size validation and explicit permission acknowledgement.
- Up to 200 Unicode code points of input, rotating Khmer examples and clear error messages.
- A real WaveSurfer waveform, playback/restart, pointer and keyboard seeking, volume/mute and WAV download, with a native fallback.
- Actual elapsed generation time and a compact engine readiness indicator.
- Browser-local IndexedDB history: replay, download, delete and confirmed clearing, bounded to 20 clips and 50 MB.

No project screenshots or evaluation plots were supplied in the existing application assets. The live studio is the demo; no research figures or screenshots have been fabricated. Browser verification status is recorded in [Update.md](Update.md).

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.5.3, React 19.3.1, TypeScript |
| Styling | Tailwind CSS 4.3.3, shadcn/ui, Lucide React; Ocean Teal theme |
| Audio interface | WaveSurfer.js 8.1.2, native HTML audio |
| Local history | IndexedDB; generated audio blobs only |
| API | FastAPI, Python 3.11 in Docker |
| Inference | PyTorch 2.6.0, Transformers 4.57.6, Hugging Face Hub |
| Audio | Original Spark-TTS BiCodec/Wav2Vec2 components, SoundFile |
| Deployment | Docker Compose, standalone production Next.js, NVIDIA GPU |
| Typography | Geist, Noto Sans Khmer, Geist Mono |

## System architecture

```mermaid
flowchart TD
    User[User: Khmer text and optional reference WAV] --> UI[Speech Studio / Next.js]
    UI <--> History[(Browser IndexedDB: generated clips only)]
    UI --> Proxy[Same-origin /api proxy]
    Proxy --> API[FastAPI: validation and readiness]
    Private[Private Hugging Face checkpoint: pinned revision] --> Cache[(Persistent hf_cache volume)]
    Cache --> Load[Managed startup initialization]
    Load --> LLM[Qwen2 language model / GPU / FP32]
    Reference[Default reference or temporary uploaded recording] --> Features[Wav2Vec2 feature extraction]
    Features --> Tokens[BiCodec: global voice tokens]
    Tokens --> DefaultCache[Default voice tokens cached in process]
    DefaultCache --> Prompt[Existing reference-conditioned prompt]
    Tokens --> Prompt
    API --> Prompt
    Prompt --> LLM
    LLM --> Semantic[Generated semantic audio tokens]
    Semantic --> Decode[BiCodec waveform reconstruction / CPU]
    Tokens --> Decode
    Decode --> WAV[16 kHz PCM 16-bit WAV]
    WAV --> UI
    UI --> Wave[Real decoded waveform and playback]
```

The server preloads components in a managed background task, so the HTTP API remains responsive during initialization. Loading and generation use locks; requests cannot start parallel GPU generation. Only the default reference's extracted global tokens are cached, keyed by resolved path, size and modification time. Each custom recording is independently encoded and removed with its temporary directory after the request.

Browser requests use `/api/health`, `/api/ready` and `/api/generate`. The Next.js server forwards only these endpoints to `API_INTERNAL_URL`, which is `http://backend:8000` inside Compose. Private repository authentication is provided only to the backend at runtime.

## Model architecture

| Property | Value |
|---|---|
| Base model | Spark-TTS 0.5B |
| Language model | Qwen2 |
| Trainable parameters | 506,634,112 |
| Fine-tuning method | Full fine-tuning |
| Training precision | FP32 |
| Inference precision | FP32 |
| Training GPU | NVIDIA Tesla T4 |
| Deployment GPU | NVIDIA RTX 4050 Laptop GPU, 6 GB VRAM |
| Audio decoder | BiCodec |
| Feature extraction | Wav2Vec2 |
| Audio sample rate | 16,000 Hz |
| Selected checkpoint | 600 (`step-000600`) |
| Private model repository | `reaksaitc/Khmer-Spark-TTS` |
| Pinned revision | `641ca51eecfdf681dadf708df9147b6ebf89edc9` |

Reference-conditioned synthesis uses the original audio tokenizer to extract 32 global voice tokens from a recording. These tokens condition the existing text-to-speech prompt. The language model generates semantic audio tokens; the original BiCodec decoder combines them with the global voice representation to reconstruct speech.

The implementation retains FP32, the original tokenizer/prompt format and semantic extraction, CPU audio components, sampling defaults (`temperature=0.8`, `top_k=50`, `top_p=0.95`, `max_new_tokens=1024`), EOS `151645` and padding `151643`. No quantization, retraining or new model benchmarking was performed for the application implementation.

## Training datasets

Dataset sources supplied for this project:

- [rinabuoy/khmer-speech-dataset](https://huggingface.co/datasets/rinabuoy/khmer-speech-dataset)
- [djsamseng/openslr-khmer-tts-asr](https://huggingface.co/datasets/djsamseng/openslr-khmer-tts-asr)

| Split | Samples |
|---|---:|
| Training | 4,410 |
| Validation | 236 |
| Testing | 260 |
| Total | 4,906 |

These are the project's prepared sample counts, not the complete upstream dataset sizes. The available workspace does not include the preparation notebook or a verifiable split manifest. Specific filtering, normalization and transcription-grouped splitting procedures therefore cannot be reconstructed or asserted here. Speaker overlap between splits was reported; the evaluation should not be interpreted as a speaker-disjoint generalization result.

## Training configuration

The following configuration and measurements were supplied by the project owner; they were not regenerated during application implementation.

| Parameter | Value |
|---|---|
| Training steps | 600 |
| Batch size | 1 |
| Gradient accumulation | 8 |
| Effective batch size | 8 |
| Initial learning rate | 5e-5 |
| Optimizer | AdamW 8-bit |
| Scheduler | Linear |
| Warmup steps | 20 |
| Maximum training sequence length | 1536 |
| Completion-only loss | Enabled |
| Gradient checkpointing | Enabled |
| Precision | FP32 |

## Checkpoint comparison

| Checkpoint | Validation loss | Perplexity |
|---|---:|---:|
| 475 | 5.410096 | 223.653095 |
| 525 | 5.394146 | 220.114187 |
| 575 | 5.385817 | 218.288384 |
| 600 | 5.384209 | 217.937577 |

Checkpoint 600 was selected for its lowest observed validation loss, together with preliminary subjective listening. The decreasing validation loss is an observation across these four checkpoints; it does not establish naturalness, intelligibility or speaker similarity.

## Final evaluation

| Metric | Result |
|---|---:|
| Validation loss | 5.384209 |
| Test loss | 5.396530 |
| Validation perplexity | 217.937577 |
| Test perplexity | 220.639396 |
| Test-validation loss gap | 0.012321 |
| Preliminary CER | 64.35% |

Test loss was evaluated on **260 held-out samples**. The close validation and test losses describe token prediction performance on those splits, with the reported speaker overlap limitation.

The preliminary Character Error Rate used only **four manually transcribed generated test samples**, with **148 character errors across 230 reference characters** (`148 / 230 × 100 ≈ 64.35%`). This very small sample is a limited speech accuracy measurement and is not a comprehensive or representative benchmark.

## Observations and limitations

- Validation loss decreased across the evaluated checkpoints, with checkpoint 600 lowest among those measured.
- Validation and test losses were close, but preliminary CER remains high and Khmer pronunciation needs improvement.
- Generated speech can omit words or contain inaccurate content. Excessively long output or premature termination can occur.
- Speaker overlap exists between the dataset splits. Formal MOS and speaker-similarity evaluations were not performed.
- FP16 previously caused numerical instability at checkpoint 525. Deployment stays in FP32.
- An empty cache introduces initial model download overhead; cached weights and loaded components are reused for subsequent requests. Startup still takes time to load components and encode the default recording.
- Upstream Transformers emits a tokenizer-regex warning for the cached tokenizer. Its tokenizer configuration remains unchanged to preserve the established inference behavior; a separate controlled compatibility study is needed before altering it.
- Browser history is local to an origin/profile, is not synchronized, and can be evicted or cleared by the browser. Download clips that must be retained. Storage failure does not prevent speech generation or WAV download.
- Closing a page aborts its HTTP request. It cannot guarantee cancellation of GPU work already running in the synchronous backend; the generation gate remains occupied until that work finishes.
- This local deployment has no public-service authentication, rate-limit system or job queue. Compose binds host ports to loopback. Public hosting requires a separate deployment/security design.

## Installation and deployment

### Requirements

- Docker Desktop with Linux containers/WSL2 on Windows, and a current Docker Compose supporting GPU reservations.
- An NVIDIA GPU supported by GPU-enabled Docker, current NVIDIA drivers and sufficient free VRAM. The existing target is an RTX 4050 Laptop GPU with 6 GB.
- Access to the private Hugging Face repository and a read-scoped Hugging Face token authorized for it.
- The default recording at `outputs/reference.wav`: a valid WAV recording, no longer than 30 seconds.
- Internet access for the initial container build, configured Google fonts and any model components absent from cache. An existing `hf_cache` is reused; do not remove it to troubleshoot startup.

### Environment configuration

Keep the existing project-root `.env`. For a new installation, create it locally with the following placeholders; replace only `HF_TOKEN` with your authorized read token:

```dotenv
HF_TOKEN=<your-private-hugging-face-read-token>
HF_MODEL_ID=reaksaitc/Khmer-Spark-TTS
HF_MODEL_REVISION=641ca51eecfdf681dadf708df9147b6ebf89edc9
BASE_MODEL_ID=unsloth/Spark-TTS-0.5B
TTS_DEVICE=auto
BACKEND_PORT=8000
FRONTEND_PORT=8080
```

Do not commit `.env`, place tokens in frontend variables or browser requests, or pass tokens as Docker build arguments. `.dockerignore` excludes environment files from both build contexts. The frontend service receives only its internal backend URL and never receives the private model token.

### Production launch

From `D:/Advanced_Programming/Text_to_Speech`:

```bash
docker compose up -d --build
```

| Service | URL |
|---|---|
| Speech Studio | http://localhost:8080 |
| Backend liveness | http://localhost:8000/health |
| Backend readiness | http://localhost:8000/ready |
| Interactive API docs | http://localhost:8000/docs |

The frontend uses a multi-stage standalone Next.js production image and runs as a non-root user. The backend retains its GPU-enabled dependencies and Spark-TTS source revision. The `hf_cache` volume is mounted at `/cache/huggingface`; the default voice is mounted read-only at `/voices/reference.wav`.

Container health checks test service liveness so the studio can show initialization progress while the model loads. `/ready` separately returns HTTP 503 during initialization/error and 200 once initialized, including while a generation is in progress. Its `ready` field indicates whether another generation can start; `initialized` indicates whether components are loaded.

Do not use `docker compose down -v` or prune Docker volumes unless intentionally removing the model cache. Ordinary container rebuilds/recreation preserve that volume.

### Local frontend development

With the backend running on port 8000 and existing frontend dependencies installed:

```bash
cd frontend
npm run dev -- --port 8080
```

Stop the production **frontend service only** first if it occupies port 8080 (`docker compose stop frontend` from the root). Keep the backend running to avoid reloading the model. The development proxy defaults to `http://127.0.0.1:8000`; `API_INTERNAL_URL` is a server-only override. No public API URL or Hugging Face token is required in the frontend.

### API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API identity |
| GET | `/health` | Liveness and engine state |
| GET | `/ready` | Initialization readiness: 200 or 503 |
| POST | `/generate` | Multipart `text`, optional `reference_audio`, and `reference_permission=true` for custom recordings |

The response is `audio/wav` with a download filename, `X-Generation-Seconds` and `X-Audio-Duration` headers. Generation timing excludes startup, HTTP upload and initial model loading; it includes request-specific voice extraction, inference, decoding and WAV serialization. HTTP 400/413 indicate invalid input, 429 an occupied engine, 503 an unavailable engine and 500 a generation failure. The proxy returns 502/504 for unavailable/interrupted upstream requests.

### Usage

1. Wait for **Engine ready**.
2. Enter Khmer text or choose an example.
3. Use Text to Speech, or choose Voice Cloning and upload a permitted WAV recording (maximum 10 MB and 30 seconds). Preview it and acknowledge permission.
4. Generate once; elapsed time is shown while the request runs.
5. Listen, seek, adjust volume and download the WAV. Review prior outputs through History.

### Troubleshooting

| Symptom | Check |
|---|---|
| Preparing engine | Query `/health`; cached startup still loads model/audio components. No percentage progress is fabricated. |
| Engine needs attention | Check `docker compose logs --tail 80 backend`, private repository access, pinned cache and default reference file. Restart only after fixing the cause. |
| GPU unavailable/out of memory | Verify Docker GPU support and close unrelated GPU-heavy applications. Keep FP32 and avoid multiple backend worker processes. |
| History unavailable | Browser IndexedDB/storage may be blocked or full. Generation and downloads still work. |
| Waveform fallback | Check the browser console's WaveSurfer error. Native playback and download remain available; invalid audio or blocked decoding must be diagnosed rather than hidden. |
| Port conflict | Stop the duplicate frontend process/service; the production frontend uses port 8080. |
| Frontend cannot reach API | Check both Compose services and the frontend's server-only `API_INTERNAL_URL`. A browser must not use the Docker hostname directly. |
| First build cannot fetch fonts | Allow the configured Google Fonts requests during the build; fonts are served by Next.js after building. |

### Necessary validation

```bash
cd frontend
npx tsc --noEmit
npx eslint src --max-warnings 0
npm run build
```

On Windows with PowerShell script execution disabled, use `npx.cmd`/`npm.cmd`. From the root, validate Compose without printing resolved secrets:

```bash
docker compose config --quiet
docker compose ps
```

See [Update.md](Update.md) for the checks actually executed, and [Plan.md](Plan.md) for remaining engineering and research work.

## Model availability and licensing

The model repository is **private** and has not been published by this implementation. Redistribution and public model availability remain subject to review of the base model, audio component and dataset licenses and any applicable recording permissions. No blanket license for the combined weights or training data is asserted here. Review the upstream dataset cards linked above and the [SparkAudio Spark-TTS repository](https://github.com/SparkAudio/Spark-TTS) before redistributing artifacts.

## Developer and acknowledgments

- **Developer:** DIN REAKSA
- **Institution:** Institute of Technology of Cambodia
- **Project area:** Data Science and Artificial Intelligence

Acknowledgments: SparkAudio for Spark-TTS and the audio components; Unsloth for model tooling/distribution; Hugging Face for model/dataset infrastructure; and the contributors to the Khmer speech datasets.
