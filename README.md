# Leo's Tricab – booking website

A one-page booking site for Leo's Tricab (Tagbilaran City, Bohol). Plain HTML, CSS and
JavaScript: no build step, no server, free to host.

- `index.html` – the page content (services, fares, booking form, contact)
- `styles.css` – the look, using the brand kit colors and fonts
- `script.js` – form checks and sending; **`OWNER_EMAIL` at the top is the only setting**
- `assets/` – logo, wordmark and badge from the brand kit

Bookings are emailed by [FormSubmit](https://formsubmit.co) (free, no account). The customer
gets an automatic acknowledgment email if they enter their email address.

Hosted free on GitHub Pages at **https://leostricab.github.io/** (repository
`LEOSTRICAB/leostricab.github.io`). To publish changes, from the `practice-automation` folder:

```powershell
git add website; git commit -m "Update website"
git subtree push --prefix website live main
```

`robots.txt`, `sitemap.xml` and the LocalBusiness data in `index.html` help Google list the site.
