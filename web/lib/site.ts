const repository = "https://github.com/piyush-gambhir/image-everything"

export const site = {
  name: "image-everything",
  repository,
  footnote: "Open source under the MIT license.",
  action: { label: "Open tools", href: "/tools" },
  nav: [
    { label: "Tools", href: "/#tools" },
    { label: "Pipelines", href: "/#pipelines" },
    { label: "Self-host", href: "/#self-host" },
    { label: "Docs", href: "/docs" },
  ],
  footer: [
    { label: "Tools", href: "/tools" },
    { label: "Quickstart", href: "/docs/quickstart" },
    { label: "API reference", href: "/docs/api-reference" },
    { label: "Self-hosting", href: "/docs/self-hosting" },
    { label: "GitHub", href: repository },
  ],
}
