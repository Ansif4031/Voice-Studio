"""Single-owner ChatGPT OAuth provider. Protocol and PKCE checks use the MCP SDK."""
import os
import re
import secrets
import sqlite3
import time
from pathlib import Path

from mcp.server.auth.provider import (AccessToken, AuthorizationCode, AuthorizeError,
    RefreshToken, RegistrationError, TokenError, construct_redirect_uri)
from mcp.shared.auth import OAuthClientInformationFull, OAuthToken
from starlette.responses import HTMLResponse, PlainTextResponse, RedirectResponse

CALLBACK = re.compile(r'https://chatgpt\.com/(?:connector/oauth/[A-Za-z0-9_-]+|connector_platform_oauth_redirect)')
SCOPES = ['studio', 'offline_access']


def state_dir():
    folder = Path(os.getenv('XDG_STATE_HOME') or Path.home() / '.local/state') / 'voice-studio-mcp'
    folder.mkdir(mode=0o700, exist_ok=True, parents=True)
    if folder.stat().st_mode & 0o077:
        folder.chmod(0o700)
    return folder


def pairing_code():
    code = secrets.token_urlsafe(18)
    (state_dir() / 'pair').write_text(code)
    return code


class OwnerAuth:
    def __init__(self, base):
        self.base = base
        self.resource = base + '/mcp'
        self.pending = {}
        self.codes = {}
        self.clients = {}
        self.store = sqlite3.connect(state_dir() / 'oauth.db')
        self.store.execute('CREATE TABLE IF NOT EXISTS credentials '
                           '(issuer TEXT, kind TEXT, key TEXT, value TEXT, expires INTEGER, '
                           'PRIMARY KEY(issuer,kind,key))')

    def put(self, kind, key, data, expires):
        with self.store:
            self.store.execute('DELETE FROM credentials WHERE expires <= ?', (time.time(),))
            self.store.execute('INSERT OR REPLACE INTO credentials VALUES (?,?,?,?,?)',
                               (self.base, kind, key, data.model_dump_json(), expires))

    def read(self, kind, key, model):
        row = self.store.execute('SELECT value FROM credentials WHERE issuer=? AND kind=? '
                                 'AND key=? AND expires>?', (self.base, kind, key, time.time())).fetchone()
        return model.model_validate_json(row[0]) if row else None

    @staticmethod
    def remember(mapping, key, value):
        if len(mapping) >= 256:
            mapping.pop(next(iter(mapping)))
        mapping[key] = value

    async def register_client(self, client_info):
        if not client_info.redirect_uris or not all(CALLBACK.fullmatch(str(url)) for url in client_info.redirect_uris):
            raise RegistrationError('invalid_redirect_uri', 'Only ChatGPT callbacks are supported.')
        if client_info.token_endpoint_auth_method not in ('none','client_secret_post','client_secret_basic'):
            raise RegistrationError('invalid_client_metadata', 'Unsupported client authentication.')
        self.remember(self.clients, client_info.client_id, client_info)

    async def get_client(self, client_id):
        return self.clients.get(client_id) or self.read('client', client_id, OAuthClientInformationFull)

    async def authorize(self, client, params):
        if params.resource and params.resource != self.resource:
            raise AuthorizeError('invalid_request', 'Invalid resource.')
        if not params.code_challenge or not CALLBACK.fullmatch(str(params.redirect_uri)):
            raise AuthorizeError('invalid_request', 'ChatGPT callback and PKCE are required.')
        ticket = secrets.token_urlsafe(32)
        self.remember(self.pending, ticket, (time.time()+600, client, params))
        return self.base + '/pair/' + ticket

    async def consent(self, request):
        ticket = request.path_params['ticket']
        entry = self.pending.get(ticket)
        if not entry or entry[0] < time.time():
            return PlainTextResponse('Connection expired. Start again from ChatGPT.', 400)
        if request.method == 'GET':
            return HTMLResponse("""<!doctype html><meta name=viewport content="width=device-width">
            <title>Connect Voice Studio</title>
            <style>body{font:17px/1.6 system-ui;max-width:480px;margin:12vh auto;padding:20px;color:#211b39}
            button,input{display:block;padding:12px;font:inherit;margin:15px 0;border-radius:10px}
            button{background:#6943ea;color:white;border:0}code{background:#efedff;padding:6px}</style>
            <h1>Connect Voice Studio</h1>
            <p>Allow ChatGPT to read your projects, voices, scripts and recordings, create or update settings,
            import voices, generate audio and save recordings. No deletion tools are available.</p>
            <p>Only continue if you started this connection in ChatGPT. Run
            <code>./start.sh --pair</code> in your project folder and enter the code here within five minutes.
            Keep the code out of chat.</p>
            <form method=post><label>One-time pairing code
            <input name=code type=password autocomplete=off required></label>
            <button>Allow ChatGPT</button></form>""",
            # no-referrer makes browsers send Origin: null on form POST.
            headers={'Cache-Control':'no-store','Referrer-Policy':'same-origin',
                     'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
        if request.headers.get('origin') != self.base:
            return PlainTextResponse('Invalid origin.', 403)
        form = await request.form()
        supplied = str(form.get('code','')).strip().encode()
        path = state_dir() / 'pair'
        try:
            valid = time.time()-path.stat().st_mtime < 300 and secrets.compare_digest(path.read_bytes(), supplied)
        except FileNotFoundError:
            valid = False
        if not valid:
            return PlainTextResponse('Invalid or expired code. Go back and generate a fresh code.', 403)
        path.unlink()
        _, client, params = self.pending.pop(ticket)
        self.put('client', client.client_id, client, time.time()+365*86400)
        code = secrets.token_urlsafe(32)
        self.remember(self.codes, code, AuthorizationCode(
            code=code, scopes=params.scopes or ['studio'], expires_at=time.time()+120,
            client_id=client.client_id, code_challenge=params.code_challenge,
            redirect_uri=params.redirect_uri, resource=self.resource,
            redirect_uri_provided_explicitly=params.redirect_uri_provided_explicitly))
        return RedirectResponse(construct_redirect_uri(str(params.redirect_uri), code=code, state=params.state),
                                status_code=303, headers={'Referrer-Policy':'no-referrer','Cache-Control':'no-store'})

    async def load_authorization_code(self, client, authorization_code):
        code = self.codes.get(authorization_code)
        if code and code.client_id == client.client_id and code.expires_at > time.time():
            return code

    def issue(self, client, scopes):
        now = int(time.time())
        attrs = dict(client_id=client.client_id, scopes=scopes, resource=self.resource)
        access = AccessToken(**attrs, token=secrets.token_urlsafe(32), expires_at=now+3600)
        refresh = RefreshToken(**attrs, token=secrets.token_urlsafe(32), expires_at=now+30*86400)
        self.put('access', access.token, access, access.expires_at)
        self.put('refresh', refresh.token, refresh, refresh.expires_at)
        return OAuthToken(access_token=access.token, refresh_token=refresh.token,
                          expires_in=3600, scope=' '.join(scopes))

    async def exchange_authorization_code(self, client, authorization_code):
        if self.codes.pop(authorization_code.code, None) is None:
            raise TokenError('invalid_grant')
        return self.issue(client, authorization_code.scopes)

    async def load_access_token(self, token):
        return self.read('access', token, AccessToken)

    async def load_refresh_token(self, client, refresh_token):
        token = self.read('refresh', refresh_token, RefreshToken)
        if token and token.client_id == client.client_id:
            return token

    async def exchange_refresh_token(self, client, refresh_token, scopes):
        with self.store:
            result = self.store.execute("DELETE FROM credentials WHERE issuer=? AND kind='refresh' AND key=?",
                                        (self.base, refresh_token.token))
            if not result.rowcount:
                raise TokenError('invalid_grant')
        return self.issue(client, scopes)

    async def revoke_token(self, token):
        with self.store:
            self.store.execute("DELETE FROM credentials WHERE issuer=? AND kind IN ('access','refresh') "
                               "AND json_extract(value,'$.client_id')=?", (self.base, token.client_id))
