from io import BytesIO
from zipfile import ZipFile
from sqlalchemy import select
from backend.database import db, voice_profiles
from backend.models import VOICES


def exists(voice):
    if voice in VOICES:
        return True
    with db.connect() as conn:
        return conn.scalar(select(voice_profiles.c.id).where(voice_profiles.c.id == voice)) is not None


def pack(data, extension):
    import numpy as np
    # Read only the contiguous float data from a standard Kokoro torch archive.
    # Never unpickle files supplied by the browser.
    if extension == '.pt':
        with ZipFile(BytesIO(data)) as archive:
            tensors = [f for f in archive.infolist() if f.filename.endswith('/data/0')]
            if len(tensors) != 1 or tensors[0].file_size != 510 * 256 * 4:
                raise ValueError('Expected a Kokoro 82M voice pack.')
            data = archive.read(tensors[0])
    if len(data) != 510 * 256 * 4:
        raise ValueError('Expected 510 × 256 float32 values.')
    values = np.frombuffer(data, dtype='<f4')
    if not np.isfinite(values).all() or np.abs(values).max() > 100 or not values.any():
        raise ValueError('Invalid voice weights.')
    return data


def reference(data):
    import numpy as np
    import soundfile as sf
    from converter import extract
    with sf.SoundFile(BytesIO(data)) as clip:
        if clip.format not in ('WAV', 'WAVEX', 'MP3') or clip.channels > 2 or not 8000 <= clip.samplerate <= 96000:
            raise ValueError('Use a mono or stereo WAV or MP3 file.')
        rate = clip.samplerate
        audio = clip.read(rate * 30 + 1, dtype='float32', always_2d=True).mean(axis=1)
    if not 3 * rate <= len(audio) <= 30 * rate:
        raise ValueError('Choose a recording between 3 and 30 seconds.')
    if not np.isfinite(audio).all() or np.abs(audio).max() < .005:
        raise ValueError('The recording is silent or too quiet.')
    return extract(audio / np.abs(audio).max() * .9, rate)


def resolve(voice):
    if voice in VOICES:
        return voice, None
    import torch
    with db.connect() as conn:
        profile = conn.execute(select(voice_profiles).where(voice_profiles.c.id == voice)).one()
    values = torch.frombuffer(bytearray(profile.embedding), dtype=torch.float32)
    if profile.kind == 'pack':
        return values.reshape(510, 1, 256), None
    from converter import convert
    source = 'am_michael' if profile.gender == 'Male' else 'af_heart'
    return source, lambda audio: convert(audio, values.reshape(1, 256, 1))
