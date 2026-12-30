from fastapi import APIRouter, HTTPException
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError

from backend.database import AUDIO, db, jobs, projects
from backend.models import Project

router = APIRouter(prefix='/projects')


@router.get('')
def list_projects():
    query = (select(projects, func.count(jobs.c.id).label('count'))
             .outerjoin(jobs).group_by(projects.c.id).order_by(projects.c.id.desc()))
    with db.connect() as conn:
        return [dict(row) for row in conn.execute(query).mappings()]


@router.post('', status_code=201)
def create(data: Project):
    return save(data)


@router.patch('/{project_id}')
def rename(data: Project, project_id: int):
    return save(data, project_id)


def save(data: Project, project_id: int | None = None):
    statement = projects.insert() if project_id is None else projects.update().where(projects.c.id == project_id)
    try:
        with db.begin() as conn:
            row = conn.execute(statement.values(name=data.name).returning(projects)).mappings().first()
            if not row:
                raise HTTPException(404, 'Project not found.')
            return dict(row)
    except IntegrityError:
        raise HTTPException(409, 'Choose a different project name.')


@router.delete('/{project_id}')
def remove(project_id: int, move_to: int | None = None, delete_count: int | None = None):
    if move_to == project_id or (move_to is not None and delete_count is not None):
        raise HTTPException(422, 'Choose a different destination or delete the recordings.')
    staged = []
    try:
        with db.begin() as conn:
            conn.exec_driver_sql('BEGIN IMMEDIATE')
            if conn.scalar(select(projects.c.id).where(projects.c.id == project_id)) is None:
                raise HTTPException(404, 'Project not found.')
            belongs = jobs.c.project_id == project_id
            rows = conn.execute(select(jobs.c.id, jobs.c.status, jobs.c.format).where(belongs)).all()
            if any(row.status in ('queued', 'running') for row in rows):
                raise HTTPException(409, 'Wait for generation to finish before deleting this project.')
            if move_to is not None:
                if conn.scalar(select(projects.c.id).where(projects.c.id == move_to)) is None:
                    raise HTTPException(409, 'Destination no longer exists. Refresh Projects.')
                conn.execute(jobs.update().where(belongs).values(project_id=move_to))
            elif rows:
                if delete_count != len(rows):
                    raise HTTPException(409, 'Check the recording count and confirm deletion again.')
                for row in rows:
                    path = AUDIO / f'{row.id}.{row.format}'
                    if path.exists():
                        temporary = path.with_suffix(path.suffix + '.deleting')
                        path.rename(temporary)
                        staged.append((path, temporary))
                conn.execute(jobs.delete().where(belongs))
            conn.execute(projects.delete().where(projects.c.id == project_id))
    except Exception:
        for path, temporary in staged:
            temporary.rename(path)
        raise
    for _, temporary in staged:
        temporary.unlink(missing_ok=True)
    return {'deleted': True}
