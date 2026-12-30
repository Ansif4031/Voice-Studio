"""Inline controls shared by Studio and the command line."""
import re

PAUSES = {'short pause': .25, 'pause': .5, 'long pause': 1.5}
# Speed multiplier, pitch shift in semitones and output gain.
STYLES = {
    'curious': (.96, .5, 1),
    'excited': (1.16, 1.6, 1.15),
    'happy': (1.08, 1.1, 1.05),
    'sad': (.84, -1.4, .8),
    'serious': (.95, -1, 1),
    'suspense': (.82, -.6, .85),
    'calm': (.9, -.3, .88),
    'angry': (1.10, -.5, 1.3),
    'whisper': (.92, .3, .45),
}
TAG = re.compile(r'\[(/?(?:' + '|'.join([*PAUSES, *STYLES]) + r'))\]', re.I)


def parse_script(text):
    parts = []
    style = None
    pauses = 0
    for index, token in enumerate(TAG.split(text)):
        if index % 2 == 0:
            if token.strip():
                parts.append((token.strip(), style))
            continue
        token = token.lower()
        if token in PAUSES:
            pauses += 1
            parts.append((None, PAUSES[token]))
        elif token.startswith('/'):
            if token[1:] != style:
                raise ValueError(f'Unmatched [{token}] tag.')
            style = None
        elif token in STYLES and not style:
            style = token
        else:
            raise ValueError('Finish one emotion before starting another.')
    if style:
        raise ValueError(f'Add [/{style}] to close the emotion.')
    if pauses > 100 or not any(words for words, _ in parts):
        raise ValueError('Include spoken text and at most 100 pauses.')
    return parts


def delivery(audio, style):
    import subprocess
    import numpy as np
    from imageio_ffmpeg import get_ffmpeg_exe

    _, pitch, gain = STYLES[style]
    rate = 2 ** (pitch / 12)
    filters = f'asetrate={round(24000*rate)},aresample=24000,atempo={1/rate}'
    if style == 'whisper':
        filters += ',highpass=f=400'
    raw = subprocess.run(
        [get_ffmpeg_exe(), '-loglevel', 'error', '-f', 'f32le', '-ar', '24000',
         '-ac', '1', '-i', 'pipe:0', '-af', filters, '-f', 'f32le', 'pipe:1'],
        input=np.asarray(audio, dtype='<f4').tobytes(), stdout=subprocess.PIPE,
        check=True, timeout=120).stdout
    samples = np.frombuffer(raw, dtype='<f4') * gain
    if style == 'curious':
        # Lift the last voiced syllable, ignoring Kokoro's trailing silence.
        active = np.flatnonzero(np.abs(samples) > .01)
        if active.size:
            end = active[-1] + 1
            length = min(end, 9600)
            positions = np.cumsum(np.linspace(1, 1.16, length)) - 1
            tail = np.interp(positions[positions < length], np.arange(length), samples[end-length:end])
            samples = np.concatenate((samples[:end-length], tail, samples[end:]))
    return np.clip(samples, -1, 1)
