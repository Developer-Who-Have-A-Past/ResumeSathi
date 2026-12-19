# ResumeSathi

Free resume checker, builder, cover letter maker, GitHub project check and application tracker for IT freshers. No server; data stays on the device.

## Put it on GitHub
1. Create a **public** repository and push this folder to the `main` branch (include the hidden `.github` folder).
2. Settings → Pages → Source: **GitHub Actions**.
3. Actions → Deploy website → Run workflow. The site is at `https://<username>.github.io/<repo>/`.

## Android app
Actions → Build Android APK → open the latest run → download **ResumeSathi-apk**, unzip and install.
This is a debug build: each CI build is signed with a new key, so uninstall the old one before installing a new one (this erases saved data). Use your own signing key before publishing.

## Web app
Open the site in Chrome and choose **Install app** (or "Add to Home screen").

## Run locally
`python3 -m http.server -d web 8000`, then open http://localhost:8000

## Edit
- Skills and practice tasks: `web/js/skills.js`
- Colours: top of `web/css/app.css`
- After changing files, bump `CACHE` in `web/sw.js`.

PDF reading uses [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0).
