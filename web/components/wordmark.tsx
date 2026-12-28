import { Images } from "lucide-react"

export function Mark({ className }: { className?: string }) {
  return <Images className={className} aria-hidden="true" strokeWidth={1.8} />
}
