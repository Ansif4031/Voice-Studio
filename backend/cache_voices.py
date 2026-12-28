"""Cache all model files needed for offline synthesis, failing on missing files."""
from concurrent.futures import ThreadPoolExecutor

from huggingface_hub import hf_hub_download
from models import VOICES


def download(filename):
    hf_hub_download('hexgrad/Kokoro-82M', filename)
    print(filename, 'ready', flush=True)


if __name__ == '__main__':
    files = ['config.json', 'kokoro-v1_0.pth', *(f'voices/{v}.pt' for v in VOICES)]
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(download, files))
    for filename in ('config.json', 'checkpoint.pth'):
        hf_hub_download('myshell-ai/OpenVoiceV2', 'converter/' + filename,
                        revision='f36e7edfe1684461a8343844af60babc2efbb727')
