"""Build the portable version. No network or third-party packages required."""
import base64
from pathlib import Path

root = Path(__file__).parent
src = root / 'src'
assets = root / 'assets'
html = (src / 'index.html').read_text('utf-8')
style = (src / 'app.css').read_text('utf-8')
for part in ['cyrillic','latin']:
    data = base64.b64encode((assets / f'manrope-{part}.woff2').read_bytes()).decode('ascii')
    style = style.replace(f'@{part}@', f'data:font/woff2;base64,{data}')
scripts = '\n'.join((src / (name+'.js')).read_text('utf-8')
                     for name in ('core','icons','map','storage','app'))
html = html.replace('/*STYLE*/', style).replace('/*SCRIPTS*/',scripts)
html = html.replace('/*LICENSE*/',(assets/'OFL.txt').read_text('utf-8'))
(root / 'OnHome.html').write_text(html, encoding='utf-8')
print('OnHome.html',len(html.encode('utf-8')),'bytes')
