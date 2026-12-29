import React, { useState } from 'react';
import { FIXED_LABEL } from '@/lib/labels';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { normalizeIncomeSubLabel } from '@/lib/incomeCategories';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function MonthGrid({ line, onUpdateCell }) {
  return (
    <div className="grid grid-cols-3 gap-2 mt-2">
      {MONTHS.map((m, mi) => (
        <div key={mi} className="flex flex-col gap-1">
          <label className="text-[11px] text-muted-foreground">{m}</label>
          <Input
            type="number"
            defaultValue={line.amounts[mi + 1] ?? ''}
            onBlur={(e) => {
              const v = e.target.value;
              if (v !== String(line.amounts[mi + 1] ?? '')) onUpdateCell(line, mi + 1, v);
            }}
            className="h-9 text-right"
            placeholder="0"
          />
        </div>
      ))}
    </div>
  );
}

export default function CategoryBudgetTabs({ category, lines, onUpdateCell, mainType, compact = false }) {
  const showStandard = mainType === 'EXPENSES';
  // One tab per subcategory, even if the same name is stored in more than one form.
  const subs = [...new Set(lines.map((l) => normalizeIncomeSubLabel(l.subcategory || '(none)')))];
  const [active, setActive] = useState(subs[0]);

  // Single line for the category — no tabs needed.
  if (lines.length === 1) {
    const l = lines[0];
    return (
      <div className={compact ? '' : 'p-4'}>
        <div className="min-w-0">
          {!compact && <div className="text-sm font-medium">{category}</div>}
          {l.subcategory && normalizeIncomeSubLabel(l.subcategory) !== category && <div className="text-xs text-muted-foreground mt-0.5">{normalizeIncomeSubLabel(l.subcategory)}</div>}
        </div>
        {showStandard && l.is_standard && (
          <span className="inline-flex items-center mt-2 px-2 py-0.5 rounded-md bg-white text-[11px] font-semibold text-blue-900 border border-blue-200">
            {FIXED_LABEL}
          </span>
        )}
        <MonthGrid line={l} onUpdateCell={onUpdateCell} />
      </div>
    );
  }

  return (
    <div className={compact ? '' : 'p-4'}>
      {!compact && <h4 className="text-sm font-medium mb-3">{category}</h4>}
      <Tabs value={active} onValueChange={setActive}>
        <TabsList className="flex flex-wrap h-auto w-full bg-transparent gap-1 p-0">
          {subs.map((s) => (
            <TabsTrigger
              key={s}
              value={s}
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {s}
            </TabsTrigger>
          ))}
        </TabsList>
        {subs.map((s) => {
          const l = lines.find((x) => normalizeIncomeSubLabel(x.subcategory || '(none)') === s);
          return (
            <TabsContent key={s} value={s} className="mt-3">
              <div className="flex items-center gap-2">
                <div className="text-xs text-muted-foreground">{s}</div>
                {showStandard && l.is_standard && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white text-[11px] font-semibold text-blue-900 border border-blue-200">
                    {FIXED_LABEL}
                  </span>
                )}
              </div>
              <MonthGrid line={l} onUpdateCell={onUpdateCell} />
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}