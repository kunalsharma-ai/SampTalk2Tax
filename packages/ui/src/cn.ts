import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * The type scale adds text-micro and text-caption below text-xs (apps/web globals.css). They are
 * font sizes, so a later colour class such as text-fg-muted must not replace them.
 */
const twMerge = extendTailwindMerge({ extend: { theme: { text: ['micro', 'caption'] } } });

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
