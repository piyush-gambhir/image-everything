const repository = "https://github.com/piyush-gambhir/image-everything"

export const site = {
  name: "Image Everything",
  repository,
  /** Matches --site-accent in site.css. */
  accent: "oklch(0.74 0.17 345)",
  nav: [
    { label: "Tools", href: "/#tools" },
    { label: "Docs", href: "/docs" },
    { label: "Self-host", href: "/docs/self-hosting", wide: true },
  ],
  footer: [
    { label: "Photo studio", href: "/studio" },
    { label: "Tools", href: "/tools" },
    { label: "Quickstart", href: "/docs/quickstart" },
    { label: "API reference", href: "/docs/api-reference" },
    { label: "Self-hosting", href: "/docs/self-hosting" },
    { label: "GitHub", href: repository },
    { label: "License", href: `${repository}/blob/main/LICENSE` },
  ],
  sisters: [
    {
      label: "PDF Everything",
      href: "https://projects.piyushgambhir.com/pdf-everything/",
    },
    {
      label: "Scraping Everything",
      href: "https://projects.piyushgambhir.com/scraping-everything/",
    },
  ],
}
