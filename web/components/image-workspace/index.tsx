import * as React from "react"

import { cn } from "@/lib/utils"

export { ImageDropZone } from "./drop-zone"

export function ImageWorkspace({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "tool-workspace mx-auto w-full max-w-6xl px-4 py-4 sm:px-8 sm:py-6",
        className
      )}
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
        {children}
      </div>
    </div>
  )
}

export function WorkspaceHeader({
  title,
  description,
  icon,
  action,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  icon?: React.ReactNode
}) {
  return (
    <header className="product-banner flex items-start gap-3 lg:col-span-2">
      {icon && (
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          {icon}
        </div>
      )}
      <div>
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action}
    </header>
  )
}

export function WorkspaceMain({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("flex flex-col gap-4", className)}>
      {children}
    </section>
  )
}

export function WorkspaceAside({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <aside className={cn("flex flex-col gap-4", className)}>{children}</aside>
  )
}
