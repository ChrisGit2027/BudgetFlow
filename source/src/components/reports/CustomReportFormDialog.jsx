import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { categoriesQuery } from '@/lib/periodQueries';
import { CREDIT_CARD_TYPES } from '@/lib/creditCards';
import { MAIN_TYPE_OPTIONS, GROUP_BY_OPTIONS, mainTypeBucket, reportFields, DEFAULT_FIELDS } from '@/lib/customReport';
import CustomReportCategoryPicker from '@/components/reports/CustomReportCategoryPicker';
import CustomReportFieldsEditor from '@/components/reports/CustomReportFieldsEditor';

const EMPTY = {
  name: '',
  date_from: '',
  date_to: '',
  main_types: ['EXPENSES'],
  categories: [],
  group_by: 'month',
  include_upcoming: false,
  card_types: [],
  fields: DEFAULT_FIELDS,
};

// Creates or edits a saved custom report.
export default function CustomReportFormDialog({ open, onOpenChange, report, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { data: categories = [] } = useQuery({ ...categoriesQuery, enabled: open });

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(
      report
        ? {
            name: report.name || '',
            date_from: report.date_from || '',
            date_to: report.date_to || '',
            main_types: report.main_types && report.main_types.length ? report.main_types : ['EXPENSES'],
            categories: report.categories || [],
            group_by: report.group_by || 'month',
            include_upcoming: !!report.include_upcoming,
            card_types: report.card_types || [],
            fields: reportFields(report),
          }
        : EMPTY
    );
  }, [open, report]);

  // Category choices follow the money types picked above.
  const categoryOptions = useMemo(() => {
    const labels = new Set();
    for (const c of categories) {
      if (!form.main_types.includes(mainTypeBucket(c.main_type))) continue;
      const label = (c.subcategory || c.category || '').trim();
      if (label) labels.add(label);
    }
    return [...labels].sort((a, b) => a.localeCompare(b));
  }, [categories, form.main_types]);

  const toggleType = (value) =>
    setForm((f) => ({
      ...f,
      main_types: f.main_types.includes(value)
        ? f.main_types.filter((v) => v !== value)
        : [...f.main_types, value],
    }));

  // 'update' saves over the report being edited, 'copy' saves the same settings
  // as a brand new report and leaves the original untouched.
  async function handleSave(mode = 'update') {
    if (!form.name.trim()) { setError('Give the report a name.'); return; }
    if (!form.date_from || !form.date_to) { setError('Choose a start and end date.'); return; }
    if (form.date_from > form.date_to) { setError('The start date must be before the end date.'); return; }
    if (form.main_types.length === 0) { setError('Choose at least one type of money.'); return; }

    setSaving(true);
    setError('');
    const payload = { ...form, name: form.name.trim() };
    try {
      if (report?.id && mode === 'update') await base44.entities.CustomReport.update(report.id, payload);
      else await base44.entities.CustomReport.create(payload);
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || 'Could not save the report.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base pr-6">{report?.id ? 'Edit custom report' : 'New custom report'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 max-h-[62vh] overflow-y-auto -mx-6 px-6">
          <div className="space-y-1.5">
            <Label htmlFor="cr-name">Report name</Label>
            <Input
              id="cr-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Groceries last quarter"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="cr-from">From</Label>
              <Input
                id="cr-from"
                type="date"
                value={form.date_from}
                onChange={(e) => setForm((f) => ({ ...f, date_from: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-to">To</Label>
              <Input
                id="cr-to"
                type="date"
                value={form.date_to}
                onChange={(e) => setForm((f) => ({ ...f, date_to: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Money types</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {MAIN_TYPE_OPTIONS.map((o) => (
                <div
                  key={o.value}
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleType(o.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleType(o.value); } }}
                  className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 cursor-pointer select-none active:opacity-70"
                >
                  <Checkbox
                    checked={form.main_types.includes(o.value)}
                    onCheckedChange={() => toggleType(o.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="pointer-events-none"
                    tabIndex={-1}
                    aria-label={o.label}
                  />
                  <span className="text-sm">{o.label}</span>
                </div>
              ))}
            </div>
          </div>

          <CustomReportCategoryPicker
            options={categoryOptions}
            selected={form.categories}
            onChange={(categories_) => setForm((f) => ({ ...f, categories: categories_ }))}
          />

          <div className="space-y-1.5">
            <Label>Card type</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {CREDIT_CARD_TYPES.map((t) => {
                const checked = form.card_types.includes(t);
                return (
                  <div key={t} className="flex items-center gap-2">
                    <Checkbox
                      id={`cr-card-${t}`}
                      checked={checked}
                      onCheckedChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          card_types: v
                            ? [...f.card_types, t]
                            : f.card_types.filter((x) => x !== t),
                        }))
                      }
                    />
                    <Label htmlFor={`cr-card-${t}`} className="text-xs font-normal cursor-pointer">{t}</Label>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">None selected means all card types.</p>
          </div>

          <div className="space-y-1.5">
            <Label>Group by</Label>
            <div className="flex gap-2">
              {GROUP_BY_OPTIONS.map((o) => (
                <Button
                  key={o.value}
                  type="button"
                  size="sm"
                  variant={form.group_by === o.value ? 'default' : 'outline'}
                  className="flex-1"
                  onClick={() => setForm((f) => ({ ...f, group_by: o.value }))}
                >
                  {o.label}
                </Button>
              ))}
            </div>
          </div>

          <CustomReportFieldsEditor
            fields={form.fields}
            onChange={(fields) => setForm((f) => ({ ...f, fields }))}
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => setForm((f) => ({ ...f, include_upcoming: !f.include_upcoming }))}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setForm((f) => ({ ...f, include_upcoming: !f.include_upcoming })); } }}
            className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 cursor-pointer select-none active:opacity-70"
          >
            <Checkbox
              checked={form.include_upcoming}
              onCheckedChange={(v) => setForm((f) => ({ ...f, include_upcoming: !!v }))}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-none"
              tabIndex={-1}
              aria-label="Include upcoming transactions"
            />
            <span className="text-sm">Include upcoming transactions</span>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <DialogFooter className="gap-2 flex-wrap">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          {report?.id && (
            <Button variant="outline" onClick={() => handleSave('copy')} disabled={saving}>
              Save as new report
            </Button>
          )}
          <Button onClick={() => handleSave('update')} disabled={saving}>
            {saving ? 'Saving…' : report?.id ? 'Save changes' : 'Save report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}