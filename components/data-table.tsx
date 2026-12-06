'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { downloadCsv, stamp, type CsvColumn } from '@/lib/csv';
import { cn } from '@/lib/utils';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Enables sorting on this column. */
  sortValue?: (row: T) => string | number | null | undefined;
  /** Value written to CSV. Defaults to sortValue. */
  csv?: (row: T) => unknown;
  className?: string;
  headClassName?: string;
  align?: 'left' | 'right' | 'center';
  hideBelow?: 'sm' | 'md' | 'lg';
}

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  getId: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  search?: (row: T) => string;
  searchPlaceholder?: string;
  filters?: ReactNode;
  toolbar?: ReactNode;
  selectable?: boolean;
  isSelectable?: (row: T) => boolean;
  bulkActions?: (selected: T[], clear: () => void) => ReactNode;
  exportName?: string;
  /** Extra/override CSV columns (e.g. full bank details). */
  exportColumns?: CsvColumn<T>[];
  canExport?: boolean;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  initialSort?: { key: string; dir: 'asc' | 'desc' };
  empty?: ReactNode;
  footer?: ReactNode;
}

const hide = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };

export function DataTable<T>({
  rows, columns, getId, loading, error, search, searchPlaceholder = 'Search…', filters, toolbar,
  selectable, isSelectable, bulkActions, exportName, exportColumns, canExport = true, onRowClick,
  pageSize = 25, initialSort, empty, footer,
}: Props<T>) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(initialSort ?? null);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    let out = rows;
    const term = q.trim().toLowerCase();
    if (term && search) out = out.filter((r) => search(r).toLowerCase().includes(term));
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sortValue) {
        const dir = sort.dir === 'asc' ? 1 : -1;
        out = [...out].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          if (av == null && bv == null) return 0;
          if (av == null) return 1;
          if (bv == null) return -1;
          return av > bv ? dir : av < bv ? -dir : 0;
        });
      }
    }
    return out;
  }, [rows, q, search, sort, columns]);

  useEffect(() => setPage(0), [q, rows.length]);
  // Drop selections that no longer exist (e.g. processed by someone else).
  useEffect(() => {
    setSelected((prev) => {
      const ids = new Set(rows.map(getId));
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [rows, getId]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const selectableRows = filtered.filter((r) => !isSelectable || isSelectable(r));
  const allSelected = selectableRows.length > 0 && selectableRows.every((r) => selected.has(getId(r)));
  const someSelected = !allSelected && selectableRows.some((r) => selected.has(getId(r)));
  const selectedRows = rows.filter((r) => selected.has(getId(r)));
  const clear = () => setSelected(new Set());

  function toggleSort(c: Column<T>) {
    if (!c.sortValue) return;
    setSort((s) => (s?.key !== c.key ? { key: c.key, dir: 'desc' } : s.dir === 'desc' ? { key: c.key, dir: 'asc' } : null));
  }

  function exportCsv(onlySelected: boolean) {
    const data = onlySelected ? selectedRows : filtered;
    const cols: CsvColumn<T>[] = exportColumns ?? columns
      .filter((c) => c.csv || c.sortValue)
      .map((c) => ({ header: c.header, value: (r: T) => (c.csv ? c.csv(r) : c.sortValue!(r)) }));
    downloadCsv(`${exportName}-${stamp()}`, data, cols);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        {search && (
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="pl-9 pr-8" />
            {q && (
              <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-secondary" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          {toolbar}
          {exportName && canExport && (
            <Button variant="outline" size="sm" onClick={() => exportCsv(false)} disabled={!filtered.length} className="h-10">
              <Download /> Export CSV
            </Button>
          )}
        </div>
      </div>

      {selectable && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gold/30 bg-gold-soft/60 px-3 py-2 animate-fade-in">
          <span className="text-sm font-semibold">{selected.size} selected</span>
          <Button variant="ghost" size="sm" onClick={clear}>Clear</Button>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {exportName && canExport && (
              <Button variant="outline" size="sm" onClick={() => exportCsv(true)}><Download /> Export selected</Button>
            )}
            {bulkActions?.(selectedRows, clear)}
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {selectable && (
                <TableHead className="w-10">
                  <Checkbox
                    checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                    onCheckedChange={(v) => setSelected(v ? new Set(selectableRows.map(getId)) : new Set())}
                    aria-label="Select all"
                  />
                </TableHead>
              )}
              {columns.map((c) => (
                <TableHead
                  key={c.key}
                  onClick={() => toggleSort(c)}
                  className={cn(
                    c.sortValue && 'cursor-pointer select-none hover:text-foreground',
                    c.align === 'right' && 'text-right',
                    c.align === 'center' && 'text-center',
                    c.hideBelow && hide[c.hideBelow],
                    c.headClassName,
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    {c.header}
                    {sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  {selectable && <TableCell><Skeleton className="h-4 w-4" /></TableCell>}
                  {columns.map((c) => (
                    <TableCell key={c.key} className={cn(c.hideBelow && hide[c.hideBelow])}>
                      <Skeleton className="h-4 w-[70%]" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length + (selectable ? 1 : 0)} className="py-12 text-center">
                  <p className="font-semibold text-destructive">Couldn&apos;t load this list</p>
                  <p className="mt-1 text-xs text-muted-foreground">{error}</p>
                </TableCell>
              </TableRow>
            ) : current.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length + (selectable ? 1 : 0)} className="p-0">
                  {empty ?? <div className="py-14 text-center text-sm text-muted-foreground">{q ? `No results for “${q}”` : 'Nothing here yet.'}</div>}
                </TableCell>
              </TableRow>
            ) : (
              current.map((row) => {
                const id = getId(row);
                const canSel = !isSelectable || isSelectable(row);
                return (
                  <TableRow
                    key={id}
                    data-state={selected.has(id) ? 'selected' : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(onRowClick && 'cursor-pointer')}
                  >
                    {selectable && (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          disabled={!canSel}
                          checked={selected.has(id)}
                          onCheckedChange={(v) =>
                            setSelected((s) => {
                              const n = new Set(s);
                              if (v) n.add(id);
                              else n.delete(id);
                              return n;
                            })
                          }
                          aria-label="Select row"
                        />
                      </TableCell>
                    )}
                    {columns.map((c) => (
                      <TableCell
                        key={c.key}
                        className={cn(
                          c.align === 'right' && 'text-right tabular',
                          c.align === 'center' && 'text-center',
                          c.hideBelow && hide[c.hideBelow],
                          c.className,
                        )}
                      >
                        {c.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        {(filtered.length > pageSize || footer) && !loading && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs text-muted-foreground">
            <div>{footer}</div>
            {filtered.length > pageSize && (
              <div className="flex items-center gap-2">
                <span className="tabular">
                  {page * pageSize + 1}–{Math.min(filtered.length, (page + 1) * pageSize)} of {filtered.length}
                </span>
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                  <ChevronLeft />
                </Button>
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
