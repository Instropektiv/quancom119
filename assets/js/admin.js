import { amount, dateLabel, el, loadJson, money, priceOf, timeLabel, vietnamNow } from './shared.js';
import { adminClient, latestMenu } from './supabase.js';

const KEEP_DAYS = 30;
const DRAFT_KEY = 'com119.draft';

const $ = (selector) => document.querySelector(selector);

let site;
let client;
let remote;
let day;
let undoState = null;
let openId = null;
let busy = false;
let nextId = 1;

async function fetchRemote() {
  const { date } = vietnamNow();
  const menus = await client.menus(date, KEEP_DAYS + 1);
  const today = menus.find((menu) => menu.date === date);
  return { today, previous: menus.filter((menu) => menu !== today), revision: today?.revision ?? 0 };
}

const NOT_ADMIN = 'Tài khoản này chưa được cấp quyền quản lý thực đơn.';

function explain(error) {
  if (error instanceof TypeError) return 'Không có mạng. Các thay đổi vẫn được giữ trên máy này.';
  if (error.code === 'invalid_credentials') return 'Email hoặc mật khẩu chưa đúng.';
  if (error.code === 'email_not_confirmed') return 'Tài khoản chưa được xác nhận trong Supabase.';
  if (error.status === 429) return 'Thử quá nhiều lần. Đợi vài phút rồi làm lại.';
  if (error.status === 401) return 'Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục, bản đang làm vẫn còn.';
  if (error.code === 'PGRST205') return 'Cơ sở dữ liệu chưa được cài đặt.';
  if (error.code === '42501') return NOT_ADMIN;
  if (error.code === '23514') return 'Có món ghi chưa đúng. Kiểm tra lại tên và giá.';
  return `Chưa làm được (${error.message}). Thử lại sau ít phút.`;
}

const withIds = (items = []) => items.filter((item) => item.name).map((item) => ({ ...item, id: nextId++ }));
const sameName = (a, b) => a.trim().toLocaleLowerCase('vi') === b.trim().toLocaleLowerCase('vi');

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

const publishedToday = () => remote.today ?? { date: day.date, items: [] };
const isDirty = () => JSON.stringify(content(day)) !== JSON.stringify(content(publishedToday()));

const pastDays = () => remote.previous.filter((past) => past.items.length);

function parsePrice(text) {
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  const value = Number(digits);
  return value < 1000 ? value * 1000 : value;
}
const priceText = (value) => (value === null ? '' : amount(value));

function say(text) { $('[data-status]').textContent = text; }

function change(message, edit, { undo = false, quiet = false } = {}) {
  undoState = undo ? structuredClone(day) : null;
  edit();
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ day, revision: remote.revision }));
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

function render() {
  $('[data-date]').textContent = dateLabel(day.date);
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
      }, { maxLength: 120 }),
      field('Tại quán', priceText(prices[0]), setPrice('dineIn'), { inputMode: 'numeric' }),
      field('Mang đi', priceText(prices[1]), setPrice('takeaway'), { inputMode: 'numeric' }),
      el('div', { className: 'item__tools' },
        button('Lên', () => move(item, -1), { className: 'text', disabled: index === 0 }, `up-${item.id}`),
        button('Xuống', () => move(item, 1), { className: 'text', disabled: index === day.items.length - 1 }, `down-${item.id}`),
        button('Xong', () => { openId = null; render(); }, { className: 'text' }))));
  }
  return row;
}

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

function report(error) {
  if (error.status === 401) showLogin(explain(error)); else say(explain(error));
}

async function publish() {
  if (busy) return;
  if (day.date !== vietnamNow().date) { newDay(); return; }
  busy = true;
  renderDock();
  try {
    const saved = await client.publish(content(day), remote.revision);
    busy = false;
    if (!saved) { renderDock(); await resolveConflict(); return; }
    remote.today = saved;
    remote.revision = saved.revision;
    undoState = null;
    localStorage.removeItem(DRAFT_KEY);
    render();
    confirmLive(saved);
  } catch (error) {
    busy = false;
    renderDock();
    report(error);
  }
}

async function resolveConflict() {
  try {
    if (!await client.isAdmin()) { say(NOT_ADMIN); return; }
    remote = await fetchRemote();
    render();
    showBanner('Thực đơn vừa được đổi trên một máy khác.',
      ['Lấy bản mới đó', () => { localStorage.removeItem(DRAFT_KEY); startDay(); }],
      ['Đăng bản của tôi', publish]);
  } catch (error) { report(error); }
}

async function confirmLive(saved) {
  say('Đã lưu. Đang kiểm tra trên trang…');
  const live = await latestMenu(site.supabase, saved.date).catch(() => null);
  if (remote.revision !== saved.revision || isDirty()) return;
  say(live?.date === saved.date && live.revision === saved.revision
    ? 'Khách đã thấy thực đơn mới.' : 'Đã lưu. Mở trang để xem lại giúp nhé.');
}

function startDay() {
  const { date } = vietnamNow();
  const current = remote.today ?? {};
  day = { date, items: withIds(current.items), closed: current.closed, note: current.note };
  undoState = null;
  openId = null;

  let draft = null;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch {}
  if (draft?.day?.date === date) {
    const restore = () => { day = { ...draft.day, items: withIds(draft.day.items) }; render(); };
    if (draft.revision === remote.revision) restore();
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
  } catch (error) { report(error); }
}

function showLogin(message = '') {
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
    if (!await client.isAdmin()) {
      await client.signOut();
      showLogin(NOT_ADMIN);
      return;
    }
    remote = await fetchRemote();
    $('[data-loading]').hidden = true;
    $('[data-editor]').hidden = false;
    $('[data-dock]').hidden = false;
    startDay();
  } catch (error) {
    if (error.status === 401) { showLogin(explain(error)); return; }
    console.error(error);
    $('[data-loading]').replaceChildren(error instanceof TypeError ? 'Không có mạng. ' : `${explain(error)} `,
      button('Thử lại', () => location.reload(), { className: 'text' }));
  }
}

async function signIn() {
  const submit = $('[data-login-button]');
  submit.disabled = true;
  $('[data-login-error]').textContent = '';
  try {
    await client.signIn($('#email').value.trim(), $('#password').value);
    $('#password').value = '';
    await enter();
  } catch (error) {
    $('[data-login-error]').textContent = error instanceof TypeError ? 'Không có mạng. Thử lại sau.' : explain(error);
  } finally { submit.disabled = false; }
}

function bind() {
  $('[data-login]').addEventListener('submit', (event) => {
    event.preventDefault();
    signIn();
  });
  $('[data-logout]').addEventListener('click', async () => {
    await client.signOut();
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
  $('#name').addEventListener('paste', (event) => {
    const lines = event.clipboardData.getData('text').split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim()).map((line) => line.slice(0, 120)).filter(Boolean);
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

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && day && !busy && day.date !== vietnamNow().date) newDay();
  });
}

localStorage.removeItem('com119.token');
bind();
try {
  site = await loadJson('../data/site.json');
  client = adminClient(site.supabase);
  if (client.hasSession()) await enter(); else showLogin();
} catch (error) {
  console.error(error);
  $('[data-loading]').textContent = 'Chưa tải được trang quản lý. Thử tải lại trang.';
}
