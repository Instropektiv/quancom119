# Cơm 119

Website for Cơm 119, a Vietnamese homestyle restaurant at 119-1 Nguyễn Thị Thập, Tân Mỹ, TP. Hồ Chí Minh.

Plain HTML, CSS, JavaScript and JSON. There is no build step and nothing to install. The public site takes no orders or payments, and collects no customer data. The daily menu is stored in Supabase; everything else is served from this repository.

| Path | Purpose |
| --- | --- |
| `index.html` | Public page: structure and fixed text |
| `quan-ly/` | Management page for the daily menu, made for a phone |
| `data/site.json` | Name, address, hours, default prices, map link, gallery, Supabase address and publishable key |
| `assets/images/` | Permanent photos: opening image, introduction, gallery |
| `assets/css/`, `assets/js/` | Design and behaviour |
| `supabase/migrations/` | Creates the database table and its access rules |
| `supabase/setup/` | Grants an administrator and checks the access rules |
| `tools/anh.html` | Turns a photo into the three sizes the site uses |
| `docs/CAP-NHAT-THUC-DON.md` | Daily menu guide in Vietnamese, for restaurant staff |
| `docs/CAI-DAT-SUPABASE.md` | One-time Supabase setup, in Vietnamese |
| `docs/PHOTO-CREDITS.md` | Where the photos came from and what each one shows |

## Run it locally

The page reads JSON files, so opening `index.html` by double-clicking will not load the menu. From this folder:

```
python -m http.server 8000
```

Then open <http://localhost:8000>, or <http://localhost:8000/quan-ly/> for the management page. A local copy uses the same database as the live site, so publishing from it is real.

## The daily menu

Staff open `/quan-ly/` on a phone, sign in once, copy an earlier day or add dishes by name, and tap **Đăng thực đơn**. The menu needs no photographs. Day-to-day use is described in [docs/CAP-NHAT-THUC-DON.md](docs/CAP-NHAT-THUC-DON.md).

First-time setup is in [docs/CAI-DAT-SUPABASE.md](docs/CAI-DAT-SUPABASE.md).

### How it works

Both pages call Supabase's web API directly from `assets/js/supabase.js`; there is no library to update. Publishing writes one row per day to `public.menus`. The public page reads the newest published row up to today, and reads again when a visitor returns to an open tab. No commit or rebuild is involved.

If two phones edit the same day, the second one is asked which version to keep. If the newest row is not for today in Vietnam, the page is headed "Món gần đây" with that row's date, so an old menu is never presented as today's.

### Who can do what

The database enforces this, not the page:

- Visitors can read published menus and nothing else.
- A signed-in account can write only if it is listed in `public.admins`. That list can be changed only in the Supabase dashboard.
- Nobody can delete menus through the API.
- Public registration must be turned off in the dashboard (setup step 2). If it were left on, a stranger could create an account but still could not change a menu.

The publishable key in `data/site.json` is meant to be public. Never put a secret or `service_role` key in this project.

The session is kept in that phone's browser until someone signs out. Browser storage is shared by every site under the same `<account>.github.io` address, so only host sites you trust there, or give the restaurant its own domain.

### Item format

`items` in `public.menus` is a list such as:

```json
[
  { "name": "Gà chiên tỏi" },
  { "name": "Sườn nướng", "dineIn": 42000, "takeaway": 45000 },
  { "name": "Trà đá", "dineIn": null, "takeaway": null }
]
```

The management page saves names only, and every dish shows the two prices in `site.json`. A price written on a dish in the database overrides them; `null` shows no price.

## Update address, hours or prices

Edit `data/site.json`. The same values are also written in `index.html` for search engines and visitors without JavaScript, so search that file for the old value and change it there too, including the `description` line near the top.

## Replace the photos

The current photos were enlarged from small files; see [docs/PHOTO-CREDITS.md](docs/PHOTO-CREDITS.md). Full-size originals will look sharper.

Photos are permanent and independent of the daily menu.

1. Open `tools/anh.html` in Chrome or Edge, choose a photo and give it a name. It downloads three WebP files.
2. To replace a photo, use its existing name and put the three files in `assets/images/`.
3. To change the gallery, edit `gallery` in `data/site.json`: set `"image"` to the photo's name and update `alt` and `caption`. The layout is composed for six.

A single file also works in the gallery: `"image": "com-bo.jpg"`. It will just load more slowly. If a crop cuts off the subject, add `"focus": "70% 50%"` (horizontal, then vertical). If a file is missing, the layout holds and shows "Ảnh đang cập nhật".

| Photo | Used for | How to shoot it |
| --- | --- | --- |
| `hero` | Opening image | Portrait, about 2:3. Dark at the upper left and lower right, because ivory letters cross them. `object-position` in `index.html` sets the crop, here and for the two photos below |
| `mam-com` | Introduction, full width | Landscape, from directly above, at least 2400 px wide. Needs sizes 960, 1600 and 2400 |
| `com-kho-qua` | Introduction | Landscape, subject right of centre |

Daylight from one side, no flash, and the same table or background throughout will keep the set consistent.

## Publish on GitHub Pages

1. Push to `main`.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`. Save.
4. After a minute or two the site is at `https://<account>.github.io/<repository>/`.

All paths are relative, so it works at a repository URL or on a custom domain without changes. Later pushes to `main` publish automatically.

Browsers keep CSS and JavaScript for up to 10 minutes. When you change a file in `assets/css/` or `assets/js/`, raise the number in every `?v=2` in `index.html`, `quan-ly/index.html` and the `import` lines in `assets/js/`, so nobody runs a new page with an old script.

## Before launch

The site is marked as a demonstration. Confirm these first:

- [ ] Address, hours and both prices
- [ ] Which days the restaurant opens. The demo assumes all seven
- [ ] Supabase is set up, public registration is off, and test menus are deleted
- [ ] The map link opens the right place
- [ ] The introduction text in `index.html`
- [ ] Full-size photos are in place, with permission from whoever took them
- [ ] The management page works on the restaurant's phone

Then set `"demo": false` in `data/site.json`, which removes the demo notice and the "Ảnh minh hoạ" captions, and delete the `robots` line in `index.html` so search engines can list the site.

## Fonts

Noto Serif Display and Be Vietnam Pro, both under the SIL Open Font License (licence files in `assets/fonts/`), reduced to Latin and Vietnamese characters.
