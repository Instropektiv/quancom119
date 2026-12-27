# Cơm 119

Website for Cơm 119, a Vietnamese homestyle restaurant at 119-1 Nguyễn Thị Thập, Tân Mỹ, TP. Hồ Chí Minh.

Plain HTML, CSS, JavaScript and JSON. There is no build step and nothing to install. The public site takes no orders or payments, collects no customer data, and loads nothing from third parties.

| Path | Purpose |
| --- | --- |
| `index.html` | Public page: structure and fixed text |
| `quan-ly/` | Management page for the daily menu, made for a phone |
| `data/menu.json` | Today's menu and the last 30 days. Written by the management page |
| `data/site.json` | Name, address, hours, default prices, map link, gallery, GitHub repository |
| `assets/images/` | Permanent photos: opening image, introduction, gallery |
| `assets/css/`, `assets/js/` | Design and behaviour |
| `tools/anh.html` | Turns a photo into the three sizes the site uses |
| `docs/CAP-NHAT-THUC-DON.md` | Daily menu guide in Vietnamese, for restaurant staff |
| `docs/PHOTO-CREDITS.md` | Sources of the stand-in photos |

## Run it locally

The page reads JSON files, so opening `index.html` by double-clicking will not load the menu. From this folder:

```
python -m http.server 8000
```

Then open <http://localhost:8000>, or <http://localhost:8000/quan-ly/> for the management page, which runs as a demonstration and publishes nothing.

## The daily menu

**Live publishing is currently off** (`"adminPublishing": false` in `data/site.json`). The management page works only as a demonstration on this computer or the local network. It never asks for, stores or sends a GitHub token, the public site does not link to it, and on a public address it only says it is turned off. Until it is activated, update the menu by editing `today` in `data/menu.json`; see [File format](#file-format).

The rest of this section describes how it works once activated.

Staff open `/quan-ly/` on a phone, copy an earlier day or add dishes by name, and tap **Đăng thực đơn**. The menu needs no photographs. Day-to-day use is described in [docs/CAP-NHAT-THUC-DON.md](docs/CAP-NHAT-THUC-DON.md).

### How it works

GitHub Pages only serves files, so there is no server or database. The management page saves `data/menu.json` straight to this repository through GitHub's API, and GitHub Pages rebuilds the site. Customers see the change about a minute later, and the page says when it is live. Each publish is a normal commit, so any earlier menu can be recovered.

GitHub Pages has a soft limit of 10 builds an hour. Ordinary use stays well below it, but make several changes and publish once rather than publishing each one.

### Activate it

First set `"adminPublishing": true` in `data/site.json`, and in `quan-ly/index.html` change `connect-src 'self'` to `connect-src 'self' https://api.github.com`. Then:

1. Publish the site (see below) and check that `github` in `data/site.json` names the right owner, repository and branch.
2. On GitHub, open <https://github.com/settings/personal-access-tokens/new>.
3. Give the token a name and an expiry date. Under **Repository access**, choose **Only select repositories** and pick this repository.
4. Under **Permissions**, set **Contents** to **Read and write**. Grant nothing else.
5. Open `/quan-ly/` on the restaurant's phone, paste the token, and add the page to the home screen.

The token stays in that phone's browser and is sent only to GitHub. Anyone who has it can change the files in this repository, so do not send it in chat or save it in the project. If the phone is lost, revoke the token on GitHub. When it expires, create a new one and paste it again. Anyone can open the management page, but nobody can publish without a token.

Browser storage is shared by every site under the same `<account>.github.io` address. Only host sites you trust there, or give the restaurant its own domain.

### File format

```json
"today": {
  "date": "2026-12-27",
  "updatedAt": "2026-12-27T03:05:00.000Z",
  "items": [
    { "name": "Gà chiên tỏi" },
    { "name": "Sườn nướng", "dineIn": 42000, "takeaway": 45000 },
    { "name": "Trứng chiên thịt bằm" }
  ]
}
```

A dish without a price uses the default prices in `site.json`; `null` shows no price. `"closed": true` with an optional `"note"` closes the day. If `date` is not today in Vietnam, the page is headed "Món gần đây" with the menu's own date, so an old menu is never presented as today's.

## Update address, hours or prices

Edit `data/site.json`. The same values are also written in `index.html` for search engines and visitors without JavaScript, so search that file for the old value and change it there too, including the `description` line near the top.

## Replace the photos

All current photos are stand-ins from Unsplash. They are not Cơm 119's food.

Photos are permanent and independent of the daily menu.

1. Open `tools/anh.html` in Chrome or Edge, choose a photo and give it a name. It downloads three WebP files.
2. To replace a photo, use its existing name and put the three files in `assets/images/`.
3. To change the gallery, edit `gallery` in `data/site.json`: set `"image"` to the photo's name and update `alt` and `caption`. The layout is composed for six.

A single file also works in the gallery: `"image": "ban-an.jpg"`. It will just load more slowly. If a crop cuts off the subject, add `"focus": "70% 50%"` (horizontal, then vertical). If a file is missing, the layout holds and shows "Ảnh đang cập nhật".

| Photo | Used for | How to shoot it |
| --- | --- | --- |
| `hero` | Opening image | Portrait, about 2:3. Dark along the left and right edges, because ivory letters cross them |
| `mam-com` | Introduction, full width | Landscape, from directly above, at least 2400 px wide. Needs sizes 960, 1600 and 2400 |
| `canh-kho-qua` | Introduction | Landscape, subject right of centre |

Daylight from one side, no flash, and the same table or background throughout will keep the set consistent.

## Publish on GitHub Pages

1. Push to `main`.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`. Save.
4. After a minute or two the site is at `https://<account>.github.io/<repository>/`.

All paths are relative, so it works at a repository URL or on a custom domain without changes. Later pushes to `main` publish automatically.

## Before launch

The site is marked as a demonstration. Confirm these first:

- [ ] Address, hours and both prices
- [ ] Which days the restaurant opens. The demo assumes all seven
- [ ] The menu. Every dish, including the previous days, is a sample. The first real publish replaces today's; delete the entries in `previous`
- [ ] The map link opens the right place
- [ ] The introduction text in `index.html`
- [ ] Real photos are in place
- [ ] The management page works on the restaurant's phone

Then set `"demo": false` in `data/site.json`, which removes the demo notice and the "Ảnh minh hoạ" captions, and delete the `robots` line in `index.html` so search engines can list the site.

## Fonts

Noto Serif Display and Be Vietnam Pro, both under the SIL Open Font License (licence files in `assets/fonts/`), reduced to Latin and Vietnamese characters.
