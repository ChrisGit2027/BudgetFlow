import React, { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

// Optional category filter for a custom report: nothing selected means every
// category of the chosen money types is included.
export default function CustomReportCategoryPicker({ options, selected, onChange }) {
  const [search, setSearch] = useState('');
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? options.filter((o) => o.toLowerCase().includes(q)) : options;
  }, [options, search]);

  const toggle = (label) =>
    onChange(selected.includes(label) ? selected.filter((s) => s !== label) : [...selected, label]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Categories</Label>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-xs text-muted-foreground underline underline-offset-2"
          >
            All categories
          </button>
        )}
      </div>
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search categories"
        className="h-8 text-sm"
      />
      <div className="max-h-36 overflow-y-auto rounded-lg border border-border divide-y divide-border">
        {visible.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">No categories.</p>
        ) : (
          visible.map((label) => (
            <div
              key={label}
              role="button"
              tabIndex={0}
              onClick={() => toggle(label)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(label); } }}
              className="flex items-center gap-2 px-2 py-1.5 cursor-pointer select-none active:opacity-70"
            >
              <Checkbox
                checked={selected.includes(label)}
                onCheckedChange={() => toggle(label)}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-none"
                tabIndex={-1}
                aria-label={label}
              />
              <span className="text-sm truncate">{label}</span>
            </div>
          ))
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">
        {selected.length === 0 ? 'All categories are included.' : `${selected.length} selected.`}
      </p>
    </div>
  );
}