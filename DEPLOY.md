# Putting Smartyugam.Ai online

Do the steps in this order.

## Before you start

- The live website now serves the LKG to 5 classes. Publishing over it replaces those pages with the Class 9 website. To keep both, give the Class 9 website its own Cloudflare project: change `name` in `Frontend/wrangler.jsonc`, for example to `smartyugam-class9`.
- Starting the new backend adds new tables to the live Neon database (updates 0007, 0008 and 0009). Make a Neon branch as a backup first.

## 1. Backend on Render

| Setting | Value |
| --- | --- |
| Root directory | `Backend` |
| Build command | `pip install -e .` |
| Start command | `sh scripts/render-start.sh` |
| Health check | `/health` |

Environment variables (copy the values from `Backend/.env`, never into Git):

- `DATABASE_URL`, `DATABASE_URL_DIRECT`
- `FIREBASE_CREDENTIALS_JSON`, `FIREBASE_PROJECT_ID`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`
- `ALLOWED_ORIGINS`: the exact address of the website, with `https://` and no `/` at the end. Separate two addresses with a comma.
- `RAG_API_URL`: the chatbot link. `RAG_API_KEY`: only if the notebook has one.

## 2. Website on Cloudflare

The student and admin pages are one website and one Cloudflare project. Admin accounts are taken to `/admin/overview` after signing in. Use the Cloudflare account that owns the Smartyugam website.

| Setting | Value |
| --- | --- |
| Root directory | `Frontend` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

Build variables (copy from `Frontend/.env.local`): `VITE_API_BASE_URL` (the Render address), `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.

Leave `VITE_FIREBASE_AUTH_EMULATOR` empty. The build writes to `Frontend/dist`; `Frontend/wrangler.jsonc` already points there.

## 3. Firebase

In Authentication, Settings, Authorized domains, add the website's address. Without it, "Continue with Google" does not work.

## 4. Check

Open `/health` on the Render address. Then sign in on a phone, open a lesson, finish a chapter, reload, and ask the chatbot one question.

## The chatbot

`smartyugam-ai-9th-fixed.ipynb` is the chatbot server for Kaggle. Kaggle stops it after some hours. While it is off, the website shows the matching textbook passage.
