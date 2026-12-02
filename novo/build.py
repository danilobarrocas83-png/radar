#!/usr/bin/env python3
"""Monta o index.html do Novant Prospect.
Regras de prospecção (cadência, textos, fila) vêm de motor/radar_codigo.html, cópia do sistema anterior."""
import re, sys, pathlib
R = pathlib.Path(__file__).parent
cod = (R/'motor/radar_codigo.html').read_text(encoding='utf8').split('\n')
def faixa(a, b): return '\n'.join(cod[a-1:b])
motor = '\n'.join(faixa(a, b) for a, b in [(464,1142),(1143,1425),(1437,1444),(1533,1597),(2675,2685),(2785,2801),(4067,4071),(4422,4430)])
base = (R/'src/base.html').read_text(encoding='utf8')
css = re.search(r'<style>(.*?)</style>', base, re.S).group(1) + '\n.dark .opt.on{background:var(--or);border-color:var(--or);color:#050505}\n'
telas = re.search(r'<script type="text/plain" id="np-ui">(.*?)</script>', base, re.S).group(1)
def troca(s, a, b, n=1):
    assert s.count(a) == n, (a[:50], s.count(a)); return s.replace(a, b)
telas = troca(telas, 'render();\nif(STATE.vend) sincronizar("tudo");\n', '')
telas = troca(telas, 'var tr=npTransf(reg);', 'var tr=npTransfLead(l);')
telas = telas.replace('NP_BASE.sub[k]', 'npB("sub",k)').replace('NP_BASE.top[t]', 'npB("top",t)')
js = '\n;\n'.join([motor, (R/'src/dados.js').read_text(encoding='utf8'), telas, (R/'src/novo.js').read_text(encoding='utf8')])
html = f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#050505">
<title>Novant Prospect</title>
<link rel="icon" href="assets/novant-black.png">
<style>{css}</style>
</head>
<body>
<div id="root"><div class="np-load"><div class="np-ring"></div><div>Carregando o Novant Prospect</div></div></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="vendor/supabase.js"></script>
<script>
{js}
</script>
</body>
</html>
'''
if '--solo' in sys.argv:
    import base64
    b = lambda f: 'data:image/png;base64,' + base64.b64encode((R/'assets'/f).read_bytes()).decode()
    html = html.replace('"assets/novant-white.png"', '"' + b('novant-white.png') + '"').replace('href="assets/novant-black.png"', 'href="' + b('novant-black.png') + '"')
    html = html.replace('src="vendor/supabase.js"', 'src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js"')
(R/'index.html').write_text(html, encoding='utf8')
print('index.html', len(html))
