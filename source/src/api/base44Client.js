// Local stand-in for the old Base44 client. Same method names, but everything runs on the phone.
import { loadAll, writeRows, subscribe, newId, getMeta, setMeta } from '@/lib/localDb';

function matches(row, query = {}) {
  return Object.entries(query).every(([field, cond]) => {
    const v = row[field];
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      return Object.entries(cond).every(([op, x]) => {
        switch (op) {
          case '$in': return x.includes(v);
          case '$nin': return !x.includes(v);
          case '$ne': return v !== x;
          case '$gt': return v > x;
          case '$gte': return v >= x;
          case '$lt': return v < x;
          case '$lte': return v <= x;
          default: return true;
        }
      });
    }
    return v === cond;
  });
}

function sortRows(rows, sort) {
  if (!sort) return rows;
  const desc = sort.startsWith('-');
  const key = desc ? sort.slice(1) : sort;
  return [...rows].sort((a, b) => {
    const x = a[key], y = b[key];
    if (x === y) return 0;
    if (x === undefined || x === null) return 1;
    if (y === undefined || y === null) return -1;
    return (x < y ? -1 : 1) * (desc ? -1 : 1);
  });
}

// Callers use the result both as a plain array and as { items }, so it is both.
function result(rows) {
  const out = [...rows];
  out.items = out;
  return out;
}

function entityApi(name) {
  const find = async (query, opts = {}) => {
    let rows = (await loadAll(name)).filter((r) => matches(r, query));
    rows = sortRows(rows, opts.sort);
    if (opts.skip) rows = rows.slice(opts.skip);
    if (opts.limit) rows = rows.slice(0, opts.limit);
    return result(rows);
  };
  const stamp = (data) => {
    const now = new Date().toISOString();
    return { ...data, id: data.id || newId(), created_date: data.created_date || now, updated_date: now };
  };
  return {
    filter: (query = {}, opts = {}) => find(query, typeof opts === 'string' ? { sort: opts } : opts),
    list: (opts = {}) => find({}, typeof opts === 'string' ? { sort: opts } : opts),
    count: async (query = {}) => (await loadAll(name)).filter((r) => matches(r, query)).length,
    get: async (id) => (await loadAll(name)).find((r) => r.id === id) || null,
    create: async (data) => { const row = stamp(data); await writeRows(name, [row]); return row; },
    bulkCreate: async (list) => { const rows = list.map(stamp); await writeRows(name, rows); return rows; },
    update: async (id, data) => {
      const cur = (await loadAll(name)).find((r) => r.id === id);
      if (!cur) throw new Error(`${name} ${id} not found`);
      const row = { ...cur, ...data, id, updated_date: new Date().toISOString() };
      await writeRows(name, [row]);
      return row;
    },
    bulkUpdate: async (list) => {
      const all = await loadAll(name);
      const rows = list.map((u) => {
        const cur = all.find((r) => r.id === u.id);
        return cur ? { ...cur, ...u, updated_date: new Date().toISOString() } : null;
      }).filter(Boolean);
      await writeRows(name, rows);
      return rows;
    },
    delete: async (id) => { await writeRows(name, [], [id]); return { id }; },
    deleteMany: async (query = {}) => {
      const ids = (await loadAll(name)).filter((r) => matches(r, query)).map((r) => r.id);
      await writeRows(name, [], ids);
      return { deleted: ids.length };
    },
    subscribe: (cb) => subscribe(name, cb),
  };
}

const entities = new Proxy({}, { get: (t, name) => (t[name] ||= entityApi(String(name))) });

export const base44 = {
  entities,
  auth: {
    // Single local user; only the saved Money Calculator balances live here.
    me: async () => ({ id: 'local', role: 'admin', ...(await getMeta('settings', {})) }),
    updateMe: async (patch) => {
      const cur = await getMeta('settings', {});
      await setMeta('settings', { ...cur, ...patch });
      return { id: 'local', ...cur, ...patch };
    },
  },
};
