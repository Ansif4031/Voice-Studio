# Voice Studio

Run `./start.sh` from the repository root, then open [Voice Studio](http://127.0.0.1:8000). Stop it with Ctrl+C. Use `PORT=8010 ./start.sh` if the port is occupied. The server listens only on this computer. Run one instance per database.

## Make a recording

1. In Studio, choose a project or create one. Enter a script or import a UTF-8 .txt file of up to 10,000 characters. Each [pause] adds half a second.
2. Choose an American English voice, speed, pitch and WAV or MP3. Preview and apply voices in Voices. Pitch shifts are FFmpeg processing, not emotional direction.
3. Generate speech. You can leave the page and check History while the worker runs. Edit opens a copy in Studio. Regenerate creates another recording without overwriting the original.

## Local files

- `web/` contains the Vite pages. The launcher builds them and FastAPI serves them. For hot reload, run `npm --prefix web run dev` alongside the default backend.
- `backend/` contains FastAPI routes, request models, SQLite definitions and a single worker that loads Kokoro at startup. See [API docs](http://127.0.0.1:8000/docs). Jobs left in progress resume at startup.
- [voice-engine](voice-engine/README.md) contains the shared engine, Python environment and standalone CLI.
- `database/studio.db` stores project names, scripts, settings and job history. `storage/audio/` holds generated audio, `storage/uploads/` holds imported text copies and `storage/previews/` holds voice previews. Back up database and storage together with the app stopped. Set STUDIO_DATA to a different directory to isolate both.
- The current draft uses browser tab storage. Only empty projects can be deleted. Earlier CLI WAVs and sample UI projects are separate from the database.

## Fresh installation

Install Node.js with npm, uv, Python 3.12 and espeak-ng. The launcher uses the engine environment and installs missing project dependencies on first setup. Internet access is needed for initial packages, the English model and uncached voices. After setup, run `voice-engine/tts/bin/python backend/cache_voices.py` to prefetch the 15 voices and the OpenVoice converter. The launcher enables Hugging Face offline mode automatically when the model and all voices are cached. FFmpeg comes from imageio-ffmpeg.

Run `voice-engine/tts/bin/python backend/test_studio.py` to exercise the local API with temporary data and cached models.

## Import voices

Open Voices → Upload voice, choose a file, name the profile, set the voice type and confirm you have permission. Preview the result, then select Apply to open Studio. Use the source filter to find imported profiles.

- For Kokoro 82M, supply a standard single-tensor .pt pack or a raw .bin file (510 × 1 × 256 little-endian float32 values). The importer reads only the weights, without unpickling uploaded data.
- For voice cloning, supply a 3–30 second mono or stereo WAV or MP3, up to 12 MB. Use one speaker in a quiet room. OpenVoice V2 transfers vocal characteristics to Heart or Michael. English pronunciation and rhythm still come from the base voice and resemblance varies. The first import may download the converter if it is missing.
- Profiles persist in the voice_profiles table in database/studio.db. Source recordings are discarded after processing. Protect database backups, cached previews and generated audio as private data. The converter runs locally on CPU. See voice-engine/openvoice/LICENSE for the third-party inference code.

## Run with Docker Compose

With Docker Engine and Compose installed, run the following from the project root.

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f studio
```

Open [Voice Studio](http://127.0.0.1:8080). To change the host port, run `STUDIO_PORT=8090 docker compose up -d`. Only the local machine can access this port.

The first build downloads CPU PyTorch, the English language package, Kokoro, all 15 voices and OpenVoice. Allow several GB of disk space. The built image runs offline as a non-root user. The container serves the compiled Vite pages and API from one process.

Docker starts with a separate, empty library. The named volume `studio-data` keeps the database and storage together under `/data`. Local recordings and voice profiles stay out of the build. Stop with `docker compose down` to keep the volume. Avoid the `-v` flag unless you intend to erase the Docker library.
