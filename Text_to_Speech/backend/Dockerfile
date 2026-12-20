FROM python:3.11-slim-bookworm

WORKDIR /app

ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
ENV HF_HOME=/cache/huggingface

# System dependencies
RUN apt-get update && apt-get install -y \
    git \
    ffmpeg \
    libsndfile1 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# GPU-enabled PyTorch
RUN pip install --no-cache-dir \
    torch==2.6.0 \
    torchaudio==2.6.0 \
    --index-url https://download.pytorch.org/whl/cu124

# Python dependencies
COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# Use the same Spark-TTS source as our training notebook
RUN git clone https://github.com/SparkAudio/Spark-TTS.git /opt/Spark-TTS \
    && git -C /opt/Spark-TTS checkout 2f1ea9082400547242641f5271b6f941c9f439d1

ENV PYTHONPATH=/opt/Spark-TTS

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]