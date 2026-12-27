"use client"

import { AlertTriangle, Download, FileArchive, ImageIcon } from "lucide-react"
import { Base64ResultSchema } from "@image-everything/contracts"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { canPreviewInBrowser, formatBytes } from "@/lib/files"
import type {
  ToolOperationResult,
  ToolResponseWithUrl,
} from "@/hooks/use-image-operation"

import { AuxiliaryNotice } from "./auxiliary-notice"

export function ToolResult({
  original,
  result,
  stale,
  onRetryAuxiliary,
}: {
  original?: File
  result: ToolOperationResult
  stale: boolean
  onRetryAuxiliary?: () => void
}) {
  const panel = React.useRef<HTMLElement>(null)
  React.useEffect(() => {
    if (stale) return
    const node = panel.current
    node?.focus({ preventScroll: true })
    if (
      node &&
      (node.getBoundingClientRect().top < 72 ||
        node.getBoundingClientRect().top > window.innerHeight - 210)
    )
      node.scrollIntoView?.({ block: "start" })
  }, [result.primary, stale])
  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-labelledby="tool-result-heading"
      className="output-panel min-w-0 scroll-mt-24 space-y-3"
      data-stale={stale}
    >
      {stale && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-[13px] leading-5 text-warning"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          This result belongs to an earlier file or option state. Run the tool
          again before downloading.
        </div>
      )}
      <ResultCard
        original={stale ? undefined : original}
        result={result.primary}
        title={
          result.primary.kind === "json"
            ? "Structured result"
            : "Processed result"
        }
        headingId="tool-result-heading"
        stale={stale}
      />
      {result.auxiliary && (
        <ResultCard
          result={result.auxiliary}
          title="Difference view"
          stale={stale}
        />
      )}
      {result.auxiliaryState && !stale && (
        <AuxiliaryNotice
          state={result.auxiliaryState}
          onRetry={onRetryAuxiliary}
        />
      )}
    </section>
  )
}

function ResultCard({
  original,
  result,
  title,
  headingId,
  stale,
}: {
  original?: File
  result: ToolResponseWithUrl
  title: string
  headingId?: string
  stale: boolean
}) {
  const fallbackId = React.useId()
  const resolvedHeadingId = headingId ?? fallbackId
  if (result.kind === "json") {
    return (
      <JsonResult
        value={result.data}
        title={title}
        headingId={resolvedHeadingId}
        stale={stale}
      />
    )
  }

  const isZip = result.kind === "zip"
  const savings =
    !isZip && original?.size
      ? Math.floor((1 - result.size / original.size) * 100)
      : 0
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
        <div className="w-full min-w-0 sm:flex-1">
          <CardTitle id={resolvedHeadingId} className="text-sm">
            {title}
          </CardTitle>
          <p className="mt-1 text-[13px] text-muted-foreground">
            <span className="block truncate" title={result.filename}>
              {result.filename}
            </span>
            {formatBytes(result.size)}
            {result.width && result.height
              ? ` · ${result.width}×${result.height}`
              : ""}
            {savings > 0 && (
              <span className="ml-2 inline-block rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
                {savings}% smaller
              </span>
            )}
            {result.fileCount ? ` · ${result.fileCount} files` : ""}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={stale}
          className="w-full sm:w-auto"
          onClick={() => download(result.url, result.filename)}
        >
          <Download /> Download
        </Button>
      </CardHeader>
      <CardContent>
        {isZip ? (
          <div className="grid min-h-36 place-items-center rounded-xl bg-muted/50 p-6 text-center">
            <div>
              <FileArchive className="mx-auto size-9 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">
                {stale ? "Previous ZIP archive" : "ZIP archive ready"}
              </p>
              <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
                The archive includes the generated assets and its result
                manifest.
              </p>
            </div>
          </div>
        ) : (
          <ImagePreview
            key={result.url}
            url={result.url}
            original={original}
            ratio={
              result.width && result.height
                ? result.width / result.height
                : undefined
            }
          />
        )}
      </CardContent>
    </Card>
  )
}

function ImagePreview({
  url,
  original,
  ratio,
}: {
  url: string
  original?: File
  ratio?: number
}) {
  const [before, setBefore] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [originalFailed, setOriginalFailed] = React.useState(false)
  const showOriginal = before && original && !originalFailed
  const source = React.useRef<HTMLImageElement>(null)
  const comparable =
    !!original && canPreviewInBrowser(original) && !originalFailed
  React.useEffect(() => {
    const image = source.current
    if (!original || !image || !comparable) return
    const local = URL.createObjectURL(original)
    image.src = local
    return () => URL.revokeObjectURL(local)
  }, [original, comparable])
  return (
    <div className="space-y-3">
      {comparable && (
        <div
          role="group"
          aria-label="Compare images"
          className="preview-switch"
        >
          {["Original", "Result"].map((label, index) => (
            <button
              type="button"
              key={label}
              aria-pressed={before === (index === 0)}
              onClick={() => setBefore(index === 0)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="preview-stage" style={{ aspectRatio: ratio ?? 1 }}>
        {comparable && (
          // Local object URLs must stay in the browser.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={source}
            hidden={!showOriginal}
            alt="Original image"
            onError={() => setOriginalFailed(true)}
          />
        )}
        {!showOriginal &&
          (url && !failed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt="Processed image result"
              onError={() => setFailed(true)}
            />
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              <ImageIcon className="mx-auto mb-2" />
              Preview unavailable for this format.
            </p>
          ))}
      </div>
    </div>
  )
}

export const MAX_JSON_PREVIEW_CHARACTERS = 64 * 1024

function JsonResult({
  value,
  title,
  headingId,
  stale,
}: {
  value: unknown
  title: string
  headingId: string
  stale: boolean
}) {
  const facts = React.useMemo(() => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return []
    return Object.entries(value)
      .filter(
        ([key, item]) =>
          key.length <= 48 &&
          (typeof item === "number" ||
            typeof item === "boolean" ||
            (typeof item === "string" && item.length <= 60))
      )
      .slice(0, 10)
  }, [value])
  const preview = React.useMemo(() => buildJsonPreview(value), [value])
  const base64 = React.useMemo(
    () => Base64ResultSchema.safeParse(value),
    [value]
  )
  const downloads = React.useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  )

  React.useEffect(() => {
    const pending = downloads.current
    return () => {
      for (const [url, timer] of pending) {
        clearTimeout(timer)
        URL.revokeObjectURL(url)
      }
      pending.clear()
    }
  }, [value])

  const downloadText = (text: string, filename: string, type: string) => {
    const url = URL.createObjectURL(new Blob([text], { type }))
    const timer = setTimeout(() => {
      URL.revokeObjectURL(url)
      downloads.current.delete(url)
    }, 1000)
    downloads.current.set(url, timer)
    download(url, filename)
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
        <CardTitle id={headingId} className="text-sm">
          {title}
        </CardTitle>
        <div className="flex flex-wrap gap-2">
          {base64.success && (
            <Button
              type="button"
              size="sm"
              disabled={stale}
              onClick={() =>
                downloadText(
                  base64.data.data,
                  "image-base64.txt",
                  "text/plain;charset=utf-8"
                )
              }
            >
              <Download /> Download Base64 text
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={stale}
            onClick={() =>
              downloadText(
                JSON.stringify(value, null, 2),
                "result.json",
                "application/json"
              )
            }
          >
            <Download /> Download JSON
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {facts.length > 0 && (
          <dl className="grid gap-2 sm:grid-cols-2">
            {facts.map(([key, item]) => (
              <div
                key={key}
                className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-muted/60 px-3 py-2 text-sm wrap-anywhere"
              >
                <dt className="text-muted-foreground first-letter:uppercase">
                  {key
                    .replace(/([a-z])([A-Z])/g, "$1 $2")
                    .replaceAll("_", " ")
                    .toLowerCase()}
                </dt>
                <dd className="font-semibold tabular-nums">
                  {typeof item === "boolean"
                    ? item
                      ? "Yes"
                      : "No"
                    : String(item)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <details className="settings-fold space-y-2" open={!facts.length}>
          <summary>JSON preview</summary>
          {preview.truncated && (
            <p className="text-[13px] leading-5 text-muted-foreground">
              Preview limited to{" "}
              {MAX_JSON_PREVIEW_CHARACTERS.toLocaleString("en-US")} characters.
              Download the complete result above.
            </p>
          )}
          <div className="max-h-[34rem] overflow-auto rounded-xl bg-neutral-950 p-4 text-neutral-100">
            <pre className="text-[13px] leading-6 break-all whitespace-pre-wrap">
              <code>{preview.text}</code>
            </pre>
          </div>
        </details>
      </CardContent>
    </Card>
  )
}

function buildJsonPreview(value: unknown): {
  text: string
  truncated: boolean
} {
  let truncated = false

  const text =
    JSON.stringify(
      value,
      (_key, item: unknown) => {
        if (
          typeof item === "string" &&
          item.length > MAX_JSON_PREVIEW_CHARACTERS
        ) {
          truncated = true
          return item.slice(0, MAX_JSON_PREVIEW_CHARACTERS)
        }
        return item
      },
      2
    ) ?? "null"
  return {
    text: text.slice(0, MAX_JSON_PREVIEW_CHARACTERS),
    truncated: truncated || text.length > MAX_JSON_PREVIEW_CHARACTERS,
  }
}

function download(url: string, filename: string) {
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
}
