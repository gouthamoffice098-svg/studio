'use client';

import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';

type Row = Record<string, any>;

interface DataTableProps {
  data: Row[];
}

export function DataTable({ data }: DataTableProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        No data to display.
      </div>
    );
  }

  const columns = Object.keys(data[0]);

  return (
    <ScrollArea className="h-full">
      <Table className="min-w-full">
        <TableHeader className="sticky top-0 bg-card">
          <TableRow>
            {columns.map((col) => (
              <TableHead key={col} className="whitespace-nowrap">{col}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {columns.map((col) => (
                <TableCell key={`${rowIndex}-${col}`} className="whitespace-nowrap">
                  {String(row[col] ?? 'N/A')}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollArea>
  );
}
