'use client';
import { minorUnits } from '@talk2tax/accounting-engine';
import { cn } from '@talk2tax/ui';
import { useEffect, useRef, useState } from 'react';
import { isNegative, money } from '@/lib/format';
import { isMotionReduced, tween } from '@/lib/motion';

/**
 * A money figure that shows how it changed (DS-029, DS-034): when the value moves it counts from the
 * old figure to the new one and tints briefly green (up) or red (down), so a person sees which way
 * and by how much without comparing numbers. The in-between figures are for the eye only; the figure
 * it settles on is the exact decimal from the API. Under reduced motion it changes at once.
 */
export function MovingMoney({ value, currency, className, signed }: { value: string | null | undefined; currency: string; className?: string; signed?: boolean }) {
  const [shown, setShown] = useState(value);
  const [flash, setFlash] = useState<{ dir: 'up' | 'down'; n: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (from === value) return;
    const a = Number(from); // not money: only to draw the in-between figures
    const b = Number(value); // not money: only to draw the in-between figures
    if (from == null || value == null || !Number.isFinite(a) || !Number.isFinite(b) || isMotionReduced()) {
      setShown(value);
      return;
    }
    setFlash((f) => ({ dir: b > a ? 'up' : 'down', n: (f?.n ?? 0) + 1 }));
    setMoving(true);
    const scale = minorUnits(currency);
    const stop = tween([a], [b], 700, ([x]) => {
      if (x === b) {
        setShown(value);
        setMoving(false);
      } else setShown(x!.toFixed(scale)); // not money: display only
    });
    return () => {
      stop();
      setMoving(false);
    };
  }, [value, currency]);
  const neg = shown ? isNegative(shown) : false;
  return (
    <span
      key={flash?.n ?? 0}
      data-moving={moving ? 'true' : undefined}
      className={cn('num whitespace-nowrap', signed && neg && 'text-negative', flash && (flash.dir === 'up' ? 't2t-flash-up' : 't2t-flash-down'), className)}
    >
      {money(moving ? shown : value, currency)}
    </span>
  );
}

/**
 * Which items arrived after the list was first shown (DS-031): those get the arrival animation, so a
 * new alert from a check run stands out from the ones already there.
 */
export function useArrivals(ids: string[] | undefined, scope = ''): Set<string> {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const at = useRef(scope);
  const key = ids ? `list:${ids.join(',')}` : 'loading';
  useEffect(() => {
    if (at.current !== scope) {
      at.current = scope;
      seen.current = null;
      setFresh(new Set());
    }
    if (!ids) return;
    if (!seen.current) {
      seen.current = new Set(ids);
      return;
    }
    const arrived = ids.filter((id) => !seen.current!.has(id));
    for (const id of arrived) seen.current.add(id);
    if (arrived.length) setFresh(new Set(arrived));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the ids themselves
  }, [key, scope]);
  return fresh;
}
