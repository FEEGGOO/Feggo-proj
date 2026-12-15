# IG Project – Step-by-Step Guide

Follow the steps in order. Each step says **what you are doing**, **the exact thing to type**, and
**what you should see**. If something goes wrong, jump to **Troubleshooting** at the bottom.

You will run **three programs at the same time**, each in its own terminal window:

```
 [ MySQL database ]  <──  [ Backend API :5000 ]  <──  [ Website :5173 ]
                                   ▲
                                   └────────────────  [ Phone app (Expo Go) ]
```

---

## 0. What the system does (and the "login first" rule)

* **Nobody can use IG Project without an account.** When you open the website or the phone app you
  only see **Log in** and **Sign up**. After logging in you get the home feed.
* This is enforced by the **backend**, so even someone calling the API directly gets
  `401 – Please log in or create an account` for everything except register / login / password reset.
* Logging out kills your login token on the server.

---

## 1. Install the tools (once)

| Tool | Version | Download | Check it worked |
| ---- | ------- | -------- | --------------- |
| Python | 3.10 or newer | python.org (Windows: tick **"Add Python to PATH"**) | `python --version` |
| Node.js | 20 or newer (22 recommended) | nodejs.org (LTS) | `node --version` |
| MySQL Server | 8.x | dev.mysql.com/downloads/installer (remember the **root password** you choose) | `mysql --version` |
| Git | any | git-scm.com | `git --version` |
| VS Code (optional) | | code.visualstudio.com | |
| **Expo Go** app on your phone | | App Store / Google Play | |

On macOS/Linux use `python3` and `pip3` if `python` does not work.

---

## 2. Unzip the project

Unzip `IG-Project.zip`. You get a folder `IG-Project` containing `backend`, `frontend`, `mobile`,
`database`, `docs`. Open a terminal **inside** that folder (in VS Code: *Terminal → New Terminal*).

---

## 3. Create the database (MySQL)

1. Open a terminal and log in to MySQL (type your root password when asked):
   ```bash
   mysql -u root -p
   ```
2. Create the database, then leave:
   ```sql
   CREATE DATABASE ig_project CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   EXIT;
   ```
   *You do **not** need to create tables – the backend does that automatically on first start.
   (`database/schema.sql` is a copy of the table definitions for documentation or manual setup.)*

---

## 4. Set up photo storage (Cloudinary) – recommended, but optional while testing

Without Cloudinary the backend saves photos in `backend/uploads/` – good for testing on your
computer, **not** for the live website (hosting disks get wiped). To use Cloudinary:

1. Create a free account at **cloudinary.com**.
2. On the dashboard copy **Cloud name**, **API Key**, **API Secret**.
3. Paste them into `backend/.env` in step 5 (the three `CLOUDINARY_...` lines).

Photos are stored in Cloudinary; only their **URL** is saved in MySQL (never the image itself).

---

## 5. Start the backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

* **Windows (PowerShell):** `venv\Scripts\Activate.ps1`   (if blocked: `Set-ExecutionPolicy -Scope Process Bypass`)
* **Windows (cmd):** `venv\Scripts\activate`
* **macOS / Linux:** `source venv/bin/activate`

You should now see `(venv)` at the start of the line. Then:

```bash
pip install -r requirements.txt
```

Create your settings file from the template:

* **Windows:** `copy .env.example .env`
* **macOS / Linux:** `cp .env.example .env`

Open **`backend/.env`** and edit:

```ini
SECRET_KEY=any-long-random-text-1
JWT_SECRET_KEY=any-other-long-random-text-2
DATABASE_URL=mysql+pymysql://root:YOUR_MYSQL_PASSWORD@localhost:3306/ig_project
CLOUDINARY_CLOUD_NAME=...        # from step 4 (or leave empty)
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

> If your MySQL password contains special characters (`@ : / # %`), replace each with its URL code
> (`@`→`%40`, `:`→`%3A`, `/`→`%2F`, `#`→`%23`, `%`→`%25`).

(Optional) load demo people and the two posts from the design, then start the server:

```bash
python seed.py
python run.py
```

**You should see:** `Running on http://127.0.0.1:5000`. Check it in a browser: open
<http://localhost:5000/api/health> → `{"status":"ok"}`. **Leave this terminal open.**

> E-mails (verification, password reset) are **printed in this terminal** until you fill in the
> `SMTP_...` settings, so you can copy the link/code from here while developing.

Optional safety check (new terminal, venv active): `python tests/test_api.py` → `ALL 67 CHECKS PASSED`.

---

## 6. Start the website

Open a **second** terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>.

**You should see the Log in page.** Try going to `http://localhost:5173/explore` while logged out –
you are sent back to log in. 

* With demo data: log in as **sofia.bennett** / **Password123!** → you see the "Your daily gathering" feed.
* Without demo data: click **Create an account**, fill the form, and you are logged in.

---

## 7. Start the phone app (React Native)

Open a **third** terminal:

```bash
cd mobile
npm install
npx expo install --fix      # makes every package match your Expo version
npx expo start
```

1. Make sure the **phone and the computer are on the same Wi-Fi**.
2. A QR code appears in the terminal.
   * **Android:** open **Expo Go** → *Scan QR code*.
   * **iPhone:** open the normal **Camera** app, scan the QR code, tap the Expo Go banner.
3. The app opens on the **Log in** screen. Use the demo login or **Create an account**.

The app finds the backend automatically (it reuses your computer's Wi-Fi address on port 5000).
If it says *"Cannot reach the server"*:

* Check the backend terminal is still running and the phone is on the same Wi-Fi.
* Allow Python through your firewall (Windows asks the first time – click **Allow**).
* Or set the address by hand – create `mobile/.env` with
  `EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_IP:5000/api` (find the IP with `ipconfig` / `ifconfig`),
  then restart `npx expo start`.

**Emulators:** press `a` (Android Studio emulator) or `i` (iOS simulator on a Mac) in the Expo terminal.
Android emulators reach your computer at `http://10.0.2.2:5000/api` – set `EXPO_PUBLIC_API_URL` to that if auto-detect fails.

---

## 8. How to use the app (tour)

| I want to… | Website | Phone app |
| --- | --- | --- |
| Create an account | **Create an account** on the login page | **Create an account** link |
| Log in / out | Log in page · **Log out** (sidebar) | Log in screen · **Settings → Log out** (profile → Edit profile) |
| Forgot my password | **Forgot your password?** → code appears in the backend terminal → paste → new password | same |
| Edit profile (photo, name, username, bio, private) | **Settings** (or *Edit profile* on your profile) | Profile tab → **Edit profile** |
| Share photos | **Create post** → choose up to 10 photos → caption → **Share post** | **＋** tab |
| Like ("appreciate") a post | ♥ under the photo | ♥ |
| Comment | box under the post, or open the post for all comments | **View all comments** |
| Delete a comment | 🗑 next to it (yours, or any comment on your post) | 🗑 |
| Follow / unfollow | **Follow** button on a profile or in "A few kindred spirits" | **Follow** button |
| See followers / following | click the numbers on a profile | tap the numbers |
| Repost | ↻ under someone else's post → it appears on **your** profile's *Reposts* tab | ↻ |
| Share / copy link | ✈ (share sheet or copies link), **⋯ → Copy link** | ✈ |
| Save a post | 🔖 → **Saved posts** page | 🔖 → saved icon at the top of Home |
| Search people and posts | search bar at the top | 🔍 on Home or Explore |
| See activity | 🔔 **Notifications** | bell tab |
| Send a private message | **Messages** → Direct | Home → chat icon or a member profile → Message |
| Chat with a family group | **Messages** → Family groups | Home → chat icon → Family groups |
| Make a voice/video call | Open a member profile → **Call** or **Video** (HTTPS browser required) | Not available in the native Expo app yet; use the deployed FEGGO PROJ website in a supported mobile browser |
| Approve a follow request (private account) | **Notifications** → Accept / Decline | same |
| Deactivate / delete account | **Settings → Deactivate or delete** (needs your password) | **Settings** (bottom) |

Tips: a **private account** (Settings) hides posts from people who don't follow you; they must send
a follow request that you accept. Logging in again re-activates a deactivated account.

---

## 9. Customise

* **App name and taglines:** `frontend/src/brand.js` (website) and `mobile/src/config.js` (`APP_NAME`).
* **Colours:** the `:root { ... }` block at the top of `frontend/src/styles.css`, and `mobile/src/theme.js`.
* **Upload limits:** `backend/config.py` → `MAX_IMAGE_MB`, `MAX_IMAGES_PER_POST`, `ALLOWED_EXTENSIONS`.
* **Require e-mail verification before login:** set `REQUIRE_EMAIL_VERIFICATION=true` in `backend/.env`
  (and fill in the `SMTP_...` settings so real e-mails are sent).

---

## 10. Teamwork with GitHub

1. One person creates an **empty** repository on github.com (e.g. `ig-project`) and invites the others
   (*Settings → Collaborators*).
2. First person, inside the `IG-Project` folder:
   ```bash
   git init
   git add .
   git commit -m "Initial IG Project"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/ig-project.git
   git push -u origin main
   ```
   (`.gitignore` already keeps your `.env` secrets and `node_modules` out of GitHub.)
3. Everyone else: `git clone https://github.com/YOUR-NAME/ig-project.git`, then do steps 5–7
   (each person makes **their own** `backend/.env`).
4. For every task make a branch, work, push, open a **Pull Request**, get a review, merge:
   ```bash
   git checkout -b feature/posts
   git add .
   git commit -m "Improve post upload"
   git push -u origin feature/posts
   ```
   Suggested branches: `feature/authentication`, `feature/profile`, `feature/posts`,
   `feature/interactions`, `feature/followers`, `feature/mobile`.
5. Update your copy often: `git checkout main && git pull`.

---

## 11. Put it online (deployment)

1. **Database:** create a hosted MySQL (Railway, Aiven, PlanetScale-compatible, or your host's MySQL). Copy its connection URL as `mysql+pymysql://USER:PASSWORD@HOST:PORT/DB`.
2. **Backend (Render – Web Service):** connect the GitHub repo, *Root directory* `backend`,
   *Build command* `pip install -r requirements.txt gunicorn`, *Start command* `gunicorn run:app`.
   Add environment variables: `SECRET_KEY`, `JWT_SECRET_KEY`, `DATABASE_URL`, `CLOUDINARY_*`,
   `CORS_ORIGINS=https://your-site.vercel.app`, `FRONTEND_URL=https://your-site.vercel.app`, and your `SMTP_*`.
   **Cloudinary is required online** (the server disk is temporary).
3. **Website (Vercel):** import the repo, *Root directory* `frontend`, framework **Vite**, add the
   variable `VITE_API_URL=https://YOUR-BACKEND.onrender.com/api`.
4. **Phone app:** set `EXPO_PUBLIC_API_URL=https://YOUR-BACKEND.onrender.com/api` and
   `EXPO_PUBLIC_WEB_URL=https://your-site.vercel.app` in `mobile/.env`, then build store versions
   with Expo EAS (`npm i -g eas-cli`, `eas build`). Everything runs over **HTTPS** online.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Access denied for user 'root'` | Wrong password in `DATABASE_URL` (remember URL-encoding of special characters). |
| `Unknown database 'ig_project'` | Do step 3. |
| `ModuleNotFoundError` | The venv is not active – run the activate command from step 5, then `pip install -r requirements.txt`. |
| Website shows *Network Error* | Backend not running, or `VITE_API_URL` wrong. Check <http://localhost:5000/api/health>. |
| Browser console: CORS error | In `backend/.env` set `CORS_ORIGINS=*` (development) or your site's exact address. |
| Phone: *Cannot reach the server* | See the bullets at the end of step 7. |
| Photos don't show on the phone | Backend must be reachable from the phone; for Cloudinary make sure the 3 keys are correct. |
| `Unsupported file type` | Only JPG, JPEG, PNG and WebP up to 8 MB are accepted (HEIC from some iPhones is not – choose another photo or set the camera to "Most Compatible"). |
| `npx expo install --fix` complains | Run it again after `npm install`; make sure Node is 20+ . |
| Port 5000 already in use (macOS AirPlay) | Change `port=5000` in `backend/run.py` **and** the API address in the website/mobile settings, or turn off *AirPlay Receiver* in System Settings. |
| Forgot demo password | `Password123!` (all demo accounts). |
| Start over with a clean database | In MySQL: `DROP DATABASE ig_project;` then redo step 3 and restart the backend. |

---

## Project map

```
IG-Project/
├── backend/            Flask API
│   ├── app/            routes/, models.py, helpers.py, serializers.py, utils/ (media, email)
│   ├── tests/          test_api.py
│   ├── config.py  run.py  seed.py  requirements.txt  .env.example
├── frontend/           React website (src/pages, src/components, src/context, src/services)
├── mobile/             React Native (Expo) app (App.js, src/screens, src/components)
├── database/schema.sql MySQL tables
├── docs/               original requirements + technical spec
├── README.md  STEP_BY_STEP_GUIDE.md  .gitignore
```
