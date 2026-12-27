import { AppShell } from "@/components/app-shell"
import { Studio } from "./studio"

export const metadata = {
  title: "Photo studio",
  description: "Resize, recolor and export a photo privately in your browser.",
}

export default function StudioPage() {
  return (
    <AppShell local>
      <Studio />
    </AppShell>
  )
}
