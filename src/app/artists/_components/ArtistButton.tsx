import Link from "next/link";
import type {AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode} from "react";
import {cn} from "@/lib/utils";

/** "light": the button sits on a light ground. "dark": it sits on deep steel. */
type Tone = "light" | "dark";

type Common = {
  children: ReactNode;
  className?: string;
  tone?: Tone;
};

type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {href?: undefined};
type AsLink = Common &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href"> & {href: string};

export type ArtistButtonProps = AsButton | AsLink;

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-(--saivd-radius-md) px-5 py-2.5 " +
  "font-(family-name:--saivd-font-text) text-base font-semibold leading-tight whitespace-nowrap no-underline " +
  "transition-[filter,background-color,transform] duration-150 motion-reduce:transition-none " +
  "outline-offset-2 focus-visible:outline-2 active:translate-y-px motion-reduce:active:translate-y-0 " +
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const focus: Record<Tone, string> = {
  light: "focus-visible:outline-(--saivd-focus)",
  dark: "focus-visible:outline-(--saivd-focus-on-dark)",
};

function render({className, tone, ...props}: ArtistButtonProps, build: (tone: Tone) => string) {
  const classes = cn(build(tone ?? "light"), className);
  if (props.href !== undefined) {
    const {href, children, ...rest} = props;
    return (
      <Link href={href} className={classes} {...rest}>
        {children}
      </Link>
    );
  }
  const {children, type = "button", ...rest} = props;
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}

/**
 * The one solid action button in a view: lime with deep steel text. Never put two on one page.
 * Renders a link when given `href`, otherwise a button.
 */
export function LimeButton(props: ArtistButtonProps) {
  return render(props, (tone) =>
    cn(base, focus[tone], "bg-(--saivd-lime) text-(--saivd-steel-deep) hover:brightness-95 active:brightness-90"),
  );
}

/** The quiet button: thin border, no fill. Use it for every action that is not the one lime button. */
export function OutlineButton(props: ArtistButtonProps) {
  return render(props, (tone) =>
    cn(
      base,
      focus[tone],
      "border bg-transparent",
      tone === "light"
        ? "border-(--saivd-steel-500) text-(--saivd-steel-deep) hover:bg-(--saivd-steel-deep)/5 active:bg-(--saivd-steel-deep)/10"
        : "border-(--saivd-mist-400) text-(--saivd-mist-100) hover:bg-white/10 active:bg-white/15",
    ),
  );
}
