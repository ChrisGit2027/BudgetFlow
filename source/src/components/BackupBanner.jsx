import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { daysSinceBackup } from '@/lib/backup';

// Monthly reminder: shows when there is no backup yet, or the last one is 30 days old or more.
export default function BackupBanner() {
  const [hidden, setHidden] = useState(false);
  const days = daysSinceBackup();
  if (hidden || (days !== null && days < 30)) return null;
  return (
    <div className="bg-amber-100 border-b border-amber-300 text-amber-950 text-xs px-4 py-2 flex items-center justify-between gap-3">
      <span>{days === null ? 'No backup yet.' : `Last backup was ${days} days ago.`} Your data lives only on this phone.</span>
      <span className="flex items-center gap-3 shrink-0">
        <Link to="/my-data" className="font-semibold underline">Back up now</Link>
        <button type="button" onClick={() => setHidden(true)} aria-label="Dismiss" className="text-base leading-none">×</button>
      </span>
    </div>
  );
}
