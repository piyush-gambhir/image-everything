import { Mark } from "@/components/wordmark"
import { site } from "@/lib/site"

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 text-[1.0625rem] font-semibold tracking-[-0.01em] whitespace-nowrap">
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-white text-[#14171c]">
        <Mark className="size-[1.125rem]" />
      </span>
      {site.name}
    </span>
  )
}
