"""Verify the migration with the current temporary lovable auth-session account.
Never prints credentials. Removes exactly the records it creates.
"""
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

config = {}
for line in Path('.env').read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        k, v = line.split('=', 1)
        config[k] = v.strip().strip('"').strip("'")
session = json.loads((Path.home()/'.cache/lovable-auth/session.json').read_text())
url = os.environ.get('SUPABASE_URL', config['VITE_SUPABASE_URL']).rstrip('/') + '/rest/v1/'
key = os.environ.get('SUPABASE_PUBLISHABLE_KEY', config['VITE_SUPABASE_PUBLISHABLE_KEY'])
token = session['access_token']
owner = session['user_id']

def call(path, method='GET', data=None, authenticated=True):
    headers = {'User-Agent': 'Mozilla/5.0', 'apikey': key, 'Content-Type': 'application/json', 'Prefer': 'return=representation'}
    if authenticated:
        headers['Authorization'] = 'Bearer ' + token
    request = Request(url + path, headers=headers, method=method, data=json.dumps(data).encode() if data is not None else None)
    try:
        with urlopen(request, timeout=30) as response:
            body = response.read()
            return response.status, json.loads(body) if body else None
    except HTTPError as error:
        detail = error.read().decode()
        if token not in detail and key not in detail:
            print('Cloud request denied:', error.code, detail[:300])
        return error.code, None

chat_id = None
try:
    status, account = call('profiles?id=eq.' + owner + '&select=id')
    assert status == 200 and len(account) == 1, f'Profile read status: {status}'
    status, rows = call('conversations', 'POST', {'owner_id':owner, 'title':'Migration verification'})
    assert status == 201 and len(rows) == 1
    chat_id = rows[0]['id']
    status, rows = call('messages', 'POST', {'owner_id':owner,'conversation_id':chat_id,'role':'user','content':'Verification only'})
    assert status == 201 and len(rows) == 1
    status, rows = call('conversations?id=eq.'+chat_id,'PATCH',{'title':'Verified update'})
    assert status == 200 and rows[0]['title'] == 'Verified update'
    status, rows = call('messages?conversation_id=eq.'+chat_id+'&select=content')
    assert status == 200 and rows[0]['content'] == 'Verification only'
    print('check ok: create/read/update and conversation-message relation')
    other = os.environ.get('VERIFY_OTHER_USER_ID')
    if other:
        status, rows = call('profiles?id=eq.'+other+'&select=id')
        assert status == 200 and rows == []
        status, rows = call('conversations','POST',{'owner_id':other,'title':'Forbidden'})
        assert status == 403
        print('check ok: another account profile and ownership writes are inaccessible')
    status, rows = call('conversations?id=eq.'+chat_id+'&select=id',authenticated=False)
    assert status in (401,403) or rows == []
    status, rows = call('migration_identities?select=original_user_id')
    assert status == 403 or (status == 200 and rows == [])
    print('check ok: private data and migration mapping inaccessible to unauthorized callers')
finally:
    if chat_id:
        status, rows = call('conversations?id=eq.'+chat_id,'DELETE')
        assert status == 200 and len(rows) == 1
        status, rows = call('messages?conversation_id=eq.'+chat_id+'&select=id')
        assert status == 200 and rows == []
        print('check ok: delete cascades and temporary records removed')
