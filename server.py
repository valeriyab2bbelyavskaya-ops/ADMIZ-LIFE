"""Local dashboard and cached RSS gateway. Python 3.10+."""
import json
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
TOPICS = ('science', 'economics', 'sport', 'culture', 'travel')
LOCK = threading.Lock()
CACHE = {}
TTL = 600


def parse_feed(raw, topic):
    items = []
    for item in ET.fromstring(raw).findall('./channel/item'):
        title = item.findtext('title', '').strip()
        url = item.findtext('link', '').strip()
        if not title or not url.startswith('https://lenta.ru/news/'):
            continue
        try:
            if len(item.findtext("pubDate", "").split()) != 6 or not item.findtext("pubDate").split()[3].isdigit():
                continue
            stamp = int(parsedate_to_datetime(item.findtext('pubDate')).timestamp())
        except (ValueError, TypeError, OverflowError):
            continue
        items.append(dict(title=title, url=url, topic=topic, date=stamp))
    return items[:8]


def load(topic):
    old = CACHE.get(topic, {})
    if time.time() < old.get('retry', 0):
        return old
    try:
        with urllib.request.urlopen('https://lenta.ru/rss/news/' + topic, timeout=6) as feed:
            rows = parse_feed(feed.read(2000000), topic)
        now = int(time.time())
        data = dict(rows=rows, updated=now, retry=now+TTL, failed=False)
    except (OSError, ET.ParseError, ValueError, EOFError):
        data = dict(old, failed=True, retry=time.time()+30)
    CACHE[topic] = data
    return data


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != '/api/news':
            return super().do_GET()
        with LOCK, ThreadPoolExecutor(max_workers=5) as pool:
            result = dict(zip(TOPICS, pool.map(load, TOPICS)))
        body = json.dumps(result, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    print('ADMIZ Life   http://127.0.0.1:8765   Ctrl+C to stop', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 8765), partial(Handler, directory=str(ROOT/'public'))).serve_forever()
