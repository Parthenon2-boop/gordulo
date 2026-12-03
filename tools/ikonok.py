"""Gördülünk babakocsi-rajz: ikon.svg + ikon-192/512.png + a fejléc logója.

A babakocsi oldalnézetben: mély mózeskosaras test, bordás lehajtható tető,
ívelt tolókar, rugós váz és két küllős kerék. Száguld: előre dől, a kerekek mögött
lángcsóva, a háta mögött lendületvonalak. Az 512-es PNG-t a Chrome rajzolja ki
(fej nélküli módban), a 192-eset abból kicsinyítjük (a kis ablakot a Chrome rosszul rajzolja).
"""
import math
import re
import subprocess
import tempfile
from pathlib import Path

GYOKER = Path(__file__).resolve().parent.parent
KI = GYOKER / "docs"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
VIEWBOX = "-44 -60 104 82"   # a száguldó babakocsi befoglalója


def lang(cx, kulso, belso):
    """Lángcsóva a kerék mögött (a babakocsi balra halad, a láng jobbra lobog)."""
    k = (f"M{cx + 1} -4.5 C{cx + 9} -7 {cx + 15} -3 {cx + 25} -8 C{cx + 21} -2 {cx + 23} 1.5 {cx + 32} 0.5 "
         f"C{cx + 25} 5 {cx + 23} 9.5 {cx + 29} 14 C{cx + 19} 13.5 {cx + 10} 16.5 {cx + 1} 16.5 Z")
    b = (f"M{cx + 2} -1.5 C{cx + 8} -3 {cx + 12} -1 {cx + 19} -3.5 C{cx + 16} 1.5 {cx + 17.5} 3.5 {cx + 24} 3.8 "
         f"C{cx + 18} 6.5 {cx + 16} 10 {cx + 19.5} 12.5 C{cx + 12} 12.5 {cx + 7} 14 {cx + 2} 14 Z")
    return f'<path d="{k}" fill="{kulso}"/><path d="{b}" fill="{belso}"/>'


def babakocsi(test, test_szegely, teto, borda, vaz, arnyek, arnyek_atl=".18",
              lang_kulso="#ff5a1f", lang_belso="#ffd23f", vonal="#ffd23f"):
    """A száguldó babakocsi SVG-csoportja a megadott színekkel."""
    d = ['<g transform="rotate(-7 0 6)">']
    # lendületvonalak a háta mögött
    d.append(f'<path d="M36 -31 H55 M31 -19 H51 M40 -42 H54" stroke="{vonal}" stroke-width="3" stroke-linecap="round"/>')
    # lángcsóva a kerekek mögött (a kerekek alá rajzolva)
    d.append(lang(18, lang_kulso, lang_belso))
    d.append(lang(-22, lang_kulso, lang_belso))
    # árnyék a földön
    d.append(f'<ellipse cx="6" cy="18" rx="40" ry="2.6" fill="{arnyek}" opacity="{arnyek_atl}"/>')
    # váz: két merevítő a kerekekhez, alul íves rugó
    d.append(f'<path d="M-12 -7 L-22 6 M10 -7 L18 6 M-22 6 Q-2 13 18 6" fill="none" stroke="{vaz}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>')
    # tolókar (a test hátsó felső sarkából), végén markolat
    d.append(f'<path d="M22 -21 L34 -44 Q36 -48 41 -48" fill="none" stroke="{vaz}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
    d.append(f'<path d="M35 -47.2 L42 -48.2" stroke="{vaz}" stroke-width="5.4" stroke-linecap="round"/>')
    # kerekek: gumi, felni, 10 küllő, agy
    for cx in (-22, 18):
        kullok = " ".join(
            f"M{cx} 6 L{cx + 7.4 * math.cos(a):.2f} {6 + 7.4 * math.sin(a):.2f}"
            for a in (i * math.pi / 5 for i in range(10)))
        d.append(f'<circle cx="{cx}" cy="6" r="9.6" fill="none" stroke="{vaz}" stroke-width="3.4"/>')
        d.append(f'<circle cx="{cx}" cy="6" r="7.4" fill="none" stroke="{vaz}" stroke-width="1"/>')
        d.append(f'<path d="{kullok}" stroke="{vaz}" stroke-width=".9"/>')
        d.append(f'<circle cx="{cx}" cy="6" r="2.2" fill="{vaz}"/>')
    # mózeskosár-test, alján sötétebb árnyalás
    test_ut = "M-36 -24 H26 C26 -12 18 -6 4 -6 H-20 C-31 -6 -36 -13 -36 -24Z"
    d.append(f'<path d="{test_ut}" fill="{test}"/>')
    d.append(f'<path d="M-35 -15 C-32 -9 -27 -6.6 -20 -6.6 H4 C13 -6.6 20 -9.5 23.5 -15 Z" fill="#000" opacity=".09"/>')
    # felső szegély
    d.append(f'<rect x="-37" y="-26.5" width="64" height="4.5" rx="2.25" fill="{test_szegely}"/>')
    # tető: negyedkör a csukló körül, bordákkal
    px, py, r = -2, -24, 35
    def pont(fok):
        a = math.radians(fok)
        return px + r * math.cos(a), py - r * math.sin(a)
    x1, y1 = pont(178)
    x2, y2 = pont(84)
    d.append(f'<path d="M{x1:.2f} {y1:.2f} A{r} {r} 0 0 1 {x2:.2f} {y2:.2f} Q{px + 2} {py - 16} {px} {py} Z" fill="{teto}"/>')
    bordak = " ".join(f"M{px} {py} L{pont(f)[0]:.2f} {pont(f)[1]:.2f}" for f in (104, 126, 150))
    d.append(f'<path d="{bordak}" stroke="{borda}" stroke-width="1.3" opacity=".55" stroke-linecap="round"/>')
    d.append(f'<path d="M{x1:.2f} {y1:.2f} A{r} {r} 0 0 1 {x2:.2f} {y2:.2f}" fill="none" stroke="{borda}" stroke-width="1.6" opacity=".5"/>')
    d.append(f'<circle cx="{px}" cy="{py}" r="2.6" fill="{vaz}"/>')
    d.append('</g>')
    return "".join(d)


def main():
    # 1) alkalmazásikon: kék alap, fehér test, sárga tető
    s = 4.2
    tx, ty = 256 - 8 * s, 256 + 17 * s
    ikon = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
            f'<rect width="512" height="512" rx="112" fill="#1d2bd8"/>'
            f'<g transform="translate({tx:.1f} {ty:.1f}) scale({s})">'
            + babakocsi("#ffffff", "#ffd23f", "#ffd23f", "#1d2bd8", "#ffffff", "#000000", ".3")
            + '</g></svg>\n')
    (KI / "ikon.svg").write_text(ikon, encoding="utf-8")

    # 2) PNG-k a Chrome-mal
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "i512.svg"
        src.write_text(ikon, encoding="utf-8")
        subprocess.run([CHROME, "--headless", "--disable-gpu", "--hide-scrollbars",
                        "--window-size=512,512", "--default-background-color=00000000",
                        f"--screenshot={KI / 'ikon-512.png'}", src.as_uri()],
                       check=True, capture_output=True, timeout=60)
    from PIL import Image
    Image.open(KI / "ikon-512.png").convert("RGBA").resize((192, 192), Image.LANCZOS).save(KI / "ikon-192.png")

    # 3) a fejléc logója (a téma színeivel)
    logo = (f'<svg width="50" height="40" viewBox="{VIEWBOX}" aria-hidden="true">'
            + babakocsi("var(--acc)", "color-mix(in srgb,var(--acc) 55%,#fff)", "currentColor",
                        "var(--bg)", "currentColor", "currentColor", vonal="var(--acc)")
            + "</svg>")
    (GYOKER / "tools" / "logo.svg.txt").write_text(logo, encoding="utf-8")
    idx = KI / "index.html"
    h = idx.read_text(encoding="utf-8")
    h, n = re.subn(r'(<a class="logo"[^>]*>\s*)<svg .*?</svg>', lambda m: m.group(1) + logo, h, count=1, flags=re.S)
    assert n == 1, "nincs logó az index.html-ben"
    idx.write_text(h, encoding="utf-8")
    print("kész")


if __name__ == "__main__":
    main()
