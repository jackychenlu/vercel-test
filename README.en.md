<div align="center">

<h1>Mood Board 💭</h1>

<p align="center">
  <img src="https://img.shields.io/badge/next.js-15-000000?style=for-the-badge" alt="next.js: 15">
  <img src="https://img.shields.io/badge/react-19-087ea4?style=for-the-badge" alt="react: 19">
  <img src="https://img.shields.io/badge/supabase-Auth%20%C2%B7%20Realtime%20%C2%B7%20RLS-3ecf8e?style=for-the-badge" alt="supabase: Auth · Realtime · RLS">
  <img src="https://img.shields.io/badge/deploy-Vercel-000000?style=for-the-badge" alt="deploy: Vercel">
  <img src="https://img.shields.io/badge/license-MIT-30363d?style=for-the-badge" alt="license: MIT">
</p>

<h3>English | <a href="README.md">繁體中文</a></h3>

Sign in with Google, write down how you feel, and <b>everyone who is signed in sees it right away</b>.<br>
A full-stack example built with Next.js + Supabase that you can deploy to Vercel.

<br>

![The board: write a note at the top, and everyone's notes are listed below](docs/images/board.jpg)

<i>The board before anyone has posted: a text box, a 儲存留言 (Save note) button, and an empty list of 留言 (notes).<br>Once you sign in, your email and a sign-out button appear at the top right. The interface is in Traditional Chinese.</i>

</div>

> [!IMPORTANT]
> Everyone who is signed in can see all the notes **and their authors' email addresses**. Don't write anything private.

## Features 🎯

- [x] **Google sign-in** (Supabase Auth)
- [x] **Create, edit and delete your own notes** (Server Actions)
- [x] **Search** by text or author, or show only your own notes
- [x] **Live updates**: when someone posts, it appears on your screen (Supabase Realtime)
- [x] **Permissions enforced in the database**: you can only edit and delete your own notes (Row Level Security)
- [x] Works on **phones and computers**

## Sign-in page 📺

![The sign-in page with a single button, 使用 Google 登入 (Sign in with Google)](docs/images/login.jpg)

## Requirements 📦

| You need | What for |
| :-- | :-- |
| Node.js 20.9 or later | Running the site |
| A [Supabase](https://supabase.com) project | Sign-in, database and live updates |
| An OAuth Client from Google Cloud | Google sign-in |
| [Vercel](https://vercel.com), or another platform that runs Next.js | Only if you want to put it online |

## How it works 🧭

```mermaid
sequenceDiagram
    participant U as Your browser
    participant N as Next.js<br>Server Actions
    participant S as Supabase
    participant O as Other people's browsers
    U->>S: Sign in with Google
    S-->>N: Back to /auth/callback, session created
    U->>N: Post a note
    N->>S: Write to the notes table
    S->>S: RLS checks that it's really you
    S-->>U: Realtime update
    S-->>O: Realtime update
```

## Quick start 🚀

### 1. Download and install

```bash
git clone https://github.com/jackychenlu/vercel-test.git
cd vercel-test
npm install
```

### 2. Set up Supabase

1. Create a new project in [Supabase](https://supabase.com).
2. In the dashboard's **SQL Editor**, run [`setup.sql`](./setup.sql) from this repo. It creates the `profiles` and `notes` tables, the RLS policies and the trigger that makes a profile for each new user, and turns on Realtime. The script is safe to run again. If you are updating from an older version, run it once more, or editing notes won't work.
3. In **Authentication > Providers**, enable Google and enter the OAuth Client ID and Secret you created in Google Cloud Console. On the Google side, add `https://<your-project-ref>.supabase.co/auth/v1/callback` to "Authorized redirect URIs".
4. In **Authentication > URL Configuration**, set:
   - Site URL: `http://localhost:3000` (local) or the address of your live site
   - Redirect URLs: add `http://localhost:3000/auth/callback` (and `/auth/callback` on your live site)

### 3. Set the environment variables

Copy the example file and fill in your own values (the example holds placeholders only):

```bash
cp env.example .env.local
```

| Variable | What it is | Example (placeholder) |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (Settings > API) | `https://<your-project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key (Settings > API) | `<your-anon-key>` |
| `NEXT_PUBLIC_SITE_URL` | Address of the site, used to return after sign-in | `http://localhost:3000` |

`.env.local` is already in `.gitignore`. Never commit real keys to Git.

### 4. Start the dev server

```bash
npm run dev
```

Open <http://localhost:3000> and sign in with Google to start posting. The site only listens on `127.0.0.1`.

## Deployment ☁️

Using Vercel as the example:

1. Import the repo into [Vercel](https://vercel.com) (Add New Project).
2. In the project's **Environment Variables**, set the three variables from the table above, with `NEXT_PUBLIC_SITE_URL` changed to your live address (for example `https://<your-project>.vercel.app`).
3. After the deploy, go back to **Authentication > URL Configuration** in Supabase and add the live address to Site URL and Redirect URLs (including `/auth/callback`).

## Project layout 📁

```
.
├── app/
│   ├── actions/notes.ts      # Server Actions (create, read, update, delete notes)
│   ├── auth/callback/        # Handles the return from OAuth
│   ├── login/                # Sign-in page
│   ├── layout.tsx
│   └── page.tsx              # Main page (the board)
├── lib/
│   ├── supabase/             # Supabase client (browser / server)
│   ├── constants.ts
│   ├── notes.ts              # Filters notes (keywords, only mine)
│   └── utils.ts
├── types/                    # Shared types
├── middleware.ts             # Supabase session refresh
├── setup.sql                 # Sets up the database
├── env.example               # Example environment variables (placeholders)
└── package.json
```

## FAQ 🤔

### ❓ After signing in I land on the wrong address, or get a redirect error

Three places have to match: `NEXT_PUBLIC_SITE_URL`, the Site URL and Redirect URLs in Supabase, and "Authorized redirect URIs" on the Google side.

### ❓ I can sign in, but my note won't save

Most likely [`setup.sql`](./setup.sql) hasn't been run in Supabase yet. You can run it again without damaging your data.

### ❓ I have to refresh to see other people's new notes

`setup.sql` turns on Realtime. Make sure it ran all the way to the end.

## License 📝

[MIT](./LICENSE)
