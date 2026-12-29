import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ChevronRight, Eye, EyeOff, FileBarChart, Pencil, Plus, Trash2 } from 'lucide-react';
import { reportRangeLabel, reportSummary } from '@/lib/customReport';
import CustomReportFormDialog from '@/components/reports/CustomReportFormDialog';
import CustomReportResultsDialog from '@/components/reports/CustomReportResultsDialog';

// Saved custom reports: create one, reopen it, edit or delete it.
export default function CustomReportsCard() {
  const qc = useQueryClient();
  const [hidden, setHidden] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [openReport, setOpenReport] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['custom-reports'],
    queryFn: async () => {
      const page = await base44.entities.CustomReport.filter({}, { sort: '-created_date', limit: 100 });
      return page.items;
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['custom-reports'] });

  const startNew = () => { setEditing(null); setFormOpen(true); };
  const startEdit = (report) => { setEditing(report); setFormOpen(true); };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await base44.entities.CustomReport.delete(deleteTarget.id);
    setDeleteTarget(null);
    refresh();
  };

  return (
    <Card>
      <CardHeader className="p-4 pb-2 cursor-pointer select-none" onClick={() => setHidden((h) => !h)}>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">Custom Reports</CardTitle>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => { e.stopPropagation(); startNew(); }}
              className="h-7 px-2 text-xs"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />New
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => { e.stopPropagation(); setHidden((h) => !h); }}
              className="h-7 px-2 text-xs"
            >
              {hidden ? <><EyeOff className="w-3.5 h-3.5 mr-1" />Show</> : <><Eye className="w-3.5 h-3.5 mr-1" />Hide</>}
            </Button>
          </div>
        </div>
      </CardHeader>

      {!hidden && (
        <CardContent className="p-3 pt-0">
          {isLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : reports.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                <FileBarChart className="w-5 h-5" />
              </div>
              <p className="text-sm text-muted-foreground">No custom reports yet.</p>
              <Button size="sm" variant="outline" onClick={startNew}>
                <Plus className="w-3.5 h-3.5 mr-1" />Create one
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {reports.map((r) => (
                <div key={r.id} className="flex items-center gap-1.5 py-2">
                  <button
                    type="button"
                    onClick={() => setOpenReport(r)}
                    className="min-w-0 flex-1 text-left select-none active:opacity-60"
                  >
                    <p className="text-sm font-medium truncate">{r.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {reportRangeLabel(r)} · {reportSummary(r)}
                    </p>
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => startEdit(r)}
                    aria-label={`Edit ${r.name}`}
                    className="h-8 w-8 p-0 shrink-0 text-muted-foreground"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(r)}
                    aria-label={`Delete ${r.name}`}
                    className="h-8 w-8 p-0 shrink-0 text-muted-foreground"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                  <button
                    type="button"
                    onClick={() => setOpenReport(r)}
                    aria-label={`Open ${r.name}`}
                    className="shrink-0 w-6 flex items-center justify-center text-muted-foreground"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      )}

      <CustomReportFormDialog
        open={formOpen}
        onOpenChange={(o) => { setFormOpen(o); if (!o) setEditing(null); }}
        report={editing}
        onSaved={refresh}
      />

      <CustomReportResultsDialog
        report={openReport}
        open={!!openReport}
        onOpenChange={(o) => { if (!o) setOpenReport(null); }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this report?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.name}" will be removed. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}