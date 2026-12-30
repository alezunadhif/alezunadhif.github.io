# alezunadhif.github.io

Personal portfolio for Alezuna M. Nadhif Pohan.

Live at [alezunadhif.github.io](https://alezunadhif.github.io/).

Hand-written HTML and CSS, one small canvas script for the animated background, and no build step or framework. The only external request is a Google Fonts stylesheet for Inter.

## Structure

```
index.html                  Homepage: work, experience, education, stack, writing, contact
book/index.html             Book reader and contents
style.css                   All styles
bg.js                       Animated glyph background on every page
assets/cv.pdf               CV served by the download button
assets/favicon.svg          Typographic favicon
assets/book/*.pdf           The full book
assets/work/*.webp          Project screenshots
work/adatan/index.html      Project pages
work/quraniy/index.html
work/jayyid/index.html
work/akhbar-lakum/index.html
work/id-notes/index.html
```

## Local preview

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000/>.