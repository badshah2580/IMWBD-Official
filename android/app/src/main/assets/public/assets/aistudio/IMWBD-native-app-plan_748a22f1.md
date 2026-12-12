# IMWBD Native Android App: Step-by-Step Build Plan (handoff file)

> Give this file to Claude in a new chat together with the theme zip `imwbd_2_2_32.zip` (and, if you have it, `IMWBD.zip` / `MovieLinkBD-v1_0_apk.zip` for reference).
> Then say: **"Follow this plan. Start with the next step that is not marked DONE."**
> The user writes Bangla. Reply in Bangla; keep code, file names and identifiers in English.

---

## 0. Rules for the assistant (read first)

1. Work **one step at a time**. At the end of each step: list the files created/changed, give the exact test the user must do, and mark the step DONE in this file's checklist (output the updated checklist).
2. Deliver code as a **complete project zip** (all files, no "..." or placeholders). Never ask the user to merge snippets by hand.
3. There is **no Android SDK / Gradle in the chat sandbox**. You cannot compile or run the app. Write simple, conservative Kotlin to keep compile errors rare, and when the user pastes a GitHub Actions error log, fix it and re-deliver the changed files only.
4. If PHP/JS/Kotlin syntax can be checked locally (php -l, node), do it. Say clearly what was NOT tested.
5. Never ask the user to paste passwords or the keystore into chat. Secrets go into GitHub repository secrets (see Step 2).
6. Keep every user-facing string easy to change (Android `strings.xml`). UI language: English labels, Bangla-friendly fonts.
7. Do not invent API fields. The API contract in section 4 is real and already implemented in the theme.

---

## 1. Context

| Item | Value |
|---|---|
| Site | `https://imwbd.zhlaundry.com` (WordPress, custom theme **IMWBD**, current version **2.2.32**) |
| Content | Movies (`movies`), TV series (`tvshows`), Anime (genre/category slug `anime`, shown together), taxonomies `genres` and `collections` (= Categories) |
| Accent colour | `#00b7ba` (teal). Dark UI: background `#0e1215`, surfaces `#151a1e` / `#1b2127` / `#232a31`, text `#e9edf0`, muted `#8b959d`, gold `#f5b50a` |
| Existing Android app | `IMWBD.apk`: a **TWA** (website inside Chrome), package **`com.imwbd.app`**, versionName 1.0.0.0, versionCode **1**, minSdk 24, targetSdk 36, only permission POST_NOTIFICATIONS |
| Existing signing key | CN "IMWBD.com Admin", SHA-256 `AE:4C:66:3B:14:06:23:43:5B:EB:19:5E:41:AA:8B:99:E5:48:CF:E7:A3:DA:22:C4:14:D6:3E:EA:C7:5D:BD:8B` |
| Problem with TWA | Chrome sometimes shows the address bar even though `assetlinks.json` is correct (ads/other-domain pages, non-Chrome default browser). Goal: a **native app with no URL bar**, like MovieLinkBD. |
| Reference app | `MovieLinkBD-v1.0.apk` (`com.movielinkbd.app`): Jetpack Compose, Media3 player, download service, screens: Main, Listing, Details, Player, Downloads, Updates24h, OttIndex, Settings, Notice. Use it only as UX inspiration. |
| Theme app page | `/app/` download page with counted download button (`/?imwbd_app_dl=1`), ratings/reviews, footer button. The APK is bundled in the theme at `imwbd/assets/app/IMWBD.apk` (used when the "APK link" setting is empty). |

## 2. Decisions already made

- **Keep package name `com.imwbd.app`** and **sign with the user's existing keystore** (user has it). Result: same SHA-256 as above, in-place update over the old TWA install works, `assetlinks.json` can stay as is.
- **versionCode must be greater than 1** (use 2 for the first native release) and versionName e.g. `2.0.0`.
- Native app, built step by step. Data comes from the theme's REST API (section 4); no scraping, no WebView of the whole site.
- Build in the cloud with **GitHub Actions** (user uploads the project to a GitHub repo; workflow produces a signed `IMWBD-vX.Y.Z.apk` artifact).
- The app is distributed from the site's `/app/` page (not Google Play).

## 3. Technical stack (pin versions in `gradle/libs.versions.toml`)

- Kotlin (stable), Android Gradle Plugin (stable), **Jetpack Compose** + Material 3 (use the Compose BOM), Navigation Compose.
- Networking: OkHttp + Retrofit with **kotlinx.serialization** (use `ignoreUnknownKeys = true`, defaults for every field).
- Images: Coil (Compose).
- Local data: Room (watchlist, history, download records), DataStore (settings).
- Background: WorkManager (update check), DownloadManager (direct file downloads).
- Player: see Step 5. Servers in this site are **embed page URLs (iframes), not direct streams**, so the default player is a hardened **WebView** screen; use Media3/ExoPlayer only when a URL ends in `.mp4`/`.m3u8`.
- `minSdk 24`, `compileSdk`/`targetSdk` = current stable (old APK used 36).
- If a dependency version does not resolve, lower it to a version you are sure exists, and say so.

## 4. API contract (already implemented in theme 2.2.32, file `inc/app-api.php`)

Base: `https://imwbd.zhlaundry.com/wp-json/imwbd/v1`  (GET only, public, `Cache-Control: public, max-age=60`)

### `GET /config`
```json
{"name":"IMWBD","url":"https://imwbd.zhlaundry.com/","accent":"#00b7ba",
 "anime":{"title":"Anime","split":true},
 "app":{"version":"2.0.0","updated":"12 Dec 2026","download_page":"https://.../app/","apk":"https://.../?imwbd_app_dl=1"},
 "telegram":"https://t.me/...","facebook":"https://facebook.com/..."}
```

### `GET /home`
Keys: `slider[]` (cards + `backdrop` wide image URL, may be empty), `featured[]`, `movies[]`, `series[]`, `anime[]` (only if the anime feature exists). Each item is a **card**.

### Card object (used in all lists)
```json
{"id":123,"type":"movies|tvshows","anime":false,"title":"...","poster":"https://...jpg",
 "year":"2024","rating":"7.5","quality":"WEB-DL","language":"Hindi, English",
 "soon":false,"date":"2026-12-12T00:00:00+00:00"}
```
`soon=true` means no download links yet ("Coming Soon" badge). All fields are strings except `id`, `anime`, `soon`; any string may be empty.

### `GET /list`
Params: `type=all|movies|tvshows|anime`, `q` (search), `genre` (slug), `collection` (slug), `year` (4 digits), `sort=latest|rating|title`, `page` (1-based), `per_page` (max 40, default 24).
Response: `{"page":1,"pages":12,"total":280,"items":[card,...]}`

### `GET /item/{id}`  (404 `imwbd_not_found` if missing/unpublished)
Card fields plus:
```json
{"plot":"...","original":"...","runtime":"...","director":"...","cast":"A, B",
 "genres":[{"name":"Action","slug":"action"}],"categories":[{"name":"...","slug":"..."}],
 "backdrop":"https://...","screenshots":["https://..."],
 "trailer":"https://youtu.be/...","trailer_embed":"https://www.youtube.com/embed/...",
 "people":[{"name":"...","role":"...","photo":"https://...","group":"director|cast"}],
 "servers":[{"name":"Server 1","url":"https://embed-page"}],
 "links":[{"label":"Movie 720p","url":"https://...","quality":"720p","lang":"Hindi","size":"1.2 GB"}],
 "web_url":"https://.../movies/slug/","related":[card,...]}
```
Notes: series episodes appear as separate `links` with labels like `S01E03` (already sorted season/episode by the theme). Empty `servers` means no in-app player for that title.

### `GET /taxonomies`
`{"genres":[{"id":1,"name":"Action","slug":"action","count":55}],"categories":[...]}`

---

## 5. Step checklist

Mark progress here. Status: `[x]` DONE, `[ ]` TODO.

- [x] **Step 1: Theme API** (theme 2.2.32, `inc/app-api.php`). Test: open `/wp-json/imwbd/v1/home` and `/item/<id>` in a browser; expect JSON.
- [ ] **Step 2: Project skeleton + signed cloud build**
- [ ] **Step 3: Home, List/Search, Genres screens**
- [ ] **Step 4: Details screen (+ trailer, cast, screenshots, related)**
- [ ] **Step 5: Player (server picker, WebView player, fullscreen)**
- [ ] **Step 6: Download links (quality list, DownloadManager / browser)**
- [ ] **Step 7: Watchlist + recently viewed (Room) and Settings**
- [ ] **Step 8: Update check + notices + notifications**
- [ ] **Step 9: Theme side: ship the new APK and update the app page**
- [ ] **Step 10: Release checklist and hardening**

### Step 2: Project skeleton + signed cloud build
Deliver a zip `imwbd-android/` containing:
- `settings.gradle.kts`, root and `app/build.gradle.kts`, `gradle/libs.versions.toml`, `gradle.properties`, `.gitignore`, `README.md` (user-facing instructions in Bangla).
- **No Gradle wrapper jar** (cannot be generated here). The workflow installs Gradle itself via `gradle/actions/setup-gradle` and runs `gradle assembleRelease`.
- `app/src/main/AndroidManifest.xml`: package `com.imwbd.app`, `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`; `usesCleartextTraffic=false`; launcher activity `MainActivity`; **no** TWA/custom-tabs/assetlinks metadata.
- App name `IMWBD`, adaptive launcher icon (teal play-button mark on `#0e1215`; generate as vector XML, so no PNG tools are needed).
- Compose theme (dark, accent `#00b7ba`), a splash that shows the logo, and a placeholder Home that calls `/config` and prints the site name (proves networking works).
- `.github/workflows/build.yml`:
  - triggers: `workflow_dispatch` and push to `main`;
  - JDK 17, Android SDK via the runner's preinstalled SDK;
  - decodes the keystore from secret `KEYSTORE_BASE64` into a temp file and passes `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` to Gradle (signingConfig reads environment/Gradle properties);
  - builds `assembleRelease`, **runs `apksigner verify --print-certs` and fails the job unless the SHA-256 equals** `AE:4C:66:3B:14:06:23:43:5B:EB:19:5E:41:AA:8B:99:E5:48:CF:E7:A3:DA:22:C4:14:D6:3E:EA:C7:5D:BD:8B`;
  - uploads `IMWBD-v<versionName>.apk` as an artifact.
- Release build: minify + shrink on, with proguard rules for kotlinx.serialization, Retrofit, Coil, Room.
Instructions to give the user (Bangla, with exact clicks):
1. Create a **private** GitHub repo, upload the project.
2. Settings > Secrets and variables > Actions: add `KEYSTORE_BASE64` (keystore file converted to base64), `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. Ask the user only for the **alias name** in chat, never the passwords.
3. Actions tab > "Build APK" > Run workflow > download the artifact.
4. Install over the old app (same key, versionCode 2 > 1) and confirm it opens and shows the site name.
Acceptance: workflow green, fingerprint check passes, app installs over the old one and opens without any address bar.

### Step 3: Home, List/Search, Genres
- Bottom navigation: **Home, Movies, Series, Anime, Search** (hide Anime tab if `/home` has no `anime`).
- Home: auto-scrolling slider (use `backdrop`, else poster), "Featured", "Latest Movies", "Latest Series", "Latest Anime" rows; pull-to-refresh; skeleton placeholders; error state with Retry.
- Poster grid (2 columns on phones, adaptive on tablets/TV), quality badge, rating star, year, "Coming Soon" badge when `soon`.
- Paging with `page`/`pages` (infinite scroll). Filters: genre and category chips from `/taxonomies`, sort menu, year.
- Search screen with 400 ms debounce, recent searches stored locally.
- Repository layer with simple in-memory cache (60 s) and offline "no connection" message.
Acceptance: all rows load, infinite scroll works, search finds titles.

### Step 4: Details
- Hero (backdrop/poster), title, year, runtime, rating, quality, language chips, genres, expandable plot, director/cast rows with photos (`people`), screenshots carousel (full-screen viewer), trailer button (YouTube `trailer_embed` in a WebView dialog; if it errors, open the YouTube app via the `trailer` URL), related row, "Share" (uses `web_url`), "Open on website".
- Buttons: **Watch** (if `servers` not empty) and **Download** (if `links` not empty). If both empty show "Coming Soon".
Acceptance: details screen matches the website data for a movie and a series.

### Step 5: Player
- Server picker (chips from `servers[].name`), remembers the last chosen server per title.
- WebView player screen: hardware acceleration, JavaScript on, `mediaPlaybackRequiresUserGesture=false`, fullscreen via `WebChromeClient.onShowCustomView`, auto-landscape in fullscreen, keep screen on.
- **Hardening against ad/redirect pages:** allow navigation only inside the embed host; block `window.open`/`target=_blank` popups (`setSupportMultipleWindows(false)` and ignore `onCreateWindow`), block intent:// and market:// schemes, block all downloads started by the WebView, back button leaves the player. Add a small "Report broken server" action that opens the website page.
- If a server URL ends in `.mp4` or `.m3u8`, play it with Media3 ExoPlayer (PiP, speed, resume position stored per title).
Acceptance: a real title plays with sound, rotates, exits cleanly, no popups open.

### Step 6: Downloads
- Show `links` grouped by season (labels like `S01`, `S01E03`) and quality; show size and language; sort as returned.
- Tap a link: if the URL is a direct file (`.mp4`, `.mkv`, `.zip`) use `DownloadManager` (notification, progress, resume); otherwise open the external URL in the browser (these are usually file-host pages).
- Downloads screen listing DownloadManager items with open/delete.
- Do **not** request broad storage permissions; use the public Downloads folder.
Acceptance: a direct link downloads with a notification; a host-page link opens in the browser.

### Step 7: Watchlist, history, settings
- Room tables: `watchlist(id, type, title, poster, addedAt)` and `history(id, ..., viewedAt, lastServer, positionMs)`.
- "My List" tab or menu entry, "Continue watching" row on Home.
- Settings (DataStore): theme (dark only for now), default server, clear history, app version, links to the website `/app/` page, Telegram and Facebook from `/config`.

### Step 8: Update check, notices, notifications
- WorkManager (daily) + on app open: compare `/config` `app.version` with the installed `versionName`; show a dialog with a button that opens `app.download_page` (or downloads `app.apk` with DownloadManager, then opens the installer; this needs `REQUEST_INSTALL_PACKAGES`, so make it optional and explain in the dialog).
- Optional site notice: add `notice` (text, link) to `/config` in the theme (small change in `inc/app-api.php` plus a settings field) and show it as a dismissible banner.
- Push notifications for new titles are **optional and later** (needs Firebase). Until then use a local "New titles" notification from the daily WorkManager job when `/list?sort=latest` returns an id newer than the last seen (user can turn it off in Settings).

### Step 9: Theme side
- Replace `imwbd/assets/app/IMWBD.apk` with the new signed APK, set Version / File size / Android (`7.0+`) / Updated in IMWBD > Options > App download page, bump the theme version, rebuild the zip.
- Update the `/app/` page text if features changed (still says "opens like an app"). Keep the Security text accurate: list the permissions the new app really requests (check with the manifest).
- `assetlinks.json` is no longer needed by the native app; leave it in place, it does no harm.

### Step 10: Release checklist
- `versionCode` incremented, `versionName` matches `/config` `app.version`.
- Cold start under ~2 s on a mid-range phone; no crashes on rotation; back stack correct.
- Test matrix: phone (Android 7 and a recent version), tablet, and TV with a remote (focusable cards, D-pad navigation) if the user wants TV support.
- R8 release build tested (serialization/Retrofit/Room classes kept).
- Verify the installed app's certificate equals the expected SHA-256 and that installing over the old TWA keeps working.

---

## 6. Risks and notes

- The player depends on third-party embed pages that can change or add ads at any time; keep the hardening in Step 5 and provide the "open on website" fallback.
- File-host download pages are external and may show ads; the app only opens them.
- Distribution is by direct APK download (not Google Play). Users must allow "install unknown apps"; the `/app/` page already explains Play Protect warnings. The site owner is responsible for the rights to the content that is linked.
- Keep the old TWA APK available until the native app is tested, then replace it in the theme (Step 9).
- API changes: if a new field is needed, change `inc/app-api.php` in the theme first, then the app. Never break existing fields.

## 7. Files the user should bring to the new chat

1. This file (`IMWBD-native-app-plan.md`)
2. `imwbd_2_2_32.zip` (theme with the API)
3. Optional: `IMWBD.zip` (old TWA APK) and `MovieLinkBD-v1_0_apk.zip` (UX reference)
4. Tell the assistant: the keystore **alias** name (not passwords), and whether TV (Android TV) support is wanted.
