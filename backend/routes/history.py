from fastapi import APIRouter, Query, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import select, func

from backend.database import db, jobs, projects, AUDIO, previous_settings
from backend.routes.generations import get_job

router = APIRouter()


@router.get('/history')
def history(project_id: int | None = None, page: int = Query(1, ge=1, le=1000000)):
    query = (select(jobs, projects.c.name.label('project'), previous_settings.c.version)
             .select_from(jobs).join(projects).outerjoin(previous_settings))
    if project_id is not None:
        query = query.where(jobs.c.project_id == project_id)
    with db.connect() as conn:
        count = conn.scalar(select(func.count()).select_from(query.subquery()))
        rows = conn.execute(query.order_by(jobs.c.id.desc()).offset((page-1)*6).limit(6))
        return {'total': count, 'items': [dict(row) for row in rows.mappings()]}


@router.get('/audio/{job_id}')
def audio(job_id: int):
    row = get_job(job_id)
    path = AUDIO / f"{job_id}.{row['format']}"
    if row['status'] != 'ready' or not path.is_file():
        raise HTTPException(404, 'Audio unavailable.')
    return FileResponse(path, headers={'Cache-Control': 'no-store'}, media_type='audio/wav' if row['format'] == 'wav' else 'audio/mpeg')


@router.delete('/history/{job_id}')
def delete_recording(job_id: int):
    with db.begin() as conn:
        statement = jobs.delete().where(
            jobs.c.id == job_id, jobs.c.status.in_(['ready', 'failed'])
        ).returning(jobs.c.format)
        extension = conn.scalar(statement)
        if extension is None:
            if conn.scalar(select(jobs.c.id).where(jobs.c.id == job_id)) is None:
                raise HTTPException(404, 'Recording not found.')
            raise HTTPException(409, 'Wait for generation to finish before deleting.')
        try:
            (AUDIO / f'{job_id}.{extension}').unlink(missing_ok=True)
        except OSError as exc:
            raise HTTPException(500, 'Could not remove the audio file. Check folder permissions.') from exc
    return {'deleted': True}
