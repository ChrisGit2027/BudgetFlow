import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import CategoryBudgetTabs from '@/components/CategoryBudgetTabs';

// One expense category: collapsed until clicked, then its subcategories open below.
export default function ExpenseCategoryRow({ category, lines, onUpdateCell, mainType }) {
  const [open, setOpen] = useState(false);
  const subCount = new Set(lines.map((l) => (l.subcategory || '').trim().toLowerCase())).size;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-black/5">
        <span className="min-w-0 truncate text-sm font-medium">{category}</span>
        <span className="flex shrink-0 items-center gap-2">
          {subCount > 1 && (
            <span className="text-xs text-muted-foreground">{subCount} subcategories</span>
          )}
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4">
          <CategoryBudgetTabs
            category={category}
            lines={lines}
            onUpdateCell={onUpdateCell}
            mainType={mainType}
            compact
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}