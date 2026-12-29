import React, { useState, useEffect } from 'react';
import { FIXED_LABEL } from '@/lib/labels';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { fixedKey } from '@/lib/fixed';

const MASTER_TYPES = ['INCOME', 'SAVINGS', 'INVESTMENTS', 'EXPENSES', 'DEBTS'];
const DUE_DAY_TYPES = ['INCOME', 'SAVINGS', 'INVESTMENTS', 'EXPENSES'];

function emptyForm() {
  return { main_type: 'EXPENSES', category: '', subcategory: '', active: true, is_standard: false, due_day: null, amount: '' };
}

export default function AddCategoryDialog({ open, onOpenChange, category, year, onSaved }) {
  const qc = useQueryClient();
  const isEdit = !!category;
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) return;
    if (category) {
      setForm({
        main_type: category.main_type || 'EXPENSES',
        category: category.category || '',
        subcategory: category.subcategory || '',
        active: category.active !== false,
        is_standard: category.is_standard === true,
        due_day: category.due_day ?? null,
        amount: '',
      });
    } else {
      setForm(emptyForm());
    }
  }, [category, open]);

  function set(k, v) { setForm((f) => ({ ...f, [k]: v })); }

  async function handleSubmit(e) {
    e.preventDefault();
    const payload = {
      main_type: form.main_type,
      category: form.category.trim().toUpperCase(),
      subcategory: form.subcategory.trim(),
      active: form.active,
      is_standard: form.is_standard === true,
    };
    if (DUE_DAY_TYPES.includes(form.main_type)) payload.due_day = form.due_day || null;

    const amount = parseFloat(form.amount);
    setSaving(true);
    try {
      if (isEdit) {
        await base44.entities.Category.update(category.id, payload);
        // Carry a rename over to the budget lines shown in Setup > Budgets.
        const oldKey = fixedKey(category.main_type, category.category, category.subcategory);
        const newKey = fixedKey(payload.main_type, payload.category, payload.subcategory);
        if (oldKey !== newKey) {
          const rows = await base44.entities.Budget.filter({ main_type: category.main_type });
          const matches = rows.filter((b) => fixedKey(b.main_type, b.category, b.subcategory) === oldKey);
          if (matches.length > 0) {
            await base44.entities.Budget.bulkUpdate(matches.map((b) => ({
              id: b.id,
              main_type: payload.main_type,
              category: payload.category,
              subcategory: payload.subcategory,
            })));
          }
        }
      } else {
        // Keep one record per (main type, category, subcategory).
        const newKey = fixedKey(payload.main_type, payload.category, payload.subcategory);
        const siblings = await base44.entities.Category.filter({ main_type: payload.main_type });
        const exists = siblings.some((c) => fixedKey(c.main_type, c.category, c.subcategory) === newKey);
        if (!exists) {
          await base44.entities.Category.create(payload);
        }
        if (!isNaN(amount) && amount !== 0) {
          await base44.entities.Budget.create({
            main_type: payload.main_type,
            category: payload.category,
            subcategory: payload.subcategory,
            month: 1,
            year,
            amount,
            is_standard: payload.is_standard,
          });
        }
      }
      qc.invalidateQueries({ queryKey: ['categories-all'] });
      qc.invalidateQueries({ queryKey: ['budgets'] });
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Category' : 'Add New Category'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Master Category</Label>
            <Select value={form.main_type} onValueChange={(v) => set('main_type', v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MASTER_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat">Category</Label>
            <Input id="cat" value={form.category} onChange={(e) => set('category', e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub">Subcategory (optional)</Label>
            <Input id="sub" value={form.subcategory} onChange={(e) => set('subcategory', e.target.value)} />
          </div>
          {DUE_DAY_TYPES.includes(form.main_type) && (
            <div className="space-y-1.5">
              <Label>Due Day (optional)</Label>
              <Select
                value={form.due_day ? String(form.due_day) : 'none'}
                onValueChange={(v) => set('due_day', v === 'none' ? null : Number(v))}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder="Select day" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No due date</SelectItem>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <SelectItem key={d} value={String(d)}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {!isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="amt">January budget (€)</Label>
              <Input id="amt" type="number" step="0.01" inputMode="decimal" value={form.amount} onChange={(e) => set('amount', e.target.value)} />
              <p className="text-xs text-muted-foreground">You can set other months in the budget grid after adding.</p>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Checkbox id="std" checked={form.is_standard === true} onCheckedChange={(v) => set('is_standard', !!v)} />
            <Label htmlFor="std" className="text-sm font-normal cursor-pointer">{FIXED_LABEL}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="active" checked={form.active} onCheckedChange={(v) => set('active', !!v)} />
            <Label htmlFor="active" className="text-sm font-normal cursor-pointer">Active</Label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : isEdit ? 'Save' : 'Add'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}