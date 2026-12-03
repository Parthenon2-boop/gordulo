"""Gördülő ikonok (192 és 512 px PNG) – ugyanaz a rajz, mint az ikon.svg."""
from pathlib import Path
from PIL import Image, ImageDraw

KI = Path(__file__).resolve().parent.parent / "app"
N = 2048  # nagy felbontásban rajzolunk, aztán kicsinyítünk (simább élek)
K = N / 512


def p(x, y):
    # az SVG: translate(250 330) scale(5.2)
    return ((250 + x * 5.2) * K, (330 + y * 5.2) * K)


def qbez(a, c, b, n=40):
    return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
             (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in (i / n for i in range(n + 1))]


img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([0, 0, N - 1, N - 1], radius=112 * K, fill="#1d2bd8")
# kosár (sárga)
d.polygon([p(-22, -12), p(18, -12)] + [p(*q) for q in qbez((18, -12), (18, -38), (-2, -40))] + [p(-2, -12)], fill="#ffd23f")
# tető (fehér)
d.polygon([p(-2, -40)] + [p(*q) for q in qbez((-2, -40), (-24, -40), (-26, -14))] + [p(-2, -14)], fill="#ffffff")
# fogantyú
w = int(4.5 * 5.2 * K)
d.line([p(18, -12), p(30, -36), p(38, -36)], fill="#ffffff", width=w, joint="curve")
for c in (p(18, -12), p(30, -36), p(38, -36)):
    d.ellipse([c[0] - w / 2, c[1] - w / 2, c[0] + w / 2, c[1] + w / 2], fill="#ffffff")
# kerekek
for cx in (-12, 14):
    c, r = p(cx, -4), 7 * 5.2 * K
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill="#ffffff")

for m in (192, 512):
    img.resize((m, m), Image.LANCZOS).save(KI / f"ikon-{m}.png", optimize=True)
print("kész")
