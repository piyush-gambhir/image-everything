import { AlertTriangle, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { AuxiliaryState } from "@/hooks/use-image-operation"

/** Stands in for the difference image while it is pending or after it failed. */
export function AuxiliaryNotice({
  state,
  onRetry,
}: {
  state: AuxiliaryState
  onRetry?: () => void
}) {
  if (state.status === "pending") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Difference view</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid min-h-64 place-items-center rounded-xl bg-muted/30 p-4 text-center text-[13px] leading-5 text-muted-foreground">
            <div>
              <Loader2 className="mx-auto size-6 animate-spin" />
              <p className="mt-3">
                Creating the difference image. The results above are complete.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const failed = state.status === "error"
  const canRetry = !failed || state.problem.retryable
  return (
    <div
      role={failed ? "alert" : undefined}
      className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4"
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {failed
            ? "The difference image failed"
            : "The difference image was cancelled"}
        </p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {failed ? `${state.problem.detail} ` : ""}The results above are
          complete.
        </p>
        {failed && (
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {state.problem.code}
            {state.problem.status ? ` · HTTP ${state.problem.status}` : ""}
          </p>
        )}
      </div>
      {canRetry && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!onRetry}
          onClick={onRetry}
        >
          {failed ? "Retry difference image" : "Create difference image"}
        </Button>
      )}
    </div>
  )
}
