import React, { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { CheckCircle2, ArrowDown, ArrowUp, Calculator } from 'lucide-react';
import { openCalculatorWindow } from '@/lib/openCalculatorWindow';

const FIELDS = ['BOC Direct', 'BOC IntVisa', 'Revolut', 'Cash'];
const STORAGE_KEY = 'moneyCalculatorValues';

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function twoDecimals(value) {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n.toFixed(2) : '';
}

function normalize(obj) {
  return Object.fromEntries(FIELDS.map((f) => [f, obj && obj[f] != null ? String(obj[f]) : '']));
}

function loadLocal() {
  try {
    return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
  } catch {
    return normalize({});
  }
}

function cacheLocally(values) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
  } catch {
    // storage unavailable, server copy still saves
  }
}

async function saveToProfile(values) {
  await base44.auth.updateMe({ money_calculator: values });
}

export default function MoneyCalculatorDialog({ open, onOpenChange, availableMoney }) {
  const [values, setValues] = useState(loadLocal);
  const [difference, setDifference] = useState(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [focused, setFocused] = useState(null);
  const saveTimer = useRef(null);

  const handleCompare = () => {
    setDifference(Math.round((sum - availableMoney) * 100) / 100);
    setResultOpen(true);
  };

  // Load the last saved balances from the user's profile each time it opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    base44.auth
      .me()
      .then((me) => {
        if (cancelled || !me || !me.money_calculator) return;
        const next = normalize(me.money_calculator);
        setValues(next);
        cacheLocally(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => () => clearTimeout(saveTimer.current), []);

  const sum = FIELDS.reduce((s, f) => s + (parseFloat(values[f]) || 0), 0);

  const handleChange = (field, value) => {
    const next = { ...values, [field]: value };
    setValues(next);
    setDifference(null);
    cacheLocally(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveToProfile(next).catch(() => {});
    }, 600);
  };

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen) {
      clearTimeout(saveTimer.current);
      cacheLocally(values);
      saveToProfile(values).catch(() => {});
    }
    onOpenChange(nextOpen);
  };

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Money Calculator</DialogTitle>
          <DialogDescription>Enter your balances to see what you actually have.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          {FIELDS.map((field) => (
            <div key={field} className="space-y-1">
              <Label htmlFor={`mc-${field}`} className="text-[11px]">{field}</Label>
              <div className="flex items-center h-8 w-full rounded-md border border-input bg-transparent px-2 shadow-sm focus-within:ring-1 focus-within:ring-ring">
                <span className="text-sm text-foreground">€</span>
                <input
                  id={`mc-${field}`}
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={focused === field ? values[field] : twoDecimals(values[field])}
                  onChange={(e) => handleChange(field, e.target.value.replace(/[^\d.]/g, ''))}
                  onFocus={() => setFocused(field)}
                  onBlur={() => {
                    setFocused(null);
                    const n = parseFloat(values[field]);
                    if (Number.isFinite(n)) handleChange(field, n.toFixed(2));
                  }}
                  className="flex-1 min-w-0 h-full bg-transparent pl-1 text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-end justify-between gap-3 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleCompare}
            >
              Compare
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={openCalculatorWindow}
            >
              <Calculator className="w-3.5 h-3.5 mr-1" />
              Calculator
            </Button>
          </div>
          <div className="text-right">
            <div className="text-lg font-heading font-semibold text-emerald-600">{eur(sum)}</div>
            {difference !== null && (
              <div
                className={`text-xs font-medium ${
                  difference === 0
                    ? 'text-blue-600'
                    : difference > 0
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                }`}
              >
                {difference === 0
                  ? 'No difference'
                  : `Difference: ${difference > 0 ? '+' : '−'}${eur(Math.abs(difference))}`}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog open={resultOpen} onOpenChange={setResultOpen}>
      <DialogContent className="sm:max-w-xs">
        {difference === 0 ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircle2 className="w-14 h-14 text-emerald-600" />
            <p className="text-base font-medium">No difference</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            {difference > 0 ? (
              <ArrowUp className="w-14 h-14 text-rose-600" strokeWidth={3} />
            ) : (
              <ArrowDown className="w-14 h-14 text-rose-600" strokeWidth={3} />
            )}
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-heading font-semibold text-rose-600">{eur(Math.abs(difference))}</span>
              <span className="text-sm font-medium text-muted-foreground">{difference > 0 ? 'Over' : 'Under'}</span>
            </div>
          </div>
        )}
        <Button
          className="w-full bg-emerald-800 text-white hover:bg-emerald-900"
          onClick={() => setResultOpen(false)}
        >
          Close
        </Button>
      </DialogContent>
    </Dialog>
    </>
  );
}