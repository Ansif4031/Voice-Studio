#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
export PATH="$PWD/.bootstrap/bin:$PATH"
export UV_CACHE_DIR="$PWD/.cache/uv" UV_HTTP_TIMEOUT=600 UV_CONCURRENT_DOWNLOADS=3
export HF_HUB_DOWNLOAD_TIMEOUT=600 HF_HUB_ETAG_TIMEOUT=60 HF_HUB_DISABLE_XET=1
if [ ! -x tts/bin/python ]; then
    uv venv --seed --python 3.12 tts
fi
if [ ! -f tts/.ready ] || [ requirements.txt -nt tts/.ready ]; then
    uv pip install --python tts/bin/python --torch-backend cpu -r requirements.txt
    touch tts/.ready
fi
exec tts/bin/python speak.py "$@"
