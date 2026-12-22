import unittest
from unittest.mock import patch
import server


class FeedTest(unittest.TestCase):
    def test_links_and_dates(self):
        item = '<item><title>A &amp; B</title><link>https://lenta.ru/news/1</link><pubDate>Mon, 21 Dec 2026 10:00:00 +0300</pubDate></item>'
        feed = '<rss><channel>' + item + item.replace('lenta.ru', 'example.org') + item.replace('2026', 'wrong') + '</channel></rss>'
        rows = server.parse_feed(feed.encode(), 'science')
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['title'], 'A & B')

    def test_empty(self):
        self.assertEqual(server.parse_feed(b'<rss><channel/></rss>', 'sport'), [])

    @patch.dict(server.CACHE, {'travel': dict(updated=100, rows=[1])})
    @patch('server.urllib.request.urlopen', side_effect=TimeoutError)
    def test_failure_retains_cache(self, request):
        result = server.load('travel')
        self.assertTrue(result['failed'])
        self.assertEqual(result['updated'], 100)
        self.assertEqual(result['rows'], [1])
        server.load('travel')
        request.assert_called_once()
