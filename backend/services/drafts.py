"""Temporary generation previews for the single Studio process."""
import json
from concurrent.futures import Future
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import RLock, Timer
from uuid import uuid4
import shutil

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.database import AUDIO, db, jobs, previous_settings
from backend.models import Generation
from backend.services.worker import pool, render


@dataclass
class Draft:
    settings: Generation
    path: Path
    task: Future


_directory = TemporaryDirectory(prefix='studio-drafts-')
_lock = RLock()
_drafts: dict[str, Draft] = {}


def create(settings):
    key = uuid4().hex
    path = Path(_directory.name) / f'{key}.{settings.format}'
    with _lock:
        task = pool.submit(render, settings, path)
        _drafts[key] = Draft(settings, path, task)
        task.add_done_callback(lambda _: expire_later(key))
    return key


def expire_later(key):
    timer = Timer(1800, discard, args=(key,))
    timer.daemon = True
    timer.start()


def discard(key):
    with _lock:
        draft = _drafts.pop(key, None)
        if draft:
            draft.task.cancel()
            draft.task.add_done_callback(lambda _: draft.path.unlink(missing_ok=True))


def get(key):
    with _lock:
        if key not in _drafts:
            raise HTTPException(404, 'Preview expired. Generate speech again.')
        return _drafts[key]


def ready(key):
    draft = get(key)
    if not draft.task.done() or draft.task.exception():
        raise HTTPException(409, 'This preview is not ready.')
    return draft


def save(key, name):
    with _lock:
        draft = ready(key)
        path = None
        try:
            with db.begin() as conn:
                record = jobs.insert().values(**draft.settings.model_dump(), name=name,
                                              status='ready', duration=draft.task.result())
                job_id = conn.execute(record).inserted_primary_key[0]
                path = AUDIO / f'{job_id}.{draft.settings.format}'
                shutil.copyfile(draft.path, path)
        except IntegrityError as exc:
            raise HTTPException(409, 'This project no longer exists.') from exc
        except Exception:
            if path:
                path.unlink(missing_ok=True)
            raise
        discard(key)
        return {'id': job_id, 'name': name, 'project_id': draft.settings.project_id}


def replace(key, job_id, edit):
    """Replace one recording, rolling back both file changes and metadata on failure."""
    with _lock, TemporaryDirectory(dir=AUDIO) as folder:
        draft = ready(key)
        staged = Path(folder) / 'new'
        backup = Path(folder) / 'old'
        shutil.copyfile(draft.path, staged)
        target = AUDIO / f'{job_id}.{draft.settings.format}'
        installed = False
        original = None
        try:
            with db.begin() as conn:
                conn.exec_driver_sql('BEGIN IMMEDIATE')
                row = conn.execute(select(jobs).where(jobs.c.id == job_id)).mappings().first()
                if not row:
                    raise HTTPException(404, 'Recording no longer exists.')
                if row['status'] in ('queued', 'running'):
                    raise HTTPException(409, 'Wait for the current generation to finish.')
                previous = previous_settings.c.job_id == job_id
                version = conn.scalar(select(previous_settings.c.version).where(previous)) or 0
                if version != edit.version:
                    raise HTTPException(409, 'Recording changed elsewhere. Reopen it from History.')
                snapshot = {key: row[key] for key in (*Generation.model_fields, 'name')}
                conn.execute(previous_settings.delete().where(previous))
                conn.execute(previous_settings.insert().values(
                    job_id=job_id, version=version + 1, settings=json.dumps(snapshot)))
                conn.execute(jobs.update().where(jobs.c.id == job_id).values(
                    **draft.settings.model_dump(), name=edit.name, status='ready',
                    duration=draft.task.result(), error=None))
                original = AUDIO / f"{job_id}.{row['format']}"
                if original.exists():
                    original.rename(backup)
                staged.replace(target)
                installed = True
        except Exception as error:
            if installed:
                target.unlink(missing_ok=True)
            if backup.exists():
                backup.replace(original)
            if isinstance(error, IntegrityError):
                raise HTTPException(409, 'This project no longer exists.') from error
            raise
        discard(key)
        return {'id': job_id, 'name': edit.name, 'project_id': draft.settings.project_id,
                'version': version + 1}
