const repository = "https://github.com/piyush-gambhir/image-everything"

export const site = {
  name: "image-everything",
  repository,
  footnote: "Open source under the MIT license.",
  action: { label: "Photo studio", href: "/studio" },
  nav: [
    { label: "Tools", href: "/#tools" },
    { label: "Pipelines", href: "/#pipelines" },
    { label: "Self-host", href: "/#self-host" },
    { label: "Docs", href: "/docs" },
  ],
  footer: [
    { label: "Photo studio", href: "/studio" },
    { label: "Tools", href: "/tools" },
    { label: "Quickstart", href: "/docs/quickstart" },
    { label: "API reference", href: "/docs/api-reference" },
    { label: "Self-hosting", href: "/docs/self-hosting" },
    { label: "GitHub", href: repository },
  ],
}
