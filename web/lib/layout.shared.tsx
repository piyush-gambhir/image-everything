import { PanelsTopLeft } from "lucide-react"
import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared"

import { Brand } from "@/components/brand"
import { ThemeToggle } from "@/components/theme-toggle"
import { site } from "@/lib/site"

export function baseOptions(): BaseLayoutProps {
  return {
    nav: { title: <Brand /> },
    githubUrl: site.repository,
    slots: { themeSwitch: ThemeToggle },
    links: [
      {
        text: "Photo studio",
        url: "/studio",
        icon: <PanelsTopLeft className="size-4" />,
      },
    ],
  }
}
