from fastapi import APIRouter, HTTPException
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError

from backend.database import db, jobs, projects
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
def remove(project_id: int):
    try:
        with db.begin() as conn:
            if not conn.execute(projects.delete().where(projects.c.id == project_id)).rowcount:
                raise HTTPException(404, 'Project not found.')
            return {'deleted': True}
    except IntegrityError:
        raise HTTPException(409, 'Only empty projects can be deleted.')
