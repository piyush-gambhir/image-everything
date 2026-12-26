"use client"

import { useId, useState, type KeyboardEvent, type ReactNode } from "react"

export function CodeTabs({
  tabs,
}: {
  tabs: { label: string; content: ReactNode }[]
}) {
  const [active, setActive] = useState(0)
  const id = useId()

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
    event.preventDefault()
    const next =
      (active + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
      tabs.length
    setActive(next)
    document.getElementById(`${id}-tab-${next}`)?.focus()
  }

  return (
    <div className="min-w-0 self-start overflow-hidden rounded-xl bg-surface-2">
      <div
        role="tablist"
        aria-label="Language"
        onKeyDown={onKeyDown}
        className="flex gap-1 px-2 pt-2"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.label}
            id={`${id}-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls={`${id}-panel-${index}`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            className="focus-ring rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground aria-selected:bg-surface-3 aria-selected:font-medium aria-selected:text-foreground"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, index) => (
        <div
          key={tab.label}
          id={`${id}-panel-${index}`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${index}`}
          hidden={active !== index}
          className="landing-code"
        >
          {tab.content}
        </div>
      ))}
    </div>
  )
}
