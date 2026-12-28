from pathlib import Path
import logging
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory

from sqlalchemy import select, update
from backend.database import ROOT, AUDIO, PREVIEWS, db, jobs
from backend.models import Generation
from backend.services.profiles import resolve

sys.path.insert(0, str(ROOT / 'voice-engine'))
from engine import pipeline, speak

pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix='kokoro')


def render(data, path):
    with TemporaryDirectory(dir=path.parent) as temp:
        wav = Path(temp) / 'raw.wav'
        voice, transform = resolve(data.voice)
        duration = speak(data.text, voice, wav, data.speed, transform)
        if data.pitch or data.format == 'mp3':
            from imageio_ffmpeg import get_ffmpeg_exe
            rate = 2 ** (data.pitch / 12)
            output = Path(temp) / path.name
            subprocess.run([get_ffmpeg_exe(), '-loglevel', 'error', '-i', str(wav),
                            '-af', f'asetrate={round(24000*rate)},aresample=24000,atempo={1/rate}',
                            str(output)], check=True, timeout=120)
            wav = output
        wav.replace(path)
        return duration


def run_job(job_id):
    with db.begin() as conn:
        conn.execute(update(jobs).where(jobs.c.id == job_id).values(status='running'))
        row = conn.execute(select(jobs).where(jobs.c.id == job_id)).mappings().one()
    try:
        data = Generation(**{key: row[key] for key in Generation.model_fields})
        duration = render(data, AUDIO / f'{job_id}.{data.format}')
        result = dict(status='ready', duration=duration)
    except Exception:
        logging.exception('Generation %s failed', job_id)
        result = dict(status='failed', error='Generation failed. Check the voice download and script, then retry.')
    with db.begin() as conn:
        conn.execute(update(jobs).where(jobs.c.id == job_id).values(**result))


def preview(voice):
    path = PREVIEWS / f'{voice}.wav'
    if not path.exists():
        render(Generation(project_id=0, text='Welcome to Voice Studio. Here is a sample of my voice.', voice=voice), path)
    return path


def start():
    pool.submit(pipeline)
    with db.begin() as conn:
        conn.execute(update(jobs).where(jobs.c.status == 'running').values(status='queued'))
        pending = conn.scalars(select(jobs.c.id).where(jobs.c.status == 'queued').order_by(jobs.c.id)).all()
    for job_id in pending:
        pool.submit(run_job, job_id)
