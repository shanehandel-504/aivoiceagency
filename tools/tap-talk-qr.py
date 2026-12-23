# -*- coding: utf-8 -*-
"""The dial-card codes in assets/js/tap-talk-2027.js. Each one dials its own live line.

Same encoder and settings as the aichauffeur repo's tools/ads-qr.py. Dev tool, never served. Needs `pip install segno`.

Usage:  python tools/tap-talk-qr.py           rewrite both codes from the numbers in the file
        python tools/tap-talk-qr.py --check   exit 1 if a code does not match its number
"""
import io
import os
import re
import sys

import segno

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'assets', 'js', 'tap-talk-2027.js')
ROW = re.compile(r"('(\+1\d{10})': ')([^']*)(')")


def qr_path(number):
    b = io.BytesIO()
    segno.make('tel:' + number, error='q', boost_error=False, micro=False).save(b, kind='svg', xmldecl=False, svgns=True, nl=False)
    return re.search(rb' d="([^"]+)"', b.getvalue()).group(1).decode()


def main():
    s = open(JS, encoding='utf-8', newline='').read()
    new = ROW.sub(lambda m: m.group(1) + qr_path(m.group(2)) + m.group(4), s)
    n = len(ROW.findall(s))
    if n != 2:
        sys.exit('expected 2 codes, found %d' % n)
    if '--check' in sys.argv:
        sys.exit('STALE: run python tools/tap-talk-qr.py' if new != s else print('OK  2 codes match their numbers'))
    open(JS, 'w', encoding='utf-8', newline='').write(new)
    print('wrote 2 codes')


if __name__ == '__main__':
    main()
