import os
import re
import logging
from pathlib import Path
from threading import Lock

import numpy as np
import torch
import soundfile as sf

from huggingface_hub import snapshot_download, try_to_load_from_cache
from huggingface_hub.errors import LocalEntryNotFoundError
from transformers import AutoTokenizer, AutoModelForCausalLM
from sparktts.models.audio_tokenizer import BiCodecTokenizer


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class KhmerTTS:

    def __init__(self):

        # Private, verified inference-only checkpoint from Hugging Face.
        self.model_id = os.environ["HF_MODEL_ID"]
        self.model_revision = os.environ["HF_MODEL_REVISION"]
        self.checkpoint_name = "step-000600"
        self.checkpoint_dir = None
        self.inference_files = (
            "model.safetensors",
            "config.json",
            "generation_config.json",
            "tokenizer.json",
            "tokenizer_config.json",
            "special_tokens_map.json",
            "added_tokens.json",
            "vocab.json",
            "merges.txt",
            "chat_template.jinja",
        )

        self.base_model_id = os.getenv(
            "BASE_MODEL_ID",
            "unsloth/Spark-TTS-0.5B"
        )

        device = os.getenv("TTS_DEVICE", "auto")

        if device == "auto":
            device = (
                "cuda"
                if torch.cuda.is_available()
                else "cpu"
            )

        self.device = torch.device(device)
        self.codec_device = torch.device("cpu")

        # Use FP32 to prevent numerical instability.
        self.dtype = torch.float32

        self.sample_rate = 16000

        self.model = None
        self.tokenizer = None
        self.audio_tokenizer = None

        self.loaded = False
        self.lock = Lock()
        self.state_lock = Lock()
        self._state = "initializing"
        self._message = "Starting the speech engine."
        self._default_voice_key = None
        self._default_global_tokens = None

    def set_state(self, state, message):
        with self.state_lock:
            self._state = state
            self._message = message

    def readiness(self):
        with self.state_lock:
            return {"state": self._state, "message": self._message,
                    "ready": self._state == "ready" and self.loaded}

    @property
    def checkpoint_cached(self):
        # Check the exact revision locally without making a network request.
        for filename in self.inference_files:
            cached = try_to_load_from_cache(
                repo_id=self.model_id,
                filename=filename,
                revision=self.model_revision,
            )
            if not isinstance(cached, str) or not Path(cached).is_file():
                return False
        return True

    def load(self):

        with self.lock:

            if self.loaded:
                return

            self.set_state("loading_model", "Loading the Khmer speech model from cache.")

            token = os.environ.get("HF_TOKEN")
            if not token:
                raise RuntimeError("HF_TOKEN is not configured")

            logger.info(
                "Resolving checkpoint: %s @ %s",
                self.model_id,
                self.model_revision,
            )

            # Only download verified inference files; reuse the persistent cache.
            self.checkpoint_dir = Path(snapshot_download(
                repo_id=self.model_id,
                revision=self.model_revision,
                token=token,
                allow_patterns=list(self.inference_files),
                local_files_only=self.checkpoint_cached,
                max_workers=2,
            ))

            for filename in self.inference_files:
                if not (self.checkpoint_dir / filename).is_file():
                    raise FileNotFoundError(f"Missing model file: {filename}")

            logger.info("Checkpoint ready: %s", self.checkpoint_name)

            logger.info("Loading tokenizer")

            self.tokenizer = AutoTokenizer.from_pretrained(
                str(self.checkpoint_dir),
                local_files_only=True,
            )

            logger.info("Loading fine-tuned LLM")

            self.model = AutoModelForCausalLM.from_pretrained(
                str(self.checkpoint_dir),
                dtype=self.dtype,
                local_files_only=True,
                low_cpu_mem_usage=True,
            )

            self.model.to(self.device)
            self.model.eval()

            self.model.config.use_cache = True

            logger.info(
                "LLM loaded on %s using %s",
                self.device,
                self.dtype
            )

            logger.info(
                "Loading original audio components"
            )

            self.set_state("preparing_audio", "Preparing the audio components and reference voice.")

            audio_files = ["config.yaml", "BiCodec/*", "wav2vec2-large-xlsr-53/*"]
            try:
                audio_model_dir = snapshot_download(
                    repo_id=self.base_model_id,
                    allow_patterns=audio_files,
                    local_files_only=True,
                )
                # A snapshot can exist while its audio components are incomplete.
                audio_root = Path(audio_model_dir)
                if not (audio_root / "config.yaml").is_file() or not all(
                    (audio_root / folder).is_dir() and any((audio_root / folder).iterdir())
                    for folder in ("BiCodec", "wav2vec2-large-xlsr-53")
                ):
                    raise LocalEntryNotFoundError("Audio components are not cached")
            except LocalEntryNotFoundError:
                audio_model_dir = snapshot_download(
                    repo_id=self.base_model_id,
                    allow_patterns=audio_files,
                    max_workers=2,
                )

            logger.info("Loading BiCodec and Wav2Vec2")

            self.audio_tokenizer = BiCodecTokenizer(
                Path(audio_model_dir),
                device=self.codec_device,
            )

            self.audio_tokenizer.model.eval()
            self.audio_tokenizer.feature_extractor.eval()

            self.loaded = True

            logger.info(
                "Khmer TTS successfully loaded"
            )

    def _reference_tokens(self, reference_audio, cache_default=False):
        # Called only while holding self.lock. Custom uploads never enter this cache.
        path = Path(reference_audio).resolve()
        stat = path.stat()
        key = (str(path), stat.st_size, stat.st_mtime_ns)
        if cache_default and key == self._default_voice_key:
            return self._default_global_tokens
        global_tokens, _ = self.audio_tokenizer.tokenize(str(path))
        if cache_default:
            self._default_global_tokens = global_tokens.detach().clone()
            self._default_voice_key = key
            return self._default_global_tokens
        return global_tokens

    @torch.inference_mode()
    def prepare_default_voice(self, reference_audio):
        with self.lock:
            if not self.loaded:
                raise RuntimeError("Load the model before preparing the default voice")
            self._reference_tokens(reference_audio, cache_default=True)

    def build_prompt(self, text, global_tokens):

        global_ids = (
            global_tokens
            .detach()
            .cpu()
            .reshape(-1)
            .tolist()
        )

        if len(global_ids) != 32:
            raise ValueError(
                f"Expected 32 global tokens, "
                f"got {len(global_ids)}"
            )

        global_text = "".join(
            f"<|bicodec_global_{token}|>"
            for token in global_ids
        )

        prompt = (
            "<|task_tts|>"
            "<|start_content|>"
            f"{text}"
            "<|end_content|>"
            "<|start_global_token|>"
            f"{global_text}"
            "<|end_global_token|>"
            "<|start_semantic_token|>"
        )

        return prompt

    @torch.inference_mode()
    def generate(
        self,
        text,
        reference_audio,
        max_new_tokens=1024,
        temperature=0.8,
        top_k=50,
        top_p=0.95,
        use_default_voice=False,
    ):

        text = text.strip()

        if not text:
            raise ValueError(
                "Text cannot be empty"
            )

        if "<|" in text or "|>" in text:
            raise ValueError(
                "Invalid control tokens in text"
            )

        if not Path(reference_audio).is_file():
            raise FileNotFoundError(
                reference_audio
            )

        if not self.loaded:
            self.load()

        with self.lock:

            logger.info(
                "Extracting reference voice"
            )

            global_tokens = self._reference_tokens(
                reference_audio, cache_default=use_default_voice
            )

            prompt = self.build_prompt(
                text,
                global_tokens
            )

            inputs = self.tokenizer(
                prompt,
                return_tensors="pt",
                add_special_tokens=False,
            ).to(self.device)

            logger.info(
                "Generating semantic tokens"
            )

            output = self.model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                do_sample=True,
                temperature=temperature,
                top_k=top_k,
                top_p=top_p,
                use_cache=True,
                eos_token_id=151645,
                pad_token_id=151643,
            )

            input_length = (
                inputs["input_ids"].shape[1]
            )

            generated_ids = output[
                0, input_length:
            ]

            generated_text = self.tokenizer.decode(
                generated_ids,
                skip_special_tokens=False,
            )

            semantic_ids = [
                int(token)
                for token in re.findall(
                    r"<\|bicodec_semantic_(\d+)\|>",
                    generated_text,
                )
            ]

            if not semantic_ids:
                raise RuntimeError(
                    "No semantic tokens generated"
                )

            logger.info(
                "Generated %d semantic tokens",
                len(semantic_ids),
            )

            if generated_ids.numel() == max_new_tokens:
                logger.warning(
                    "Generation reached token limit"
                )

            semantic_tensor = torch.tensor(
                [semantic_ids],
                dtype=torch.long,
                device=self.codec_device,
            )

            global_tensor = (
                global_tokens
                .reshape(1, -1)
                .to(self.codec_device)
            )

            logger.info(
                "Decoding speech waveform"
            )

            waveform = (
                self.audio_tokenizer.detokenize(
                    global_tensor,
                    semantic_tensor,
                )
            )

            waveform = np.asarray(
                waveform,
                dtype=np.float32
            ).reshape(-1)

            if not waveform.size:
                raise RuntimeError(
                    "Empty generated waveform"
                )

            if not np.isfinite(waveform).all():
                raise RuntimeError(
                    "Invalid generated waveform"
                )

            logger.info(
                "Speech generated successfully: %.2f seconds",
                len(waveform) / self.sample_rate
            )

            return waveform, self.sample_rate

    def save_audio(
        self,
        waveform,
        output_path
    ):

        sf.write(
            output_path,
            waveform,
            self.sample_rate,
            subtype="PCM_16",
        )

        return output_path


tts_engine = KhmerTTS()
