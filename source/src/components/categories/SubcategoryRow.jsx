import React, { useState } from 'react';
import { FIXED_LABEL } from '@/lib/labels';
import { ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

export function SubcategoryDetails({ cat, onToggleFixed, onToggleActive, onEdit, onDelete }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{FIXED_LABEL}</span>
        <Checkbox checked={cat.is_standard === true} onCheckedChange={() => onToggleFixed(cat)} aria-label={FIXED_LABEL} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">Due date</span>
        <span className="text-sm">{cat.due_day ? `Day ${cat.due_day}` : '—'}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">Status</span>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs ${cat.active === false ? 'bg-muted text-muted-foreground' : 'bg-emerald-100 text-emerald-700'}`}>
          {cat.active === false ? 'Inactive' : 'Active'}
        </span>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button variant="outline" size="sm" onClick={() => onEdit(cat)}>
          <Pencil className="w-4 h-4 mr-1.5" /> Edit
        </Button>
        <Button variant="outline" size="sm" onClick={() => onToggleActive(cat)}>
          {cat.active === false ? 'Activate' : 'Deactivate'}
        </Button>
        <Button variant="outline" size="sm" className="text-rose-500 hover:text-rose-600" onClick={() => onDelete(cat)}>
          <Trash2 className="w-4 h-4 mr-1.5" /> Delete
        </Button>
      </div>
    </div>
  );
}

export default function SubcategoryRow({ cat, label, onToggleFixed, onToggleActive, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger
        className={`flex w-full items-center justify-between gap-2 py-2.5 pl-10 pr-4 text-left transition-colors hover:bg-black/5 ${cat.active === false ? 'opacity-60' : ''}`}
      >
        <span className="min-w-0 truncate text-sm">{label}</span>
        <span className="flex shrink-0 items-center gap-2">
          {cat.is_standard === true && (
            <span className="rounded-md border border-blue-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-blue-900">{FIXED_LABEL}</span>
          )}
          {cat.active === false && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">Inactive</span>
          )}
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pb-3 pl-10 pr-4">
          <SubcategoryDetails cat={cat} onToggleFixed={onToggleFixed} onToggleActive={onToggleActive} onEdit={onEdit} onDelete={onDelete} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}