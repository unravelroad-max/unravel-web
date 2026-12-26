import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';

type Common = {
  /** primary: the orange block (outline and hard shadow), one per view. secondary: the quiet outline, flat; it takes its colours from the nearest .on-* class. */
  variant?: 'primary' | 'secondary';
  /** sm is 44px tall (top bar only), md is 48px, lg is 52px. All meet the touch target. */
  size?: 'sm' | 'md' | 'lg';
};

export type ButtonProps = Common &
  (
    | ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>)
    | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
  );

// Pressed, the primary moves into its shadow; the quiet button keeps its 1px nudge.
// Disabled (or aria-disabled, for a button that must keep focus while it works) undoes hover and press and lies flat.
// tight: (a phone with its text enlarged) the label may wrap, so a long one stays inside the button.
const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-display font-bold tracking-button transition-[color,background-color,transform,box-shadow] duration-micro ease-out tight:whitespace-normal tight:py-1 disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55';

const variants = {
  primary:
    'border-control border-ink bg-accent text-accent-ink shadow-control hover:bg-accent-hover focus-visible:shadow-none active:translate-x-[var(--press)] active:translate-y-[var(--press)] active:bg-accent-pressed active:shadow-none disabled:translate-x-0 disabled:translate-y-0 disabled:bg-accent disabled:shadow-none aria-disabled:translate-x-0 aria-disabled:translate-y-0 aria-disabled:bg-accent aria-disabled:shadow-none',
  secondary:
    'border-control border-edge text-ink hover:bg-hover active:translate-y-px active:bg-hover disabled:translate-y-0 disabled:bg-transparent aria-disabled:translate-y-0 aria-disabled:bg-transparent',
};

const sizes = {
  sm: 'min-h-11 px-4 text-[1.0625rem]',
  md: 'min-h-12 px-4 text-lg',
  lg: 'min-h-[52px] px-6 text-xl',
};

/** A button, or a link that looks like one when `href` is given. */
export function Button({ variant = 'primary', size = 'md', className = '', ...props }: ButtonProps) {
  const classes = `${base} ${variants[variant]} ${sizes[size]} ${className}`;
  if (props.href !== undefined) {
    return (
      <a rel={props.target === '_blank' ? 'noopener noreferrer' : undefined} {...props} className={classes} />
    );
  }
  return <button type="button" {...props} className={classes} />;
}
