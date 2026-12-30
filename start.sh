#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
export PATH="$PWD/voice-engine/.bootstrap/bin:$HOME/.local/bin:$PATH"
export UV_CACHE_DIR="$PWD/voice-engine/.cache/uv" UV_HTTP_TIMEOUT=600
python=voice-engine/tts/bin/python
if [[ ! -x "$python" ]]; then
  uv venv --seed --python 3.12 voice-engine/tts
fi
case "${1:-}" in
  --pair) exec "$python" -c 'from connector.auth import pairing_code; print(pairing_code())' ;;
  --url) exec "$python" -c 'from connector.auth import state_dir; p=state_dir()/"endpoint"; print(p.read_text() if p.exists() else "No active MCP endpoint")' ;;
  --local) export STUDIO_MCP=0 ;;
  "") ;;
  *) echo "Usage: ./start.sh [--local|--pair|--url]" >&2; exit 2 ;;
esac
stamp=voice-engine/tts/.studio-ready
if [[ ! -f $stamp || backend/requirements.txt -nt $stamp || voice-engine/requirements.txt -nt $stamp ]]; then
  uv pip install --python "$python" --torch-backend cpu -r voice-engine/requirements.txt -r backend/requirements.txt
  touch "$stamp"
fi
if [[ ${STUDIO_MCP:-1} == 1 && ( ! -f voice-engine/tts/.mcp-ready || connector/requirements.txt -nt voice-engine/tts/.mcp-ready ) ]]; then
  uv pip install --python "$python" -r connector/requirements.txt -r backend/requirements.txt
  touch voice-engine/tts/.mcp-ready
fi
if [[ ! -x web/node_modules/.bin/vite || web/package-lock.json -nt web/node_modules/.package-lock.json ]]; then
  npm --prefix web ci
fi
npm --prefix web run build
export HF_HUB_ETAG_TIMEOUT=3 HF_HUB_DOWNLOAD_TIMEOUT=600 HF_HUB_DISABLE_XET=1
# Avoid remote metadata checks when the full model and voice library are cached.
if [[ -z ${HF_HUB_OFFLINE+x} ]] && "$python" - <<'PYTHON'
from huggingface_hub import try_to_load_from_cache
from backend.models import VOICES
files = ['config.json', 'kokoro-v1_0.pth', *(f'voices/{v}.pt' for v in VOICES)]
for name in ('config.json', 'checkpoint.pth'):
    if not isinstance(try_to_load_from_cache('myshell-ai/OpenVoiceV2', 'converter/' + name, revision='f36e7edfe1684461a8343844af60babc2efbb727'), str):
        raise SystemExit(1)
raise SystemExit(not all(isinstance(try_to_load_from_cache('hexgrad/Kokoro-82M', f), str) for f in files))
PYTHON
then
  export HF_HUB_OFFLINE=1
fi
if [[ ${STUDIO_MCP:-1} == 1 ]]; then
  exec "$python" -m connector.launch
fi
exec "$python" -m uvicorn backend.main:app --host 127.0.0.1 --port "${PORT:-8000}"
