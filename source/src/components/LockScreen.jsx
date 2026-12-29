import React, { useEffect, useState } from 'react';
import { PiggyBank, Delete } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { checkPin, setPin, clearPin } from '@/lib/pin';
import { wipeAll } from '@/lib/localDb';

function Dots({ n, len }) {
  return (
    <div className="flex justify-center gap-3 my-6">
      {Array.from({ length: Math.max(len, 4) }, (_, i) => (
        <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 border-white/70 ${i < n ? 'bg-white' : ''}`} />
      ))}
    </div>
  );
}

function Pad({ onDigit, onBack }) {
  return (
    <div className="grid grid-cols-3 gap-3 max-w-[260px] mx-auto">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
        <button key={d} type="button" onClick={() => onDigit(String(d))} className="h-14 rounded-full bg-white/10 text-white text-xl font-medium active:bg-white/25">{d}</button>
      ))}
      <span />
      <button type="button" onClick={() => onDigit('0')} className="h-14 rounded-full bg-white/10 text-white text-xl font-medium active:bg-white/25">0</button>
      <button type="button" onClick={onBack} aria-label="Delete" className="h-14 rounded-full text-white flex items-center justify-center active:bg-white/25"><Delete className="w-6 h-6" /></button>
    </div>
  );
}

const Shell = ({ title, children }) => (
  <div className="fixed inset-0 z-[100] bg-[#0f3d2e] text-white overflow-auto flex flex-col items-center justify-center px-6 py-10">
    <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center mb-3"><PiggyBank className="w-6 h-6" /></div>
    <h1 className="text-lg font-semibold">{title}</h1>
    {children}
  </div>
);

// First run: choose a PIN (4 to 8 digits) and confirm it.
export function SetPinScreen({ onDone }) {
  const [first, setFirst] = useState('');
  const [pin, setPinVal] = useState('');
  const [msg, setMsg] = useState('Choose a PIN of 4 to 8 digits');

  const submit = async () => {
    if (!first) {
      if (pin.length < 4) return setMsg('Use at least 4 digits');
      setFirst(pin); setPinVal(''); setMsg('Enter the same PIN again');
    } else if (pin === first) {
      await setPin(pin);
      onDone();
    } else {
      setFirst(''); setPinVal(''); setMsg('PINs did not match. Choose a PIN again');
    }
  };

  return (
    <Shell title="Protect BudgetFlow">
      <p className="text-sm text-white/80 mt-1 text-center">{msg}</p>
      <Dots n={pin.length} len={pin.length} />
      <Pad onDigit={(d) => pin.length < 8 && setPinVal(pin + d)} onBack={() => setPinVal(pin.slice(0, -1))} />
      <Button onClick={submit} disabled={pin.length < 4} className="mt-6 bg-white text-[#0f3d2e] hover:bg-white/90 w-full max-w-[260px]">
        {first ? 'Confirm PIN' : 'Next'}
      </Button>
    </Shell>
  );
}

export default function LockScreen({ onUnlock }) {
  const [pin, setPinVal] = useState('');
  const [msg, setMsg] = useState('Enter your PIN');
  const [wait, setWait] = useState(0);
  const [forgot, setForgot] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setInterval(() => setWait((w) => (w > 1 ? w - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [wait]);

  const submit = async () => {
    if (pin.length < 4 || wait > 0) return;
    const r = await checkPin(pin);
    setPinVal('');
    if (r.ok) return onUnlock();
    if (r.wait) { setWait(r.wait); setMsg('Too many wrong tries'); }
    else setMsg(`Wrong PIN. ${r.left} ${r.left === 1 ? 'try' : 'tries'} left before a short wait`);
  };

  // Enter the PIN as soon as the last digit is typed (up to 8 digits: press OK).
  const press = (d) => { if (pin.length < 8 && wait === 0) setPinVal(pin + d); };

  if (forgot) {
    return (
      <Shell title="Forgot your PIN?">
        <p className="text-sm text-white/85 mt-3 max-w-sm text-center">
          The PIN cannot be recovered. You can reset the app: this erases all data stored on this phone and removes the PIN.
          You then restore everything from your latest backup file. If you have no backup, the data cannot be brought back.
        </p>
        <p className="text-xs text-white/70 mt-4">Type RESET to confirm</p>
        <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="mt-2 w-48 rounded-md px-3 py-2 text-black text-center" autoCapitalize="characters" />
        <Button
          disabled={confirmText.trim().toUpperCase() !== 'RESET'}
          onClick={async () => { await wipeAll(); clearPin(); window.location.reload(); }}
          className="mt-4 bg-red-600 hover:bg-red-700 text-white w-48"
        >
          Erase and reset
        </Button>
        <button type="button" onClick={() => { setForgot(false); setConfirmText(''); }} className="mt-4 text-sm underline text-white/80">Back</button>
      </Shell>
    );
  }

  return (
    <Shell title="BudgetFlow">
      <p className="text-sm text-white/80 mt-1 text-center min-h-[20px]">{wait > 0 ? `Try again in ${wait}s` : msg}</p>
      <Dots n={pin.length} len={pin.length} />
      <Pad onDigit={press} onBack={() => setPinVal(pin.slice(0, -1))} />
      <Button onClick={submit} disabled={pin.length < 4 || wait > 0} className="mt-6 bg-white text-[#0f3d2e] hover:bg-white/90 w-full max-w-[260px]">Unlock</Button>
      <button type="button" onClick={() => setForgot(true)} className="mt-5 text-sm underline text-white/70">Forgot PIN?</button>
    </Shell>
  );
}
