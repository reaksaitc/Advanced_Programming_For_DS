# KhmerVoice AI

**Khmer Text-to-Speech and Voice Cloning with Spark-TTS**

KhmerVoice AI is an AI-powered speech generation application that converts Khmer text into natural-sounding speech using a fine-tuned Spark-TTS 0.5B model.

The project demonstrates an end-to-end AI development workflow, from dataset preparation and model fine-tuning to application development and containerized deployment using Docker.

> This project is developed for educational and research purposes. Speech accuracy, pronunciation and naturalness remain areas for improvement.

---

## Table of Contents

- [1. Project Overview](#1-project-overview)
- [2. Features](#2-features)
- [3. Technology Stack](#3-technology-stack)
- [4. System Architecture](#4-system-architecture)
- [5. Project Structure](#5-project-structure)
- [6. Model Training](#6-model-training)
- [7. Model Evaluation](#7-model-evaluation)
- [8. Understanding Docker](#8-understanding-docker)
- [9. Docker in This Project](#9-docker-in-this-project)
- [10. Installation and Deployment](#10-installation-and-deployment)
- [11. Useful Docker Commands](#11-useful-docker-commands)
- [12. API Documentation](#12-api-documentation)
- [13. Troubleshooting](#13-troubleshooting)
- [14. Project Progress](#14-project-progress)
- [15. Future Improvements](#15-future-improvements)
- [16. Author and Acknowledgments](#16-author-and-acknowledgments)

---

## 1. Project Overview

### What is KhmerVoice AI?

KhmerVoice AI is a web-based application that allows users to generate Khmer speech from written text.

Users can generate speech using a default Khmer voice or provide an authorized reference recording to condition the generated voice.

### Project Objectives

- Fine-tune an open-source speech generation model for Khmer.
- Understand speech tokenization and audio reconstruction.
- Develop an AI inference service using FastAPI.
- Build an interactive web application using Next.js.
- Deploy an AI application using Docker and Docker Compose.
- Understand GPU integration and persistent model storage.

### Example

**Input**

> សួស្តី ខ្ញុំជានិស្សិតនៅវិទ្យាស្ថានបច្ចេកវិទ្យាកម្ពុជា។

**Output**

- Generated Khmer speech
- WAV audio format
- 16 kHz sampling rate
- Audio playback and download

---

## 2. Features

| Feature | Description |
|---|---|
| Khmer Text-to-Speech | Convert Khmer text into speech |
| Voice Cloning | Generate speech conditioned on an authorized reference recording |
| Default Voice | Generate speech without uploading audio |
| Audio Waveform | Visualize generated audio |
| Audio Playback | Play, pause, restart and seek |
| Audio Download | Download generated WAV files |
| Generation History | Store previous generations in the browser |
| GPU Acceleration | Execute model inference using NVIDIA CUDA |
| Model Caching | Reuse downloaded model weights |
| Engine Monitoring | Display model initialization and readiness |

### Application Limits

| Parameter | Value |
|---|---|
| Maximum input length | 200 Unicode code points |
| Reference audio format | WAV |
| Maximum reference size | 10 MB |
| Maximum reference duration | 30 seconds |
| Output sampling rate | 16 kHz |
| History capacity | 20 entries or 50 MB |

---

## 3. Technology Stack

| Category | Technology | Purpose |
|---|---|---|
| AI Model | Spark-TTS 0.5B | Speech generation |
| Machine Learning | PyTorch | Model training and inference |
| Model Training | Unsloth, TRL | Fine-tuning |
| Model Management | Hugging Face | Model storage and distribution |
| Audio Processing | BiCodec | Audio tokenization and reconstruction |
| Audio Features | Wav2Vec2 | Reference audio feature extraction |
| Backend | FastAPI | AI inference API |
| Backend Language | Python 3.11 | Application logic |
| Frontend | Next.js | Web application |
| Frontend Language | TypeScript | Frontend development |
| Styling | Tailwind CSS | User interface |
| Audio Visualization | WaveSurfer.js | Audio waveform |
| Local Storage | IndexedDB | Generation history |
| Containerization | Docker | Application packaging |
| Orchestration | Docker Compose | Multi-container management |
| GPU Computing | NVIDIA CUDA | Accelerated inference |

---

## 4. System Architecture

### Overall Architecture

```mermaid
flowchart TD
    A["User"] --> B["Next.js Frontend"]
    B --> C["FastAPI Backend"]
    C --> D["Text Processing"]
    C --> E["Reference Audio Processing"]
    E --> F["Wav2Vec2 and BiCodec"]
    F --> G["Global Voice Tokens"]
    D --> H["Fine-tuned Spark-TTS"]
    G --> H
    H --> I["Semantic Speech Tokens"]
    I --> J["BiCodec Decoder"]
    G --> J
    J --> K["Generated WAV Audio"]
    K --> B
```

### Speech Generation Process

| Step | Process | Description |
|---|---|---|
| 1 | Text Input | User enters Khmer text |
| 2 | Text Tokenization | Convert text into token IDs |
| 3 | Voice Extraction | Extract voice information from reference audio |
| 4 | Speech Generation | Predict semantic speech tokens |
| 5 | Audio Reconstruction | Convert speech tokens into waveform |
| 6 | Output | Return playable WAV audio |

### Model Components

#### Fine-tuned Language Model

The language model learns to generate speech tokens from Khmer text and reference voice information.

#### Global Tokens

Global tokens represent characteristics of the reference voice.

The project uses 32 global voice tokens.

#### Semantic Tokens

Semantic tokens represent speech content and its acoustic sequence.

#### BiCodec Decoder

The decoder combines global and semantic tokens to reconstruct the final audio waveform.

---

## 5. Project Structure

```text
Text_to_Speech/
│
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── main.py
│   ├── inference.py
│   └── requirements.txt
│
├── frontend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   ├── package-lock.json
│   ├── next.config.ts
│   ├── public/
│   └── src/
│       ├── app/
│       │   ├── api/
│       │   ├── page.tsx
│       │   ├── layout.tsx
│       │   └── globals.css
│       ├── components/
│       └── lib/
│
├── outputs/
│   └── reference.wav
│
├── .env
├── .gitignore
├── docker-compose.yml
└── README.md
```

### Important Files

| File | Responsibility |
|---|---|
| `backend/main.py` | FastAPI endpoints and application lifecycle |
| `backend/inference.py` | Model loading and speech generation |
| `backend/requirements.txt` | Python dependencies |
| `backend/Dockerfile` | Backend image configuration |
| `frontend/Dockerfile` | Frontend image configuration |
| `frontend/src/app/page.tsx` | Main application interface |
| `docker-compose.yml` | Container management |
| `.env` | Private environment configuration |
| `.dockerignore` | Exclude unnecessary files from Docker builds |
| `.gitignore` | Exclude private and unnecessary files from Git |
| `README.md` | Complete project documentation |

---

## 6. Model Training

### Base Model

- Model: Spark-TTS 0.5B
- Model source: [Unsloth Spark-TTS](https://huggingface.co/unsloth/Spark-TTS-0.5B)
- Fine-tuned model: [Khmer-Spark-TTS](https://huggingface.co/reaksaitc/Khmer-Spark-TTS)
- Training environment: Google Colab
- Training method: Full Language Model Fine-Tuning
- Precision: Float32
- GPU: NVIDIA Tesla T4

### Training Datasets

| Dataset | Source |
|---|---|
| Khmer Speech Dataset | [Hugging Face](https://huggingface.co/datasets/rinabuoy/khmer-speech-dataset) |
| OpenSLR Khmer TTS/ASR | [Hugging Face](https://huggingface.co/datasets/djsamseng/openslr-khmer-tts-asr) |

### Prepared Dataset Distribution

| Dataset Split | Samples |
|---|---:|
| Training | 4,410 |
| Validation | 236 |
| Testing | 260 |
| **Total** | **4,906** |

These figures represent the prepared project dataset.

Speaker overlap was reported between splits. The original split manifest is unavailable for independent verification.

### Training Configuration

| Hyperparameter | Value |
|---|---|
| Training steps | 600 |
| Batch size | 1 |
| Gradient accumulation | 8 |
| Effective batch size | 8 |
| Learning rate | 5e-5 |
| Optimizer | AdamW 8-bit |
| Learning rate scheduler | Linear |
| Warmup steps | 20 |
| Maximum sequence length | 1,536 |
| Gradient checkpointing | Enabled |
| Completion-only loss | Enabled |
| Precision | FP32 |

### Training Workflow

```mermaid
flowchart TD
    A["Khmer Speech Datasets"] --> B["Data Preparation"]
    B --> C["Audio Processing"]
    C --> D["BiCodec Tokenization"]
    D --> E["Training Sequence Construction"]
    E --> F["Spark-TTS Fine-Tuning"]
    F --> G["Checkpoint Evaluation"]
    G --> H["Selected Model"]
    H --> I["Hugging Face"]
    I --> J["Docker Deployment"]
```

---

## 7. Model Evaluation

### Checkpoint Comparison

| Checkpoint | Validation Loss | Perplexity |
|---|---:|---:|
| 475 | 5.410096 | 223.653095 |
| 525 | 5.394146 | 220.114187 |
| 575 | 5.385817 | 218.288384 |
| **600** | **5.384209** | **217.937577** |

Checkpoint 600 was selected because it achieved the lowest validation loss among the compared checkpoints, together with preliminary listening observations.

### Final Evaluation Results

| Metric | Result |
|---|---:|
| Validation loss | 5.384209 |
| Test loss | 5.396530 |
| Validation perplexity | 217.937577 |
| Test perplexity | 220.639396 |
| Test-validation loss gap | 0.012321 |
| Preliminary Character Error Rate | 64.35% |

### Character Error Rate

Character Error Rate measures the difference between the intended text and the transcription of generated speech.

$$
CER = \frac{S+D+I}{N} \times 100
$$

Where:

- **S** = Substitutions
- **D** = Deletions
- **I** = Insertions
- **N** = Total reference characters

The preliminary evaluation recorded 148 character errors across 230 reference characters.

$$
CER = \frac{148}{230}\times100 = 64.35\%
$$

Only four manually transcribed samples were used. A larger evaluation dataset is required to estimate overall speech accuracy reliably.

### Deployment Performance

An observed local generation produced the following results.

| Metric | Result |
|---|---:|
| Input length | 54 Unicode code points |
| Generation time | 30 seconds |
| Generated audio duration | Approximately 5 seconds |
| Sampling rate | 16 kHz |
| Audio format | WAV |
| Model precision | FP32 |
| Inference device | CUDA |

This is a single observed generation. Performance can vary depending on hardware, input length and generated speech length.

---

## 8. Understanding Docker

### 8.1 What is Docker?

Docker is a containerization platform that allows developers to package applications and their dependencies into portable environments.

It helps applications run consistently across compatible development and deployment environments.

### 8.2 Why Use Docker?

An AI application may require many dependencies, including Python, PyTorch, CUDA libraries, Node.js and audio processing tools.

Installing these dependencies manually can introduce compatibility problems.

| Without Docker | With Docker |
|---|---|
| Manual dependency installation | Automated image builds |
| Potential dependency conflicts | Isolated environments |
| Different machine configurations | Reproducible application environments |
| Multiple manual startup commands | Centralized service management |
| Difficult environment sharing | Shareable build configuration |
| Manual service networking | Compose networking |

### 8.3 When Should We Use Docker?

| Scenario | Recommendation |
|---|---|
| Small Python exercise | Optional |
| Jupyter Notebook experiment | Optional |
| Machine learning API | Recommended |
| Full-stack application | Recommended |
| Multiple connected services | Recommended |
| Team development | Recommended |
| Server deployment | Recommended |
| Reproducible AI environment | Recommended |

Docker is especially useful when an application has multiple services, complex dependencies or specific runtime requirements.

### 8.4 Core Docker Concepts

| Concept | Definition | Project Example |
|---|---|---|
| Dockerfile | Instructions for building an image | `backend/Dockerfile` |
| Image | Packaged application environment | Backend image |
| Container | An instance created from an image | `khmer-tts-backend` |
| Volume | Persistent Docker-managed storage | `hf_cache` |
| Bind Mount | Host file or directory shared with a container | `reference.wav` |
| Network | Communication between containers | Frontend and backend |
| Port | Application communication endpoint | 8080 and 8000 |
| Docker Compose | Multi-container application management | `docker-compose.yml` |
| Build Cache | Reusable build results | Previously installed dependencies |

### 8.5 Dockerfile vs Image vs Container

```mermaid
flowchart LR
    A["Dockerfile"] -->|"Build"| B["Docker Image"]
    B -->|"Create and Start"| C["Docker Container"]
```

| Dockerfile | Image | Container |
|---|---|---|
| Build instructions | Packaged environment | Application instance |
| Written by developers | Created by Docker build | Created from an image |
| Editable text file | Read-only image layers | Has a writable layer |
| Defines dependencies | Contains dependencies | Executes application processes |

One image can be used to create multiple containers.

### 8.6 Docker vs Python Virtual Environment

| Feature | Python `.venv` | Docker |
|---|---|---|
| Python dependency isolation | Yes | Yes |
| System libraries | Uses host system | Can package libraries |
| Node.js environment | Separate installation | Can be packaged |
| Operating system user-space isolation | No | Yes |
| Multi-service management | No | Docker Compose |
| Persistent volumes | No built-in equivalent | Yes |

Docker still depends on compatible host hardware, operating system support and GPU drivers.

---

## 9. Docker in This Project

### 9.1 Docker Architecture

```mermaid
flowchart TD
    A["User Browser"] -->|"localhost:8080"| B

    subgraph D["Docker Compose"]
        B["Frontend Container"]
        C["Backend Container"]
        E[("Hugging Face Cache Volume")]

        B -->|"backend:8000"| C
        E -->|"Model Weights"| C
    end

    F["NVIDIA GPU"] --> C
    G["Reference WAV"] -->|"Read-only mount"| C
    C -->|"Generated WAV"| B
```

### 9.2 Docker Services

The application contains two main services.

| Property | Frontend | Backend |
|---|---|---|
| Service | `frontend` | `backend` |
| Container | `khmer-tts-frontend` | `khmer-tts-backend` |
| Runtime | Node.js 22 | Python 3.11 |
| Framework | Next.js | FastAPI |
| Port | 8080 | 8000 |
| GPU required | No | Yes |
| Responsibility | User interface | Speech generation |

### 9.3 Backend Dockerfile

The backend Dockerfile prepares the AI inference environment.

Important instructions include:

```dockerfile
FROM python:3.11-slim-bookworm

WORKDIR /app

ENV HF_HOME=/cache/huggingface

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

This is a simplified excerpt. The complete Dockerfile also installs GPU-enabled PyTorch, Spark-TTS source code and system dependencies.

#### Dockerfile Instructions

| Instruction | Purpose | Execution |
|---|---|---|
| `FROM` | Select base image | Build |
| `WORKDIR` | Set working directory | Build and runtime configuration |
| `ENV` | Define environment variables | Build and runtime configuration |
| `RUN` | Execute installation commands | Build |
| `COPY` | Copy application files | Build |
| `EXPOSE` | Document internal port | Image configuration |
| `CMD` | Define default application command | Container startup |
| `USER` | Define execution user | Subsequent instructions and runtime |

### 9.4 Frontend Dockerfile

The frontend uses a multi-stage Docker build.

| Stage | Responsibility |
|---|---|
| Dependencies | Install Node.js dependencies using `npm ci` |
| Build | Compile the Next.js application |
| Runner | Execute the production application |

Multi-stage builds help reduce final image size by separating build tools from runtime files.

### 9.5 Docker Compose

Docker Compose manages both application services using a single YAML configuration.

Simplified project configuration:

```yaml
services:
  backend:
    build:
      context: ./backend
    container_name: khmer-tts-backend
    gpus: all
    env_file:
      - .env
    environment:
      HF_HOME: /cache/huggingface
    volumes:
      - hf_cache:/cache/huggingface
      - ./outputs/reference.wav:/voices/reference.wav:ro
    ports:
      - "127.0.0.1:8000:8000"

  frontend:
    build:
      context: ./frontend
    container_name: khmer-tts-frontend
    environment:
      API_INTERNAL_URL: http://backend:8000
    ports:
      - "127.0.0.1:8080:8080"
    depends_on:
      - backend

volumes:
  hf_cache:
```

Refer to the actual [docker-compose.yml](./docker-compose.yml) for the complete configuration, including health checks, model revisions and restart policies.

### 9.6 Docker Networking

Docker Compose creates a shared network where services can communicate using their service names.

| Connection | Address |
|---|---|
| Browser to frontend | `http://localhost:8080` |
| Browser to backend | `http://localhost:8000` |
| Frontend container to backend | `http://backend:8000` |

#### Understanding Port Mapping

```yaml
ports:
  - "127.0.0.1:8080:8080"
```

| Part | Meaning |
|---|---|
| `127.0.0.1` | Local computer access only |
| First `8080` | Host port |
| Second `8080` | Container port |

Inside a container, `localhost` refers to that container itself.

Therefore, the frontend uses the Docker service name `backend` to communicate with FastAPI.

### 9.7 Docker Volumes

Docker volumes preserve data independently of container lifecycles.

This project stores downloaded Hugging Face models in a named volume.

```yaml
volumes:
  - hf_cache:/cache/huggingface
```

The backend also defines:

```yaml
environment:
  HF_HOME: /cache/huggingface
```

These configurations work together to preserve downloaded models between deployments.

#### Actual Model Storage

The following values were observed on the local deployment.

| Resource | Storage |
|---|---:|
| Fine-tuned Khmer-Spark-TTS cache | 2.0 GiB |
| Original Spark-TTS-0.5B cache | 1.8 GiB |
| Docker-reported volume size | 3.944 GB |

Volume name:

```text
text_to_speech_hf_cache
```

Container mount location:

```text
/cache/huggingface
```

Docker-managed mount location:

```text
/var/lib/docker/volumes/text_to_speech_hf_cache/_data
```

On Windows with Docker Desktop, this mount location belongs to Docker's Linux environment.

### 9.8 Bind Mount

The default reference voice uses a bind mount.

```yaml
- ./outputs/reference.wav:/voices/reference.wav:ro
```

| Component | Meaning |
|---|---|
| `./outputs/reference.wav` | File on the host computer |
| `/voices/reference.wav` | File inside the container |
| `ro` | Read-only permission |

#### Volume vs Bind Mount

| Property | Named Volume | Bind Mount |
|---|---|---|
| Managed by | Docker | Host user |
| Location | Docker-managed storage | User-defined path |
| Main purpose | Persistent application data | Sharing existing files |
| Project usage | Model cache | Default reference audio |
| Survives container removal | Yes | Yes |

### 9.9 GPU Integration

The backend requests GPU access through Docker Compose.

```yaml
gpus: all
```

This allows PyTorch inside the backend container to access compatible NVIDIA GPU resources.

The deployment uses CUDA-enabled PyTorch with FP32 inference.

Docker does not replace the physical GPU or NVIDIA host driver.

### 9.10 Docker Storage Analysis

Observed local Docker storage usage:

| Resource | Size |
|---|---:|
| Backend image | 9.91 GB |
| Frontend image | 390 MB |
| Total Docker images | 10.47 GB |
| Container writable layers | 344.1 KB |
| Model cache volume | 3.944 GB |
| Build cache | 11.29 GB |

Storage measurements may vary between computers and builds. Some categories share underlying data and should not be added directly.

#### Why Is the Backend Image Large?

The backend includes:

- Python
- PyTorch
- CUDA runtime libraries
- Transformers
- Audio processing libraries
- Spark-TTS source code
- FFmpeg
- Application dependencies

The downloaded model weights are stored separately in the persistent volume.

#### Why Are Containers Small?

Docker containers reuse read-only image layers.

Only filesystem changes made during execution are stored in the container's writable layer, excluding mounted storage.

RAM and GPU memory are measured separately.

### 9.11 Docker Build Cache

Docker reuses unchanged build steps to accelerate future builds.

Example:

```dockerfile
COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY . .
```

If only `main.py` changes, Docker can reuse the previous dependency installation layer.

This reduces unnecessary rebuilding and dependency downloads.

---

## 10. Installation and Deployment

### 10.1 Prerequisites

- Docker Desktop
- Docker Compose with GPU support
- NVIDIA GPU with sufficient VRAM
- Compatible NVIDIA drivers
- WSL 2 for Windows
- Hugging Face account with private model access
- Internet connection for the initial setup
- Authorized reference WAV recording

### 10.2 Clone the Repository

```bash
git clone -b tp https://github.com/reaksaitc/Advanced_Programming_For_DS.git
```

```bash
cd Advanced_Programming_For_DS/Text_to_Speech
```

For the existing local Windows project using Git Bash:

```bash
cd /d/Advanced_Programming/Text_to_Speech
```

### 10.3 Configure Environment Variables

Create a `.env` file in the project root.

```dotenv
HF_TOKEN=your_huggingface_read_token

HF_MODEL_ID=reaksaitc/Khmer-Spark-TTS
HF_MODEL_REVISION=641ca51eecfdf681dadf708df9147b6ebf89edc9
BASE_MODEL_ID=unsloth/Spark-TTS-0.5B

TTS_DEVICE=auto

BACKEND_PORT=8000
FRONTEND_PORT=8080
```

Keep existing working configuration if already available.

> Never commit `.env`, private access tokens or unauthorized voice recordings to GitHub.

### 10.4 Prepare Reference Audio

Place the default reference recording in:

```text
outputs/reference.wav
```

The recording must be a valid WAV file with a maximum duration of 30 seconds.

### 10.5 Build and Start the Application

Open Docker Desktop and run:

```bash
docker compose up -d --build
```

#### Command Explanation

| Component | Meaning |
|---|---|
| `docker compose` | Manage multiple application services |
| `up` | Create or start containers |
| `-d` | Run containers in the background |
| `--build` | Build images before starting |

### 10.6 Access the Application

| Service | URL |
|---|---|
| KhmerVoice AI | http://localhost:8080 |
| Backend API | http://localhost:8000 |
| Health Status | http://localhost:8000/health |
| Model Readiness | http://localhost:8000/ready |
| Swagger Documentation | http://localhost:8000/docs |

### 10.7 Model Initialization

During startup, the application may display `Preparing engine`.

The backend performs the following operations:

1. Locate or download model files.
2. Load the fine-tuned model.
3. Initialize GPU execution.
4. Load audio processing components.
5. Prepare the default reference voice.
6. Accept speech generation requests.

Expected readiness response:

```json
{
  "state": "ready",
  "message": "Ready to generate Khmer speech.",
  "ready": true,
  "initialized": true
}
```

### 10.8 Generate Speech

1. Open http://localhost:8080.
2. Wait until the engine is ready.
3. Select Text to Speech or Voice Cloning.
4. Enter Khmer text.
5. Click Generate Speech.
6. Listen to the generated audio.
7. Download the WAV file.

### 10.9 Start Again After Restarting the Computer

Open Docker Desktop and run:

```bash
docker compose up -d
```

Existing images and cached model files can be reused.

The model still needs to load into memory before speech generation becomes available.

---

## 11. Useful Docker Commands

### 11.1 Application Management

| Command | Purpose |
|---|---|
| `docker compose up -d --build` | Build and start services |
| `docker compose up -d` | Start or update services |
| `docker compose ps` | Show running services |
| `docker compose ps -a` | Show all project containers |
| `docker compose stop` | Stop services |
| `docker compose start` | Start existing stopped containers |
| `docker compose restart` | Restart services |
| `docker compose down` | Remove containers and project network |

### 11.2 Individual Service Management

```bash
docker compose stop frontend
```

```bash
docker compose start frontend
```

```bash
docker compose restart backend
```

```bash
docker compose up -d --build frontend
```

```bash
docker compose up -d --build backend
```

### 11.3 Monitoring and Logs

```bash
docker compose logs -f
```

```bash
docker compose logs -f backend
```

```bash
docker compose logs -f frontend
```

```bash
docker stats
```

Press `Ctrl + C` to exit log monitoring.

### 11.4 Image Management

```bash
docker image ls
```

```bash
docker compose images
```

```bash
docker image ls --tree
```

### 11.5 Storage Management

```bash
docker system df
```

```bash
docker volume ls
```

```bash
docker volume inspect text_to_speech_hf_cache
```

### 11.6 GPU Management

```bash
nvidia-smi
```

```bash
docker compose exec backend nvidia-smi
```

```bash
docker compose exec backend python -c "import torch; print(torch.cuda.is_available())"
```

### 11.7 Inspect Cached Models

```bash
docker compose exec backend printenv HF_HOME
```

```bash
docker compose exec backend sh -c 'ls -lah "$HF_HOME/hub"'
```

```bash
docker compose exec backend sh -c 'du -sh "$HF_HOME"/hub/*'
```

### 11.8 Container Lifecycle

| Command | Images | Containers | Model Volume |
|---|---|---|---|
| `docker compose stop` | Preserved | Stopped | Preserved |
| `docker compose start` | Preserved | Started | Preserved |
| `docker compose restart` | Preserved | Restarted | Preserved |
| `docker compose down` | Preserved | Removed | Preserved |
| `docker compose down -v` | Preserved | Removed | Removed |

> Avoid `docker compose down -v` during normal operation because it removes the persistent model cache.

---

## 12. API Documentation

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend API information |
| GET | `/health` | Backend health and engine state |
| GET | `/ready` | Model initialization status |
| POST | `/generate` | Generate Khmer speech |

### Generate Speech Request

The backend accepts multipart form data.

| Field | Type | Required |
|---|---|---|
| `text` | String | Yes |
| `reference_audio` | WAV file | Optional |
| `reference_permission` | Boolean | Required for custom recordings |

### Response

- Content type: `audio/wav`
- Audio sampling rate: 16 kHz
- Audio encoding: PCM 16-bit
- Audio channels: Mono

### HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 400 | Invalid input |
| 413 | Uploaded file exceeds allowed size |
| 429 | Generation engine is busy |
| 500 | Internal generation error |
| 503 | Model unavailable or initializing |

---

## 13. Troubleshooting

| Problem | Possible Cause | Solution |
|---|---|---|
| Docker command fails | Docker Desktop is unavailable | Start Docker Desktop |
| Frontend unavailable | Frontend container is stopped | Start the frontend service |
| Preparing engine | Model initialization in progress | Wait for initialization |
| Model download fails | Invalid token or missing access | Verify Hugging Face permissions |
| GPU unavailable | Driver or GPU integration issue | Check NVIDIA and Docker configuration |
| CUDA out of memory | Insufficient free VRAM | Close unnecessary GPU applications |
| Port already in use | Another application occupies the port | Change the host port configuration |
| Reference audio error | Invalid or missing WAV | Check `outputs/reference.wav` |
| Source changes unavailable | Existing image contains old code | Rebuild the affected service |
| Slow generation | Computational cost of inference | Review GPU usage and input length |

---

## 14. Project Progress

### Completed

- [x] Khmer speech dataset preparation
- [x] Spark-TTS model fine-tuning
- [x] Checkpoint evaluation
- [x] Private Hugging Face model storage
- [x] FastAPI backend implementation
- [x] Next.js frontend implementation
- [x] Khmer speech generation
- [x] Reference-conditioned voice generation implementation
- [x] Audio waveform implementation
- [x] Audio playback and download implementation
- [x] Browser generation history implementation
- [x] Docker image configuration
- [x] Docker Compose deployment
- [x] NVIDIA GPU integration
- [x] Persistent model caching
- [x] Backend health and readiness monitoring
- [x] Local end-to-end default speech generation

### Current Deployment Status

| Component | Status |
|---|---|
| Frontend | Operational in observed deployment |
| Backend | Operational in observed deployment |
| GPU | CUDA available |
| Fine-tuned model | Checkpoint 600 loaded |
| Model cache | Persistent |
| Speech generation | Successful |
| Waveform rendering | Observed |
| Deployment environment | Local Docker |

---

## 15. Future Improvements

### Model Quality

- [ ] Improve Khmer pronunciation.
- [ ] Reduce missing and incorrectly generated words.
- [ ] Improve sentence completion.
- [ ] Expand high-quality training data.
- [ ] Improve voice consistency.

### Model Evaluation

- [ ] Expand Character Error Rate evaluation.
- [ ] Evaluate Mean Opinion Score.
- [ ] Evaluate speaker similarity.
- [ ] Establish speaker-disjoint evaluation datasets.
- [ ] Recover and version dataset preparation manifests.

### Performance Optimization

- [ ] Reduce inference latency.
- [ ] Optimize GPU memory consumption.
- [ ] Investigate numerical stability of reduced precision.
- [ ] Evaluate model quantization.
- [ ] Improve model initialization time.

### Application Improvements

- [ ] Complete browser regression testing.
- [ ] Improve mobile responsiveness.
- [ ] Verify custom-reference generation across different speakers.
- [ ] Improve error handling and recovery.
- [ ] Investigate cancellable generation requests.

### Future Deployment

- [ ] Cloud GPU deployment.
- [ ] HTTPS configuration.
- [ ] User authentication.
- [ ] API rate limiting.
- [ ] Production monitoring.
- [ ] Voice privacy and abuse prevention.

---

## 16. Author and Acknowledgments

### Author

**DIN Reaksa**

- Institute of Technology of Cambodia (ITC)
- Data Science and Artificial Intelligence
- Course: Advanced Programming for Data Science
- GitHub: [reaksaitc](https://github.com/reaksaitc)

### References

- [Spark-TTS Official Repository](https://github.com/SparkAudio/Spark-TTS)
- [Unsloth Spark-TTS](https://huggingface.co/unsloth/Spark-TTS-0.5B)
- [Hugging Face](https://huggingface.co/)
- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Next.js Documentation](https://nextjs.org/)
- [PyTorch Documentation](https://pytorch.org/)

### Acknowledgments

Special thanks to SparkAudio, Unsloth, Hugging Face, Digital Divide Data, OpenSLR and the Khmer speech dataset contributors.

### License and Responsible Use

The fine-tuned model is currently stored in a private repository.

Redistribution of model weights, datasets and audio recordings remains subject to their respective licenses and permissions.

Users must obtain appropriate permission before using another person's voice for speech generation.

---

**KhmerVoice AI | Khmer Speech Generation | Spark-TTS | Docker Deployment**