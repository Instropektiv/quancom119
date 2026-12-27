// Quản lý thực đơn trong ngày. "Đăng" = ghi data/menu.json vào kho GitHub,
// GitHub Pages tự dựng lại trang. Không có máy chủ riêng.
//
// Hiện đang tắt: "adminPublishing": false trong data/site.json. Khi tắt, trang chỉ là
// bản dùng thử trên máy, không hỏi, không lưu, không gửi mã truy cập GitHub.

import { amount, dateLabel, el, loadJson, money, priceOf, timeLabel, vietnamNow } from './shared.js';

const FILE = 'data/menu.json';
const KEEP_DAYS = 30;
const TOKEN_KEY = 'com119.token';
const DRAFT_KEY = 'com119.draft';

const $ = (selector) => document.querySelector(selector);

let site;
let token = null;
let trial = false;
let remote;          // { menu, sha }: bản đang có trên GitHub
let day;             // { date, items, closed, note }: bản đang sửa
let undoState = null;
let openId = null;   // món đang mở để sửa
let busy = false;
let watch = 0;       // tăng lên để dừng lần theo dõi cũ
let nextId = 1;

/* GitHub ------------------------------------------------------------------ */

const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const encode = (text) => btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''));

async function github(method, body) {
  if (!site.adminPublishing) throw new Error('đang tắt đăng thật');
  const { owner, repo, branch } = site.github;
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${FILE}`;
  const response = await fetch(method === 'GET' ? `${url}?ref=${branch}` : url, {
    method,
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    body: body && JSON.stringify({ ...body, branch }),
  });
  if (!response.ok) throw Object.assign(new Error(`GitHub ${response.status}`), { status: response.status });
  return response.json();
}

async function fetchRemote() {
  if (trial) return { menu: await loadJson(`../${FILE}`), sha: 'trial' };
  const file = await github('GET');
  return { menu: JSON.parse(decode(file.content)), sha: file.sha };
}

function explain(error) {
  if (error.status === 401) return 'Mã truy cập sai hoặc đã hết hạn.';
  if (error.status === 403) return 'Mã truy cập chưa có quyền ghi (Contents: Read and write).';
  if (error.status === 404) return 'Không tìm thấy kho dữ liệu. Kiểm tra mã truy cập có chọn đúng kho không.';
  if (error instanceof SyntaxError) return 'Tệp thực đơn trên GitHub đang bị lỗi, cần sửa trước khi dùng trang này.';
  if (error instanceof TypeError) return 'Không có mạng. Các thay đổi vẫn được giữ trên máy này.';
  return `Chưa làm được (${error.message}). Thử lại sau ít phút.`;
}

/* Dữ liệu ----------------------------------------------------------------- */

const withIds = (items = []) => items.filter((item) => item.name).map((item) => ({ ...item, id: nextId++ }));
const sameName = (a, b) => a.trim().toLocaleLowerCase('vi') === b.trim().toLocaleLowerCase('vi');

// Chỉ ghi những gì khác mặc định, để tệp gọn và món tự theo giá chung.
function cleanItem(item) {
  const result = { name: item.name };
  for (const key of ['dineIn', 'takeaway']) {
    if (item[key] !== undefined && item[key] !== site.prices[key]) result[key] = item[key];
  }
  return result;
}

function content(source) {
  const result = { date: source.date, items: (source.items ?? []).map(cleanItem) };
  if (source.closed) result.closed = true;
  if (source.closed && source.note) result.note = source.note;
  return result;
}

const publishedToday = () => (remote.menu.today?.date === day.date ? remote.menu.today : { date: day.date, items: [] });
const isDirty = () => JSON.stringify(content(day)) !== JSON.stringify(content(publishedToday()));

// Các ngày trước hôm nay, mới nhất ở đầu.
function pastDays() {
  const { today, previous = [] } = remote.menu;
  return [today, ...previous]
    .filter((past, i, all) => past?.items?.length && past.date < day.date && all.findIndex((other) => other?.date === past.date) === i)
    .slice(0, KEEP_DAYS);
}

function buildMenu() {
  return {
    ...remote.menu,
    today: { ...content(day), updatedAt: new Date().toISOString() },
    previous: pastDays().map((past) => ({ date: past.date, items: past.items.map(cleanItem) })),
  };
}

function parsePrice(text) {
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  const value = Number(digits);
  return value < 1000 ? value * 1000 : value;
}
const priceText = (value) => (value === null ? '' : amount(value));

/* Sửa thực đơn ------------------------------------------------------------ */

function say(text) { $('[data-status]').textContent = text; }

// quiet: đang gõ trong ô, không vẽ lại danh sách để cú chạm kế tiếp không bị mất.
function change(message, edit, { undo = false, quiet = false } = {}) {
  undoState = undo ? structuredClone(day) : null;
  watch++;
  edit();
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ day, sha: remote.sha }));
  if (quiet) renderDock(); else render();
  if (message) say(message);
}

function addNames(names, prices) {
  const fresh = [];
  const repeated = [];
  for (const name of names) {
    const taken = [...day.items, ...fresh].some((item) => sameName(item.name, name));
    if (taken) repeated.push(name); else fresh.push({ name, ...prices, id: nextId++ });
  }
  const parts = [];
  if (fresh.length) parts.push(fresh.length === 1 ? `Đã thêm ${fresh[0].name}.` : `Đã thêm ${fresh.length} món.`);
  if (repeated.length) parts.push(`${repeated.join(', ')} đã có trong thực đơn.`);
  if (fresh.length) change(parts.join(' '), () => day.items.push(...fresh));
  else say(parts.join(' '));
}

function resetAddForm() {
  $('#name').value = '';
  $('#dineIn').value = priceText(site.prices.dineIn);
  $('#takeaway').value = priceText(site.prices.takeaway);
  renderSuggestions();
}

const formPrices = () => ({ dineIn: parsePrice($('#dineIn').value), takeaway: parsePrice($('#takeaway').value) });

function move(item, step) {
  const from = day.items.indexOf(item);
  const to = from + step;
  if (to < 0 || to >= day.items.length) return;
  change(`${item.name}: vị trí ${to + 1} trên ${day.items.length}.`, () => {
    day.items.splice(from, 1);
    day.items.splice(to, 0, item);
  });
}

/* Hiển thị ---------------------------------------------------------------- */

function render() {
  $('[data-date]').textContent = dateLabel(day.date);
  // Vẽ lại danh sách nhưng giữ con trỏ đúng nút đang dùng.
  const focusKey = document.activeElement?.dataset?.key;
  $('[data-items]').replaceChildren(...day.items.map(renderItem));
  if (focusKey) document.querySelector(`[data-key="${focusKey}"]:not(:disabled)`)?.focus();

  renderDays();
  renderSuggestions();
  $('[data-closed]').checked = Boolean(day.closed);
  $('[data-note-wrap]').hidden = !day.closed;
  if ($('#note') !== document.activeElement) $('#note').value = day.note ?? '';
  renderDock();
}

function renderDock() {
  const dirty = isDirty();
  const button = $('[data-publish]');
  button.disabled = busy || !dirty || (!day.items.length && !day.closed);
  button.textContent = busy ? 'Đang đăng…' : 'Đăng thực đơn';
  $('[data-undo]').hidden = !undoState;
  if (busy) return;
  const { updatedAt } = publishedToday();
  if (dirty) say(day.items.length || day.closed ? 'Có thay đổi chưa đăng.' : 'Thêm ít nhất một món để đăng.');
  else say(updatedAt ? `Đã đăng lúc ${timeLabel(updatedAt)}.` : 'Chưa có thực đơn hôm nay.');
}

function button(text, onclick, props = {}, key) {
  const node = el('button', { type: 'button', textContent: text, onclick, ...props });
  if (key) node.dataset.key = key;
  return node;
}

function field(label, value, onchange, props = {}) {
  const input = el('input', { value, onchange: () => onchange(input), autocomplete: 'off', ...props });
  input.addEventListener('keydown', (event) => event.key === 'Enter' && input.blur());
  return el('label', {}, label, input);
}

function renderItem(item, index) {
  const open = item.id === openId;
  const prices = ['dineIn', 'takeaway'].map((key) => priceOf(item, key, site));
  const title = el('b');
  const priceLine = el('span');
  const showSummary = () => {
    const now = ['dineIn', 'takeaway'].map((key) => priceOf(item, key, site));
    title.textContent = item.name;
    priceLine.textContent = now.every((price) => price === null) ? 'Không ghi giá'
      : now.map((price) => (price === null ? '–' : money(price))).join(' / ');
  };
  showSummary();
  const row = el('li', { className: 'item' });

  const grip = button('', null, { className: 'item__grip' }, `grip-${item.id}`);
  grip.setAttribute('aria-label', `Đổi vị trí ${item.name}, dùng phím mũi tên lên xuống`);
  grip.addEventListener('keydown', (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (step) { event.preventDefault(); move(item, step); }
  });
  grip.addEventListener('pointerdown', (event) => startDrag(event, grip, row, item));

  const summary = button('', () => { openId = open ? null : item.id; render(); }, { className: 'item__open' }, `open-${item.id}`);
  summary.setAttribute('aria-expanded', open);
  summary.append(title, priceLine);

  const remove = button('Xoá', () => change(`Đã xoá ${item.name}.`, () => { day.items = day.items.filter((other) => other !== item); }, { undo: true }), { className: 'item__remove text' }, `remove-${item.id}`);
  remove.setAttribute('aria-label', `Xoá ${item.name}`);

  row.append(el('div', { className: 'item__row' }, grip, summary, remove));
  if (open) {
    const setPrice = (key) => (input) => {
      change('', () => { item[key] = parsePrice(input.value); }, { quiet: true });
      input.value = priceText(item[key]);
      showSummary();
    };
    row.append(el('div', { className: 'item__edit' },
      field('Tên món', item.name, (input) => {
        const name = input.value.trim();
        const taken = day.items.some((other) => other !== item && sameName(other.name, name));
        if (name && !taken) change('', () => { item.name = name; }, { quiet: true });
        else say(taken ? `${name} đã có trong thực đơn.` : 'Món cần có tên.');
        input.value = item.name;
        showSummary();
      }),
      field('Tại quán', priceText(prices[0]), setPrice('dineIn'), { inputMode: 'numeric' }),
      field('Mang đi', priceText(prices[1]), setPrice('takeaway'), { inputMode: 'numeric' }),
      el('div', { className: 'item__tools' },
        button('Lên', () => move(item, -1), { className: 'text', disabled: index === 0 }, `up-${item.id}`),
        button('Xuống', () => move(item, 1), { className: 'text', disabled: index === day.items.length - 1 }, `down-${item.id}`),
        button('Xong', () => { openId = null; render(); }, { className: 'text' }))));
  }
  return row;
}

// Kéo thả: giữ nguyên dòng đang kéo trong trang và chuyển các dòng khác qua lại,
// vì dời chính nó sẽ làm mất ngón tay đang giữ.
function startDrag(event, grip, row, item) {
  if (event.button) return;
  grip.setPointerCapture(event.pointerId);
  row.classList.add('is-dragging');
  const onMove = ({ clientY }) => {
    if (clientY < 70) scrollBy(0, -12);
    if (clientY > innerHeight - 170) scrollBy(0, 12);
    const before = row.previousElementSibling;
    const after = row.nextElementSibling;
    const middle = (node) => { const box = node.getBoundingClientRect(); return box.top + box.height / 2; };
    if (before && clientY < middle(before)) row.after(before);
    else if (after && clientY > middle(after)) row.before(after);
  };
  const finish = (end) => {
    grip.removeEventListener('pointermove', onMove);
    grip.removeEventListener('pointerup', finish);
    grip.removeEventListener('pointercancel', finish);
    const to = [...row.parentNode.children].indexOf(row);
    const from = day.items.indexOf(item);
    if (end.type === 'pointerup' && to !== from) move(item, to - from); else render();
  };
  grip.addEventListener('pointermove', onMove);
  grip.addEventListener('pointerup', finish);
  grip.addEventListener('pointercancel', finish);
}

function renderDays() {
  const days = pastDays();
  const section = $('[data-copy]');
  section.hidden = !days.length || Boolean(day.closed);
  // Thực đơn đã có món thì danh sách ngày thu gọn lại, khỏi vướng.
  const collapsed = day.items.length > 0;
  $('[data-days]').replaceChildren(...days.slice(0, collapsed && !section.dataset.expanded ? 0 : 7).map((past) => {
    const names = past.items.map((item) => item.name).join(', ');
    const copy = button('', () => change(`Đã chép ${past.items.length} món từ ${dateLabel(past.date)}.`, () => {
      day.items = withIds(past.items.map(cleanItem));
      openId = null;
      delete section.dataset.expanded;
    }, { undo: day.items.length > 0 }));
    copy.append(el('b', { textContent: dateLabel(past.date) }), el('span', { textContent: names }));
    return el('li', {}, copy);
  }));
  const title = $('#copy-h');
  if (!collapsed) title.textContent = 'Chép từ ngày trước';
  else {
    title.replaceChildren(button(section.dataset.expanded ? 'Đóng danh sách ngày trước' : 'Chép từ ngày trước', () => {
      if (section.dataset.expanded) delete section.dataset.expanded; else section.dataset.expanded = '1';
      render();
    }, { className: 'text' }, 'copy'));
  }
}

function renderSuggestions() {
  const typed = $('#name').value.trim().toLocaleLowerCase('vi');
  const known = new Map();
  for (const past of pastDays()) for (const item of past.items) {
    const key = item.name.toLocaleLowerCase('vi');
    if (!known.has(key)) known.set(key, item);
  }
  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  const matches = [...known].filter(([key]) => !day.items.some((item) => sameName(item.name, key)) && plain(key).includes(plain(typed)));
  $('[data-suggest]').replaceChildren(...matches.slice(0, typed ? 5 : 8).map(([, item]) => el('li', {}, button(item.name, () => {
    const { name, ...prices } = cleanItem(item);
    addNames([name], prices);
    resetAddForm();
  }))));
}

function showBanner(text, ...actions) {
  const banner = $('[data-banner]');
  banner.hidden = !text;
  banner.replaceChildren(el('p', { textContent: text }), el('div', {}, ...actions.map(([label, action]) => button(label, () => { banner.hidden = true; action(); }, { className: 'text' }))));
  if (text) banner.scrollIntoView({ block: 'center' });
}

/* Đăng -------------------------------------------------------------------- */

async function publish() {
  if (busy) return;
  if (day.date !== vietnamNow().date) { newDay(); return; }
  busy = true;
  renderDock();
  try {
    const menu = buildMenu();
    if (trial) await new Promise((resolve) => setTimeout(resolve, 300));
    else {
      const result = await github('PUT', {
        message: `Thực đơn ${day.date}`,
        content: encode(`${JSON.stringify(menu, null, 2)}\n`),
        sha: remote.sha,
      });
      remote.sha = result.content.sha;
    }
    remote.menu = menu;
    undoState = null;
    localStorage.removeItem(DRAFT_KEY);
    busy = false;
    render();
    if (trial) say('Bản dùng thử: chưa có gì được đăng lên trang.');
    else waitUntilLive(menu.today.updatedAt);
  } catch (error) {
    busy = false;
    renderDock();
    if (error.status === 401) { showLogin(explain(error)); return; }
    if (error.status === 409 || error.status === 422) await resolveConflict();
    else say(explain(error));
  }
}

async function resolveConflict() {
  try {
    remote = await fetchRemote();
    render();
    showBanner('Thực đơn vừa được đổi trên một máy khác.',
      ['Lấy bản mới đó', () => { localStorage.removeItem(DRAFT_KEY); startDay(); }],
      ['Đăng bản của tôi', publish]);
  } catch (error) { say(explain(error)); }
}

// GitHub cần khoảng một phút để dựng lại trang. Báo đúng lúc khách thấy được.
async function waitUntilLive(updatedAt) {
  const mine = ++watch;
  say('Đã lưu. Trang sẽ đổi sau khoảng một phút.');
  for (let i = 0; i < 30; i++) {
    await new Promise((resolve) => setTimeout(resolve, 6000));
    if (mine !== watch) return;
    const live = await loadJson(`../${FILE}`).catch(() => null);
    if (mine !== watch) return;
    if (live?.today?.updatedAt === updatedAt) { say('Khách đã thấy thực đơn mới.'); return; }
  }
  say('Đã lưu, nhưng GitHub cập nhật trang chậm hơn thường lệ.');
}

/* Khởi động --------------------------------------------------------------- */

function startDay() {
  const { date } = vietnamNow();
  const current = remote.menu.today?.date === date ? remote.menu.today : {};
  day = { date, items: withIds(current.items), closed: current.closed, note: current.note };
  undoState = null;
  openId = null;

  let draft = null;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { /* bản nháp hỏng thì bỏ qua */ }
  if (draft?.day?.date === date) {
    const restore = () => { day = { ...draft.day, items: withIds(draft.day.items) }; render(); };
    if (draft.sha === remote.sha) restore();
    else showBanner('Trên máy này có bản nháp chưa đăng, nhưng thực đơn đã được đổi ở máy khác.',
      ['Dùng bản nháp', restore], ['Bỏ bản nháp', () => localStorage.removeItem(DRAFT_KEY)]);
  } else localStorage.removeItem(DRAFT_KEY);
  resetAddForm();
  render();
}

async function newDay() {
  try {
    remote = await fetchRemote();
    startDay();
    say('Đã sang ngày mới. Hãy lên thực đơn hôm nay.');
  } catch (error) { say(explain(error)); }
}

function showLogin(message = '') {
  watch++;
  $('[data-loading]').hidden = true;
  $('[data-editor]').hidden = true;
  $('[data-dock]').hidden = true;
  $('[data-login]').hidden = false;
  $('[data-login-error]').textContent = message;
}

async function enter() {
  $('[data-login]').hidden = true;
  $('[data-loading]').hidden = false;
  try {
    remote = await fetchRemote();
    if (!trial) localStorage.setItem(TOKEN_KEY, token);
    $('[data-loading]').hidden = true;
    $('[data-editor]').hidden = false;
    $('[data-dock]').hidden = false;
    startDay();
  } catch (error) {
    // Mất mạng thì không bắt nhập lại mã.
    if (error instanceof TypeError && localStorage.getItem(TOKEN_KEY)) {
      $('[data-loading]').replaceChildren('Không có mạng. ', button('Thử lại', () => location.reload(), { className: 'text' }));
    } else showLogin(explain(error));
  }
}

function bind() {
  $('[data-login]').addEventListener('submit', (event) => {
    event.preventDefault();
    trial = false;
    token = $('#token').value.trim();
    $('#token').value = '';
    enter();
  });
  $('[data-trial]').addEventListener('click', () => { trial = true; enter(); });
  $('[data-logout]').addEventListener('click', () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(DRAFT_KEY);
    location.reload();
  });

  $('[data-add]').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#name').value.trim();
    if (name) { addNames([name], formPrices()); resetAddForm(); }
    $('#name').focus();
  });
  $('#name').addEventListener('input', renderSuggestions);
  // Dán cả danh sách (mỗi dòng một món), ví dụ từ tin nhắn Zalo.
  $('#name').addEventListener('paste', (event) => {
    const lines = event.clipboardData.getData('text').split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim()).filter(Boolean);
    if (lines.length < 2) return;
    event.preventDefault();
    addNames(lines, formPrices());
    resetAddForm();
  });
  for (const input of [$('#dineIn'), $('#takeaway')]) {
    input.addEventListener('focus', () => input.select());
    input.addEventListener('blur', () => { input.value = priceText(parsePrice(input.value)); });
  }

  $('[data-closed]').addEventListener('change', (event) => change('', () => { day.closed = event.target.checked; }));
  $('#note').addEventListener('input', (event) => change('', () => { day.note = event.target.value.trim(); }));
  $('[data-undo]').addEventListener('click', () => {
    const before = undoState;
    change('Đã hoàn tác.', () => { day = before; });
  });
  $('[data-publish]').addEventListener('click', publish);

  // Điện thoại để trang mở qua đêm: sang ngày mới thì lên thực đơn mới.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && day && !busy && day.date !== vietnamNow().date) newDay();
  });
}

// Máy này hoặc mạng nội bộ, để còn mở thử trên điện thoại cùng Wi-Fi.
const isLocal = (host) => /^(localhost|127\.0\.0\.1|\[::1\]|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+)$/.test(host);

bind();
try {
  site = await loadJson('../data/site.json');
  if (site.adminPublishing) {
    token = localStorage.getItem(TOKEN_KEY);
    if (token) await enter(); else showLogin();
  } else {
    localStorage.removeItem(TOKEN_KEY);
    $('[data-logout]').hidden = true;
    if (isLocal(location.hostname)) { trial = true; await enter(); }
    else $('[data-loading]').textContent = 'Trang quản lý đang tạm tắt.';
  }
} catch (error) {
  console.error(error);
  $('[data-loading]').textContent = 'Chưa tải được trang quản lý. Thử tải lại trang.';
}
