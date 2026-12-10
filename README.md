# NEON//HABIT — Personal Habit Tracker PWA

A clean, zero-dependency, offline-capable **Progressive Web App (PWA)** for tracking daily habits, streaks, check-in notes, and quick to-dos — designed for both desktop and mobile.

## Features
- **Daily Habits & Streaks**: Add, edit, and tick off habits each day with live **Current Streak**, **Best Streak**, and 7-day spark bars.
- **Check-in Notes**: Optional note prompt every time you tick off a habit, with inline previews and an on/off toggle.
- **Front-Page Monthly Calendar & To-Do List**: Interactive mini calendar synced with your daily checklist plus a quick task list.
- **Weekly, Monthly & Annual Analytics**: 7-day interactive matrix, monthly heatmap calendar, and 365-day annual activity heatmap with monthly completion bars.
- **Live Time & Daily Weather HUD**: Real-time clock and daily forecast powered by Open-Meteo (no API key required).
- **5 Built-in Themes**: Cyberpunk Neon, Star Trek (LCARS), Japanese Zen Garden, Pastel Colours, and Paper Craft (accessible via **Settings**).
- **Offline PWA & Local Persistence**: Installs to your home screen on iOS, Android, and Desktop, works offline via a Service Worker, and supports `.json` export/import backups.

## Deploy to GitHub Pages
1. Create a new repository on [GitHub](https://github.com/new) (e.g. `neon-habit`).
2. Upload all files in this folder (`index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `sw.js`, `.nojekyll`, `icons/`, `README.md`) to the `main` branch.
3. In your repository, go to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose `main` and `/ (root)`, then click **Save**.
5. After ~1 minute, your live HTTPS PWA URL will be ready at:
   `https://<your-username>.github.io/<your-repo-name>/`

## Install on Your Phone
- **Android (Chrome / Edge)**: Open your GitHub Pages URL and tap the **Install** button in the app header (or browser menu → **Install app**).
- **iPhone / iPad (Safari)**: Open your GitHub Pages URL, tap **Share** (`↑`), and choose **Add to Home Screen**.
