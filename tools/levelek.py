"""Gördülünk – a Supabase hitelesítő levelek magyar, formázott sablonjai.

Kimenet: supabase/levelek/<sablon>.html és supabase/levelek/targyak.json.
A sablonokat a Supabase felületén kell beilleszteni:
Authentication → Emails → Templates (vagy a gép végzi a böngészőben).
A levelezőprogramok miatt minden stílus soron belüli, táblázatos elrendezés.
"""
import json
from pathlib import Path

GYOKER = Path(__file__).resolve().parent.parent
KI = GYOKER / "supabase" / "levelek"
OLDAL = "https://parthenon2-boop.github.io/gordulo/"
KEK = "#1d2bd8"
FONT = "'Nunito','Segoe UI',Helvetica,Arial,sans-serif"


def gomb(url_valtozo, felirat):
    return (f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 8px">'
            f'<tr><td style="border-radius:999px;background:{KEK}">'
            f'<a href="{url_valtozo}" target="_blank" style="display:inline-block;padding:14px 30px;'
            f'font-family:{FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">'
            f'{felirat}</a></td></tr></table>'
            f'<p style="margin:14px 0 0;font-size:13px;line-height:1.5;color:#6b7480">Ha a gomb nem működik, '
            f'másold be ezt a címet a böngésződbe:<br>'
            f'<a href="{url_valtozo}" style="color:{KEK};word-break:break-all">{url_valtozo}</a></p>')


def kod(valtozo):
    return (f'<div style="margin:24px 0 8px;padding:16px;border-radius:14px;background:#eef0ff;'
            f'text-align:center;font-family:Consolas,Menlo,monospace;font-size:30px;font-weight:700;'
            f'letter-spacing:8px;color:{KEK}">{valtozo}</div>')


def level(cim, bekezdesek, tartalom, megjegyzes):
    szoveg = "".join(f'<p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#24303c">{b}</p>'
                     for b in bekezdesek)
    return f"""<!DOCTYPE html>
<html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{cim}</title></head>
<body style="margin:0;padding:0;background:#f2f4f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f4f8">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden;font-family:{FONT}">
<tr><td style="background:{KEK};padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle"><img src="{OLDAL}ikon-192.png" width="44" height="44" alt="" style="display:block;border-radius:12px"></td>
<td style="vertical-align:middle;padding-left:12px;font-family:{FONT};font-size:24px;font-weight:800;color:#ffffff">Gördülünk</td>
</tr></table>
<div style="font-family:{FONT};font-size:14px;color:#dfe3ff;margin-top:6px">Babakocsival járható utak térképe</div>
</td></tr>
<tr><td style="padding:30px 28px 26px">
<h1 style="margin:0 0 14px;font-family:{FONT};font-size:22px;line-height:1.3;color:#16202a">{cim}</h1>
{szoveg}{tartalom}
<p style="margin:22px 0 0;font-size:13px;line-height:1.5;color:#6b7480">{megjegyzes}</p>
</td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid #e8ebf0;font-size:12px;line-height:1.5;color:#8a939c">
Ezt a levelet a <a href="{OLDAL}" style="color:{KEK}">Gördülünk</a> küldte, mert ezzel az e-mail-címmel ({{{{ .Email }}}}) műveletet kezdeményeztek.
Kérdésed van? Írj a suliinfo63@gmail.com címre.
</td></tr>
</table>
</td></tr></table>
</body></html>
"""


SABLONOK = {
    "confirm-sign-up": (
        "Erősítsd meg a regisztrációdat – Gördülünk",
        level("Üdv a Gördülünkben!",
              ["Köszönjük, hogy regisztráltál. Már csak egy lépés van hátra: erősítsd meg az e-mail-címedet.",
               "Utána jelölheted a térképen, hol könnyű és hol nehéz babakocsival közlekedni."],
              gomb("{{ .ConfirmationURL }}", "E-mail-cím megerősítése"),
              "Ha nem te regisztráltál, nyugodtan hagyd figyelmen kívül ezt a levelet, a fiók megerősítés nélkül nem lesz használható.")),
    "invite-user": (
        "Meghívást kaptál a Gördülünkbe",
        level("Meghívást kaptál!",
              ["Meghívtak a Gördülünkbe, a babakocsival járható utak közösségi térképére.",
               "Kattints a gombra a fiókod létrehozásához."],
              gomb("{{ .ConfirmationURL }}", "Meghívás elfogadása"),
              "Ha nem számítottál erre a levélre, nyugodtan hagyd figyelmen kívül.")),
    "magic-link": (
        "Belépési link – Gördülünk",
        level("Belépés a Gördülünkbe",
              ["A lenti gombbal jelszó nélkül beléphetsz. Ha kódot kér az oldal, ezt add meg:"],
              kod("{{ .Token }}") + gomb("{{ .ConfirmationURL }}", "Belépés"),
              "A link rövid ideig érvényes, és csak egyszer használható. Ha nem te kérted, hagyd figyelmen kívül.")),
    "change-email": (
        "Erősítsd meg az új e-mail-címedet – Gördülünk",
        level("Új e-mail-cím megerősítése",
              ["Kérted, hogy a Gördülünk-fiókod e-mail-címe <b>{{ .Email }}</b> helyett <b>{{ .NewEmail }}</b> legyen.",
               "A módosítás a gombra kattintás után lép életbe."],
              gomb("{{ .ConfirmationURL }}", "Új cím megerősítése"),
              "Ha nem te kérted a módosítást, ne kattints a gombra, és írj nekünk.")),
    "reset-password": (
        "Új jelszó beállítása – Gördülünk",
        level("Elfelejtetted a jelszavad?",
              ["Semmi gond! A lenti gombbal új jelszót adhatsz meg a Gördülünk-fiókodhoz."],
              gomb("{{ .ConfirmationURL }}", "Új jelszó megadása"),
              "Ha nem te kérted, hagyd figyelmen kívül ezt a levelet: a jelszavad nem változik.")),
    "reauthentication": (
        "Megerősítő kód – Gördülünk",
        level("Megerősítő kód",
              ["Egy fontos módosítás előtt meg kell erősítenünk, hogy te vagy az. Írd be ezt a kódot az oldalon:"],
              kod("{{ .Token }}"),
              "A kód rövid ideig érvényes. Ha nem te kérted, hagyd figyelmen kívül ezt a levelet.")),
}


def main():
    KI.mkdir(parents=True, exist_ok=True)
    targyak = {}
    for nev, (targy, html) in SABLONOK.items():
        (KI / f"{nev}.html").write_text(html, encoding="utf-8")
        targyak[nev] = targy
    (KI / "targyak.json").write_text(json.dumps(targyak, ensure_ascii=False, indent=1), encoding="utf-8")
    # a böngészős beillesztéshez: egy fájlban minden
    minden = {n: {"targy": t, "html": h} for n, (t, h) in SABLONOK.items()}
    (KI / "_minden.json").write_text(json.dumps(minden, ensure_ascii=False), encoding="utf-8")
    print("kész:", ", ".join(SABLONOK))


if __name__ == "__main__":
    main()
