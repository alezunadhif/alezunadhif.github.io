# alezunadhif.github.io

Personal portfolio for Alezuna M. Nadhif Pohan.

Live at [alezunadhif.github.io](https://alezunadhif.github.io/).

Hand-written HTML and CSS. No JavaScript, no build step, no framework. The only external request is a Google Fonts stylesheet for Newsreader.

## Structure

```
index.html                  Homepage: work, experience, education, stack, writing, contact
style.css                   All styles
assets/favicon.svg          Typographic favicon
work/adatan/index.html      Project pages
work/quraniy/index.html
work/jayyid/index.html
work/akhbar-lakum/index.html
work/id-notes/index.html
work/portfolio-v1/index.html
```

## Local preview

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000/>.

## Editing

- Homepage copy lives in `index.html`. Keep the work rows, detail page titles and repository links consistent.
- Each project page has a real title, lede and facts block. The body under `<div class="prose">` is lorem ipsum and is marked with `<!-- Placeholder copy. Replace before publishing. -->`. Replace those paragraphs before sharing the page.
- Colors, type and spacing are tokens in `:root` at the top of `style.css`. The palette is a warm near-black, one off-white, one amber accent.
- Project pages use relative links (`../../index.html`, `../../style.css`), so opening the files directly in a browser also works.

## Deploy

The site is served by GitHub Pages from the `main` branch, repository root.

```bash
git add .
git commit -m "content: ..."
git push
```

Pages rebuilds on every push. No Actions workflow is involved.

## Conventions

- English copy, sentence case, no em dashes.
- No analytics, no trackers, no client-side scripts.
- Every link points to a real page or repository. No placeholder navigation.