import asyncio
import io
import os
import logging
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock
from time import perf_counter

import numpy as np
import torch
import soundfile as sf
from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from inference import tts_engine

logger = logging.getLogger(__name__)
DEFAULT_VOICE = Path(os.getenv("DEFAULT_REFERENCE_AUDIO", "/voices/reference.wav"))
generation_lock = Lock()


def validate_audio(audio_path):
    try:
        info = sf.info(audio_path)
    except Exception:
        raise HTTPException(400, "The reference recording is invalid or corrupted.") from None
    if info.format not in ("WAV", "WAVEX"):
        raise HTTPException(400, "Please use WAV audio.")
    if not 0 < info.duration <= 30:
        raise HTTPException(400, "Reference audio must contain up to 30 seconds of audio.")
    try:
        samples, _ = sf.read(audio_path, dtype="float32", always_2d=True)
        if len(samples) != info.frames or not len(samples) or not np.isfinite(samples).all():
            raise ValueError("Invalid audio samples")
    except Exception:
        raise HTTPException(400, "The reference recording is incomplete or corrupted.") from None


def initialize_engine():
    try:
        tts_engine.load()
        validate_audio(DEFAULT_VOICE)
        tts_engine.prepare_default_voice(DEFAULT_VOICE)
        tts_engine.set_state("ready", "Ready to generate Khmer speech.")
    except Exception as error:
        # Never return upstream exceptions, filesystem paths, or credentials to clients.
        logger.error("Engine initialization failed (%s). Check model access, cache and reference audio.", type(error).__name__)
        tts_engine.set_state("error", "The speech engine could not initialize. Check model access, cached files and the default recording, then restart the backend.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Loading runs in a managed worker task; health/readiness remain responsive.
    task = asyncio.create_task(asyncio.to_thread(initialize_engine), name="initialize-speech-engine")
    app.state.initialization_task = task
    yield
    # Do not abandon an in-flight model load or start a second loader at shutdown.
    await task


app = FastAPI(title="KhmerVoice AI API", description="Khmer speech synthesis and reference-conditioned voice cloning", version="1.1.0", lifespan=lifespan)
frontend_port = os.getenv("FRONTEND_PORT", "8080")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[f"http://localhost:{frontend_port}", f"http://127.0.0.1:{frontend_port}"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    expose_headers=["X-Generation-Seconds", "X-Audio-Duration", "Retry-After"],
)


@app.get("/")
async def root():
    return {"application": "KhmerVoice AI", "status": "running", "features": ["text-to-speech", "voice-cloning"]}


@app.get("/health")
async def health():
    cached = tts_engine.checkpoint_cached
    return {
        "status": "ok", **tts_engine.readiness(),
        "cuda_available": torch.cuda.is_available(),
        "checkpoint": tts_engine.checkpoint_name,
        "model_id": tts_engine.model_id,
        "model_revision": tts_engine.model_revision,
        "model_configured": bool(tts_engine.model_id and tts_engine.model_revision and os.getenv("HF_TOKEN")),
        "checkpoint_cached": cached, "checkpoint_exists": cached,
        "model_loaded": tts_engine.loaded, "device": str(tts_engine.device),
        "precision": str(tts_engine.dtype), "default_voice_available": DEFAULT_VOICE.is_file(),
    }


@app.get("/ready")
async def ready():
    state = tts_engine.readiness()
    initialized = tts_engine.loaded and state["state"] in ("ready", "generating") and DEFAULT_VOICE.is_file()
    return JSONResponse({**state, "initialized": initialized}, status_code=200 if initialized else 503, headers={"Cache-Control": "no-store"})


def generate_response(text, audio_path, use_default_voice=False):
    if not generation_lock.acquire(blocking=False):
        raise HTTPException(429, "The speech engine is busy. Please wait for the current generation to finish.", headers={"Retry-After": "3"})
    try:
        state = tts_engine.readiness()
        if not state["ready"]:
            raise HTTPException(503, state["message"], headers={"Retry-After": "3"})
        tts_engine.set_state("generating", "Generating speech. Please wait.")
        started = perf_counter()
        waveform, sample_rate = tts_engine.generate(text=text, reference_audio=str(audio_path), use_default_voice=use_default_voice)
        output = io.BytesIO()
        sf.write(output, waveform, sample_rate, format="WAV", subtype="PCM_16")
        elapsed = perf_counter() - started
        return Response(content=output.getvalue(), media_type="audio/wav", headers={
            "Content-Disposition": 'attachment; filename="khmer_speech.wav"',
            "X-Generation-Seconds": f"{elapsed:.3f}",
            "X-Audio-Duration": f"{len(waveform) / sample_rate:.3f}",
            "Cache-Control": "no-store",
        })
    except HTTPException:
        raise
    except ValueError as error:
        raise HTTPException(400, str(error)) from None
    except torch.cuda.OutOfMemoryError:
        logger.error("Insufficient GPU memory for speech generation")
        torch.cuda.empty_cache()
        raise HTTPException(503, "The GPU does not have enough available memory. Close other GPU applications and try again.") from None
    except Exception as error:
        logger.error("Speech generation failed (%s)", type(error).__name__)
        raise HTTPException(500, "Speech generation failed. Try a shorter sentence or a different recording.") from None
    finally:
        if tts_engine.readiness()["state"] == "generating":
            tts_engine.set_state("ready", "Ready to generate Khmer speech.")
        generation_lock.release()


@app.post("/generate")
def generate(text: str = Form(...), reference_audio: UploadFile | None = File(None), reference_permission: bool = Form(False)):
    text = text.strip()
    if not text:
        raise HTTPException(400, "Text cannot be empty.")
    if len(text) > 200:
        raise HTTPException(400, "Maximum 200 characters.")
    if "<|" in text or "|>" in text:
        raise HTTPException(400, "Control tokens are not allowed in the input text.")
    state = tts_engine.readiness()
    if state["state"] == "generating":
        raise HTTPException(429, "The speech engine is busy. Please try again shortly.", headers={"Retry-After": "3"})
    if not state["ready"]:
        raise HTTPException(503, state["message"], headers={"Retry-After": "3"})
    if reference_audio is None:
        if not DEFAULT_VOICE.is_file():
            raise HTTPException(503, "The default reference recording is unavailable.")
        return generate_response(text, DEFAULT_VOICE, use_default_voice=True)
    try:
        if not reference_permission:
            raise HTTPException(400, "Please confirm you have permission to use the reference recording and speaker's voice.")
        audio_data = reference_audio.file.read(10 * 1024 * 1024 + 1)
        if not audio_data:
            raise HTTPException(400, "The recording is empty.")
        if len(audio_data) > 10 * 1024 * 1024:
            raise HTTPException(413, "Maximum audio size is 10 MB.")
        with tempfile.TemporaryDirectory() as temp_dir:
            audio_path = Path(temp_dir) / "reference.wav"
            audio_path.write_bytes(audio_data)
            validate_audio(audio_path)
            return generate_response(text, audio_path)
    finally:
        reference_audio.file.close()
