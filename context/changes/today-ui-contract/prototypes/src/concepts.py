from kit import icon, squig, dots, wordmark, blocks_ill, pebbles_ill, doodle_ill, page

TAG = "Masz dziś trzy rzeczy."
TAG2 = "Reszta może poczekać."
HINT = "Nie masz konta? Wpisz e-mail, założymy je przy pierwszym logowaniu."
ITEMS = [  # (tytuł, pierwszy krok, stan, termin)
    ("Zadzwonić do przychodni", "Wybierz numer i zapytaj o termin", "active", "3 grudnia"),
    ("Odpisać Karolinie", "Otwórz Messengera i napisz dwa zdania", "done", None),
    ("Spakować torbę na trening", "Wyjmij buty z szafy", "active", None),
]
DUE = ("Zapłacić czynsz", "Otwórz aplikację banku", "active", "2 grudnia")
PROPOSAL = [("Zadzwonić do przychodni", "Wybierz numer i zapytaj o termin", "3 grudnia"),
            ("Odpisać Karolinie", "Otwórz Messengera i napisz dwa zdania", None),
            ("Spakować torbę na trening", "Wyjmij buty z szafy", None)]
DUMP_TEXT = "trzeba zadzwonić do przychodni, odpisać Karolinie, czynsz do jutra?, torba na trening, kupić prezent dla mamy, oddać książkę…"
FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
BTN = f"inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 font-medium {FOCUS}"
PRIMARY = f"{BTN} bg-primary text-primary-foreground shadow-sm hover:bg-primary/90"
OUTLINE = f"{BTN} border border-input bg-card hover:bg-accent hover:text-accent-foreground"
GHOST = f"{BTN} hover:bg-muted"
EYEBROW = "text-xs font-semibold uppercase tracking-widest text-muted-foreground"


def chip(due):
    return f'<span class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-peach-surface px-3 py-1 text-xs font-medium text-peach-ink ring-1 ring-peach-ink/20">{icon("cal","size-3.5")} Termin: {due}</span>'


def check(state, size="size-7"):
    if state == "done":
        return f'<span class="flex {size} shrink-0 items-center justify-center rounded-full bg-mint-ink text-mint-surface">{icon("check","size-4","3")}</span>'
    return f'<span class="{size} shrink-0 rounded-full border-2 border-input bg-card"></span>'


def field(icon_cls="", rounded="rounded-full", extra=""):
    return f'''<label class="block text-sm font-medium" for="email">E-mail</label>
<div class="relative mt-2">{icon("mail","pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground")}
<input id="email" type="email" placeholder="ty@example.com" class="min-h-12 w-full {rounded} border border-input bg-card pl-12 pr-4 text-base placeholder:text-muted-foreground {FOCUS} {extra}"></div>'''


# ───────────── A · AGENDA (kalendarz Amie: dzień jako agenda bloków) ─────────────
def a_nav(active):
    tabs = [("pencil", "Zrzut"), ("sun", "Dzisiaj"), ("history", "Historia")]
    out = ""
    for ic, t in tabs:
        cur = t == active
        cls = "bg-primary text-primary-foreground shadow-sm" if cur else "text-muted-foreground hover:bg-muted hover:text-foreground"
        out += f'<a href="#" {"aria-current=\"page\" " if cur else ""}class="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-medium {cls} {FOCUS}">{icon(ic,"size-5")}{t}</a>'
    return f'<nav aria-label="Główna nawigacja" class="fixed inset-x-4 bottom-4 z-10 mx-auto flex max-w-md gap-1 rounded-full border border-border bg-popover p-1.5 shadow-lg">{out}</nav>'


def a_top():
    return f'<header class="flex items-center justify-between">{wordmark()}<button aria-label="Wyloguj" class="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted {FOCUS}">{icon("logout")}</button></header>'


def a_block(title, step, state, due, slot, last=False):
    surf = {"done": "bg-mint-surface", "due": "bg-peach-surface"}.get(state, "bg-card border border-border")
    bar = {"done": "bg-mint-ink", "due": "bg-peach-ink"}.get(state, "bg-sky-ink")
    strike = "line-through decoration-2 decoration-mint-ink/60" if state == "done" else ""
    line = "" if last else '<span class="mt-1 w-0.5 flex-1 rounded-full bg-border"></span>'
    return f'''<li class="flex gap-3"><div class="flex w-8 flex-col items-center pt-3"><span class="text-xs font-bold text-muted-foreground">{slot}</span>{line}</div>
<div class="relative mb-3 flex flex-1 items-start gap-3 overflow-hidden rounded-2xl p-4 pl-5 shadow-sm {surf}"><span class="absolute inset-y-3 left-0 w-1.5 rounded-r-full {bar}"></span>
<div class="min-w-0 flex-1"><p class="font-semibold {strike}">{title}</p><p class="mt-1 text-sm text-muted-foreground {strike}">{step}</p>{chip(due) if due else ""}</div>{check("done" if state=="done" else "active")}</div></li>'''


def a_today(theme):
    rows = "".join(a_block(t, s, st, d, f"{i+1}") for i, (t, s, st, d) in enumerate(ITEMS))
    body = f'''<main class="mx-auto max-w-md px-5 pb-40 pt-5">{a_top()}
<p class="mt-8 {EYEBROW}">Piątek · 4 grudnia</p><h1 class="mt-2 text-3xl font-bold tracking-tight">Twoje trzy na dziś</h1>{squig()}
<ol class="mt-6">{rows}</ol>
<h2 class="mt-6 flex items-center gap-2 text-base font-semibold">{icon("cal","size-5 text-peach-ink")}Z terminem na dziś</h2>
<ol class="mt-3">{a_block(*DUE[:2], "due", DUE[3], "•", last=True)}</ol>
<div class="fixed inset-x-4 bottom-24 z-10 mx-auto flex max-w-md items-center justify-between gap-3 rounded-full border border-border bg-popover py-1.5 pl-5 pr-1.5 shadow-lg"><p role="status" class="flex items-center gap-2 text-sm font-medium">{icon("check","size-4 text-success","3")}Zrobione</p><button class="{OUTLINE}">{icon("undo","size-4")}Cofnij</button></div>
</main>{a_nav("Dzisiaj")}'''
    return page(theme, body)


def a_login(theme):
    body = f'''<main class="mx-auto flex min-h-screen max-w-md flex-col">
<section class="rounded-b-4xl bg-sky-surface px-6 pb-8 pt-6"><div class="text-sky-ink">{wordmark("text-2xl")}</div><div class="mt-6 flex justify-center">{blocks_ill()}</div></section>
<section class="flex flex-1 flex-col px-6 pb-10 pt-8"><h1 class="text-3xl font-bold leading-tight tracking-tight">{TAG}<br><span class="text-muted-foreground">{TAG2}</span></h1>{squig("mt-2 h-3 w-32 text-rose-ink")}
<form class="mt-8 space-y-4">{field()}<button type="button" class="{PRIMARY} min-h-12 w-full text-base">{icon("send","size-5")}Wyślij mi link</button></form>
<p class="mt-6 text-sm text-muted-foreground">{HINT}</p></section></main>'''
    return page(theme, body, "Wejdź do Trzy")


def a_dump(theme):
    items = "".join(f'''<li class="relative flex items-start gap-3 overflow-hidden rounded-2xl border border-border bg-card p-4 pl-5"><span class="absolute inset-y-3 left-0 w-1.5 rounded-r-full bg-lavender-ink"></span>
<span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-lavender-surface text-xs font-bold text-lavender-ink">{i+1}</span><div class="min-w-0"><p class="font-semibold">{t}</p><p class="mt-1 text-sm text-muted-foreground">{s}</p>{chip(d) if d else ""}</div></li>''' for i, (t, s, d) in enumerate(PROPOSAL))
    body = f'''<main class="mx-auto max-w-md px-5 pb-48 pt-5">{a_top()}
<p class="mt-8 {EYEBROW}">Nowy zrzut</p><h1 class="mt-2 text-3xl font-bold tracking-tight">Co masz teraz w głowie?</h1>{squig()}
<div class="mt-6 rounded-2xl bg-muted p-4"><p class="line-clamp-2 text-sm text-muted-foreground">„{DUMP_TEXT}”</p><button class="{GHOST} -ml-3 mt-1 text-sm">{icon("pencil","size-4")}Popraw tekst</button></div>
<section class="mt-6 rounded-3xl bg-lavender-surface p-4"><p class="flex items-center gap-2 text-sm font-semibold text-lavender-ink">{icon("sparkles","size-4")}Propozycja</p>
<h2 class="mt-1 text-xl font-bold tracking-tight">Dzisiaj</h2><ol class="mt-3 space-y-2">{items}</ol>
<details class="mt-3 rounded-2xl bg-card px-4"><summary class="flex min-h-12 cursor-pointer items-center justify-between font-medium">Później {icon("chev","size-5 text-muted-foreground")}</summary></details></section>
<a href="#" class="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-link underline underline-offset-4">{icon("info","size-4")}Co wysyłamy do AI</a>
<div class="fixed inset-x-4 bottom-24 z-10 mx-auto max-w-md"><button class="{PRIMARY} min-h-12 w-full text-base shadow-lg">{icon("check","size-5","2.5")}Biorę to</button></div></main>{a_nav("Zrzut")}'''
    return page(theme, body)


# ───────────── B · TRZY KARTY (zabawowo: duże numerowane karty) ─────────────
def b_top(active):
    tabs = [("pencil", "Zrzut"), ("sun", "Dzisiaj"), ("history", "Historia")]
    t = ""
    for ic, l in tabs:
        cur = l == active
        cls = "bg-card text-foreground shadow-sm" if cur else "text-muted-foreground hover:text-foreground"
        t += f'<a href="#" {"aria-current=\"page\" " if cur else ""}class="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium {cls} {FOCUS}">{icon(ic,"size-4")}{l}</a>'
    return f'''<header class="flex items-center justify-between">{wordmark("text-2xl")}<button class="{GHOST} px-4 text-sm text-muted-foreground">Wyloguj</button></header>
<nav aria-label="Główna nawigacja" class="mt-4 flex gap-1 rounded-full bg-muted p-1">{t}</nav>'''


NUM = ["text-sky-ink", "text-lavender-ink", "text-rose-ink"]


def b_card(title, step, state, due, n, numcls):
    done = state == "done"
    surf = "bg-mint-surface" if done else "bg-card ring-1 ring-border"
    strike = "line-through decoration-2 decoration-mint-ink/60" if done else ""
    numc = "text-mint-ink" if done else numcls
    return f'''<li class="relative flex min-h-36 flex-col rounded-3xl p-5 shadow-sm {surf}"><span aria-hidden="true" class="text-5xl font-black leading-none {numc}">{n}</span>
<p class="mt-3 text-lg font-semibold leading-snug {strike}">{title}</p><p class="mt-1 text-sm text-muted-foreground {strike}">{step}</p>{chip(due) if due else ""}
<span class="absolute right-4 top-4 flex">{check(state,"size-9")}</span></li>'''


def b_today(theme):
    cards = "".join(b_card(t, s, st, d, i + 1, NUM[i]) for i, (t, s, st, d) in enumerate(ITEMS))
    body = f'''<main class="mx-auto max-w-md px-5 pb-12 pt-5 md:max-w-4xl">{b_top("Dzisiaj")}
<h1 class="mt-8 text-4xl font-black tracking-tight">Dzisiaj</h1><p class="mt-1 text-muted-foreground">Trzy rzeczy. {TAG2}</p>
<ol class="mt-6 grid gap-4 md:grid-cols-3">{cards}</ol>
<section class="mt-8 rounded-3xl bg-peach-surface p-5"><h2 class="flex items-center gap-2 font-semibold text-peach-ink">{icon("cal","size-5")}Z terminem na dziś</h2>
<div class="mt-3 flex items-start gap-3 rounded-2xl bg-card p-4"><div class="flex-1"><p class="font-semibold">{DUE[0]}</p><p class="mt-1 text-sm text-muted-foreground">{DUE[1]}</p>{chip(DUE[3])}</div>{check("active","size-9")}</div></section>
<div class="sticky bottom-4 mt-6 flex items-center justify-between rounded-full bg-foreground py-1.5 pl-5 pr-1.5 text-background shadow-lg"><p role="status" class="text-sm font-medium">Zrobione</p><button class="{BTN} bg-background text-foreground hover:bg-muted">Cofnij</button></div></main>'''
    return page(theme, body)


def b_login(theme):
    body = f'''<main class="mx-auto flex min-h-screen max-w-md flex-col items-center px-6 pb-10 pt-16 text-center">
{pebbles_ill()}<p class="mt-6 flex items-center gap-3 text-6xl font-black tracking-tighter">trzy{dots("size-3")}</p>
<p class="mt-4 text-xl font-semibold">{TAG}</p><p class="text-xl text-muted-foreground">{TAG2}</p>
<form class="mt-10 w-full space-y-4 text-left">{field(extra="border-2")}<button type="button" class="{PRIMARY} min-h-14 w-full text-base">Wyślij mi link {icon("send","size-5")}</button></form>
<p class="mt-6 text-sm text-muted-foreground">{HINT}</p></main>'''
    return page(theme, body, "Wejdź do Trzy")


def b_dump(theme):
    cards = "".join(f'''<li class="flex gap-3 rounded-3xl bg-card p-4 ring-1 ring-border"><span aria-hidden="true" class="text-3xl font-black leading-none text-lavender-ink">{i+1}</span><div><p class="font-semibold">{t}</p><p class="mt-1 text-sm text-muted-foreground">{s}</p>{chip(d) if d else ""}</div></li>''' for i, (t, s, d) in enumerate(PROPOSAL))
    body = f'''<main class="mx-auto max-w-md px-5 pb-12 pt-5">{b_top("Zrzut")}
<h1 class="mt-8 text-4xl font-black tracking-tight">Co masz teraz w głowie?</h1>
<div class="mt-5 -rotate-1 rounded-3xl bg-peach-surface p-5 shadow-sm"><p class="text-sm font-semibold text-peach-ink">Twój zrzut</p><p class="mt-2 line-clamp-3 text-peach-ink">{DUMP_TEXT}</p><button class="{GHOST} -ml-3 mt-2 text-sm text-peach-ink">{icon("pencil","size-4")}Popraw tekst</button></div>
<section class="mt-8"><p class="inline-flex items-center gap-2 rounded-full bg-lavender-surface px-3 py-1 text-sm font-semibold text-lavender-ink">{icon("sparkles","size-4")}Trzy na dziś</p>
<h2 class="sr-only">Dzisiaj</h2><ol class="mt-4 space-y-3">{cards}</ol>
<details class="mt-4"><summary class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-muted px-5 font-medium">Później {icon("chev","size-4")}</summary></details></section>
<div class="mt-8 flex flex-col items-center gap-3"><button class="{PRIMARY} min-h-14 w-full text-base">{icon("check","size-5","2.5")}Biorę to</button>
<a href="#" class="inline-flex min-h-11 items-center gap-2 text-sm text-link underline underline-offset-4">{icon("info","size-4")}Co wysyłamy do AI</a></div></main>'''
    return page(theme, body)


# ───────────── C · REDAKCJA (spokój, duża typografia, linie zamiast kart) ─────────────
def c_top(active):
    links = ""
    for l in ["Zrzut", "Dzisiaj", "Historia"]:
        cur = l == active
        cls = "text-foreground underline decoration-2 decoration-rose-ink underline-offset-8" if cur else "text-muted-foreground hover:text-foreground"
        links += f'<a href="#" {"aria-current=\"page\" " if cur else ""}class="inline-flex min-h-11 items-center px-2 font-medium {cls} {FOCUS}">{l}</a>'
    return f'''<header class="flex items-center justify-between gap-2">{wordmark("text-lg")}<nav aria-label="Główna nawigacja" class="flex items-center text-sm">{links}</nav>
<button aria-label="Wyloguj" class="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted {FOCUS}">{icon("logout","size-5")}</button></header>'''


def c_row(title, step, state, due, big=False):
    strike = "line-through decoration-2 decoration-mint-ink/60" if state == "done" else ""
    t = "text-2xl font-semibold tracking-tight" if big else "text-lg font-medium"
    label = f'<span class="mb-2 inline-flex items-center gap-1.5 rounded-full bg-lavender-surface px-2.5 py-0.5 text-xs font-semibold text-lavender-ink">{icon("sun","size-3.5")}Teraz</span>' if big else ""
    return f'''<li class="flex items-start gap-4 border-b border-border py-5">{check(state, "size-8" if big else "size-7")}<div class="min-w-0 flex-1">{label}<p class="{t} {strike}">{title}</p><p class="mt-1 text-muted-foreground {strike}">{step}</p>{chip(due) if due else ""}</div></li>'''


def c_today(theme):
    rows = c_row(*ITEMS[0], big=True) + "".join(c_row(*it) for it in ITEMS[1:])
    body = f'''<main class="mx-auto max-w-xl px-6 pb-16 pt-6">{c_top("Dzisiaj")}
<div class="mt-12 flex items-end justify-between"><div><p class="{EYEBROW}">Piątek, 4 grudnia</p><h1 class="mt-3 text-5xl font-semibold leading-none tracking-tighter">Trzy rzeczy</h1>{squig("mt-3 h-3 w-36 text-lavender-ink")}</div>
<span class="text-peach-ink">{icon("sun","size-14","1.5")}</span></div>
<ol class="mt-8 border-t border-border">{rows}</ol>
<p class="mt-10 {EYEBROW}">Z terminem na dziś</p><ol class="mt-2 border-t border-border">{c_row(*DUE)}</ol>
<div class="sticky bottom-6 mt-10 flex items-center justify-between gap-3 rounded-2xl border border-border bg-popover px-4 py-1.5 shadow-sm"><p role="status" class="text-sm">Zrobione</p><button class="{GHOST} text-sm text-link">{icon("undo","size-4")}Cofnij</button></div></main>'''
    return page(theme, body)


def c_login(theme):
    body = f'''<main class="min-h-screen md:grid md:grid-cols-2">
<section class="m-3 flex flex-col justify-between rounded-3xl bg-lavender-surface p-6 md:m-4 md:p-10"><div class="text-lavender-ink">{wordmark("text-xl")}</div>
<div class="my-6 flex justify-center">{doodle_ill()}</div><p class="hidden text-3xl font-semibold leading-tight tracking-tight text-lavender-ink md:block">„{TAG}<br>{TAG2}”</p></section>
<section class="flex flex-col justify-center px-6 pb-10 pt-4 md:px-16"><h1 class="text-4xl font-semibold leading-tight tracking-tighter">Wejdź do Trzy</h1>
<p class="mt-2 text-lg text-muted-foreground md:hidden">{TAG} {TAG2}</p><p class="mt-2 hidden text-lg text-muted-foreground md:block">Bez hasła — wyślemy Ci link.</p>
<form class="mt-8 max-w-sm space-y-4">{field(rounded="rounded-2xl")}<button type="button" class="{PRIMARY} min-h-12 px-8">Wyślij mi link {icon("send","size-4")}</button></form>
<p class="mt-8 max-w-sm text-sm text-muted-foreground">{HINT}</p></section></main>'''
    return page(theme, body, "Wejdź do Trzy")


def c_dump(theme):
    rows = "".join(f'''<li class="flex gap-4 border-b border-border py-4"><span class="w-6 pt-0.5 text-right font-semibold text-lavender-ink">{i+1}.</span><div><p class="text-lg font-medium">{t}</p><p class="mt-1 text-muted-foreground">{s}</p>{chip(d) if d else ""}</div></li>''' for i, (t, s, d) in enumerate(PROPOSAL))
    body = f'''<main class="mx-auto max-w-xl px-6 pb-16 pt-6">{c_top("Zrzut")}
<h1 class="mt-12 text-5xl font-semibold leading-none tracking-tighter">Co masz teraz<br>w głowie?</h1>
<blockquote class="mt-8 border-l-4 border-lavender-ink pl-4 text-lg text-muted-foreground">{DUMP_TEXT}</blockquote><button class="{GHOST} mt-2 text-sm text-link">{icon("pencil","size-4")}Popraw tekst</button>
<section class="mt-10"><div class="flex items-center gap-2"><span class="text-lavender-ink">{icon("sparkles","size-5")}</span><h2 class="text-2xl font-semibold tracking-tight">Dzisiaj</h2></div>
<ol class="mt-3 border-t border-border">{rows}</ol>
<details class="border-b border-border"><summary class="flex min-h-14 cursor-pointer items-center justify-between text-lg font-medium">Później {icon("chev","size-5 text-muted-foreground")}</summary></details></section>
<div class="mt-10 flex flex-wrap items-center gap-4"><button class="{PRIMARY} min-h-12 px-8 text-base">Biorę to</button><a href="#" class="inline-flex min-h-11 items-center gap-2 text-sm text-link underline underline-offset-4">{icon("info","size-4")}Co wysyłamy do AI</a></div></main>'''
    return page(theme, body)


CONCEPTS = {"A": (a_login, a_dump, a_today), "B": (b_login, b_dump, b_today), "C": (c_login, c_dump, c_today)}
if __name__ == "__main__":
    for k, fns in CONCEPTS.items():
        for name, fn in zip(["login", "dump", "today"], fns):
            for th in ["light", "dark"]:
                open(f"{k}-{name}-{th}.html", "w").write(fn(th))
    print("ok")
