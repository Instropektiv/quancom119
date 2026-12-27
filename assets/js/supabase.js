const SESSION_KEY = 'com119.session';
const MENU_COLUMNS = 'menu_date,items,closed,note,revision,updated_at';

const toMenu = (row) => row && {
  date: row.menu_date,
  items: row.items,
  closed: row.closed,
  note: row.note ?? '',
  revision: row.revision,
  updatedAt: row.updated_at,
};

async function request({ url, publishableKey }, path, { method = 'GET', body, token, headers } = {}) {
  const response = await fetch(url + path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout?.(20_000),
    headers: {
      apikey: publishableKey,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  }).catch((error) => { throw error.name === 'TimeoutError' ? new TypeError('Quá thời gian chờ') : error; });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(data?.message ?? data?.msg ?? `Lỗi ${response.status}`), {
      status: response.status,
      code: data?.error_code ?? data?.code,
    });
  }
  return data;
}

export async function latestMenu(config, today) {
  const rows = await request(config, `/rest/v1/menus?select=${MENU_COLUMNS}&published=is.true&menu_date=lte.${today}&order=menu_date.desc&limit=1`);
  return toMenu(rows[0]);
}

export function adminClient(config) {
  const read = () => {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
  };
  const forget = () => localStorage.removeItem(SESSION_KEY);
  const remember = (data) => {
    const session = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  };

  async function renew(expired) {
    const work = async () => {
      const session = read();
      if (!session) throw Object.assign(new Error('Chưa đăng nhập'), { status: 401 });
      if (session.accessToken !== expired) return session;
      try {
        return remember(await request(config, '/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refreshToken } }));
      } catch (error) {
        if ([400, 401, 403].includes(error.status)) { forget(); error.status = 401; }
        throw error;
      }
    };
    return navigator.locks ? navigator.locks.request(SESSION_KEY, work) : work();
  }

  async function authorized(path, options) {
    let session = read();
    if (!session) throw Object.assign(new Error('Chưa đăng nhập'), { status: 401 });
    if (session.expiresAt - Date.now() < 60_000) session = await renew(session.accessToken);
    try {
      return await request(config, path, { ...options, token: session.accessToken });
    } catch (error) {
      if (error.status !== 401) throw error;
      session = await renew(session.accessToken);
      return request(config, path, { ...options, token: session.accessToken });
    }
  }

  return {
    hasSession: () => Boolean(read()),

    async signIn(email, password) {
      remember(await request(config, '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }));
    },

    async signOut() {
      const session = read();
      forget();
      if (session) await request(config, '/auth/v1/logout?scope=local', { method: 'POST', token: session.accessToken }).catch(() => {});
    },

    async isAdmin() {
      return (await authorized('/rest/v1/admins?select=user_id&limit=1')).length > 0;
    },

    async menus(today, limit) {
      return (await authorized(`/rest/v1/menus?select=${MENU_COLUMNS}&menu_date=lte.${today}&order=menu_date.desc&limit=${limit}`)).map(toMenu);
    },

    async publish({ date, items, closed = false, note = '' }, revision) {
      const values = { items, closed, note: note || null, published: true };
      const options = { headers: { Prefer: 'return=representation' } };
      try {
        const rows = revision
          ? await authorized(`/rest/v1/menus?select=${MENU_COLUMNS}&menu_date=eq.${date}&revision=eq.${revision}`, { ...options, method: 'PATCH', body: values })
          : await authorized(`/rest/v1/menus?select=${MENU_COLUMNS}`, { ...options, method: 'POST', body: { menu_date: date, ...values } });
        return toMenu(rows[0]);
      } catch (error) {
        if (error.code === '23505') return undefined;
        throw error;
      }
    },
  };
}
