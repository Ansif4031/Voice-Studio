# Kokoro speech for Linux

Run `./run.sh` to install dependencies and speak the sample, or `./run.sh "Your text"` for custom speech. The launcher uses project-local or system uv.

Install espeak-ng with `sudo apt install espeak-ng` or `sudo dnf install espeak-ng`.
With uv available, run these commands from the project folder.

```bash
uv venv --seed --python 3.12 tts
source tts/bin/activate
uv pip install --torch-backend cpu -r requirements.txt
python speak.py
```

The first run needs internet access for English language data, the Kokoro model
and the af_heart voice. The example writes output.wav as 24 kHz mono PCM.
Existing output files are overwritten. To use your own text, run

```bash
python speak.py "Good morning!" -o greeting.wav
```

Use `--voice am_adam` for another American English voice. Download each voice
once before using `HF_HUB_OFFLINE=1 python speak.py`. Keep the same Hugging Face
cache between runs. Malayalam is unsupported.
