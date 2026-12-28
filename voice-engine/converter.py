"""OpenVoice v2 CPU inference for converting Kokoro speech in bounded chunks."""
from functools import lru_cache
import json
import subprocess

import numpy as np
import torch
from huggingface_hub import hf_hub_download
from imageio_ffmpeg import get_ffmpeg_exe
from openvoice.models import SynthesizerTrn

REPO = 'myshell-ai/OpenVoiceV2'
REVISION = 'f36e7edfe1684461a8343844af60babc2efbb727'
RATE = 22050


@lru_cache(maxsize=1)
def model():
    def file(name):
        return hf_hub_download(REPO, 'converter/' + name, revision=REVISION)

    with open(file('config.json')) as config:
        options = json.load(config)
    net = SynthesizerTrn(0, 513, n_speakers=0, **options['model'])
    weights = torch.load(file('checkpoint.pth'), map_location='cpu', weights_only=True)
    net.load_state_dict(weights['model'])
    return net.eval()


def resample(audio, source, destination):
    if source == destination:
        return audio
    raw = subprocess.run([get_ffmpeg_exe(), '-loglevel', 'error', '-f', 'f32le',
                          '-ar', str(source), '-ac', '1', '-i', 'pipe:0', '-ar',
                          str(destination), '-f', 'f32le', 'pipe:1'],
                         input=audio.astype('<f4').tobytes(), stdout=subprocess.PIPE,
                         check=True, timeout=30).stdout
    return np.frombuffer(raw, dtype='<f4').copy()


def spectrum(audio):
    signal = torch.from_numpy(audio).reshape(1, 1, -1)
    padded = torch.nn.functional.pad(signal, (384, 384), mode='reflect')
    frames = torch.stft(padded.squeeze(1), 1024, 256, window=torch.hann_window(1024),
                        center=False, return_complex=True)
    return (frames.abs().square() + 1e-6).sqrt()


@torch.inference_mode()
def extract(audio, rate):
    spec = spectrum(resample(audio, rate, RATE))
    return model().ref_enc(spec.transpose(1, 2)).contiguous().numpy().tobytes()


@torch.inference_mode()
def convert(audio, target):
    samples = resample(np.asarray(audio), 24000, RATE)
    net = model()
    converted = []
    for block in np.array_split(samples, max(1, int(np.ceil(len(samples) / (12 * RATE))))):
        spec = spectrum(block)
        source = net.ref_enc(spec.transpose(1, 2)).unsqueeze(-1)
        result = net.voice_conversion(spec, torch.tensor([spec.size(-1)]),
                                      sid_src=source, sid_tgt=target, tau=.3)[0]
        converted.append(result[0, 0].numpy())
    return resample(np.concatenate(converted), RATE, 24000)
