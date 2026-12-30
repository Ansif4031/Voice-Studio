"""Shared Kokoro synthesis for the CLI and the single Studio worker."""
from functools import lru_cache
from delivery import STYLES, delivery, parse_script


@lru_cache(maxsize=1)
def pipeline():
    from kokoro import KPipeline
    return KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')


def speak(text, voice, path, speed=1, transform=None):
    import numpy as np
    import soundfile as sf

    parts = parse_script(text)
    spoken = False
    with sf.SoundFile(path, 'w', 24000, 1, subtype='PCM_16') as wav:
        for segment, control in parts:
            if segment is None:
                wav.write(np.zeros(round(control * 24000), dtype='float32'))
                continue
            pace = speed * STYLES[control][0] if control else speed
            for _, _, audio in pipeline()(segment, voice=voice, speed=pace):
                if audio is not None and len(audio):
                    spoken = True
                    samples = transform(audio) if transform else audio
                    wav.write(delivery(samples, control) if control else samples)
        if not spoken:
            raise ValueError('Enter a sentence containing words.')
        return wav.tell() / 24000
