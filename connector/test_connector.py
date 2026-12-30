"""Exercise DCR, pairing, PKCE, refresh, scopes, tool discovery and access boundaries."""
import asyncio
import base64
import hashlib
import os
import json
import socket
import subprocess
import sys
import secrets
import tempfile
from urllib.parse import parse_qs, urlsplit

import httpx

from connector.auth import pairing_code
from connector.server import create_app


async def check(port=1):
    base = 'https://studio.example'
    callback = 'https://chatgpt.com/connector/oauth/test'
    app = create_app(base, port)
    async with app.router.lifespan_context(app), httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),base_url=base) as c:
        assert (await c.get('/api/projects')).status_code == 404
        assert (await c.get('/')).status_code == 404
        assert (await c.delete('/mcp')).status_code in (401,405)
        info = await c.get('/.well-known/oauth-protected-resource/mcp')
        assert info.json()['resource'] == base+'/mcp'
        assert (await c.post('/register',json={'redirect_uris':['https://example.org/']})).status_code == 400
        client = await c.post('/register',json={'redirect_uris':[callback],'token_endpoint_auth_method':'client_secret_post'})
        assert client.status_code == 201, client.text
        creds = {k:client.json()[k] for k in ('client_id','client_secret')}
        verifier = secrets.token_urlsafe(48)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
        auth = await c.get('/authorize',params=dict(client_id=creds['client_id'],response_type='code',
            state='test',scope='studio offline_access',resource=base+'/mcp',redirect_uri=callback,
            code_challenge=challenge,code_challenge_method='S256'))
        assert auth.status_code == 302, auth.text
        url = auth.headers['location']
        page = await c.get(url)
        assert page.headers['referrer-policy'] == 'same-origin'
        valid_code = pairing_code()
        for origin in ('null', 'https://unrelated.example'):
            rejected = await c.post(url,headers={'origin':origin},data={'code':valid_code})
            assert rejected.status_code == 403 and rejected.text == 'Invalid origin.'
        assert (await c.post(url,headers={'origin':base},data={'code':'wrong'})).status_code == 403
        paired = await c.post(url,headers={'origin':base},data={'code':valid_code})
        assert paired.status_code == 303, paired.text
        code = parse_qs(urlsplit(paired.headers['location']).query)['code'][0]
        data = dict(**creds, grant_type='authorization_code',redirect_uri=callback,code=code,
                    code_verifier=verifier,resource=base+'/mcp')
        token = await c.post('/token',data=data)
        assert token.status_code==200,token.text
        assert (await c.post('/token',data=data)).status_code==400
        refresh = dict(**creds,grant_type='refresh_token',refresh_token=token.json()['refresh_token'])
        token = await c.post('/token',data=refresh)
        assert token.status_code==200,token.text
        assert (await c.post('/token',data=refresh)).status_code==400
        headers = {'Accept':'application/json, text/event-stream'}
        msg = dict(jsonrpc='2.0',id=1,method='tools/list',params={})
        assert (await c.post('/mcp',json=msg,headers=headers)).status_code==401
        headers['Authorization']='Bearer '+token.json()['access_token']
        response = await c.post('/mcp',json=msg,headers=headers)
        assert response.status_code==200, response.text
        tools = response.json()['result']['tools']
        assert len(tools)==16, [t['name'] for t in tools]
        assert not any('delete' in t['name'] for t in tools)
        for tool in tools:
            if tool['name'].startswith('import_'):
                schema=tool['inputSchema']
                file=schema['properties']['file']
                if '$ref' in file:
                    file=schema['$defs'][file['$ref'].split('/')[-1]]
                assert set(file['required'])=={'download_url','file_id'}
                assert tool['_meta']['openai/fileParams']==['file']
        msg.update(method='tools/call',params={'name':'delete_project','arguments':{'project_id':1}})
        assert (await c.post('/mcp',json=msg,headers=headers)).json()['result']['isError']
        print('OAuth, tool schemas and access checks passed', flush=True)
        if port != 1:
            async def call(tool_name, **args):
                msg.update(method='tools/call',params={'name': tool_name, 'arguments': args})
                response = (await c.post('/mcp',json=msg,headers=headers)).json()['result']
                assert not response['isError'], response
                return json.loads(response['content'][0]['text'])

            project = await call('create_project', name='Podcast')
            await call('rename_project', project_id=project['id'], name='Morning')
            preset = await call('create_preset', name='Narration', voice='af_heart')
            await call('update_preset',preset_id=preset['id'],speed=1.1)
            draft = await call('generate_speech', project_id=project['id'], preset_id=preset['id'],
                               text='[curious]Hello?[/curious] [short pause] Welcome.')
            for _ in range(150):
                result = await call('generation_status',draft_id=draft['draft_id'])
                if result['status']=='ready':
                    break
                assert result['status']!='failed'
                await asyncio.sleep(1)
            audio = await c.get(result['listen_url'])
            assert audio.content.startswith(b'RIFF')
            assert (await call('history'))['total']==0
            saved = await call('save_recording', draft_id=draft['draft_id'],name='Episode 1')
            assert saved['speed']==1.1 and saved['name']=='Episode 1'
            assert (await c.get(saved['listen_url'])).content == audio.content
            assert (await call('history',project_id=project['id']))['total']==1
            retry = await call('regenerate', recording_id=saved['id'],voice='am_michael',format='mp3')
            for _ in range(100):
                status = await call('generation_status',draft_id=retry['draft_id'])
                if status['status']=='ready':
                    break
                await asyncio.sleep(1)
            assert status['format']=='mp3'
            assert (await call('history'))['total']==1
            print('Studio speech, playback, save, history and regeneration passed')


async def integration(folder):
    with socket.socket() as listener:
        listener.bind(('127.0.0.1',0))
        port=listener.getsockname()[1]
    process = subprocess.Popen([sys.executable,'-m','uvicorn','backend.main:app','--port',str(port),
                                '--log-level','warning'],env=dict(os.environ,STUDIO_DATA=folder,
                                HF_HUB_OFFLINE='1',OMP_NUM_THREADS='2'))
    try:
        async with httpx.AsyncClient(trust_env=False) as client:
            for _ in range(100):
                try:
                    await client.get(f'http://127.0.0.1:{port}/api/voices')
                    break
                except httpx.ConnectError:
                    await asyncio.sleep(.2)
        await check(port)
    finally:
        process.terminate()
        process.wait(timeout=90)



if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        os.environ['XDG_STATE_HOME'] = folder
        asyncio.run(integration(folder) if '--integration' in sys.argv else check())
