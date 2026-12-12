# Focus (React + Firebase + Vercel)
Features: My Materials (PDF/DOCX/TXT/paste), Flashcards, CBT Practice, Study Mode, Mock Exams (timed), Bookmarks, Wrong Answers, Progress, Offline study, themes.
Questions are made with simple rules (fill-in-the-blank + multiple choice from your other answers), no AI.

## Setup (about 10 minutes)
1. console.firebase.google.com > Add project.
2. Build > Authentication > Get started > Sign-in method > enable **Email/Password**.
3. Build > Firestore Database > Create database (production mode). Open the **Rules** tab, paste `firestore.rules`, Publish.
4. Project settings (gear) > Your apps > Web (</>) > register app > copy the config values.
5. Vercel: import this repo (framework auto-detects as Vite), then Settings > Environment Variables:
   VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID. Redeploy.
Local: `cp .env.example .env`, fill it, `npm i && npm run dev`.

## Notes
- Usernames are stored as `username@focus.app` logins. There is no email, so no password reset.
- Offline: Firestore caches your data in IndexedDB and a small service worker caches the app. Open the site once online first.
