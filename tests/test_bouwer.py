"""De snelle samenvoeging geeft precies hetzelfde als alle paren maken en sorteren, ook bij gelijke scores."""
import os
import random
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import bouwer  # noqa: E402


def voluit(lopend, vakken, rest, nog, breedte):
    nieuw = {}
    for kost, takken in lopend.items():
        for c in range(max(0, rest - kost - nog + 1)):
            for xp, clubs, ids in takken:
                for sx, cl, sp in vakken[c]:
                    samen = clubs + cl
                    if all(samen.count(t) <= bouwer.MAX_PER_CLUB for t in samen):
                        nieuw.setdefault(kost + c, []).append((xp + sx, tuple(sorted(samen)), ids + sp))
    return {k: sorted(v, key=lambda x: -x[0])[:breedte] for k, v in nieuw.items()}


class Samenvoegen(unittest.TestCase):
    def test_zelfde_uitkomst_als_voluit(self):
        rnd = random.Random(17)
        for ronde in range(60):
            nr = iter(range(10 ** 6))

            def lijst(n, k):
                # weinig verschillende scores en clubs: veel gelijke standen en volle clubs
                return sorted(((rnd.randint(0, 6) / 2, tuple(sorted(rnd.choice("ABCD") for _ in range(k))),
                                tuple(next(nr) for _ in range(k))) for _ in range(n)), key=lambda x: -x[0])
            lopend = {p: lijst(rnd.randint(1, 5), 2) for p in rnd.sample(range(12), 5)}
            vakken = [lijst(rnd.randint(0, 5), 3) for _ in range(21)]
            for breedte in (1, 4, 12):
                snel = bouwer.voeg_samen(lopend, vakken, 20, 3, breedte)
                traag = voluit(lopend, vakken, 20, 3, breedte)
                self.assertEqual(list(snel.items()), list(traag.items()), (ronde, breedte))


if __name__ == "__main__":
    unittest.main()
