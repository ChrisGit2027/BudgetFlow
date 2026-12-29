import React, { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import CategoryBudgetTabs from '@/components/CategoryBudgetTabs';

// Shows several categories as tabs inside one window.
export default function CategoryTabGroup({ cats = [], byCat, ...rest }) {
  const [active, setActive] = useState(cats[0]);
  if (cats.length === 0) return null;
  if (cats.length === 1) {
    return <CategoryBudgetTabs category={cats[0]} lines={byCat[cats[0]]} {...rest} />;
  }
  const value = cats.includes(active) ? active : cats[0];

  return (
    <div className="p-4">
      <Tabs value={value} onValueChange={setActive}>
        <TabsList className="flex flex-wrap h-auto w-full bg-transparent gap-1 p-0">
          {cats.map((c) => (
            <TabsTrigger
              key={c}
              value={c}
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {c}
            </TabsTrigger>
          ))}
        </TabsList>
        {cats.map((c) => (
          <TabsContent key={c} value={c} className="mt-3">
            <CategoryBudgetTabs category={c} lines={byCat[c]} compact {...rest} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}