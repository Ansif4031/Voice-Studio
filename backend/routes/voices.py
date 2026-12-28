import asyncio
import logging
from pathlib import Path
from uuid import uuid4
from zipfile import BadZipFile

from fastapi import APIRouter, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.database import db, voice_profiles
from backend.models import VOICES
from backend.services import profiles
from backend.services.worker import pool, preview

router = APIRouter(prefix='/voices')
BUILTINS = [{'id': v, 'name': v[3:].title(), 'gender': 'Female' if v[1]=='f' else 'Male',
             'kind': 'builtin'} for v in VOICES]


@router.get('')
def voices():
    columns = voice_profiles.c
    with db.connect() as conn:
        uploaded = conn.execute(select(columns.id, columns.name, columns.gender, columns.kind)
                                .order_by(columns.name)).mappings()
        return BUILTINS + [dict(row) for row in uploaded]


@router.post('', status_code=201)
async def upload_voice(file: UploadFile, name: str = Form(), gender: str = Form(),
                       permission: bool = Form(False)):
    name = name.strip()
    if not name or len(name) > 40 or not name.isprintable() or gender not in ('Female','Male'):
        raise HTTPException(422, 'Enter a voice name and select a base voice.')
    if any(v['name'].casefold() == name.casefold() for v in voices()):
        raise HTTPException(409, 'This voice name is already taken.')
    extension = Path(file.filename or '').suffix.lower()
    if extension not in ('.wav', '.mp3', '.pt', '.bin'):
        raise HTTPException(422, 'Choose WAV, MP3, PT or BIN.')
    if not permission:
        raise HTTPException(422, 'Confirm permission to use this voice.')
    data = await file.read(12 * 1024 * 1024 + 1)
    if len(data) > 12 * 1024 * 1024:
        raise HTTPException(413, 'Choose a file up to 12 MB.')
    kind = 'pack' if extension in ('.pt', '.bin') else 'reference'
    try:
        if kind == 'pack':
            embedding = profiles.pack(data, extension)
        else:
            embedding = await asyncio.wrap_future(pool.submit(profiles.reference, data))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except (BadZipFile, EOFError, NotImplementedError) as exc:
        raise HTTPException(422, 'Invalid Kokoro pack.') from exc
    except Exception as exc:
        logging.exception('Voice import failed')
        raise HTTPException(422, 'Could not read the voice. Check the file and OpenVoice installation.') from exc
    profile = dict(id='custom_' + uuid4().hex, name=name, gender=gender, kind=kind)
    try:
        with db.begin() as conn:
            conn.execute(voice_profiles.insert().values(**profile, embedding=embedding))
    except IntegrityError:
        raise HTTPException(409, 'This voice name is already taken.')
    return profile


@router.get('/{voice}/preview')
async def sample(voice: str):
    if not profiles.exists(voice):
        raise HTTPException(404, 'Unknown voice.')
    try:
        path = await asyncio.wrap_future(pool.submit(preview, voice))
    except Exception:
        logging.exception('Voice preview failed')
        raise HTTPException(503, 'Preview failed. Check that this voice is downloaded.')
    return FileResponse(path, media_type='audio/wav')
