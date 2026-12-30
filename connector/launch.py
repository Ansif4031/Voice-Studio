"""Start and stop the dashboard, MCP listener and its dedicated ngrok tunnel together."""
import asyncio
from contextlib import nullcontext
import json
import os
import re
import signal
import socket
import sys

import httpx
import uvicorn

from connector.auth import state_dir
from connector.server import create_app


class ManagedServer(uvicorn.Server):
    def capture_signals(self):
        return nullcontext()


async def stop(process):
    if process and process.returncode is None:
        process.terminate()
        try:
            await asyncio.wait_for(process.wait(), 20)
        except TimeoutError:
            process.kill()
            await process.wait()


async def tunnel_url(process):
    async for line in process.stdout:
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if event.get('msg') == 'started tunnel' and re.fullmatch(r'https://[a-zA-Z0-9.-]+', event.get('url','')):
            return event['url']
        if event.get('lvl') in ('error','eror','crit'):
            codes = re.findall(r'ERR_NGROK_\d+', str(event))
            if codes:
                raise RuntimeError(codes[0])
    raise RuntimeError('ngrok exited before creating a tunnel')


async def drain(process):
    async for _ in process.stdout:
        pass


async def bridge(port):
    with socket.socket() as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        listener.bind(('127.0.0.1', int(os.getenv('MCP_PORT', '8765'))))
        listener.listen()
        command = ['ngrok','http',f'http://127.0.0.1:{listener.getsockname()[1]}',
                   '--log=stdout','--log-format=json','--inspect=false']
        if os.getenv('NGROK_URL'):
            command.append('--url='+os.environ['NGROK_URL'])
        agent = await asyncio.create_subprocess_exec(*command, stdout=asyncio.subprocess.PIPE,
                                                     stderr=asyncio.subprocess.STDOUT)
        server_task = None
        try:
            url = await asyncio.wait_for(tunnel_url(agent), 45)
            reader = asyncio.create_task(drain(agent))
            app = create_app(url, port)
            server = ManagedServer(uvicorn.Config(app, access_log=False, proxy_headers=False, log_level='warning'))
            # Own signal handling in the supervisor so the tunnel is closed before the port is released.
            server_task = asyncio.create_task(server.serve(sockets=[listener.dup()]))
            while not server.started:
                if server_task.done():
                    await server_task
                    raise RuntimeError('MCP did not start')
                await asyncio.sleep(.1)
            print(f'ChatGPT MCP URL: {url}/mcp\nOAuth pairing: run ./start.sh --pair in another terminal.', flush=True)
            (state_dir() / 'endpoint').write_text(url + '/mcp')
            await asyncio.wait([reader, server_task], return_when=asyncio.FIRST_COMPLETED)
            raise RuntimeError('MCP listener or ngrok stopped')
        finally:
            await stop(agent)
            if server_task:
                server.should_exit = True
                await server_task
            (state_dir() / 'endpoint').unlink(missing_ok=True)


async def run():
    port = int(os.getenv('PORT','8000'))
    # Never connect the bridge to a different application occupying the dashboard port.
    with socket.socket() as check:
        check.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        check.bind(('127.0.0.1', port))
    studio = await asyncio.create_subprocess_exec(sys.executable,'-m','uvicorn','backend.main:app',
                                                  '--host','127.0.0.1','--port',str(port))
    connector = None
    try:
        async with httpx.AsyncClient(trust_env=False) as client:
            while studio.returncode is None:
                try:
                    health = await client.get(f'http://127.0.0.1:{port}/api/voices')
                    if health.is_success:
                        break
                except httpx.HTTPError:
                    pass
                await asyncio.sleep(.4)
        if studio.returncode is None:
            connector = asyncio.create_task(bridge(port))
            waiter = asyncio.create_task(studio.wait())
            await asyncio.wait([connector, waiter], return_when=asyncio.FIRST_COMPLETED)
            if connector.done():
                try:
                    await connector
                except Exception as exc:
                    print(f'MCP unavailable ({exc!r}). Studio remains local. Check ngrok config and restart.', flush=True)
        return await studio.wait()
    finally:
        if connector:
            connector.cancel()
            await asyncio.gather(connector, return_exceptions=True)
        await stop(studio)


if __name__ == '__main__':
    signal.signal(signal.SIGTERM, lambda *_: signal.raise_signal(signal.SIGINT))
    try:
        sys.exit(asyncio.run(run()))
    except KeyboardInterrupt:
        pass
