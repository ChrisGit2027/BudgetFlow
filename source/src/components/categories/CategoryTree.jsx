import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import SubcategoryRow, { SubcategoryDetails } from '@/components/categories/SubcategoryRow';

function CategorySection({ category, records, handlers }) {
  const [open, setOpen] = useState(false);
  // A category with a single record and no subcategory keeps its controls one level up.
  const single = records.length === 1 && !(records[0].subcategory || '').trim();

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 py-2.5 pl-6 pr-4 text-left transition-colors hover:bg-black/5">
        <span className="min-w-0 truncate text-sm font-medium">{category}</span>
        <span className="flex shrink-0 items-center gap-2">
          {records.length > 1 && <span className="text-xs text-muted-foreground">{records.length}</span>}
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        {single ? (
          <div className="pb-3 pl-6 pr-4">
            <SubcategoryDetails cat={records[0]} {...handlers} />
          </div>
        ) : (
          <div className="divide-y divide-border border-t border-border">
            {records.map((c) => (
              <SubcategoryRow
                key={c.id}
                cat={c}
                label={(c.subcategory || '').trim() || category}
                {...handlers}
              />
            ))}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function MasterSection({ node, handlers }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 bg-muted/50 px-4 py-3 text-left transition-colors hover:bg-muted">
        <span className="text-sm font-semibold uppercase tracking-wide">{node.mainType}</span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="text-xs text-muted-foreground">{node.categories.length}</span>
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="divide-y divide-border">
          {node.categories.map((c) => (
            <CategorySection key={c.category} category={c.category} records={c.records} handlers={handlers} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function CategoryTree({ tree, onToggleFixed, onToggleActive, onEdit, onDelete }) {
  const handlers = { onToggleFixed, onToggleActive, onEdit, onDelete };

  return (
    <div className="divide-y divide-border">
      {tree.map((node) => (
        <MasterSection key={node.mainType} node={node} handlers={handlers} />
      ))}
    </div>
  );
}