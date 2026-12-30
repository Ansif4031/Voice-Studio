from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend.database import ROOT, initialize
from backend.routes import projects, voices, generations, history, presets
from backend.services import worker


@asynccontextmanager
async def lifespan(app):
    initialize()
    worker.start()
    yield
    worker.pool.shutdown()


app = FastAPI(lifespan=lifespan, title='Voice Studio')
app.add_middleware(TrustedHostMiddleware, allowed_hosts=['localhost','127.0.0.1'])


@app.middleware('http')
async def local_requests(request: Request, call_next):
    origin = request.headers.get('origin')
    if request.method not in ('HEAD', 'GET') and origin and origin != str(request.base_url).rstrip('/'):
        return JSONResponse({'detail': 'Use the local Studio page.'}, status_code=403)
    return await call_next(request)


for module in (projects, voices, generations, history, presets):
    app.include_router(module.router, prefix='/api')

app.mount('/', StaticFiles(directory=ROOT / 'web/dist', html=True), name='web')
