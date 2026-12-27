import { amount, dateLabel, el, loadJson, money, priceOf, timeLabel, vietnamNow } from './shared.js?v=2';
import { latestMenu } from './supabase.js?v=2';

const WIDTHS = [480, 960, 1600];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function imageAttrs(image) {
  const base = 'assets/images/';
  if (/\.\w+$/.test(image)) return { src: base + image };
  return {
    src: `${base}${image}-960.webp`,
    srcset: WIDTHS.map((w) => `${base}${image}-${w}.webp ${w}w`).join(', '),
  };
}

function photo({ image, alt = '', focus }, sizes, lazy = true) {
  const img = el('img', { alt, decoding: 'async', loading: lazy ? 'lazy' : 'eager' });
  const box = el('div', { className: 'photo' }, img);
  if (focus) img.style.objectPosition = focus;
  if (!image) { box.classList.add('is-missing'); return box; }
  img.addEventListener('error', () => box.classList.add('is-missing'));
  img.sizes = sizes;
  Object.assign(img, imageAttrs(image));
  return box;
}

const toMinutes = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };

function fillSite(site) {
  const values = {
    name: site.name,
    street: site.address.street,
    area: site.address.area,
    hours: `${site.hours.open}–${site.hours.close}`,
    dineIn: money(site.prices.dineIn),
    takeaway: money(site.prices.takeaway),
  };
  for (const node of $$('[data-site]')) node.textContent = values[node.dataset.site];
  for (const node of $$('[data-site-href]')) node.href = site[node.dataset.siteHref];
  $('[data-demo]').textContent = site.demo ? site.demoNotice : `${site.name}, ${site.address.street}`;
}

function showStatus(site, now, closedToday) {
  const { open, close } = site.hours;
  let text = `Đang mở cửa, đến ${close}`;
  if (closedToday) text = 'Hôm nay quán nghỉ';
  else if (now.minutes < toMinutes(open)) text = `Mở cửa lúc ${open} hôm nay`;
  else if (now.minutes >= toMinutes(close)) text = `Đã đóng cửa, giờ mở ${open}–${close}`;
  $('[data-status]').textContent = text;
}

function createViewer() {
  const dialog = $('#viewer');
  const img = $('img', dialog);
  let items = [];
  let index = 0;

  function show(next) {
    index = (next + items.length) % items.length;
    const item = items[index];
    img.removeAttribute('srcset');
    img.sizes = '100vw';
    Object.assign(img, imageAttrs(item.image), { alt: item.alt || item.title });
    $('[data-viewer-title]', dialog).textContent = item.title;
    $('[data-viewer-note]', dialog).textContent = item.note || '';
  }

  $('[data-viewer-prev]', dialog).addEventListener('click', () => show(index - 1));
  $('[data-viewer-next]', dialog).addEventListener('click', () => show(index + 1));
  $('[data-viewer-close]', dialog).addEventListener('click', () => dialog.close());
  img.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });

  return (list, start = 0) => {
    items = list;
    show(start);
    dialog.showModal();
  };
}

function dishRow(item, site) {
  const row = el('tr', {}, el('th', { scope: 'row', textContent: item.name }));
  for (const key of ['dineIn', 'takeaway']) {
    const price = priceOf(item, key, site);
    row.append(el('td', { textContent: price === null ? '' : amount(price) }));
  }
  return row;
}

function renderToday(menu, site, now) {
  const today = menu ?? {};
  const items = (today.items ?? []).filter((item) => item.name);
  const current = today.date === now.date;
  const stale = !current && items.length > 0;
  $('[data-today-title]').textContent = stale ? 'Món gần đây' : 'Hôm nay ăn gì?';
  $('[data-today-date]').textContent = stale ? `Thực đơn ${dateLabel(today.date)}` : dateLabel(now.date);
  $('[data-today-updated]').textContent = current && today.updatedAt ? `Cập nhật lúc ${timeLabel(today.updatedAt)}` : '';

  let note = '';
  if (current && today.closed) note = today.note || 'Hôm nay quán nghỉ. Hẹn bạn hôm khác.';
  else if (!items.length) note = 'Thực đơn hôm nay đang được cập nhật.';

  const showList = items.length > 0 && !(current && today.closed);
  $('[data-today]').replaceChildren(...[
    note && el('p', { className: 'note', textContent: note }),
    showList && el('table', { className: `dishes${items.length > 10 ? ' is-long' : ''}` },
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', textContent: 'Món' }),
        el('th', { scope: 'col', textContent: 'Tại quán' }),
        el('th', { scope: 'col', textContent: 'Mang đi' }))),
      el('tbody', {}, ...items.map((item) => dishRow(item, site)))),
  ].filter(Boolean));
}

function renderGallery(site, openViewer) {
  const items = site.gallery.map((item) => ({ ...item, title: item.caption, note: site.demo ? 'Ảnh minh hoạ' : '' }));
  $('[data-gallery]').replaceChildren(...items.map((item, i) => {
    const button = el('button', { type: 'button' }, photo(item, '(min-width: 860px) 46vw, 92vw'));
    button.addEventListener('click', () => openViewer(items, i));
    return el('li', {}, button);
  }));
}

function setupNavigation() {
  const menu = $('#menu');
  $('[data-menu-open]').addEventListener('click', () => menu.showModal());
  $('[data-menu-close]').addEventListener('click', () => menu.close());
  for (const link of $$('a', menu)) link.addEventListener('click', () => menu.close());
  matchMedia('(min-width: 860px)').addEventListener('change', (event) => event.matches && menu.close());

  document.body.classList.add('at-hero');
  new IntersectionObserver(([entry]) => document.body.classList.toggle('at-hero', entry.isIntersecting))
    .observe($('.hero__photo'));

  const links = $$('.bar__nav a');
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const link = links.find((item) => item.hash === `#${target.id}`);
      if (isIntersecting) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -54% 0px' });
  for (const link of links) observer.observe($(link.hash));
}

async function keepMenuFresh(site) {
  let checkedAt = 0;
  let shown = false;
  async function update() {
    checkedAt = Date.now();
    const now = vietnamNow();
    try {
      const menu = await latestMenu(site.supabase, now.date);
      renderToday(menu, site, now);
      showStatus(site, now, Boolean(menu?.closed) && menu.date === now.date);
      shown = true;
    } catch (error) {
      console.error(error);
      if (shown) return;
      $('[data-today-date]').textContent = dateLabel(now.date);
      $('[data-today]').replaceChildren(el('p', { className: 'note', textContent: 'Chưa tải được thực đơn. Bạn thử tải lại trang nhé.' }));
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - checkedAt > 30_000) update();
  });
  await update();
}

setupNavigation();

try {
  const site = await loadJson('data/site.json');
  fillSite(site);
  showStatus(site, vietnamNow(), false);
  renderGallery(site, createViewer());
  await keepMenuFresh(site);
} catch (error) {
  console.error(error);
  $('[data-today]').replaceChildren(el('p', { className: 'note', textContent: 'Chưa tải được thực đơn. Bạn thử tải lại trang nhé.' }));
  $('#hinh-anh').hidden = true;
}
