import io, os, sys, unittest, urllib.error
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import fpl_net


def http(code):
    return urllib.error.HTTPError("u", code, "x", {}, None)


class Geduld(unittest.TestCase):
    def setUp(self):
        fpl_net._gewacht = 0

    def haal(self, *antwoorden):
        with mock.patch("urllib.request.urlopen", side_effect=antwoorden) as u, \
                mock.patch("time.sleep") as s, mock.patch("builtins.print"):
            try:
                return fpl_net.haal_json("http://x", {}), u.call_count, s.call_count
            except Exception as f:
                return f, u.call_count, s.call_count

    def test_trage_aanroep_wordt_opnieuw_geprobeerd(self):
        uit, n, _ = self.haal(TimeoutError("traag"), http(503), io.BytesIO(b'{"a":1}'))
        self.assertEqual((uit, n), ({"a": 1}, 3))

    def test_404_is_een_antwoord(self):
        uit, n, s = self.haal(http(404))
        self.assertEqual((uit.code, n, s), (404, 1, 0))

    def test_wachttijd_is_begrensd(self):
        for _ in range(10):
            self.haal(*[TimeoutError()] * 5)
        self.assertLessEqual(fpl_net._gewacht, fpl_net.BUDGET)
        self.assertEqual(self.haal(*[TimeoutError()] * 5)[1] <= 5, True)


if __name__ == "__main__":
    unittest.main()
