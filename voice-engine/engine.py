"""Shared Kokoro synthesis for the CLI and the single Studio worker."""
from functools import lru_cache


@lru_cache(maxsize=1)
def pipeline():
    from kokoro import KPipeline
    return KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')


def speak(text, voice, path, speed=1, transform=None):
    import numpy as np
    import soundfile as sf

    if text.count('[pause]') > 100:
        raise ValueError('Use at most 100 pauses.')
    spoken = False
    with sf.SoundFile(path, 'w', 24000, 1, subtype='PCM_16') as wav:
        for index, segment in enumerate(text.split('[pause]')):
            if index:
                wav.write(np.zeros(12000, dtype='float32'))
            if not segment.strip():
                continue
            for _, _, audio in pipeline()(segment.strip(), voice=voice, speed=speed):
                if audio is not None and len(audio):
                    spoken = True
                    wav.write(transform(audio) if transform else audio)
        if not spoken:
            raise ValueError('Enter a sentence containing words.')
        return wav.tell() / 24000
