import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from './cn';
import { tx } from './text';

export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    // Focusable so a table wider than the screen can be scrolled with the keyboard (WCAG 2.1.1).
    <div tabIndex={0} className="relative w-full overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
      <table className={cn('w-full border-collapse text-sm', className)} {...props} />
    </div>
  );
}
export function Th({ className, numeric, children, ...props }: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th scope="col" className={cn('border-b border-line px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-fg-muted', numeric && 'text-right', className)} {...props}>
      {tx(children)}
    </th>
  );
}
export function Td({ className, numeric, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td className={cn('border-b border-line/60 px-4 py-2.5 text-fg', numeric && 'text-right font-mono tabular-nums', className)} {...props} />;
}
export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors hover:bg-surface-hover/60', className)} {...props} />;
}

/**
 * A column heading that sorts the table (DS-007). `direction` is the current order when this
 * column is the one sorted by; screen readers hear it through aria-sort.
 */
export function SortableTh({ children, numeric, direction, onSort, className }: { children: ReactNode; numeric?: boolean; direction: 'ascending' | 'descending' | null; onSort: () => void; className?: string }) {
  return (
    <th scope="col" aria-sort={direction ?? 'none'} className={cn('border-b border-line px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-fg-muted', numeric && 'text-right', className)}>
      <button type="button" onClick={onSort} className={cn('inline-flex items-center gap-1 uppercase hover:text-fg', direction && 'text-fg')}>
        {tx(children)}
        <span aria-hidden="true">{direction === 'ascending' ? '↑' : direction === 'descending' ? '↓' : '↕'}</span>
      </button>
    </th>
  );
}
