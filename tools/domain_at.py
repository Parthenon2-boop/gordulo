# Átállás a gordulunk.hu domainre – akkor futtasd, amikor a domain már feloldható (a .hu nyilvántartó bejegyezte).
# Utána: verzióléptetés (index.html ?v=, sw.js CACHE), commit + push, Pages custom domain + Enforce HTTPS,
# Supabase Site URL / Redirect, levelek.py újrafuttatása + 6 sablon, új android-v* címke,
# Google Search Console (parthlauncher@gmail.com, sc-domain:gordulunk.hu – a TXT-rekord már a Rackhost-zónában van):
# Ellenőrzés → sitemap beküldése → főoldal indexelési kérelme; IndexNow-ping.
import pathlib
B = pathlib.Path(r"C:\Users\student\babakocsi_terkep")
D = B / "docs"
UJ = "https://gordulunk.hu/"
INDEXNOW_KULCS = "7f3c9a2e5b8d41c6"

def cser(rel, pairs):
    p = B / rel; t = p.read_text(encoding="utf-8")
    for a, b in pairs:
        assert t.count(a) == 1, (rel, a)
        t = t.replace(a, b)
    p.write_text(t, encoding="utf-8")

(D / "CNAME").write_text("gordulunk.hu\n", encoding="ascii")

# keresőknek
(D / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {UJ}sitemap.xml\n", encoding="utf-8")
(D / "sitemap.xml").write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
	<url><loc>{UJ}</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>
	<url><loc>{UJ}adatvedelem.html</loc><changefreq>yearly</changefreq><priority>0.3</priority></url>
</urlset>
""", encoding="utf-8")
(D / f"{INDEXNOW_KULCS}.txt").write_text(INDEXNOW_KULCS, encoding="ascii")
cser("docs/index.html", [(
    '<meta name="theme-color" content="#1d2bd8">',
    f'''<meta name="theme-color" content="#1d2bd8">
<link rel="canonical" href="{UJ}">
<meta property="og:type" content="website">
<meta property="og:locale" content="hu_HU">
<meta property="og:site_name" content="Gördülünk">
<meta property="og:title" content="Gördülünk – babakocsis térkép">
<meta property="og:description" content="Közösségi térkép babakocsis szülőknek: babakocsival járható utak, játszóterek, pelenkázók, szoptatóhelyek és liftek.">
<meta property="og:url" content="{UJ}">
<meta property="og:image" content="{UJ}ikon-512.png">''')])

cser("tools/levelek.py", [('OLDAL = "https://parthenon2-boop.github.io/gordulo/"', f'OLDAL = "{UJ}"')])
cser("android/app/src/main/java/io/github/parthenon2boop/gordulo/MainActivity.java", [
    ('''    static final String START = "https://parthenon2-boop.github.io/gordulo/";
    static final String HOST = "parthenon2-boop.github.io";
    static final String UTVONAL = "/gordulo";''',
     f'''    static final String START = "{UJ}";
    static final String REGI_HOST = "parthenon2-boop.github.io";
    static final String REGI_UTVONAL = "/gordulo";'''),
    ('''                if (HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(UTVONAL)) return false;''',
     '''                String h = u.getHost() == null ? "" : u.getHost();
                if (h.equals("gordulunk.hu") || h.equals("www.gordulunk.hu")) return false;
                // a régi cím ide irányít át
                if (h.equals(REGI_HOST) && u.getPath() != null && u.getPath().startsWith(REGI_UTVONAL)) return false;'''),
])
print("kész")
