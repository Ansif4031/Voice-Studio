FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/opt/models \
    HF_HUB_DISABLE_XET=1 \
    HF_HUB_DOWNLOAD_TIMEOUT=600 \
    STUDIO_DATA=/data \
    OMP_NUM_THREADS=2
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends espeak-ng libsndfile1 libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 studio \
    && install -d -o studio -g studio /data /opt/models

COPY voice-engine/requirements.txt voice-engine/
COPY backend/requirements.txt backend/
RUN python -m pip install --index-url https://download.pytorch.org/whl/cpu 'torch==2.8.0+cpu' \
    && python -m pip install -r voice-engine/requirements.txt -r backend/requirements.txt \
       'https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl#sha256=1932429db727d4bff3deed6b34cfc05df17794f4a52eeb26cf8928f7c1a0fb85' \
    && python -m pip check

COPY backend/cache_voices.py backend/
COPY backend/models/ backend/models/
USER studio
RUN python backend/cache_voices.py
ENV HF_HUB_OFFLINE=1
COPY backend/ backend/
COPY voice-engine/ voice-engine/
COPY --from=frontend /build/dist/ web/dist/
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
    CMD ["python", "-c", "from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/voices', timeout=4).close()"]
CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
