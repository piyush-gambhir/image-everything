import { site } from "@/lib/site"

export function Mark({ className }: { className?: string }) {
  const paper = "var(--brand)"
  const ink = "var(--brand-foreground)"

  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <rect x="2" y="3" width="20" height="18" rx="2" fill={paper} />
      <circle cx="8" cy="9" r="2.25" fill={ink} />
      <path
        d="M2 18.5l6-5 3.5 3 5-6L22 16v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"
        fill={ink}
        fillOpacity=".6"
      />
    </svg>
  )
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2 text-[0.9375rem] leading-none font-semibold tracking-[-0.02em]">
      <Mark className="size-5 shrink-0" />
      {site.name}
    </span>
  )
}
