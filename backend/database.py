import os
from pathlib import Path

from sqlalchemy import (Column, LargeBinary, Integer, Float, Text, Table, MetaData,
                        ForeignKey, create_engine, event, func)

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.getenv('STUDIO_DATA', ROOT))
AUDIO, UPLOADS, PREVIEWS = [DATA / 'storage' / name for name in ('audio','uploads','previews')]
for folder in (DATA / 'database', AUDIO, UPLOADS, PREVIEWS):
    folder.mkdir(exist_ok=True, parents=True)

db = create_engine(f"sqlite:///{DATA / 'database/studio.db'}")


@event.listens_for(db, 'connect')
def foreign_keys(connection, _):
    connection.execute('PRAGMA foreign_keys=ON')


meta = MetaData()
projects = Table('projects', meta,
    Column('id', Integer, primary_key=True),
    Column('name', Text(collation='NOCASE'), nullable=False, unique=True),
    sqlite_autoincrement=True)
jobs = Table('generations', meta,
    Column('name', Text),
    Column('id', Integer, primary_key=True),
    Column('project_id', ForeignKey('projects.id'), nullable=False),
    Column('text', Text), Column('voice', Text), Column('language', Text),
    Column('speed', Float), Column('pitch', Integer), Column('format', Text),
    Column('created', Text, server_default=func.current_timestamp()),
    Column('status', Text, default='queued'), Column('duration', Float),
    Column('error', Text), sqlite_autoincrement=True)

voice_profiles = Table('voice_profiles', meta,
    Column('id', Text, primary_key=True),
    Column('name', Text(collation='NOCASE'), nullable=False, unique=True),
    Column('gender', Text, nullable=False), Column('kind', Text, nullable=False),
    Column('embedding', LargeBinary, nullable=False))

presets = Table('presets', meta,
    Column('id', Integer, primary_key=True),
    Column('name', Text(collation='NOCASE'), nullable=False, unique=True),
    Column('voice', Text, nullable=False), Column('language', Text, nullable=False),
    Column('speed', Float, nullable=False), Column('pitch', Integer, nullable=False),
    Column('format', Text, nullable=False), sqlite_autoincrement=True)


def initialize():
    meta.create_all(db)
    with db.begin() as conn:
        columns = conn.exec_driver_sql('PRAGMA table_info(generations)').all()
        if 'name' not in {column.name for column in columns}:
            conn.exec_driver_sql('ALTER TABLE generations ADD COLUMN name TEXT')


# One metadata-only undo snapshot per recording. Removing a recording clears it.
previous_settings = Table('previous_settings', meta,
    Column('job_id', ForeignKey('generations.id', ondelete='CASCADE'), primary_key=True),
    Column('version', Integer, nullable=False),
    Column('settings', Text, nullable=False))
