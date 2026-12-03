import sys
CAL='<svg aria-hidden="true" viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>'
CHECK='<svg aria-hidden="true" viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
SQUIG='<svg aria-hidden="true" viewBox="0 0 120 12" class="mt-1 h-3 w-28 text-rose-ink/70" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M2 8c10-6 18 4 28-1s16-5 26 0 18 4 28-1 18-4 28 1"/></svg>'
def nav():
    dots=''.join(f'<span class="size-2.5 rounded-full" style="background:{c}"></span>' for c in ['#FF84C3','#C695FF','#67DF90'])
    link=lambda t,cur: (f'<a href="#" aria-current="page" class="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-card px-3 font-medium text-link shadow-sm">{t}</a>' if cur else f'<a href="#" class="inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-muted-foreground hover:bg-card/60 hover:text-foreground">{t}</a>')
    return f'''<header class="mb-6 flex flex-col gap-3">
<div class="flex items-center justify-between"><a href="#" class="flex min-h-11 items-center gap-2 text-xl font-bold tracking-tight">Trzy<span class="flex gap-1">{dots}</span></a>
<button class="inline-flex min-h-11 items-center rounded-full px-4 text-sm text-muted-foreground hover:bg-muted">Wyloguj</button></div>
<nav aria-label="Główna nawigacja" class="flex gap-1 rounded-full bg-muted p-1 text-sm">{link("Nowy zrzut",0)}{link("Dzisiaj",1)}{link("Historia",0)}</nav></header>'''
def card(title,action,state,tint,due=None):
    done=state=='done'
    surface={'neutral':'bg-card border border-border','sky':'bg-sky-surface','lavender':'bg-lavender-surface','rose':'bg-rose-surface','peach':'bg-peach-surface','mint':'bg-mint-surface'}[('mint' if done else tint)]
    box=(f'<span class="flex size-6 items-center justify-center rounded-full bg-mint-ink text-mint-surface">{CHECK}</span>' if done else '<span class="size-6 rounded-full border-2 border-input bg-card/60"></span>')
    tl='line-through decoration-2 decoration-mint-ink/60' if done else ''
    chip=f'<p class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-peach-surface px-3 py-1 text-xs font-medium text-peach-ink ring-1 ring-peach-ink/20">{CAL} Termin: {due}</p>' if due else ''
    return f'''<li class="flex items-start gap-3 rounded-xl p-4 shadow-sm {surface}" data-testid="today-item">
<label class="-my-2 -ml-1 flex h-11 w-11 shrink-0 items-center justify-center">{box}</label>
<div class="min-w-0 flex-1"><p class="font-semibold {tl}">{title}</p><p class="mt-1 text-sm text-muted-foreground {tl}">{action}</p>{chip}</div></li>'''
def page(theme,variant,empty=False):
    tints=['sky','lavender','rose'] if variant=='B' else ['neutral','neutral','neutral']
    if empty:
        body='''<div class="rounded-xl bg-sky-surface p-6"><p class="font-semibold text-sky-ink">Na dziś nie masz jeszcze planu.</p><p class="mt-1 text-sm text-muted-foreground">Wypisz, co masz w głowie. Wybierzemy trzy rzeczy.</p><a href="#" class="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 font-medium text-primary-foreground hover:bg-primary/90">Nowy zrzut</a></div>'''
    else:
        items=[card('Zadzwonić do przychodni','Wybierz numer i zapytaj o termin','active',tints[0],'3 grudnia'),
               card('Odpisać Karolinie','Otwórz Messengera i napisz dwa zdania','done',tints[1]),
               card('Spakować torbę na trening','Wyjmij buty z szafy','active',tints[2])]
        due=card('Zapłacić czynsz','Otwórz aplikację banku','active','peach' if variant=='A' else 'neutral','2 grudnia')
        body=f'''<ul class="flex flex-col gap-3">{''.join(items)}</ul>
<section class="mt-8"><h2 class="mb-3 flex items-center gap-2 text-lg font-semibold">Z terminem na dziś</h2><ul class="flex flex-col gap-3">{due}</ul></section>
<div class="sticky bottom-4 mt-6 flex min-h-12 items-center justify-between gap-3 rounded-full border border-border bg-popover py-1 pl-5 pr-1 shadow-lg"><p role="status" class="text-sm">Zrobione</p><button class="inline-flex min-h-11 items-center rounded-full border border-input px-5 font-medium hover:bg-accent">Cofnij</button></div>'''
    return f'''<!doctype html><html lang="pl" class="{theme}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="preview.out.css"></head>
<body class="bg-background font-sans text-foreground antialiased"><main class="min-h-screen p-4"><div class="mx-auto max-w-xl">{nav()}<h1 class="text-3xl font-bold">Dzisiaj</h1>{SQUIG}<div class="mt-5">{body}</div></div></main></body></html>'''
for th in ['light','dark']:
    for v in ['A','B']: open(f'{v}-{th}.html','w').write(page(th,v))
    open(f'empty-{th}.html','w').write(page(th,'A',True))
