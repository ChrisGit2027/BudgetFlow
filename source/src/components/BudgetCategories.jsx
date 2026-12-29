import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Plus } from 'lucide-react';
import AddCategoryDialog from '@/components/AddCategoryDialog';
import CategoryTree from '@/components/categories/CategoryTree';
import { usePeriod } from '@/lib/periodContext';
import { fixedKey } from '@/lib/fixed';
import { mainTypeRank } from '@/lib/categoryOrder';

export default function BudgetCategories() {
  const qc = useQueryClient();
  const { year } = usePeriod();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: cats = [], isLoading } = useQuery({
    queryKey: ['categories-all'],
    queryFn: () => base44.entities.Category.filter({}),
    staleTime: 30 * 60 * 1000,
  });

  const sorted = [...cats].sort((a, b) => {
    const rankDiff = mainTypeRank(a.main_type) - mainTypeRank(b.main_type);
    if (rankDiff !== 0) return rankDiff;
    if (a.main_type !== b.main_type) return (a.main_type || '').localeCompare(b.main_type || '');
    if ((a.category || '') !== (b.category || '')) return (a.category || '').localeCompare(b.category || '');
    return (a.subcategory || '').localeCompare(b.subcategory || '');
  });

  // Master category → category → its subcategory records.
  const tree = useMemo(() => {
    const masters = new Map();
    for (const c of sorted) {
      const mainType = c.main_type || '(none)';
      const category = (c.category || '').toUpperCase();
      if (!masters.has(mainType)) masters.set(mainType, new Map());
      const catsOfMaster = masters.get(mainType);
      if (!catsOfMaster.has(category)) catsOfMaster.set(category, []);
      catsOfMaster.get(category).push(c);
    }
    return [...masters.entries()].map(([mainType, catsOfMaster]) => ({
      mainType,
      categories: [...catsOfMaster.entries()].map(([category, records]) => ({ category, records })),
    }));
  }, [sorted]);

  async function toggleFixed(c) {
    await base44.entities.Category.update(c.id, { is_standard: c.is_standard !== true });
    qc.invalidateQueries({ queryKey: ['categories-all'] });
  }

  async function toggleActive(c) {
    await base44.entities.Category.update(c.id, { active: c.active === false ? true : false });
    qc.invalidateQueries({ queryKey: ['categories-all'] });
  }

  async function handleDelete(c) {
    const label = c.subcategory ? c.subcategory : c.category;
    if (!confirm(`Delete category "${label}"?`)) return;
    // Keep Setup > Budgets in step: drop the budget lines that belong to this category.
    const target = fixedKey(c.main_type, c.category, c.subcategory);
    const rows = await base44.entities.Budget.filter({ main_type: c.main_type });
    const matches = rows.filter((b) => fixedKey(b.main_type, b.category, b.subcategory) === target);
    await Promise.all(matches.map((b) => base44.entities.Budget.delete(b.id)));
    await base44.entities.Category.delete(c.id);
    qc.invalidateQueries({ queryKey: ['categories-all'] });
    qc.invalidateQueries({ queryKey: ['budgets'] });
  }

  function handleSaved() {
    setOpen(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ['categories-all'] });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading font-semibold">Categories</h2>
          <p className="text-sm text-muted-foreground">Manage the category structure used across the app.</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="w-4 h-4 mr-1" /> Add New Categories
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : sorted.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No categories yet.</div>
          ) : (
            <div className="max-h-[70vh] overflow-auto">
              <CategoryTree
                tree={tree}
                onToggleFixed={toggleFixed}
                onToggleActive={toggleActive}
                onEdit={(c) => { setEditing(c); setOpen(true); }}
                onDelete={handleDelete}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <AddCategoryDialog open={open} onOpenChange={setOpen} category={editing} year={year} onSaved={handleSaved} />
    </div>
  );
}