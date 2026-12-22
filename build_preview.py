"""Build a self-contained offline preview using a dated real RSS sample."""
from pathlib import Path
import base64

base = Path(__file__).resolve().parent
public = base / 'public'


def read(name):
    return (public / name).read_text(encoding='utf-8')


css = read('style.css')
for item in public.iterdir():
    if item.suffix not in {'.woff2', '.svg'}:
        continue
    mime = 'font/woff2' if item.suffix == '.woff2' else 'image/svg+xml'
    encoded = base64.b64encode(item.read_bytes()).decode('ascii')
    css = css.replace('url(' + item.name + ')', f'url(data:{mime};base64,{encoded})')

sample = (base / 'sample.json').read_text(encoding='utf-8').replace('<', r'\u003c')
js = read('app.js').replace('icons.svg#', '#')
js = js.replace('"life1"', '"preview-life1"').replace('"feed1"', '"preview-feed1"')
start = js.index('async function reload()')
end = js.index('function render()', start)
js = js[:start] + 'function reload(){cache=' + sample + ';feed() }\n' + js[end:]
banner = '<div style="background:#203d34;color:white;text-align:center;padding:10px">Демоверсия · Архив Ленты.ру за 21.12.2026 · Для свежих новостей запустите server.py</div>'
icons = read('icons.svg').replace('<svg ', '<svg style="position:absolute;width:0;height:0" ', 1)
html = read('index.html').replace('<link rel="stylesheet" href="style.css" />', '<style>'+css+'</style>')
html = html.replace('<header>', banner+icons+'<header>').replace('<script src="app.js"></script>', '<script>'+js+'</script>')
html = html.replace('<button data-a="reload"', '<button style="display:none" data-a="reload"')
(base / 'preview.html').write_text(html, encoding='utf-8')
