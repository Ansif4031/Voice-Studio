# Voice Studio

[View the architecture PDF](docs/architecture.pdf) · [Download the interactive diagram](docs/architecture.html) and open it in a browser.

Run `./start.sh` from the repository root, then open [Voice Studio](http://127.0.0.1:8000). Stop it with Ctrl+C. Use `PORT=8010 ./start.sh` if the port is occupied. The dashboard and REST API stay local. The launcher also starts an OAuth-protected MCP connector through ngrok by default. Use `./start.sh --local` for offline use without a tunnel. Run one instance per database.

## Connect ChatGPT

The Linux launcher uses the ngrok CLI and its existing account configuration. Verify it with `ngrok config check`. Docker Compose remains local and does not start ngrok.

1. Start `./start.sh` and leave it running. Copy the HTTPS address ending in `/mcp` from the terminal. Run `./start.sh --url` to show it again.
2. On [ChatGPT Plugins](https://chatgpt.com/plugins), use **+ → Add custom MCP server**. Enter Voice Studio, the HTTPS endpoint and OAuth with dynamic client registration. Follow the [OpenAI connection guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) for workspace permissions or older interfaces.
3. When ChatGPT opens the Voice Studio consent page, confirm its domain matches your ngrok endpoint. In another local terminal in this folder, run `./start.sh --pair`. Enter the one-time code only on that page within five minutes. Never paste the code in chat. Review the requested access and discovered tools before connecting.
4. Try “List my projects and voices. Preview a curious introduction in Heart, pause for 1.5 seconds and end excitedly. Wait for me to name and save it.”

The connector exposes 16 named tools for project listing, creation and renaming, voice browsing, previews and imports, text attachments, presets, history, recording details, speech generation, polling, regeneration and named saves. No deletion tools or arbitrary API proxy are exposed. Voice changes apply to generation requests or presets. They do not remotely operate an open browser tab.

Tools can read scripts and recordings across **all projects** and make changes under your local account. Only pair your own ChatGPT account. Speech runs locally, but tool requests, responses and audio retrieved remotely travel through ngrok. Anyone with a generated audio link can play that clip for up to 15 minutes. Unsaved previews expire after 30 minutes, and saving replaces the draft link. File imports require ChatGPT to supply an accessible attachment URL from an allowed OpenAI host. Use Studio directly if a client does not support the attachment type.

Ctrl+C stops the launcher and tunnel. Use `./start.sh --local` or `STUDIO_MCP=0 ./start.sh` to skip remote access. The connector binds to loopback on port 8765 (override with `MCP_PORT`). Set `NGROK_URL` to an HTTPS domain assigned to your ngrok account for a stable URL. If the public address changes, update the ChatGPT connection and authorize again. Pairing and OAuth state live outside the repository under `$XDG_STATE_HOME/voice-studio-mcp` (default `~/.local/state/voice-studio-mcp`). Keep this folder private. If ngrok fails to start, Studio stays available locally.

Run `voice-engine/tts/bin/python -m connector.test_connector` for isolated OAuth checks. Add `--integration` for an offline synthesis test using temporary Studio data.

## Make a recording

1. In Studio, choose a project or create one. Enter a script or import a UTF-8 .txt file of up to 10,000 characters. Each [pause] adds half a second.
2. Choose an American English voice, speed, pitch and WAV or MP3. Preview and apply voices in Voices. Pitch shifts are FFmpeg processing, not emotional direction.
3. Generate speech and listen in the preview dialog. Enter a recording name and choose Save recording to add it to History, or Discard to remove the preview. Unsaved audio expires after 30 minutes or a server restart. In History, Edit opens the saved script and settings. Replace recording updates the same entry after preview. Undo last edit loads the previous script and settings. Generate and replace again to restore them. Only one previous version of the settings is kept, with no audio backup. Regenerated audio may differ slightly from the original.

## Local files

- `web/` contains the Vite pages. The launcher builds them and FastAPI serves them. For hot reload, run `npm --prefix web run dev` alongside the default backend.
- `backend/` contains FastAPI routes, request models, SQLite definitions and a single worker that loads Kokoro at startup. See [API docs](http://127.0.0.1:8000/docs). Jobs left in progress resume at startup.
- [voice-engine](voice-engine/README.md) contains the shared engine, Python environment and standalone CLI.
- `database/studio.db` stores project names, scripts, settings and job history. `storage/audio/` holds generated audio, `storage/uploads/` holds imported text copies and `storage/previews/` holds voice previews. Back up database and storage together with the app stopped. Set STUDIO_DATA to a different directory to isolate both.
- The current draft uses browser tab storage. On Projects, choose Delete project to remove an empty project, move its generations to another project, or explicitly delete its history and audio. Active generations must finish first. Earlier CLI WAVs and sample UI projects are separate from the database.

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

## Pauses and emotions

Place the cursor in Studio and choose a pause length, then click the adjacent **+**. Short inserts `[short pause]` (0.25 s), Standard inserts `[pause]` (0.5 s), and Long inserts `[long pause]` (1.5 s). Pauses add silence to natural speech breaks.

Select a phrase, choose an emotion and click the adjacent **+**. With no selection, type inside the inserted tags. Both menus keep your last choice. For example, `[curious]What could be inside?[/curious] [long pause] [excited]A tiny music box![/excited]`. Keep emotion spans separate. Tags persist in History. These presets simulate delivery using pace, pitch and volume adjustments. Whisper is a soft filtered effect. Run `voice-engine/tts/bin/python voice-engine/test_delivery.py` to check the controls.

## Voice presets

In Studio, set the voice, speed, pitch and audio format. Click **Save as new** and enter a unique name. Choose the preset in **Voice settings** to reuse it across projects. The pencil updates or renames the selected preset. The trash button removes it after confirmation. Presets are stored in SQLite and leave scripts, inline emotions, pauses, project selection and past recordings unchanged.

On **Projects**, choose **Download ZIP** to export all completed recordings across every page, oldest first. The browser prepares the ZIP locally. It includes the original WAV and MP3 files only, with numbered filenames to preserve duplicate titles.
