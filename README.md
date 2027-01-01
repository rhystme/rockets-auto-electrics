# Rockets Auto Electrics — website

Static site for **Rockets Auto Electrics & Air Conditioning Pty Ltd** (Sunshine Coast, QLD).

- **Live URL (planned):** `https://rockets-auto-electrics.pages.dev` (then a real `.com.au` later)
- **Hosting:** Cloudflare Pages (free)
- **Source:** this GitHub repo (auto-deploys on push to `main`)
- **Stack:** Plain HTML + Tailwind CDN + vanilla JS — no build step

## File structure

```
site/
├── index.html           # Holding page (hero + "website coming soon" + phone CTA)
├── questionnaire.html   # Client brief form for Rod & Shay to fill in
├── css/styles.css       # Custom styles
├── js/questionnaire.js  # Form navigation + localStorage autosave + submit
├── assets/              # Logo, hero image, badge
└── README.md            # This file
```

## One-time setup (deploy)

### 1. Push to GitHub

```bash
cd site
git init
git add -A
git commit -m "Initial site — holding page + client questionnaire"
git branch -M main

# Create an empty repo on github.com named 'rockets-auto-electrics'
# then run:
git remote add origin https://github.com/<your-github-username>/rockets-auto-electrics.git
git push -u origin main
```

### 2. Connect Cloudflare Pages

1. Go to https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. Authorise GitHub, pick the `rockets-auto-electrics` repo
3. Build settings:
   - **Framework preset:** None
   - **Build command:** *(leave blank)*
   - **Build output directory:** `/` (or leave blank)
   - **Root directory:** *(leave blank — the repo's already at site level)*
4. Click **Save and Deploy** — first build takes ~1 min
5. Your site is live at `https://rockets-auto-electrics.pages.dev` — every `git push` to `main` redeploys automatically

### 3. Wire up the questionnaire form (Formspree)

The form currently points at a placeholder — `https://formspree.io/f/YOUR_FORMSPREE_ID`. Fix it in 5 minutes:

1. Go to https://formspree.io and sign up (free — 50 submissions/month)
2. Create a new form
   - **Form name:** `Rockets — Client Brief`
   - **Send emails to:** `rhys@transportme.com.au` (and CC `rocketsautoelectrics599@gmail.com` under Form Settings → Notifications)
3. Copy the endpoint URL (looks like `https://formspree.io/f/xyzabcde`)
4. Open `questionnaire.html`, find `YOUR_FORMSPREE_ID`, paste the new endpoint there
5. Commit + push. Submissions will now land in your inbox.

### 4. Custom domain (later, when Rod's ready)

In Cloudflare Pages → **Custom domains** → **Set up a custom domain** → enter `rocketsautoelectrics.com.au` (or whichever they register). Cloudflare handles SSL automatically.

## Editing the site

Everything is plain HTML/CSS/JS — open in any editor, save, commit, push. Cloudflare redeploys within ~30 seconds.

## Known placeholders (swap before launch)

- `YOUR_FORMSPREE_ID` in `questionnaire.html` (see step 3)
- Holding page text on `index.html` will be replaced with the full site once Rod's answers come back from the questionnaire

## Brand colours (CSS vars in `styles.css`)

| Role | Hex |
|---|---|
| Navy (base) | `#0F2235` |
| Cyan (primary) | `#1FA8E0` |
| Sky blue (secondary) | `#4FC3E8` |
| Amber (CTA) | `#FFC21A` |
| Orange (pop accent) | `#F97316` |
| Cream (backgrounds) | `#F8FAFC` |
