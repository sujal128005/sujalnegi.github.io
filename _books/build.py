"""Rebuilds sujalnegi.tech/books from the PDFs in books/.
Run from the repo root: python _books/build.py   (needs: pip install pymupdf pillow)
To update a book, replace its PDF in books/ and run this again."""
import hashlib, json, os, re
from html import escape as h
import pymupdf
from PIL import Image

SITE = "https://sujalnegi.tech"
BOOKS = [
    dict(slug="python", color="#2f6fc4", front=32, wide=[1], topics=["Repetition with the while Loop", "Dictionaries", "Recursion", "Classes and Objects", "Decorators", "Introducing pandas Objects: Series, DataFrame and Index"], pdf="Python-Programming-Sujal-Negi.pdf", title="Python Programming", sub="The Complete Book",
         chapters="75 chapters", previews=[(445, "Method overriding, with code and its output"), (741, "Histograms in Matplotlib"), (768, "An interactive map made with Folium")],
         short="From your very first line of code to data analysis and visualization. No programming experience needed.",
         desc="Read a complete Python book free online, by Sujal Negi. 75 chapters from absolute basics to OOP, NumPy, pandas, Matplotlib and a capstone project, with exercises and answers.",
         good=[("Starts from zero", "Begins with what programming is, then builds up through functions, data structures and object-oriented Python."),
               ("Real output", "Every program was actually run, and the output printed below it is what it really produced."),
               ("Practice with answers", "Exercises in the chapters with answers at the back, a capstone project and a Reader’s Challenge.")],
         who="For first-time programmers, students taking a Python course, and anyone who needs Python for data analysis."),
    dict(slug="dbms", color="#1a8a7a", front=26, wide=[1, 375, 425], topics=["Keys", "Joins", "The Entity–Relationship Model: Basics", "Boyce–Codd Normal Form and Decomposition Algorithms", "B-Trees and B+ Trees", "Transactions and the ACID Properties"], pdf="Database-Management-Systems-Sujal-Negi.pdf", title="Database Management Systems", sub="The Complete Book",
         chapters="64 chapters + capstone", previews=[(484, "Building a B+ tree step by step"), (247, "SQL joins, with real results"), (351, "Attributes in an ER diagram")],
         short="From your first table to query optimization, transactions and recovery. No database knowledge needed.",
         desc="Read a complete DBMS book free online, by Sujal Negi. SQL, ER modelling, normalization, indexing, transactions, recovery and NoSQL, with exercises and answers.",
         good=[("Starts from zero", "Begins with what data is, then goes all the way to how real databases optimize queries and survive crashes."),
               ("Real results", "The SQL was actually executed, and the results printed in the book are the real ones."),
               ("Practice with answers", "Exercises with answers at the back, a capstone e-commerce database and a Reader’s Challenge.")],
         who="For B.Tech, BCA, MCA, B.Sc. and M.Sc. students, and for GATE, UGC-NET and placement interview preparation."),
]

def shot(page, width, path):
    z = width / page.rect.width
    px = page.get_pixmap(matrix=pymupdf.Matrix(z * 2, z * 2))
    im = Image.frombytes("RGB", (px.width, px.height), px.samples)
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    if path: im.save(path, quality=84, method=6)
    return im

def og(covers, path):
    c = Image.new("RGB", (1200, 630), "#0e1017"); gap = 70
    ims = [i.resize((round(i.width * 530 / i.height), 530), Image.LANCZOS) for i in covers]
    x = (1200 - sum(i.width for i in ims) - gap * (len(ims) - 1)) // 2
    for i in ims: c.paste(i, (x, 50)); x += i.width + gap
    c.save(path, optimize=True)

def contents(doc):
    parts, n = [], 0
    for lvl, t, pg in doc.get_toc():
        t = t.replace("'", "’")
        if lvl == 1:
            if t != "Preface": parts.append((re.sub(r"^[IVX]+ ", "", t), []))
        elif lvl == 2:
            if re.sub(r"^[A-C] ", "", t) in ("Answers to Exercises", "Python Quick Reference", "SQL and DBMS Quick Reference", "Glossary"): continue
            m = re.match(r"(\d+A?) (.*)", t)
            if m: num, t = m.groups()
            else: n += 1; num = str(n)
            parts[-1][1].append((num, t, pg))
    return parts

def page(path, title, desc, body, img, ld):
    html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{h(title)}</title>
<meta name="description" content="{h(desc)}">
<link rel="canonical" href="{SITE}/{path}">
<meta property="og:type" content="website">
<meta property="og:title" content="{h(title)}">
<meta property="og:description" content="{h(desc)}">
<meta property="og:url" content="{SITE}/{path}">
<meta property="og:image" content="{SITE}/books/img/{img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#05060a">
<meta name="color-scheme" content="dark">
<link rel="icon" href="/favicon.svg?v=4" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600&family=Manrope:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<script>document.documentElement.classList.add("js")</script>
<link rel="stylesheet" href="/assets/site.css?v=4">
<link rel="stylesheet" href="/books/books.css?v=1">
<link rel="stylesheet" href="/books/reader.css?v=2">
<script src="/assets/js/fx.js?v=4" defer></script>
<script src="/assets/js/hero.js?v=4" defer></script>
<script src="/books/turn.js?v=2" defer></script>
<script src="/books/reader.js?v=2" defer></script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="nav">
  <a class="nav-mark" href="/" aria-label="Sujal Negi, home"><svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#17202E"/><path d="M45 17H27.5a7.5 7.5 0 0 0 0 15h9a7.5 7.5 0 0 1 0 15H19" fill="none" stroke="#FFC61A" stroke-width="8"/><circle cx="46.5" cy="17" r="4.5" fill="#ECEEEA"/></svg><b>Sujal Negi</b></a>
  <nav class="nav-links" aria-label="Site"><a href="/#work">Work</a><a href="/#wins">Wins</a><a href="/#contact">Contact</a></nav>
  <a class="nav-cta" href="/books/">All books</a>
</header>
<main id="main">
{body}
</main>
<footer class="bk-foot">
  <div class="foot-links">
    <a href="/">sujalnegi.tech</a>
    <a href="mailto:offsujal128005@gmail.com">Email me</a>
    <a href="https://www.linkedin.com/in/sujal128005/" target="_blank" rel="noopener">LinkedIn</a>
    <a href="https://alfaaz.sujalnegi.tech" target="_blank" rel="noopener">Poetry</a>
  </div>
  <p class="foot-c">© 2026 Sujal Negi</p>
</footer>
</body>
</html>
'''
    os.makedirs(path, exist_ok=True)
    open(path + "index.html", "w", encoding="utf-8", newline="\n").write(html)

def stand(b, meta, name, solo):
    s, acts = b["slug"], f'<a class="btn-pill" href="#read-{b["slug"]}" data-read="{b["slug"]}" data-continue>Read online</a>'
    if not solo: acts += f'<a class="btn-text" href="/books/{s}/" aria-label="Look inside {b["title"]}">Look inside</a>'
    else: acts += '<a class="btn-text" href="#inside">Look inside</a>'
    head = f'<h1>{b["title"]}</h1>' if solo else f'<h2><a href="/books/{s}/">{b["title"]}</a></h2>'
    return f'''    <article class="stand" style="--acc:{b["color"]}">
      <a class="lay" href="#read-{s}" data-read="{s}" data-cover="{s}" data-src="/books/img/{s}-cover.webp" data-label="{b["title"]}" data-note="Click to open the book"><span class="sr">Open {name}</span></a>
      <div class="stand-txt">{head}<p>{b["short"]}{" " + b["who"] if solo else ""}</p><p class="meta">{meta}</p><div class="acts">{acts}</div></div>
    </article>
'''

TIP = '    <p class="tip" role="status" aria-live="polite"><b></b><span></span></p>\n'
cards, covers, lds, data, topics = "", [], [], {}, ""
for b in BOOKS:
    s, f = b["slug"], "books/" + b["pdf"]
    doc = pymupdf.open(f); parts = contents(doc); name = f'{b["title"]}: {b["sub"]}'
    meta = f'{b["chapters"]} · {len(doc)} pages'
    cover = shot(doc[0], 680, f"books/img/{s}-cover.webp"); covers.append(cover); og([cover], f"books/img/{s}-og.png")
    data[s] = dict(title=b["title"], pdf=b["pdf"], n=len(doc), front=b["front"], wide=b["wide"], color=b["color"], mb=round(os.path.getsize(f) / 1e6, 1),
                   v=hashlib.md5(open(f, "rb").read()).hexdigest()[:8], parts=parts)
    ld = {"@context": "https://schema.org", "@type": "Book", "name": name, "author": {"@type": "Person", "name": "Sujal Negi", "url": SITE + "/"},
          "url": f"{SITE}/books/{s}/", "image": f"{SITE}/books/img/{s}-cover.webp", "inLanguage": "en", "numberOfPages": len(doc),
          "bookFormat": "https://schema.org/EBook", "datePublished": "2026-12", "isAccessibleForFree": True, "description": b["desc"]}
    lds.append(ld); cards += stand(b, meta, name, False)
    where = {t: p for _, cs in parts for _, t, p in cs}
    topics += f'<div style="--acc:{b["color"]}"><b>{b["title"]}</b>' + "".join(f'<a href="#read-{s}-{where[t]}" data-read="{s}:{where[t]}">{h(t)}<span>p. {where[t] - b["front"]}</span></a>' for t in b["topics"]) + "</div>\n"
    prev = ""
    for k, (i, alt) in enumerate(b["previews"], 1):
        im = shot(doc[i], 900, f"books/img/{s}-{k}.webp")
        prev += f'    <a href="#read-{s}-{i + 1}" data-read="{s}:{i + 1}"><img src="/books/img/{s}-{k}.webp" alt="Open the book at: {alt}" width="900" height="{im.height}" loading="lazy"></a>\n'
    toc = ""
    for t, cs in parts:
        toc += f'    <details><summary>{h(t)}<span>{len(cs)} chapters</span></summary><ul>' + "".join(f'<li><a href="#read-{s}-{p}" data-read="{s}:{p}"><i>{n}</i>{h(c)}</a></li>' for n, c, p in cs) + "</ul></details>\n"
    good = "".join(f"<li><b>{a}</b>{t}</li>" for a, t in b["good"])
    page(f"books/{s}/", f'{name}, free to read online · Sujal Negi', b["desc"], f'''<section class="hero bk-hero solo">
  <canvas class="grid" aria-hidden="true"></canvas>
  <div class="scene shelf">
    <div class="desk" aria-hidden="true"></div>
{stand(b, meta, name, True)}{TIP}  </div>
</section>
<div class="bk">
<section class="bk-sec" id="inside"><h2>Look <em>inside</em></h2>
  <div class="pages">
{prev}  </div>
</section>
<section class="bk-sec"><ul class="good">{good}</ul></section>
<section class="bk-sec"><h2>Pick a chapter, <em>start reading</em></h2>
  <div class="toc">
{toc}  </div>
</section>
<section class="bk-sec"><h2>Found a mistake?</h2>
  <p class="note"><a href="mailto:offsujal128005@gmail.com?subject={b["title"].replace(" ", "%20")}%20book%3A%20correction">Email me the page number</a> and I’ll fix it in the next edition.</p>
</section>
</div>''', f"{s}-og.png", ld)
    print(s, meta, len(where))

json.dump(data, open("books/books.json", "w", encoding="utf-8", newline="\n"), ensure_ascii=False, separators=(",", ":"))
og(covers, "books/img/books-og.png")
page("books/", "Books by Sujal Negi · Python and DBMS, free to read online", "Two complete textbooks by Sujal Negi, free to read online: Python Programming and Database Management Systems.",
f'''<section class="hero bk-hero">
  <canvas class="grid" aria-hidden="true"></canvas>
  <div class="hero-copy">
    <h1 class="hero-title" data-glitch>I wrote two complete textbooks. <em>Read them free.</em></h1>
    <p class="lede">Both start from zero and go all the way to advanced topics, with exercises and answers. They open right here, no sign-up.</p>
  </div>
  <div class="scene shelf">
    <div class="desk" aria-hidden="true"></div>
    <i class="chip chip1" aria-hidden="true">&gt;&gt;&gt; import curiosity</i>
    <i class="chip chip2" aria-hidden="true">SELECT * FROM books;</i>
{cards}{TIP}  </div>
</section>
<div class="bk">
<section class="bk-sec"><h2>Stuck on one topic? <em>Jump straight to it.</em></h2>
  <div class="topics">
{topics}  </div>
</section>
<section class="bk-sec poems">
  <div><h2>I write poetry too</h2><p>Poems and books in English, Hindi and Urdu.</p></div>
  <a class="btn-text" href="https://alfaaz.sujalnegi.tech/books/" target="_blank" rel="noopener">See my poetry books ↗</a>
</section>
</div>''', "books-og.png", lds)
