# -*- coding: utf-8 -*-
"""python3 tools/tests/test_media_handoff.py · Dec 22 2026 (BOX-024A) · the checksum reader in verify_media_handoff.py."""
import os, sys, unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from verify_media_handoff import sums_from

A, B, C, D, E, F = (c * 64 for c in 'abcdef')


def read(doc):
    out = {}
    sums_from(doc, out)
    return out


class Checksums(unittest.TestCase):
    def test_call_with_files_and_sha256_groups(self):
        self.assertEqual(read({'calls': [{'id': 'x', 'files': {'m4a': 'calls/x.m4a', 'mp3': 'calls\\x.mp3'}, 'sha256': {'m4a': A, 'mp3': B.upper()}}]}), {'x.m4a': A, 'x.mp3': B})

    def test_group_order_does_not_matter(self):
        self.assertEqual(read({'sha256': {'mp3': B, 'm4a': A}, 'files': {'m4a': 'x.m4a', 'mp3': 'x.mp3'}}), {'x.m4a': A, 'x.mp3': B})

    def test_call_with_paths_at_the_top_and_a_list(self):
        self.assertEqual(read([{'m4a': 'x.m4a', 'mp3': 'x.mp3', 'sha256': {'m4a': A, 'mp3': B}}]), {'x.m4a': A, 'x.mp3': B})
        self.assertEqual(read({'files': ['x.m4a', 'x.mp3'], 'sha256': {'m4a': A, 'mp3': B}}), {'x.m4a': A, 'x.mp3': B})

    def test_film_with_phone_and_wide_files(self):
        film = {'mp4': 'f.mp4', 'mp4Wide': 'w.mp4', 'vtt': 'f.vtt', 'vttWide': 'w.vtt', 'poster': 'f.jpg', 'posterWide': 'w.jpg'}
        self.assertEqual(read({'films': {'ava_booked': {**film, 'sha256': {'mp4': A, 'mp4Wide': B, 'vtt': C, 'vttWide': D, 'poster': E, 'posterWide': F}}}}),
                         {'f.mp4': A, 'w.mp4': B, 'f.vtt': C, 'w.vtt': D, 'f.jpg': E, 'w.jpg': F})

    def test_a_missing_checksum_stays_missing(self):
        self.assertEqual(read({'mp4': 'f.mp4', 'mp4Wide': 'w.mp4', 'sha256': {'mp4': A}}), {'f.mp4': A})
        self.assertEqual(read({'mp4': 'f.mp4', 'sha256': {'poster': A}}), {})

    def test_flat_shapes_still_work(self):
        self.assertEqual(read({'file': 'x.m4a', 'sha256': A}), {'x.m4a': A})
        self.assertEqual(read({'src_m4a': 'x.m4a?v=1', 'src_mp3': 'x.mp3', 'sha256_m4a': A, 'sha256_mp3': B}), {'x.m4a': A, 'x.mp3': B})
        self.assertEqual(read({'mp4': 'f.mp4', 'mp4Wide': 'w.mp4', 'mp4_sha256': A, 'mp4Wide_sha256': B}), {'f.mp4': A, 'w.mp4': B})
        self.assertEqual(read({'checksums': {'x.m4a': A, 'x.mp3': 'sha256:' + B}}), {'x.m4a': A, 'x.mp3': B})
        self.assertEqual(read({'files': {'m4a': {'path': 'x.m4a', 'sha256': A}, 'mp3': {'path': 'x.mp3', 'sha256': B}}}), {'x.m4a': A, 'x.mp3': B})

    def test_items_do_not_mix(self):
        self.assertEqual(read({'calls': [{'files': {'m4a': 'x.m4a', 'mp3': 'x.mp3'}, 'sha256': {'m4a': A, 'mp3': B}}, {'files': {'m4a': 'y.m4a', 'mp3': 'y.mp3'}, 'sha256': {'m4a': C, 'mp3': D}}]}),
                         {'x.m4a': A, 'x.mp3': B, 'y.m4a': C, 'y.mp3': D})


if __name__ == '__main__':
    unittest.main()
