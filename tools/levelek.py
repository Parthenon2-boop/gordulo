"""Gördülünk – a Supabase hitelesítő levelek formázott sablonjai, öt nyelven.

Kimenet: supabase/levelek/<sablon>.html, targyak.json és _minden.json.
A Supabase sablononként egy szöveget enged, ezért egy sablonban mind az öt nyelv benne van,
és a felhasználó fiókjában tárolt nyelv (user_metadata.nyelv, a regisztrációkor és
nyelvváltáskor az oldal menti) dönti el, melyik jelenik meg. Ha nincs mentett nyelv: magyar.
A sablonokat a Supabase felületén kell beilleszteni:
Authentication → Emails → Templates (vagy a gép végzi a böngészőben).
A levelezőprogramok miatt minden stílus soron belüli, táblázatos elrendezés.
"""
import json
from pathlib import Path

GYOKER = Path(__file__).resolve().parent.parent
KI = GYOKER / "supabase" / "levelek"
OLDAL = "https://gordulunk.hu/"
KEK = "#1d2bd8"
FONT = "'Nunito','Segoe UI',Helvetica,Arial,sans-serif"
NYELVEK = ["hu", "en", "de", "fr", "zh"]

# a nyelvenként azonos részek
KOZOS = {
    "hu": {"alcim": "Babakocsival járható utak térképe",
           "nemmegy": "Ha a gomb nem működik, másold be ezt a címet a böngésződbe:",
           "lab": "Ezt a levelet a {link} küldte, mert ezzel az e-mail-címmel ({email}) műveletet kezdeményeztek. Kérdésed van? Írj a suliinfo63@gmail.com címre."},
    "en": {"alcim": "Map of pram-friendly paths",
           "nemmegy": "If the button doesn’t work, copy this address into your browser:",
           "lab": "This email was sent by {link} because an action was requested with this email address ({email}). Questions? Write to suliinfo63@gmail.com."},
    "de": {"alcim": "Karte der kinderwagentauglichen Wege",
           "nemmegy": "Falls der Button nicht funktioniert, kopiere diese Adresse in deinen Browser:",
           "lab": "Diese E-Mail wurde von {link} gesendet, weil mit dieser E-Mail-Adresse ({email}) eine Aktion angefordert wurde. Fragen? Schreib an suliinfo63@gmail.com."},
    "fr": {"alcim": "Carte des chemins praticables en poussette",
           "nemmegy": "Si le bouton ne fonctionne pas, copiez cette adresse dans votre navigateur :",
           "lab": "Cet e-mail a été envoyé par {link} car une action a été demandée avec cette adresse e-mail ({email}). Des questions ? Écrivez à suliinfo63@gmail.com."},
    "zh": {"alcim": "婴儿车友好道路地图",
           "nemmegy": "如果按钮无法使用，请将以下地址复制到浏览器中：",
           "lab": "此邮件由 {link} 发送，因为有人使用此邮箱（{email}）发起了操作。如有疑问，请写信至 suliinfo63@gmail.com。"},
}

# sablon → nyelv → (tárgy, cím, bekezdések, gomb felirata vagy None, megjegyzés)
SZOVEG = {
    "confirm-sign-up": {
        "hu": ("Erősítsd meg a regisztrációdat – Gördülünk", "Üdv a Gördülünkben!",
               ["Köszönjük, hogy regisztráltál. Már csak egy lépés van hátra: erősítsd meg az e-mail-címedet.",
                "Utána jelölheted a térképen, hol könnyű és hol nehéz babakocsival közlekedni."],
               "E-mail-cím megerősítése",
               "Ha nem te regisztráltál, nyugodtan hagyd figyelmen kívül ezt a levelet, a fiók megerősítés nélkül nem lesz használható."),
        "en": ("Confirm your sign-up – Gördülünk", "Welcome to Gördülünk!",
               ["Thank you for signing up. Just one more step: please confirm your email address.",
                "Then you can mark on the map where it is easy or hard to get around with a pram."],
               "Confirm email address",
               "If you didn’t sign up, you can safely ignore this email; the account can’t be used without confirmation."),
        "de": ("Bestätige deine Registrierung – Gördülünk", "Willkommen bei Gördülünk!",
               ["Danke für deine Registrierung. Nur noch ein Schritt: Bitte bestätige deine E-Mail-Adresse.",
                "Danach kannst du auf der Karte markieren, wo man mit dem Kinderwagen leicht oder schwer vorankommt."],
               "E-Mail-Adresse bestätigen",
               "Falls du dich nicht registriert hast, kannst du diese E-Mail ignorieren; ohne Bestätigung ist das Konto nicht nutzbar."),
        "fr": ("Confirmez votre inscription – Gördülünk", "Bienvenue sur Gördülünk !",
               ["Merci pour votre inscription. Il ne reste qu’une étape : confirmez votre adresse e-mail.",
                "Vous pourrez ensuite indiquer sur la carte où il est facile ou difficile de circuler en poussette."],
               "Confirmer l’adresse e-mail",
               "Si vous ne vous êtes pas inscrit, ignorez simplement cet e-mail ; le compte reste inutilisable sans confirmation."),
        "zh": ("请确认你的注册 – Gördülünk", "欢迎加入 Gördülünk！",
               ["感谢你的注册。只差最后一步：请确认你的电子邮箱。",
                "之后你就可以在地图上标出哪里推婴儿车方便、哪里困难。"],
               "确认电子邮箱",
               "如果不是你本人注册，请忽略此邮件；未经确认的账户无法使用。"),
    },
    "invite-user": {
        "hu": ("Meghívást kaptál a Gördülünkbe", "Meghívást kaptál!",
               ["Meghívtak a Gördülünkbe, a babakocsival járható utak közösségi térképére.",
                "Kattints a gombra a fiókod létrehozásához."],
               "Meghívás elfogadása", "Ha nem számítottál erre a levélre, nyugodtan hagyd figyelmen kívül."),
        "en": ("You’re invited to Gördülünk", "You’re invited!",
               ["You have been invited to Gördülünk, the community map of pram-friendly paths.",
                "Click the button to create your account."],
               "Accept invitation", "If you weren’t expecting this email, you can safely ignore it."),
        "de": ("Einladung zu Gördülünk", "Du bist eingeladen!",
               ["Du wurdest zu Gördülünk eingeladen, der Gemeinschaftskarte kinderwagentauglicher Wege.",
                "Klicke auf den Button, um dein Konto zu erstellen."],
               "Einladung annehmen", "Falls du diese E-Mail nicht erwartet hast, kannst du sie ignorieren."),
        "fr": ("Vous êtes invité sur Gördülünk", "Vous êtes invité !",
               ["Vous avez été invité sur Gördülünk, la carte collaborative des chemins praticables en poussette.",
                "Cliquez sur le bouton pour créer votre compte."],
               "Accepter l’invitation", "Si vous n’attendiez pas cet e-mail, ignorez-le simplement."),
        "zh": ("你受邀加入 Gördülünk", "你收到了邀请！",
               ["你被邀请加入 Gördülünk——婴儿车友好道路的社区地图。",
                "点击按钮创建你的账户。"],
               "接受邀请", "如果你没有预料到这封邮件，请直接忽略。"),
    },
    "magic-link": {
        "hu": ("Belépési link – Gördülünk", "Belépés a Gördülünkbe",
               ["A lenti gombbal jelszó nélkül beléphetsz. Ha kódot kér az oldal, ezt add meg:"],
               "Belépés", "A link rövid ideig érvényes, és csak egyszer használható. Ha nem te kérted, hagyd figyelmen kívül."),
        "en": ("Login link – Gördülünk", "Log in to Gördülünk",
               ["Use the button below to log in without a password. If the site asks for a code, enter this:"],
               "Log in", "The link is valid for a short time and can be used only once. If you didn’t request it, ignore this email."),
        "de": ("Anmeldelink – Gördülünk", "Bei Gördülünk anmelden",
               ["Mit dem Button unten meldest du dich ohne Passwort an. Falls die Seite einen Code verlangt, gib diesen ein:"],
               "Anmelden", "Der Link ist nur kurz gültig und nur einmal verwendbar. Falls du ihn nicht angefordert hast, ignoriere diese E-Mail."),
        "fr": ("Lien de connexion – Gördülünk", "Connexion à Gördülünk",
               ["Le bouton ci-dessous vous connecte sans mot de passe. Si le site demande un code, saisissez celui-ci :"],
               "Se connecter", "Le lien est valable peu de temps et ne peut servir qu’une fois. Si vous ne l’avez pas demandé, ignorez cet e-mail."),
        "zh": ("登录链接 – Gördülünk", "登录 Gördülünk",
               ["点击下方按钮即可免密码登录。如果网站要求输入验证码，请输入："],
               "登录", "该链接短时间内有效，且只能使用一次。如果不是你本人请求，请忽略此邮件。"),
    },
    "change-email": {
        "hu": ("Erősítsd meg az új e-mail-címedet – Gördülünk", "Új e-mail-cím megerősítése",
               ["Kérted, hogy a Gördülünk-fiókod e-mail-címe <b>{{ .Email }}</b> helyett <b>{{ .NewEmail }}</b> legyen.",
                "A módosítás a gombra kattintás után lép életbe."],
               "Új cím megerősítése", "Ha nem te kérted a módosítást, ne kattints a gombra, és írj nekünk."),
        "en": ("Confirm your new email address – Gördülünk", "Confirm new email address",
               ["You asked to change your Gördülünk account’s email address from <b>{{ .Email }}</b> to <b>{{ .NewEmail }}</b>.",
                "The change takes effect once you click the button."],
               "Confirm new address", "If you didn’t request this change, don’t click the button, and write to us."),
        "de": ("Bestätige deine neue E-Mail-Adresse – Gördülünk", "Neue E-Mail-Adresse bestätigen",
               ["Du möchtest die E-Mail-Adresse deines Gördülünk-Kontos von <b>{{ .Email }}</b> auf <b>{{ .NewEmail }}</b> ändern.",
                "Die Änderung wird wirksam, sobald du auf den Button klickst."],
               "Neue Adresse bestätigen", "Falls du die Änderung nicht angefordert hast, klicke nicht auf den Button und schreib uns."),
        "fr": ("Confirmez votre nouvelle adresse e-mail – Gördülünk", "Confirmer la nouvelle adresse",
               ["Vous avez demandé à remplacer l’adresse de votre compte Gördülünk <b>{{ .Email }}</b> par <b>{{ .NewEmail }}</b>.",
                "La modification prend effet après un clic sur le bouton."],
               "Confirmer la nouvelle adresse", "Si vous n’avez pas demandé ce changement, ne cliquez pas et écrivez-nous."),
        "zh": ("请确认你的新邮箱 – Gördülünk", "确认新电子邮箱",
               ["你申请将 Gördülünk 账户的邮箱从 <b>{{ .Email }}</b> 更改为 <b>{{ .NewEmail }}</b>。",
                "点击按钮后更改即生效。"],
               "确认新邮箱", "如果不是你本人申请更改，请不要点击按钮，并与我们联系。"),
    },
    "reset-password": {
        "hu": ("Új jelszó beállítása – Gördülünk", "Elfelejtetted a jelszavad?",
               ["Semmi gond! A lenti gombbal új jelszót adhatsz meg a Gördülünk-fiókodhoz."],
               "Új jelszó megadása", "Ha nem te kérted, hagyd figyelmen kívül ezt a levelet: a jelszavad nem változik."),
        "en": ("Set a new password – Gördülünk", "Forgot your password?",
               ["No problem! Use the button below to set a new password for your Gördülünk account."],
               "Set new password", "If you didn’t request this, ignore this email: your password stays the same."),
        "de": ("Neues Passwort festlegen – Gördülünk", "Passwort vergessen?",
               ["Kein Problem! Mit dem Button unten legst du ein neues Passwort für dein Gördülünk-Konto fest."],
               "Neues Passwort festlegen", "Falls du das nicht angefordert hast, ignoriere diese E-Mail: Dein Passwort bleibt unverändert."),
        "fr": ("Définir un nouveau mot de passe – Gördülünk", "Mot de passe oublié ?",
               ["Pas de souci ! Le bouton ci-dessous vous permet de définir un nouveau mot de passe pour votre compte Gördülünk."],
               "Définir un nouveau mot de passe", "Si vous ne l’avez pas demandé, ignorez cet e-mail : votre mot de passe ne change pas."),
        "zh": ("设置新密码 – Gördülünk", "忘记密码了？",
               ["没关系！点击下方按钮即可为你的 Gördülünk 账户设置新密码。"],
               "设置新密码", "如果不是你本人请求，请忽略此邮件：你的密码不会改变。"),
    },
    "reauthentication": {
        "hu": ("Megerősítő kód – Gördülünk", "Megerősítő kód",
               ["Egy fontos módosítás előtt meg kell erősítenünk, hogy te vagy az. Írd be ezt a kódot az oldalon:"],
               None, "A kód rövid ideig érvényes. Ha nem te kérted, hagyd figyelmen kívül ezt a levelet."),
        "en": ("Confirmation code – Gördülünk", "Confirmation code",
               ["Before an important change we need to confirm it’s you. Enter this code on the site:"],
               None, "The code is valid for a short time. If you didn’t request it, ignore this email."),
        "de": ("Bestätigungscode – Gördülünk", "Bestätigungscode",
               ["Vor einer wichtigen Änderung müssen wir bestätigen, dass du es bist. Gib diesen Code auf der Seite ein:"],
               None, "Der Code ist nur kurz gültig. Falls du ihn nicht angefordert hast, ignoriere diese E-Mail."),
        "fr": ("Code de confirmation – Gördülünk", "Code de confirmation",
               ["Avant une modification importante, nous devons confirmer que c’est bien vous. Saisissez ce code sur le site :"],
               None, "Le code est valable peu de temps. Si vous ne l’avez pas demandé, ignorez cet e-mail."),
        "zh": ("确认码 – Gördülünk", "确认码",
               ["在进行重要更改前，我们需要确认是你本人。请在网站上输入此验证码："],
               None, "验证码短时间内有效。如果不是你本人请求，请忽略此邮件。"),
    },
}
# a kódot is mutató sablonok
KODOS = {"magic-link", "reauthentication"}


def gomb(ny, url_valtozo, felirat):
    return (f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 8px">'
            f'<tr><td style="border-radius:999px;background:{KEK}">'
            f'<a href="{url_valtozo}" target="_blank" style="display:inline-block;padding:14px 30px;'
            f'font-family:{FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">'
            f'{felirat}</a></td></tr></table>'
            f'<p style="margin:14px 0 0;font-size:13px;line-height:1.5;color:#6b7480">{KOZOS[ny]["nemmegy"]}<br>'
            f'<a href="{url_valtozo}" style="color:{KEK};word-break:break-all">{url_valtozo}</a></p>')


def kod(valtozo):
    return (f'<div style="margin:24px 0 8px;padding:16px;border-radius:14px;background:#eef0ff;'
            f'text-align:center;font-family:Consolas,Menlo,monospace;font-size:30px;font-weight:700;'
            f'letter-spacing:8px;color:{KEK}">{valtozo}</div>')


def level(ny, cim, bekezdesek, tartalom, megjegyzes):
    """Egy nyelv teljes levele (a <body> tartalma)."""
    szoveg = "".join(f'<p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#24303c">{b}</p>'
                     for b in bekezdesek)
    lab = KOZOS[ny]["lab"].format(link=f'<a href="{OLDAL}" style="color:{KEK}">Gördülünk</a>', email="{{ .Email }}")
    return f"""<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f4f8">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden;font-family:{FONT}">
<tr><td style="background:{KEK};padding:22px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle"><img src="{OLDAL}ikon-192.png" width="44" height="44" alt="" style="display:block;border-radius:12px"></td>
<td style="vertical-align:middle;padding-left:12px;font-family:{FONT};font-size:24px;font-weight:800;color:#ffffff">Gördülünk</td>
</tr></table>
<div style="font-family:{FONT};font-size:14px;color:#dfe3ff;margin-top:6px">{KOZOS[ny]["alcim"]}</div>
</td></tr>
<tr><td style="padding:30px 28px 26px">
<h1 style="margin:0 0 14px;font-family:{FONT};font-size:22px;line-height:1.3;color:#16202a">{cim}</h1>
{szoveg}{tartalom}
<p style="margin:22px 0 0;font-size:13px;line-height:1.5;color:#6b7480">{megjegyzes}</p>
</td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid #e8ebf0;font-size:12px;line-height:1.5;color:#8a939c">
{lab}
</td></tr>
</table>
</td></tr></table>
"""


# A mentett nyelv: a hiányzó kulcs nem okozhat hibát, ezért szövegként hasonlítjuk össze.
NYV = '{{ $ny := printf "%v" .Data.nyelv }}'


def valaszt(reszek):
    """{nyelv: szöveg} → Go-sablon: a fiók nyelvén, különben magyarul."""
    ki = NYV
    for i, ny in enumerate(n for n in NYELVEK if n != "hu"):
        ki += ('{{ if' if i == 0 else '{{ else if') + f' eq $ny "{ny}" }}}}' + reszek[ny]
    return ki + '{{ else }}' + reszek["hu"] + '{{ end }}'


def sablon(nev):
    testek, targyak = {}, {}
    for ny in NYELVEK:
        targy, cim, bek, felirat, megj = SZOVEG[nev][ny]
        tartalom = (kod("{{ .Token }}") if nev in KODOS else "") + (gomb(ny, "{{ .ConfirmationURL }}", felirat) if felirat else "")
        testek[ny] = level(ny, cim, bek, tartalom, megj)
        targyak[ny] = targy
    html = ('<!DOCTYPE html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Gördülünk</title></head>\n<body style="margin:0;padding:0;background:#f2f4f8">\n'
            + valaszt(testek) + '\n</body></html>\n')
    # a Supabase-ben a tárgy legfeljebb 255 karakter: rövid tárgyak, tömör sablonírás, „Gördülünk – ” csak egyszer
    rovid = valaszt(ROVID_TARGY[nev])
    for regi, uj in [('{{ ', '{{'), (' }}', '}}'), ('$ny := ', '$n:='), ('$ny', '$n')]:
        rovid = rovid.replace(regi, uj)
    targy = "Gördülünk – " + rovid
    assert len(targy) <= 255, (nev, len(targy))
    return targy, html


# rövid tárgyak: hu, en, de, fr, zh
ROVID_TARGY = {n: dict(zip(NYELVEK, t)) for n, t in {
    "confirm-sign-up": ["Erősítsd meg az e-mail-címed", "Confirm your email", "E-Mail bestätigen", "Confirmez votre e-mail", "请确认邮箱"],
    "invite-user": ["Meghívást kaptál", "You’re invited", "Einladung", "Invitation", "邀请"],
    "magic-link": ["Belépési link", "Login link", "Anmeldelink", "Lien de connexion", "登录链接"],
    "change-email": ["Erősítsd meg az új címed", "Confirm your new email", "Neue E-Mail bestätigen", "Confirmez le nouvel e-mail", "确认新邮箱"],
    "reset-password": ["Új jelszó beállítása", "Set a new password", "Neues Passwort", "Nouveau mot de passe", "设置新密码"],
    "reauthentication": ["Megerősítő kód", "Confirmation code", "Bestätigungscode", "Code de confirmation", "确认码"],
}.items()}


def main():
    KI.mkdir(parents=True, exist_ok=True)
    targyak, minden = {}, {}
    for nev in SZOVEG:
        targy, html = sablon(nev)
        (KI / f"{nev}.html").write_text(html, encoding="utf-8")
        targyak[nev] = targy
        minden[nev] = {"targy": targy, "html": html}
    (KI / "targyak.json").write_text(json.dumps(targyak, ensure_ascii=False, indent=1), encoding="utf-8")
    (KI / "_minden.json").write_text(json.dumps(minden, ensure_ascii=False), encoding="utf-8")
    print("kész:", ", ".join(f"{n} ({len(m['html'])} b)" for n, m in minden.items()))


if __name__ == "__main__":
    main()
