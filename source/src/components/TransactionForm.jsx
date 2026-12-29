import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { base44 } from '@/api/base44Client';
import { CREDIT_CARD_TYPES } from '@/lib/creditCards';
import { todayLocalISO } from '@/lib/transactionDates';

const MAIN_TYPES = ['INCOME', 'SAVINGS', 'INVESTMENTS', 'EXPENSES', 'DEBTS'];

const DEFAULTS_BY_TYPE = {
  EXPENSES: { category: 'FOOD', subcategory: 'Food & Drinks' },
  INCOME: { category: 'MAIN INCOME', subcategory: 'Payroll' },
  SAVINGS: { category: 'Funds', subcategory: '' },
  INVESTMENTS: { category: 'PORTFOLIOS', subcategory: '' },
};
function defaultsFor(mainType) {
  return DEFAULTS_BY_TYPE[mainType] || { category: '', subcategory: '' };
}

const DRAFT_KEY = 'budgetflow:add-transaction-draft';

function emptyForm() {
  return {
    date: todayLocalISO(),
    amount: '',
    main_type: 'EXPENSES',
    ...defaultsFor('EXPENSES'),
    description: '',
    is_credit_card: false,
    wolt_order: false,
    credit_card_type: '',
  };
}

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeDraft(data) {
  try {
    if (data) localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // storage unavailable — ignore
  }
}

export default function TransactionForm({ open, onOpenChange, transaction, onSaved, defaultMonth, defaultYear, initialValues, hideDelete }) {
  const isEdit = !!transaction;
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const amountRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setForm({
        date: transaction.date || todayLocalISO(),
        amount: Number.isFinite(Number(transaction.amount)) ? Number(transaction.amount).toFixed(2) : '',
        main_type: transaction.main_type || 'EXPENSES',
        category: transaction.category || '',
        subcategory: transaction.subcategory || '',
        description: transaction.description || '',
        is_credit_card: !!transaction.is_credit_card,
        wolt_order: !!transaction.wolt_order,
        credit_card_type: transaction.credit_card_type || '',
      });
      return;
    }
    setForm({ ...emptyForm(), ...(initialValues || readDraft() || {}) });
  }, [transaction, open, initialValues]);

  // Put the cursor in the amount field as soon as the dialog opens; when editing,
  // select the existing amount so it can be typed over straight away.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const el = amountRef.current;
      if (!el) return;
      el.focus();
      if (isEdit) el.select();
    }, 100);
    return () => clearTimeout(t);
  }, [open, isEdit]);

  // Keep the unsaved "Add Transaction" draft so it survives closing the dialog
  // and reloading the page.
  useEffect(() => {
    if (!open || isEdit || initialValues) return;
    writeDraft(form);
  }, [open, isEdit, form, initialValues]);

  // Categories come from Setup > Categories, so the dropdowns are refetched every
  // time the form opens instead of trusting a cached copy.
  const { data: categoryDefs = [] } = useQuery({
    queryKey: ['categories-all'],
    queryFn: () => base44.entities.Category.filter({}),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
  const activeDefs = categoryDefs.filter((d) => d.active !== false);

  const categoryOptions = useMemo(() => {
    const set = new Set();
    activeDefs.forEach((d) => {
      if ((d.main_type || '').toUpperCase() === (form.main_type || '').toUpperCase() && d.category) set.add(d.category);
    });
    return [...set].sort();
  }, [activeDefs, form.main_type]);

  const subOptions = useMemo(() => {
    const set = new Set();
    activeDefs.forEach((d) => {
      if ((d.main_type || '').toUpperCase() === (form.main_type || '').toUpperCase() && d.category === form.category && d.subcategory) set.add(d.subcategory);
    });
    return [...set].sort();
  }, [activeDefs, form.main_type, form.category]);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  // Saves the form, optionally changing the transaction status:
  // 'upcoming' = listed in the Dashboard upcoming transactions,
  // 'completed' = a normal recorded transaction.
  async function save(status) {
    const d = new Date(form.date);
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    const payload = {
      date: form.date,
      amount: parseFloat(form.amount),
      main_type: form.main_type,
      category: form.category,
      subcategory: form.subcategory,
      description: form.description,
      month,
      year,
      is_credit_card: form.is_credit_card,
      wolt_order: form.wolt_order,
      credit_card_type: form.is_credit_card ? form.credit_card_type : '',
      status: status || transaction?.status || 'completed',
    };
    setSaving(true);
    try {
      if (isEdit) {
        await base44.entities.Transaction.update(transaction.id, payload);
      } else {
        await base44.entities.Transaction.create(payload);
        writeDraft(null);
      }
      onSaved();
    } catch (err) {
      alert('Error saving: ' + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!transaction) return;
    setConfirmDelete(false);
    setDeleting(true);
    try {
      await base44.entities.Transaction.delete(transaction.id);
      onSaved();
    } catch (err) {
      alert('Error deleting: ' + err.message);
    } finally {
      setDeleting(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    save(null);
  }

  return (
    <>
    <Dialog open={open} onOpenChange={(v) => { if (!v) setConfirmDelete(false); onOpenChange(v); }}>
      <DialogContent
        className="max-h-[95dvh] overflow-y-auto gap-2 p-3 sm:p-5"
        style={{ paddingTop: '0.75rem', paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)' }}
      >
        <DialogHeader>
          <DialogTitle className="text-base">{isEdit || initialValues ? 'Edit Transaction' : 'Add Transaction'}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="space-y-2"
          onFocus={(e) => {
            // On mobile the keyboard covers the lower half — bring the focused
            // field into view inside the scrollable dialog instead.
            const el = e.target;
            if (el.tagName !== 'INPUT') return;
            setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="date" className="text-xs">Date</Label>
              <Input id="date" className="h-8" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="amount" className="text-xs">Amount (€)</Label>
              <Input
                id="amount"
                ref={amountRef}
                className="h-8"
                type="number"
                step="0.01"
                inputMode="decimal"
                value={form.amount}
                onChange={(e) => set('amount', e.target.value)}
                onBlur={(e) => {
                  const v = e.target.value;
                  if (v === '' || !Number.isFinite(Number(v))) return;
                  set('amount', Number(v).toFixed(2));
                }}
                required
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="main_type" className="text-xs">Main Type</Label>
            <select
              id="main_type"
              value={form.main_type}
              onChange={(e) => { const d = defaultsFor(e.target.value); set('main_type', e.target.value); set('category', d.category); set('subcategory', d.subcategory); }}
              className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              {MAIN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Select value={form.category} onValueChange={(v) => { set('category', v); set('subcategory', ''); }}>
                <SelectTrigger className="w-full h-8"><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  {form.category && !categoryOptions.includes(form.category) && (
                    <SelectItem value={form.category}>{form.category}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Subcategory</Label>
              <Select value={form.subcategory || '__none__'} onValueChange={(v) => set('subcategory', v === '__none__' ? '' : v)}>
                <SelectTrigger className="w-full h-8"><SelectValue placeholder="Select subcategory" /></SelectTrigger>
                <SelectContent className="max-h-[45vh]">
                  <SelectItem value="__none__" className="py-1 text-xs">(none)</SelectItem>
                  {subOptions.map((s) => <SelectItem key={s} value={s} className="py-1 text-xs">{s}</SelectItem>)}
                  {form.subcategory && !subOptions.includes(form.subcategory) && (
                    <SelectItem value={form.subcategory} className="py-1 text-xs">{form.subcategory}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="description" className="text-xs">Description</Label>
            <Input id="description" className="h-8" value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2">
              <Checkbox id="wolt" checked={form.wolt_order} onCheckedChange={(v) => set('wolt_order', !!v)} />
              <Label htmlFor="wolt" className="text-xs font-normal cursor-pointer">Wolt order</Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="cc" checked={form.is_credit_card} onCheckedChange={(v) => { set('is_credit_card', !!v); if (!v) set('credit_card_type', ''); }} />
              <Label htmlFor="cc" className="text-xs font-normal cursor-pointer">Credit card</Label>
            </div>
          </div>
          {form.is_credit_card && (
            <div className="space-y-1">
              <Label className="text-xs">Credit Card Type</Label>
              <Select value={form.credit_card_type || '__none__'} onValueChange={(v) => set('credit_card_type', v === '__none__' ? '' : v)}>
                <SelectTrigger className="w-full h-8"><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">(none)</SelectItem>
                  {CREDIT_CARD_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <DialogFooter className="grid grid-cols-2 gap-2 p-0 pt-1 sm:flex-row">
            <Button
              type="submit"
              className={`h-8 w-full bg-emerald-800 text-white hover:bg-emerald-900 ${isEdit && !hideDelete ? 'col-span-2 sm:col-span-1' : ''}`}
              disabled={saving || deleting || !form.amount}
            >
              {saving ? 'Saving…' : isEdit || initialValues ? 'Update' : 'Save'}
            </Button>
            {isEdit && !hideDelete && (
              <Button
                type="button"
                variant="outline"
                className="h-8 w-full border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800"
                disabled={saving || deleting}
                onClick={() => setConfirmDelete(true)}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </Button>
            )}
            <Button type="button" variant="outline" className="h-8 w-full" onClick={() => onOpenChange(false)}>Cancel</Button>
          </DialogFooter>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-8 whitespace-normal px-2 py-1.5 text-[11px] leading-tight bg-gray-700 text-white border-gray-700 hover:bg-gray-800 hover:text-white"
              disabled={saving || !form.amount}
              onClick={() => save('upcoming')}
            >
              Save as Upcoming Transaction
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-8 whitespace-normal px-2 py-1.5 text-[11px] leading-tight bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200 hover:text-emerald-900"
              disabled={saving || !form.amount}
              onClick={() => save('completed')}
            >
              Mark as Completed
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes it from the app permanently. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-rose-600 text-white hover:bg-rose-700"
            onClick={remove}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}