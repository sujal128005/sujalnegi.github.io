# sujalnegi.tech

Portfolio of **Sujal Negi**: mechanical engineer at IIITDM Kurnool (2023–2027) and co-founder of [Nexara9](https://nexara9.me).

Live at [sujalnegi.tech](https://sujalnegi.tech)

## What's on the site

| Project | What it is | Links |
|---|---|---|
| Limen | AI purchasing infrastructure where the spending limit is enforced, not trusted. Winner, IBM SkillsBuild South Region Finale 2026 | [Live](https://limen-peqe.onrender.com) |
| Khata | A live co-pilot for sales calls. 2nd Runner-Up, AI Build 2026, Vijayawada | [Live](https://khata-avs8.onrender.com/login) · [Code](https://github.com/sujal128005/khata) |
| STEALTH · Know Your Agent | A trust gateway between AI shopping agents and checkout | [Live](https://bouncerkya.onrender.com) · [Code](https://github.com/sujal128005/bouncerkya) |
| PayPal Attribute | Fair pay for the creators an AI shopping agent cites | [Live](https://paypal-attribute.onrender.com/) · [Code](https://github.com/sujal128005/paypal-attribute) |
| FlexDrop | Delivery flexibility, traded for a small reward, batched into fewer routes | [Live](https://flexdrop.onrender.com/app/) · [Code](https://github.com/sujal128005/FlexDrop) |
| PixelProof | Verified visual puzzles that test AI vision models | [Studio](https://pixelproof-gk2j.onrender.com) · [Code](https://github.com/sujal128005/Qwen) |
| ArthaNetra | The real cost of any loan, EMI or insurance offer, in 12 Indian languages | [Live](https://arthanetra.onrender.com) · [Code](https://github.com/sujal128005/ArthaNetra) |

Every project, with its full code, is also on [nexara9.me](https://nexara9.me/projects/).

## Files

- `index.html`: the page. A dark room with one desk on a blueprint grid: every object is its own image, and a scanning beam turns it into code when you point at it
- `assets/site.css`: the look (Space Grotesk, Manrope, IBM Plex Mono)
- `assets/js/fx.js`: the calibration screen, the blueprint grid and crosshair, text that lights up as you read, counting numbers, reveals
- `assets/js/hero.js`: the desk and the scanning-beam effect (hit-testing uses each image's own transparency)
- `assets/js/head.js`: "Step inside my head": a LiDAR-style scan of a photo, and its three rooms (brain, eyes, words)
- `assets/js/work.js`: the project tabs and slider, Limen's spending rule, Khata's sample call, the intro video
- `assets/js/game.js`: the drone test range in the footer
- `assets/img/`: the cut-out photo, the 3D-rendered drone, robot car, books and mug, project screenshots, the Nexara9 logo, `bust.json` (the head)
- `assets/video/hello.mp4`: the 22-second intro (AI voice, captions), played on the monitor; the monitor shows my face in amber code until Play
- `assets/audio/words.mp3`: the "In my own words" voice (Kokoro, voice hm_omega)
- `og.png`: the preview image shown when the link is shared
- `Sujal_Negi_Resume.pdf`: résumé, shared as [sujalnegi.tech/resume](https://sujalnegi.tech/resume) (`resume/index.html` opens the PDF)
- `Sujal_Resume_M.pdf`: mechanical / core-engineering résumé, shared as [sujalnegi.tech/resume-m](https://sujalnegi.tech/resume-m) (`resume-m/index.html` opens the PDF)
- `_resume/`: résumé source; edit `_resume/resume.html` or `_resume/resume_M.html`, then run `node _resume/build.mjs` (needs Playwright) to rebuild the PDF. GitHub Pages does not publish this folder.
- `books/`: free textbooks at [sujalnegi.tech/books](https://sujalnegi.tech/books/). To update one, replace its PDF in `books/` and run `python _books/build.py` (needs PyMuPDF and Pillow)
- favicons and `site.webmanifest`: icons
- `CNAME`: custom domain for GitHub Pages

**Swapping in a real video later:** replace `assets/video/hello.mp4` with the new file. Nothing else needs to change.

Plain HTML, CSS and JavaScript. No build step: push to `main` and GitHub Pages serves it.

## Contact

[offsujal128005@gmail.com](mailto:offsujal128005@gmail.com) · [LinkedIn](https://www.linkedin.com/in/sujal128005/) · [GitHub](https://github.com/sujal128005) · [Nexara9](https://nexara9.me)
