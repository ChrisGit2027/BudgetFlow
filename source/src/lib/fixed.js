const norm = (v) => (v || '').trim().toUpperCase();

export function fixedKey(mainType, category, subcategory) {
  return `${norm(mainType)}||${norm(category)}||${norm(subcategory)}`;
}

// The Categories tab is the source of truth for the Fixed flag, so budget
// lines follow whatever their category/subcategory is marked as there.
export function buildFixedMap(categories = []) {
  const map = new Map();
  for (const c of categories) {
    if (!c) continue;
    map.set(fixedKey(c.main_type, c.category, c.subcategory), c.is_standard === true);
  }
  return map;
}

// Falls back to the line's own flag when its category isn't defined.
export function isFixed(line, map) {
  if (!map || map.size === 0) return Boolean(line.is_standard);
  const key = fixedKey(line.main_type, line.category, line.subcategory);
  if (map.has(key)) return map.get(key);
  if (line.subcategory) {
    const categoryKey = fixedKey(line.main_type, line.category, '');
    if (map.has(categoryKey)) return map.get(categoryKey);
  }
  return Boolean(line.is_standard);
}