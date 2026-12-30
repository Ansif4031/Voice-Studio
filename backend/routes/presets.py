from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.database import db, presets
from backend.models import Preset

router = APIRouter(prefix='/presets')


@router.get('')
def list_presets():
    with db.connect() as conn:
        return [dict(row) for row in conn.execute(select(presets).order_by(presets.c.name)).mappings()]


def write(statement, preset):
    try:
        with db.begin() as conn:
            row = conn.execute(statement.values(**preset.model_dump()).returning(presets)).mappings().first()
            if row is None:
                raise HTTPException(404, 'Preset no longer exists. Refresh Studio.')
            return dict(row)
    except IntegrityError as exc:
        raise HTTPException(409, 'A preset with this name already exists.') from exc


@router.post('', status_code=201)
def create(preset: Preset):
    return write(presets.insert(), preset)


@router.put('/{preset_id}')
def update(preset_id: int, preset: Preset):
    return write(presets.update().where(presets.c.id == preset_id), preset)


@router.delete('/{preset_id}')
def delete(preset_id: int):
    with db.begin() as conn:
        if not conn.execute(presets.delete().where(presets.c.id == preset_id)).rowcount:
            raise HTTPException(404, 'Preset no longer exists. Refresh Studio.')
    return {'deleted': True}
