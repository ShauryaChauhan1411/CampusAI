# Campus Sathi — NIT Kurukshetra Campus AI Portal

Campus Sathi is a web application and AI assistant (**KuruBot**) built for NIT Kurukshetra students, faculty, Health Centre staff, and administration.

## Key Features

- **KuruBot (Campus AI)**: Powered by Google Gemini (`gemini-3.5-flash-lite` / `gemini-3.8-flash`) via a Cloudflare Worker proxy with circular API key rotation, 20 free prompts/day per account, custom user API key support, and NIT KKR **Thought Lab** mental health & counselling guidance.
- **PYQ Archive**: Browse, filter, preview (with 90° rotation), download, and ask KuruBot about Mid-Sem & End-Sem question papers and solutions, plus student PYQ contributions with Admin approval.
- **Campus Marketplace**: Buy/sell/borrow items with up to 2 photos per listing, full-size image viewer, and real-time 1-to-1 chat.
- **Private Digital Locker**: Owner-only encrypted/authenticated document storage via Cloudinary + Firebase.
- **Community Complaints & Campus Services**: Hostel/campus issue reporting, mess menus & rebates, Health Centre appointments, and announcements.
- **Authentication**: `@nitkkr.ac.in` email signup & password reset using **Brevo 6-digit OTP** + Firebase Authentication.

## Tech Stack

- **Frontend**: Vanilla JavaScript (ES6+), Tailwind CSS, HTML5
- **Backend / Sync**: Firebase Authentication, Firebase Realtime Database
- **Edge & Proxies**: Cloudflare Workers (`kurubot-proxy` for Gemini, Cloudinary, Google Drive PDFs, Brevo OTP, and Firebase Admin password reset) & Cloudflare Static Hosting (`dist/`)

## Local Build

```bash
node build.js
```

This bundles and minifies `js/` and `css/` into `dist/`.

## Deployment

1. Run `node build.js` to generate `dist/`.
2. Upload `dist/` to Cloudflare Workers & Pages.
3. Deploy `worker.js` to `kurubot-proxy` with required secrets (`GEMINI_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `BREVO_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON`).
