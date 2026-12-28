"""Offline smoke test with a disposable database, model cache and voice required."""
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
import requests

root = Path(__file__).resolve().parents[1]


def check(folder):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    url = f'http://127.0.0.1:{port}/api'
    for restart in (False, True):
        server = subprocess.Popen(
            [sys.executable, '-m', 'uvicorn', 'backend.main:app', '--port', str(port), '--log-level', 'warning'],
            cwd=root, env=dict(os.environ, STUDIO_DATA=folder, HF_HUB_OFFLINE='1'))
        try:
            for _ in range(100):
                try:
                    projects = requests.get(url + '/projects', timeout=2).json()
                    break
                except requests.ConnectionError:
                    time.sleep(.2)
            else:
                raise RuntimeError('Server unavailable')
            if restart:
                assert projects[0]['name'] == 'Test'
                assert requests.get(url + '/audio/1').content.startswith(b'RIFF')
                assert any(v['id'] == custom for v in requests.get(url + '/voices').json())
                assert requests.delete(url + '/projects/1').status_code == 409
                assert requests.delete(url + '/history/1').status_code == 200
                assert not (Path(folder) / 'storage/audio/1.wav').exists()
                assert requests.get(url + '/audio/1').status_code == 404
                assert requests.delete(url + '/history/1').status_code == 404
                assert requests.get(url + '/history').json()['total'] == 0
                assert requests.get(url + '/projects').json()[0]['count'] == 0
                continue
            assert not projects
            assert requests.post(url + '/projects', json={'name':'Test'}).status_code == 201
            assert requests.post(url + '/projects', json={'name':'test'}).status_code == 409
            assert requests.post(url + '/generate', json={'project_id':1, 'text':'Hello.', 'voice':'invalid'}).status_code == 422
            assert requests.post(url + '/generate', json={'project_id':1, 'text':'Hello.'}).status_code == 202
            for _ in range(180):
                row = requests.get(url + '/generations/1').json()
                if row['status'] == 'ready':
                    break
                assert row['status'] != 'failed', row
                time.sleep(1)
            else:
                raise RuntimeError('Generation timed out')
            from huggingface_hub import try_to_load_from_cache
            pack = Path(try_to_load_from_cache('hexgrad/Kokoro-82M', 'voices/af_heart.pt'))
            fields = {'name': 'Sample', 'gender': 'Female', 'permission': 'true'}
            bad = requests.post(url + '/voices', data=fields, files={'file': ('bad.pt', b'bad')})
            assert bad.status_code == 422
            saved = requests.post(url + '/voices', data=fields, files={'file': ('test.pt', pack.read_bytes())})
            assert saved.status_code == 201
            custom = saved.json()['id']
            assert requests.get(url + '/voices/' + custom + '/preview').content.startswith(b'RIFF')
            assert requests.get(url + '/history?project_id=1').json()['total'] == 1
        finally:
            server.terminate()
            server.wait(timeout=90)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        check(folder)
    print('Offline generation and restart checks passed.')
