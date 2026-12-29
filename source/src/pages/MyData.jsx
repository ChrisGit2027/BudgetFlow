import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { downloadBackup, shareBackup, readBackup, restoreBackup, lastBackup } from '@/lib/backup';

export function RestoreCard({ onRestored, title = 'Restore from backup', description }) {
  const input = useRef(null);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try { setPending(await readBackup(file)); } catch (err) { setPending(null); setError(err.message); }
  };
  const confirm = async () => {
    setBusy(true);
    try { await restoreBackup(pending.json); setPending(null); onRestored?.(); } catch (err) { setError(err.message || 'Restore failed.'); }
    setBusy(false);
  };
  const c = pending?.counts || {};

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description || 'Choose a backup file. This replaces everything currently stored on this phone.'}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <input ref={input} type="file" accept=".json,application/json" className="hidden" onChange={pick} />
        <Button variant="outline" onClick={() => input.current?.click()}>Choose backup file</Button>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {pending && (
          <div className="rounded-md border p-3 text-sm space-y-2">
            <p className="font-medium">This file contains</p>
            <p>{c.Transaction} transactions, {c.Budget} budget lines, {c.Category} categories, {c.Capital} capital entries{c.DailyBudget ? `, ${c.DailyBudget} daily budget days` : ''}{c.CustomReport ? `, ${c.CustomReport} custom reports` : ''}.</p>
            {pending.exportedAt && <p className="text-muted-foreground">Saved on {new Date(pending.exportedAt).toLocaleString()}</p>}
            <div className="flex gap-2">
              <Button onClick={confirm} disabled={busy}>{busy ? 'Restoring...' : 'Replace data with this file'}</Button>
              <Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function MyData() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState('');
  const last = lastBackup();
  const [, force] = useState(0);

  const doDownload = async () => { const n = await downloadBackup(); setMsg(`Saved ${n} to your Downloads folder.`); force((x) => x + 1); };
  const doShare = async () => {
    try {
      const ok = await shareBackup();
      setMsg(ok ? 'Backup shared.' : 'Sharing is not available here. Use Download instead.');
      force((x) => x + 1);
    } catch { /* share cancelled */ }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="font-heading text-xl font-semibold">My data</h2>
        <p className="text-sm text-muted-foreground mt-1">Your data is stored only on this phone. Back it up once a month and keep a copy in Google Drive.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Back up</CardTitle>
          <CardDescription>{last ? `Last backup: ${new Date(last).toLocaleString()}` : 'No backup made yet.'}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={doDownload}>Download backup file</Button>
          <Button variant="outline" onClick={doShare}>Share / send to Drive</Button>
        </CardContent>
        {msg && <p className="px-6 pb-4 text-sm text-green-700">{msg}</p>}
      </Card>
      <RestoreCard onRestored={() => { qc.clear(); window.location.assign(import.meta.env.BASE_URL); }} />
    </div>
  );
}
