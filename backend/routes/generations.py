import json
from fastapi import APIRouter, HTTPException, UploadFile
from sqlalchemy import select
from fastapi.responses import FileResponse
from uuid import uuid4

from backend.database import db, jobs, projects, UPLOADS, previous_settings
from backend.models import Generation, RecordingName, ReplaceRecording
from backend.services import drafts
from delivery import parse_script

router = APIRouter()


@router.post('/generate', status_code=202)
def generate(data: Generation):
    try:
        parse_script(data.text)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    with db.connect() as conn:
        if conn.scalar(select(projects.c.id).where(projects.c.id == data.project_id)) is None:
            raise HTTPException(404, 'Choose an existing project.')
    return {'id': drafts.create(data)}


@router.get('/drafts/{key}')
def status(key: str):
    draft = drafts.get(key)
    task = draft.task
    if not task.done():
        return {'status': 'running' if task.running() else 'queued'}
    if task.exception():
        return {'status': 'failed', 'error': 'Generation failed. Check the script and voice.'}
    return {'status': 'ready', 'id': key, 'format': draft.settings.format,
            'project_id': draft.settings.project_id}


@router.get('/drafts/{key}/audio')
def preview_audio(key: str):
    draft = drafts.ready(key)
    return FileResponse(draft.path, headers={'Cache-Control': 'no-store'})


@router.post('/drafts/{key}/save', status_code=201)
def save(key: str, data: RecordingName):
    return drafts.save(key, data.name)


@router.put('/generations/{job_id}/replace/{key}')
def replace_recording(job_id: int, key: str, data: ReplaceRecording):
    return drafts.replace(key, job_id, data)


@router.get('/generations/{job_id}/previous')
def previous(job_id: int):
    with db.connect() as conn:
        item = conn.scalar(select(previous_settings.c.settings).where(previous_settings.c.job_id == job_id))
        if item is None:
            raise HTTPException(404, 'No earlier settings for this recording.')
        return json.loads(item)


@router.delete('/drafts/{key}')
def discard(key: str):
    drafts.discard(key)
    return {"discarded": True}


@router.get('/generations/{job_id}')
def get_job(job_id: int):
    with db.connect() as conn:
        query = select(jobs, previous_settings.c.version).outerjoin(previous_settings)
        row = conn.execute(query.where(jobs.c.id == job_id)).mappings().first()
        if not row:
            raise HTTPException(404, 'Generation not found.')
        return dict(row, version=row['version'] or 0)


@router.post('/history/{job_id}/regenerate', status_code=202)
def regenerate(job_id: int):
    row = get_job(job_id)
    return generate(Generation(**{key: row[key] for key in Generation.model_fields}))


@router.post('/upload')
def upload(file: UploadFile):
    if not (file.filename or '').lower().endswith('.txt'):
        raise HTTPException(422, 'Choose a UTF-8 .txt file.')
    try:
        text = file.file.read(40005).decode('utf-8-sig').strip()
    except UnicodeError:
        raise HTTPException(422, 'Use UTF-8 text.')
    if not text or len(text) > 10000 or file.file.read(1) or '\x00' in text:
        raise HTTPException(422, 'Choose a script of 1–10,000 characters.')
    (UPLOADS / f'{uuid4().hex}.txt').write_text(text, encoding='utf-8')
    return {'text': text}
