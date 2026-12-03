"""Gördülő ikon: guruló kerék lendületvonalakkal, alatta az út.

Kimenet: docs/ikon.svg, docs/ikon-192.png, docs/ikon-512.png és a fejléc
logója (tools/logo.svg.txt → index.html). A PNG-ket a Chrome rajzolja ki
(fej nélküli módban), így pontosan az SVG-t kapjuk.
"""
import math
import subprocess
import tempfile
from pathlib import Path

GYOKER = Path(__file__).resolve().parent.parent
KI = GYOKER / "docs"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
VIEWBOX = "-50 -36 100 66"   # a rajz befoglalója


def gurulo(kerek, vonal, ut, hatter):
    """A guruló kerék SVG-csoportja; (0,0) a kerék közepe."""
    d = []
    # út: enyhén ívelt sáv a kerék alatt
    d.append(f'<path d="M-46 26 Q4 22 48 26" fill="none" stroke="{ut}" stroke-width="4.4" stroke-linecap="round"/>')
    # lendületvonalak a kerék mögött
    for y, x0, x1 in ((-14, -47, -31), (-3, -42, -30), (8, -47, -31)):
        d.append(f'<path d="M{x0} {y} H{x1}" stroke="{vonal}" stroke-width="4.4" stroke-linecap="round"/>')
    # kerék: gumi, felni, küllők (kicsit elforgatva, mintha forogna), agy
    d.append(f'<circle cx="4" cy="0" r="21" fill="none" stroke="{kerek}" stroke-width="6.5"/>')
    d.append(f'<circle cx="4" cy="0" r="14.5" fill="none" stroke="{kerek}" stroke-width="1.6" opacity=".7"/>')
    kullok = " ".join(
        f"M4 0 L{4 + 14.5 * math.cos(a):.2f} {14.5 * math.sin(a):.2f}"
        for a in (math.radians(20 + i * 60) for i in range(6)))
    d.append(f'<path d="{kullok}" stroke="{kerek}" stroke-width="2.4" stroke-linecap="round"/>')
    d.append(f'<circle cx="4" cy="0" r="5" fill="{kerek}"/>')
    d.append(f'<circle cx="4" cy="0" r="1.8" fill="{hatter}"/>')
    # forgásjel: rövid ív a gumi felett
    d.append(f'<path d="M-12 -24 A29 29 0 0 1 17 -27" fill="none" stroke="{vonal}" stroke-width="3" stroke-linecap="round"/>')
    return "".join(d)


def main():
    # 1) alkalmazásikon: kék alap, fehér kerék, sárga vonalak és út
    s = 4.4
    ikon = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
            f'<rect width="512" height="512" rx="112" fill="#1d2bd8"/>'
            f'<g transform="translate(254 252) scale({s})">'
            + gurulo("#ffffff", "#ffd23f", "#ffd23f", "#1d2bd8")
            + '</g></svg>\n')
    (KI / "ikon.svg").write_text(ikon, encoding="utf-8")

    # 2) PNG-k a Chrome-mal
    # (a kis ablakméretet a Chrome rosszul kezeli, ezért 512-t rajzol, a 192-t kicsinyítjük)
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "i512.svg"
        src.write_text(ikon, encoding="utf-8")
        subprocess.run([CHROME, "--headless", "--disable-gpu", "--hide-scrollbars",
                        "--window-size=512,512", "--default-background-color=00000000",
                        f"--screenshot={KI / 'ikon-512.png'}", src.as_uri()],
                       check=True, capture_output=True, timeout=60)
    from PIL import Image
    Image.open(KI / "ikon-512.png").resize((192, 192), Image.LANCZOS).save(KI / "ikon-192.png")

    # 3) a fejléc logója (a téma színeivel)
    logo = (f'<svg width="44" height="30" viewBox="{VIEWBOX}" aria-hidden="true">'
            + gurulo("currentColor", "var(--acc)", "var(--acc)", "var(--bg)")
            + "</svg>")
    (GYOKER / "tools" / "logo.svg.txt").write_text(logo, encoding="utf-8")
    print("kész")


if __name__ == "__main__":
    main()
