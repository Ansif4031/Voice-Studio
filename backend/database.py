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
