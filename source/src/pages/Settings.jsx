import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Home as HomeIcon, Lock } from 'lucide-react';
import { checkPin, setPin } from '@/lib/pin';

export default function Settings() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState('');
  const change = async () => {
    if (!/^\d{4,8}$/.test(next)) return setMsg('The new PIN must be 4 to 8 digits.');
    const r = await checkPin(cur);
    if (!r.ok) return setMsg(r.wait ? `Too many tries. Wait ${r.wait}s.` : 'Current PIN is wrong.');
    await setPin(next);
    setCur(''); setNext(''); setMsg('PIN changed.');
  };
  return (
    <div className="max-w-2xl space-y-4">
      <h2 className="font-heading text-xl font-semibold">Settings</h2>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lock</CardTitle>
          <CardDescription>The app locks by itself after 1 minute in the background.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" onClick={() => window.dispatchEvent(new Event('bf-lock'))}><Lock className="w-4 h-4 mr-1" />Lock now</Button>
          <div className="grid gap-2 max-w-xs">
            <input type="password" inputMode="numeric" maxLength={8} placeholder="Current PIN" value={cur} onChange={(e) => setCur(e.target.value.replace(/\D/g, ''))} className="rounded-md border px-3 py-2 text-sm" />
            <input type="password" inputMode="numeric" maxLength={8} placeholder="New PIN (4-8 digits)" value={next} onChange={(e) => setNext(e.target.value.replace(/\D/g, ''))} className="rounded-md border px-3 py-2 text-sm" />
            <Button onClick={change}>Change PIN</Button>
            {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
          </div>
        </CardContent>
      </Card>
      <Button asChild variant="outline"><Link to="/dashboard"><HomeIcon className="w-4 h-4 mr-1" />Back to home</Link></Button>
    </div>
  );
}
