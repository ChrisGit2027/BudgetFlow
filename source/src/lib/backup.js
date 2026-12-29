import { exportAll, replaceAll, ENTITIES } from '@/lib/localDb';

const LAST = 'bf3-last-backup';
export const lastBackup = () => localStorage.getItem(LAST);
export const daysSinceBackup = () => {
  const t = lastBackup();
  return t ? Math.floor((Date.now() - new Date(t).getTime()) / 86400000) : null;
};

export function backupFileName() {
  return `BudgetFlow-backup-${new Date().toISOString().slice(0, 10)}.json`;
}

export async function makeBackupFile() {
  const data = await exportAll();
  return new File([JSON.stringify(data)], backupFileName(), { type: 'application/json' });
}

export function markBackedUp() {
  localStorage.setItem(LAST, new Date().toISOString());
}

export async function downloadBackup() {
  const file = await makeBackupFile();
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  markBackedUp();
  return file.name;
}

// Opens the phone's share sheet so the file can go straight to Google Drive.
export async function shareBackup() {
  const file = await makeBackupFile();
  if (!navigator.canShare || !navigator.canShare({ files: [file] })) return false;
  await navigator.share({ files: [file], title: 'BudgetFlow backup' });
  markBackedUp();
  return true;
}

// Reads and checks a backup file. Returns a summary without changing anything.
export async function readBackup(file) {
  let json;
  try { json = JSON.parse(await file.text()); } catch { throw new Error('This file is not a valid BudgetFlow backup.'); }
  if (!json || json.app !== 'BudgetFlow' || !json.entities) throw new Error('This file is not a BudgetFlow backup.');
  const counts = {};
  for (const name of ENTITIES) {
    const rows = json.entities[name] || [];
    if (!Array.isArray(rows)) throw new Error(`Backup is damaged (${name}).`);
    counts[name] = rows.length;
  }
  if (!counts.Transaction && !counts.Budget && !counts.Category) throw new Error('This backup contains no data.');
  return { json, counts, exportedAt: json.exported_at };
}

export async function restoreBackup(json) {
  await replaceAll(json.entities, json.settings || {});
  markBackedUp();
}
