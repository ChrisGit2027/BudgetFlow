import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { usePeriod } from '@/lib/periodContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Eye, EyeOff } from 'lucide-react';
import CategoryBudgetTabs from '@/components/CategoryBudgetTabs';
import CategoryTabGroup from '@/components/CategoryTabGroup';
import { incomeCategoryLabel } from '@/lib/incomeCategories';
import { buildFixedMap, isFixed, fixedKey } from '@/lib/fixed';
import { mainTypeRank } from '@/lib/categoryOrder';
import DebtsCategoryTabs from '@/components/DebtsCategoryTabs';
import ExpenseCategoryRow from '@/components/ExpenseCategoryRow';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import BudgetCategories from '@/components/BudgetCategories';
import { budgetsQuery } from '@/lib/periodQueries';

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

// INCOME categories shown together as tabs in a single window.
const INCOME_GROUP = ['Main Income', 'Surplus Previous Month', 'Non-Taxable Funds'];

// Background tint per budget group.
const CARD_BG = {
  INCOME: 'bg-green-50',
  EXPENSES: 'bg-red-50',
  SAVINGS: 'bg-orange-50',
  INVESTMENTS: 'bg-orange-50',
};


export default function Budgets() {
  const { year } = usePeriod();
  const qc = useQueryClient();
  const [hidden, setHidden] = useState({ INCOME: true, SAVINGS: true, INVESTMENTS: true, EXPENSES: true, DEBTS: true });
  const toggleHidden = (mt) => setHidden((h) => ({ ...h, [mt]: !h[mt] }));

  const { data: budgets = [], isLoading } = useQuery(budgetsQuery(0, year));

  const { data: categories = [] } = useQuery({
    queryKey: ['categories-all'],
    queryFn: () => base44.entities.Category.filter({}),
    staleTime: 30 * 60 * 1000,
  });
  const fixedMap = useMemo(() => buildFixedMap(categories), [categories]);

  // Build lines: distinct (main_type, category, subcategory) with month→amount and month→recordId.
  // Setup > Categories is the source of truth, so every category it lists gets a line here.
  const lines = useMemo(() => {
    const map = new Map();
    for (const c of categories) {
      const k = fixedKey(c.main_type, c.category, c.subcategory);
      if (!map.has(k)) {
        map.set(k, {
          main_type: c.main_type,
          category: (c.category || '').toUpperCase(),
          subcategory: c.subcategory || '',
          amounts: {},
          ids: {},
          is_standard: c.is_standard === true,
        });
      }
    }
    for (const b of budgets) {
      const k = fixedKey(b.main_type, b.category, b.subcategory);
      if (!map.has(k)) {
        map.set(k, {
          main_type: b.main_type,
          category: (b.category || '').toUpperCase(),
          subcategory: b.subcategory || '',
          amounts: {},
          ids: {},
          is_standard: Boolean(b.is_standard),
        });
      }
      const line = map.get(k);
      line.amounts[b.month] = b.amount;
      line.ids[b.month] = b.id;
    }
    // A line is Fixed when its category is marked Fixed in Setup > Categories.
    const arr = [...map.values()].map((l) => ({ ...l, is_standard: isFixed(l, fixedMap) }));
    arr.sort((a, b) => {
      const typeDiff = (a.main_type || '').localeCompare(b.main_type || '');
      if (typeDiff !== 0) return typeDiff;
      return (a.category || '').localeCompare(b.category || '');
    });
    return arr;
  }, [budgets, categories, fixedMap]);

  const grouped = useMemo(() => {
    const g = {};
    for (const l of lines) {
      if (!g[l.main_type]) g[l.main_type] = [];
      g[l.main_type].push(l);
    }
    return g;
  }, [lines]);

  async function updateCell(line, month, value) {
    const amount = parseFloat(value);
    const id = line.ids[month];
    if (id) {
      await base44.entities.Budget.update(id, { amount: isNaN(amount) ? 0 : amount });
    } else if (!isNaN(amount) && amount !== 0) {
      await base44.entities.Budget.create({
        main_type: line.main_type,
        category: line.category,
        subcategory: line.subcategory,
        month,
        year,
        amount,
        is_standard: line.is_standard,
      });
    }
    qc.invalidateQueries({ queryKey: ['budgets'] });
  }

  return (
    <Tabs defaultValue="budgets" className="w-full">
      <TabsList className="mb-4">
        <TabsTrigger value="budgets">Budgets</TabsTrigger>
        <TabsTrigger value="categories">Categories</TabsTrigger>
      </TabsList>
      {/* Keyed by year so every amount field is rebuilt from the selected year's budgets. */}
      <TabsContent key={year} value="budgets" className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading font-semibold">Budgets — {year}</h2>
          <p className="text-sm text-muted-foreground">Set your monthly budget for each category.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped)
            .sort(([a], [b]) => {
              const rankDiff = mainTypeRank(a) - mainTypeRank(b);
              return rankDiff !== 0 ? rankDiff : a.localeCompare(b);
            })
            .map(([mainType, ls]) => {
            const byCat = {};
            for (const l of ls) {
              // "Payroll additional" is no longer budgeted from this screen.
              if (mainType === 'INCOME' && (l.subcategory || '').trim().toLowerCase() === 'payroll additional') continue;
              const c = mainType === 'INCOME'
                ? ((l.subcategory || '').toLowerCase() === 'surplus previous month' ? 'Surplus Previous Month' : incomeCategoryLabel(l.subcategory))
                : (l.category || '(none)');
              (byCat[c] = byCat[c] || []).push(l);
            }
            const cats = mainType === 'INCOME'
              ? INCOME_GROUP.filter((c) => byCat[c])
              : Object.keys(byCat).sort();
            return (
            <Card key={mainType} className={CARD_BG[mainType] || ''}>
              <CardHeader className="cursor-pointer select-none pb-3" onClick={() => toggleHidden(mainType)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-wrap">
                    <CardTitle className="text-sm uppercase tracking-wide text-muted-foreground">{mainType}</CardTitle>

                  </div>
                  <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); toggleHidden(mainType); }} className="h-8 px-2 text-xs">
                    {hidden[mainType] ? <><EyeOff className="w-4 h-4 mr-1" />Show</> : <><Eye className="w-4 h-4 mr-1" />Hide</>}
                  </Button>
                </div>
              </CardHeader>
              {!hidden[mainType] && (
              <CardContent className="p-0">
                {mainType === 'DEBTS' ? (
                  <DebtsCategoryTabs
                    cats={cats}
                    byCat={byCat}
                    onUpdateCell={updateCell}
                  />
                ) : mainType === 'INCOME' ? (
                  <div className="divide-y divide-border">
                    <CategoryTabGroup
                      cats={cats.filter((c) => INCOME_GROUP.includes(c))}
                      byCat={byCat}
                      onUpdateCell={updateCell}
                      mainType={mainType}
                    />
                    {cats
                      .filter((c) => !INCOME_GROUP.includes(c))
                      .map((cat) => (
                        <CategoryBudgetTabs
                          key={cat}
                          category={cat}
                          lines={byCat[cat]}
                          onUpdateCell={updateCell}
                          mainType={mainType}
                        />
                      ))}
                  </div>
                ) : mainType === 'EXPENSES' ? (
                  <div className="divide-y divide-border">
                    {cats.map((cat) => (
                      <ExpenseCategoryRow
                        key={cat}
                        category={cat}
                        lines={byCat[cat]}
                        onUpdateCell={updateCell}
                        mainType={mainType}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {cats.map((cat) => (
                      <CategoryBudgetTabs
                        key={cat}
                        category={cat}
                        lines={byCat[cat]}
                        onUpdateCell={updateCell}
                        mainType={mainType}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
              )}
            </Card>
          );
            })}
          {lines.length === 0 && (
            <div className="p-8 text-center text-sm text-muted-foreground">No budget lines yet. Add one to get started.</div>
          )}
        </div>
      )}

      </TabsContent>
      <TabsContent value="categories" className="space-y-4">
        <BudgetCategories />
      </TabsContent>
      <p className="mt-8 text-center text-xs text-muted-foreground">Version v.3.0.1</p>
    </Tabs>
  );
}