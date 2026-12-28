from fastapi import APIRouter, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from uuid import uuid4

from backend.database import db, jobs, UPLOADS
from backend.models import Generation
from backend.services.worker import pool, run_job

router = APIRouter()


@router.post('/generate', status_code=202)
def generate(data: Generation):
    if not data.text.replace('[pause]', '').strip() or data.text.count('[pause]') > 100:
        raise HTTPException(422, 'Include spoken text and at most 100 pauses.')
    try:
        with db.begin() as conn:
            job_id = conn.execute(jobs.insert().values(**data.model_dump())).inserted_primary_key[0]
    except IntegrityError:
        raise HTTPException(404, 'Choose an existing project.')
    pool.submit(run_job, job_id)
    return {'id': job_id}


@router.get('/generations/{job_id}')
def get_job(job_id: int):
    with db.connect() as conn:
        row = conn.execute(select(jobs).where(jobs.c.id == job_id)).mappings().first()
        if not row:
            raise HTTPException(404, 'Generation not found.')
        return dict(row)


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
