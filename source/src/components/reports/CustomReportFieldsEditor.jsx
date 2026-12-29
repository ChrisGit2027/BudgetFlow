import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';
import { FIELD_OPTIONS } from '@/lib/customReport';

// The report's columns: rename any of them, remove one, or add a column that
// isn't shown yet. At least one column always stays.
export default function CustomReportFieldsEditor({ fields, onChange }) {
  const remaining = FIELD_OPTIONS.filter((o) => !fields.some((f) => f.key === o.key));

  const rename = (key, label) => onChange(fields.map((f) => (f.key === key ? { ...f, label } : f)));
  const remove = (key) => onChange(fields.filter((f) => f.key !== key));
  const add = (option) => onChange([...fields, { key: option.key, label: option.label }]);

  return (
    <div className="space-y-2">
      <Label>Columns</Label>
      <div className="space-y-1.5">
        {fields.map((f) => (
          <div key={f.key} className="flex items-center gap-1.5">
            <Input
              value={f.label}
              onChange={(e) => rename(f.key, e.target.value)}
              className="h-8 text-sm"
              aria-label={`Name for the ${f.key} column`}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => remove(f.key)}
              disabled={fields.length === 1}
              aria-label={`Remove ${f.label} column`}
              className="h-8 w-8 p-0 shrink-0 text-muted-foreground"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        ))}
      </div>
      {remaining.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {remaining.map((o) => (
            <Button
              key={o.key}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => add(o)}
              className="h-7 px-2 text-xs"
            >
              <Plus className="w-3 h-3 mr-1" />{o.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}