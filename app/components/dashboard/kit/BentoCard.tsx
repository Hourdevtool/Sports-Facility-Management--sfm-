import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";
import type { BentoCardProps } from "@/types/ui/dashboard-kit";

export function BentoCard({
  title,
  subtitle,
  headerAction,
  href,
  linkAriaLabel,
  className,
  contentClassName,
  children,
}: BentoCardProps) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-[18px] border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
        className
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-primary text-base font-bold tracking-tight text-slate-900">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 font-secondary text-xs leading-relaxed text-slate-500">
              {subtitle}
            </p>
          ) : null}
        </div>

        {headerAction || href ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {headerAction}
            {href ? (
              <Link
                href={href}
                aria-label={linkAriaLabel ?? `ดูรายละเอียด${title}`}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200/85 bg-white text-slate-500 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:min-h-9 sm:min-w-9 motion-reduce:transition-none"
              >
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </header>

      <div className={cn("mt-4 flex flex-1 flex-col", contentClassName)}>
        {children}
      </div>
    </section>
  );
}
