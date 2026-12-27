// Dùng chung cho trang khách xem và trang quản lý.

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child != null));
  return node;
}

export const amount = (value) => new Intl.NumberFormat('vi-VN').format(value);
export const money = (value) => `${amount(value)}đ`;

// Giờ Việt Nam, dù khách mở trang từ đâu.
export function vietnamNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date()).map((part) => [part.type, part.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

// "2026-12-27" → "Chủ Nhật, 27 tháng 12"
export function dateLabel(date) {
  const day = new Date(`${date}T00:00:00Z`);
  const weekday = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][day.getUTCDay()];
  return `${weekday}, ${day.getUTCDate()} tháng ${day.getUTCMonth() + 1}`;
}

export const timeLabel = (iso) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

// Món không ghi giá thì lấy giá chung trong site.json. Giá null: không hiện giá.
export const priceOf = (item, key, site) => (item[key] === undefined ? site.prices[key] : item[key]);

export async function loadJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}
