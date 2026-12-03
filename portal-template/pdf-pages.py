"""Render a PDF into page images for the portal's in-page viewer (iPhone Safari shows only page 1 of a PDF in a frame).
Usage (from the repo root):  python portal-template/pdf-pages.py tanya/ideas-for-tanya.pdf tanya-boruch/pdf
Writes p1.jpg, p2.jpg ... at 1400 px wide and prints the list to paste into the page's PORTAL.pdf.pages."""
import sys, os, pymupdf
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
doc = pymupdf.open(src); names = []
for i, page in enumerate(doc, 1):
    zoom = 1400 / page.rect.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
    name = os.path.join(out, 'p%d.jpg' % i); pix.save(name, jpg_quality=82); names.append('/' + name.replace(os.sep, '/'))
print(names)
