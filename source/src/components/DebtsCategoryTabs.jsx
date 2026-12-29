import React, { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { MonthGrid } from '@/components/CategoryBudgetTabs';

export default function DebtsCategoryTabs({ cats, byCat, onUpdateCell }) {
  const [active, setActive] = useState(cats[0]);
  return (
    <div className="p-4">
      <Tabs value={active} onValueChange={setActive}>
        <TabsList className="flex flex-wrap h-auto w-full bg-transparent gap-1 p-0">
          {cats.map((cat) => (
            <TabsTrigger
              key={cat}
              value={cat}
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {cat}
            </TabsTrigger>
          ))}
        </TabsList>
        {cats.map((cat) => (
          <TabsContent key={cat} value={cat} className="mt-3 space-y-4">
            {byCat[cat].map((l) => (
              <div key={l.subcategory || cat}>
                <div className="text-xs text-muted-foreground">{l.subcategory || cat}</div>
                <MonthGrid line={l} onUpdateCell={onUpdateCell} />
              </div>
            ))}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}