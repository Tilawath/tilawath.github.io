# Al-Mushaf — Editorial Quran Audio Player

A full-stack editorial Quran audio streaming application with a frosted-glass player, customizable `--accent-color` theming, and an Admin Dashboard (`#/admin`) supporting both **free static hosting on GitHub Pages** and optional local Node.js/Express persistence.

## Deploy for Free on GitHub Pages

1. Initialize Git (if not already initialized) and push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Al-Mushaf Quran Audio Player"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. On GitHub, open your repository **Settings → Pages**:
   - Under **Build and deployment → Source**, choose **GitHub Actions**.
3. The included workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) automatically builds `client/dist` and deploys your site to `https://<your-username>.github.io/<your-repo>/`.

### Managing Cover Image & CDN Reciters on GitHub Pages
- Click the small round lock button at the bottom-right corner (or visit `#/admin`).
- Sign in (`mubazbasheer` / `9497@Mubaz`).
- Changes made in the Admin Dashboard apply immediately in your browser (`localStorage`).
- To publish your updated cover image, custom CDN reciters, or default reciter globally for **all** visitors on GitHub Pages, click **Download `site-config.json`**, replace `client/public/site-config.json` in your repository, and push to `main`.

## Running Locally (Full-Stack Express Mode)

1. Configure `.env` (optional; ignored by Git):
   ```env
   PORT=3001
   ADMIN_USERNAME=your-username
   ADMIN_PASSWORD=your-password
   ```
2. Development mode:
   ```bash
   npm run dev
   ```
3. Production build & run:
   ```bash
   npm run build
   npm start
   ```
