"""Read-only structural and syntax checks for the portal (no migrations or writes to DB)."""
from pathlib import Path
from html.parser import HTMLParser
import subprocess
import tempfile
import json
import urllib.request
import urllib.error
import sys

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
errors = []

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.refs, self.assets, self.scripts = [], [], [], []
        self.inline = None
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'):
            self.ids.append(attrs['id'])
        if attrs.get('aria-labelledby'):
            self.refs.extend(attrs['aria-labelledby'].split())
        if tag in ('script', 'img', 'link'):
            value = attrs.get('src') or attrs.get('href')
            if value and not value.startswith(('https:', 'http:', 'data:')):
                self.assets.append(value.split('?')[0])
        if tag == 'script' and 'src' not in attrs and attrs.get('type', '') != 'application/ld+json':
            self.inline = ''
    def handle_data(self, data):
        if self.inline is not None:
            self.inline += data
    def handle_endtag(self, tag):
        if tag == 'script' and self.inline is not None:
            self.scripts.append(self.inline)
            self.inline = None

def check(args, label):
    proc = subprocess.run(args, capture_output=True, text=True, encoding='utf-8')
    if proc.returncode:
        errors.append(f'{label}: {proc.stdout} {proc.stderr}')

pages = list(PUBLIC.glob('*.html'))
inline_count = 0
for path in pages:
    page = Page()
    page.feed(path.read_text(encoding='utf-8'))
    if len(page.ids) != len(set(page.ids)):
        errors.append(f'{path.name}: duplicate IDs')
    for ref in page.refs:
        if ref not in page.ids:
            errors.append(f'{path.name}: missing aria-labelledby target {ref}')
    for asset in page.assets:
        if not (PUBLIC / asset).is_file():
            errors.append(f'{path.name}: missing asset {asset}')
    for i, script in enumerate(page.scripts):
        with tempfile.NamedTemporaryFile(suffix='.js', mode='w', encoding='utf-8', delete=False) as temp:
            temp.write(script)
            name = temp.name
        check(['node', '--check', name], f'{path.name} inline {i}')
        Path(name).unlink()
        inline_count += 1

php_files = list(ROOT.rglob('*.php'))
for path in php_files:
    check(['php', '-l', str(path)], path.name)
js_files = list(PUBLIC.glob('*.js'))
for path in js_files:
    check(['node', '--check', str(path)], path.name)
check(['node', str(ROOT / 'tools' / 'portal-regression.cjs')], 'Frontend regressions')

# Public endpoints and parameter validation, without administrative mutations.
api_results = {}
for endpoint in ('servicios.php', 'noticias.php', 'sedes.php', 'faqs.php', 'ajustes.php',
                 'servicios.php?slug=mesa-de-partes', 'auth.php?action=status'):
    try:
        with urllib.request.urlopen('http://localhost/WEBServicesPJ/public/api/' + endpoint, timeout=10) as response:
            payload = json.load(response)
            if payload.get('ok') is not True:
                errors.append(f'API {endpoint}: ok is not true')
            api_results[endpoint] = response.status
    except Exception as error:
        errors.append(f'API {endpoint}: {error}')

for endpoint, expected in [('servicios.php?q[]=x', 400), ('servicios.php?destacados[]=1', 400),
                           ('servicios.php?destacados=x', 422), ('auth.php?action[]=status', 400),
                           ('admin/noticias.php?action=listar', 401),
                           ('admin/servicios.php?action=listar', 401),
                           ('admin/usuarios.php?action=listar', 401)]:
    try:
        urllib.request.urlopen('http://localhost/WEBServicesPJ/public/api/' + endpoint, timeout=10)
        errors.append(f'API {endpoint}: expected HTTP {expected}')
    except urllib.error.HTTPError as error:
        api_results[endpoint] = error.code
        if error.code != expected:
            errors.append(f'API {endpoint}: HTTP {error.code}, expected {expected}')
    except Exception as error:
        errors.append(f'API {endpoint}: {error}')

for body in (b'42', b'{broken'):
    request = urllib.request.Request('http://localhost/WEBServicesPJ/public/api/auth.php', data=body,
                                     headers={'Content-Type': 'application/json'}, method='POST')
    try:
        urllib.request.urlopen(request, timeout=10)
        errors.append('Invalid JSON: expected HTTP 400')
    except urllib.error.HTTPError as error:
        if error.code != 400:
            errors.append(f'Invalid JSON: HTTP {error.code}, expected 400')
    except Exception as error:
        errors.append(f'Invalid JSON: {error}')

print(json.dumps({'pages': len(pages), 'php_syntax': len(php_files), 'js_syntax': len(js_files),
                  'inline_js_syntax': inline_count, 'api': api_results, 'errors': errors}, ensure_ascii=False, indent=2))
sys.exit(bool(errors))
