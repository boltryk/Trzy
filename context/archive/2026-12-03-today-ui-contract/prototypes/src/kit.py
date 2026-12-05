# Wspólne elementy prototypów: ikony lucide (ścieżki), ilustracje SVG, szkielet strony.
def ic(paths, cls="size-5", sw="2"):
    body="".join(f'<path d="{d}"/>' if not d.startswith("<") else d for d in paths)
    return f'<svg aria-hidden="true" viewBox="0 0 24 24" class="{cls}" fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{body}</svg>'
I={
 "sun":['<circle cx="12" cy="12" r="4"/>',"M12 2v2","M12 20v2","m4.93 4.93 1.41 1.41","m17.66 17.66 1.41 1.41","M2 12h2","M20 12h2","m6.34 17.66-1.41 1.41","m19.07 4.93-1.41 1.41"],
 "mail":['<rect width="20" height="16" x="2" y="4" rx="2"/>',"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"],
 "send":["M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z","m21.854 2.147-10.94 10.939"],
 "sparkles":["M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z","M20 3v4","M22 5h-4"],
 "pencil":["M12 20h9","M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"],
 "history":["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8","M3 3v5h5","M12 7v5l4 2"],
 "cal":['<rect x="3" y="4" width="18" height="18" rx="2"/>',"M16 2v4","M8 2v4","M3 10h18"],
 "check":["M20 6 9 17l-5-5"],
 "undo":["M9 14 4 9l5-5","M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"],
 "chev":["m6 9 6 6 6-6"],
 "logout":["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4","m16 17 5-5-5-5","M21 12H9"],
 "info":['<circle cx="12" cy="12" r="10"/>',"M12 16v-4","M12 8h.01"],
}
def icon(n,cls="size-5",sw="2"): return ic(I[n],cls,sw)
SQUIG='<svg aria-hidden="true" viewBox="0 0 120 12" class="{c}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M2 8c10-6 18 4 28-1s16-5 26 0 18 4 28-1 18-4 28 1"/></svg>'
def squig(c="mt-1 h-3 w-28 text-rose-ink"): return SQUIG.format(c=c)
def dots(size="size-2.5"): return '<span aria-hidden="true" class="flex gap-1">'+''.join(f'<span class="{size} rounded-full bg-brand-{c}"></span>' for c in ["rose","lavender","mint"])+'</span>'
def wordmark(cls="text-xl"): return f'<span class="flex items-center gap-2 font-bold tracking-tight {cls}">Trzy{dots()}</span>'
# Ilustracja: trzy pastelowe bloki (jak wydarzenia w kalendarzu) z cyframi
def blocks_ill():
    b=lambda x,y,w,r,c,n,t: f'<g transform="rotate({r} {x+w/2} {y+22})"><rect x="{x}" y="{y}" width="{w}" height="44" rx="12" class="fill-{c}-surface stroke-{c}-ink" stroke-opacity=".25"/><circle cx="{x+22}" cy="{y+22}" r="11" class="fill-{c}-ink"/><text x="{x+22}" y="{y+26.5}" text-anchor="middle" class="fill-{c}-surface" font-size="13" font-weight="700">{n}</text><rect x="{x+42}" y="{y+16}" width="{w-70}" height="6" rx="3" class="fill-{c}-ink" opacity=".55"/><rect x="{x+42}" y="{y+27}" width="{(w-70)*.6:.0f}" height="5" rx="2.5" class="fill-{c}-ink" opacity=".3"/></g>'
    return ('<svg aria-hidden="true" viewBox="0 0 300 190" class="w-full max-w-xs">'+b(24,14,230,-4,'sky','1','')+b(46,72,220,2,'lavender','2','')+b(18,130,236,-2,'mint','3','')+
      '<path d="M268 30c6-4 10 2 6 6s-10 0-6-6z" class="fill-brand-rose"/><path d="M276 120l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" class="fill-brand-lavender"/></svg>')
def pebbles_ill():
    return ('<svg aria-hidden="true" viewBox="0 0 220 120" class="w-56">'
      '<ellipse cx="62" cy="76" rx="46" ry="34" class="fill-rose-surface stroke-rose-ink" stroke-opacity=".3" stroke-width="2"/>'
      '<ellipse cx="114" cy="58" rx="40" ry="36" class="fill-lavender-surface stroke-lavender-ink" stroke-opacity=".3" stroke-width="2"/>'
      '<ellipse cx="160" cy="80" rx="42" ry="30" class="fill-mint-surface stroke-mint-ink" stroke-opacity=".3" stroke-width="2"/>'
      '<path d="M100 54q4 5 8 0M122 54q4 5 8 0" class="stroke-lavender-ink" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M108 68q6 6 12 0" class="stroke-lavender-ink" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
      '<path d="M196 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" class="fill-brand-rose"/><circle cx="24" cy="30" r="5" class="fill-brand-mint"/></svg>')
def doodle_ill():
    return ('<svg aria-hidden="true" viewBox="0 0 240 150" class="w-full max-w-sm">'
      '<circle cx="186" cy="44" r="22" class="fill-peach-surface stroke-peach-ink" stroke-width="2.5"/>'
      + ''.join(f'<path d="M{186+34*c:.0f} {44+34*s:.0f}l{8*c:.0f} {8*s:.0f}" class="stroke-peach-ink" stroke-width="2.5" stroke-linecap="round"/>' for c,s in [(1,0),(-1,0),(0,1),(0,-1),(.7,.7),(-.7,.7),(.7,-.7),(-.7,-.7)]) +
      '<path d="M20 120c30-30 60 10 90-12s50-30 80-6" class="stroke-lavender-ink" stroke-width="3" fill="none" stroke-linecap="round"/>'
      '<rect x="24" y="40" width="96" height="58" rx="14" class="fill-card stroke-border" stroke-width="2"/><circle cx="44" cy="60" r="7" class="stroke-mint-ink" stroke-width="2.5" fill="none"/><path d="M41 60l2.5 2.5L48 57" class="stroke-mint-ink" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="58" y="56" width="48" height="7" rx="3.5" class="fill-muted-foreground" opacity=".45"/><circle cx="44" cy="82" r="7" class="stroke-input" stroke-width="2.5" fill="none"/><rect x="58" y="78" width="36" height="7" rx="3.5" class="fill-muted-foreground" opacity=".3"/></svg>')
def page(theme, body, title="Trzy", extra_head=""):
    return f'''<!doctype html><html lang="pl" class="{theme}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="file:///home/user/Trzy/node_modules/@fontsource-variable/inter/index.css"><link rel="stylesheet" href="out.css"><title>{title}</title>{extra_head}</head>
<body class="min-h-screen bg-background font-sans text-foreground antialiased">{body}</body></html>'''
