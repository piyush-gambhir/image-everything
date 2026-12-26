import Link from "next/link"
import type { CSSProperties } from "react"
import { Play } from "@/components/play"
import { asset } from "@/lib/asset"

const GRAYSCALE = ".21 .72 .07 0 0 .21 .72 .07 0 0 .21 .72 .07 0 0 0 0 0 1 0"

// Every preview is the same photo, changed in the browser with CSS or SVG.
const EFFECTS: { slug: string; label: string; style: CSSProperties }[] = [
  { slug: "duotone", label: "Duotone", style: { filter: "url(#fx-duotone)" } },
  {
    slug: "adjust-color",
    label: "Adjust color",
    style: { filter: "saturate(1.8)" },
  },
  {
    slug: "filters",
    label: "Black and white",
    style: { filter: "grayscale(1) contrast(1.15)" },
  },
  {
    slug: "posterize",
    label: "Posterize",
    style: { filter: "url(#fx-posterize)" },
  },
  {
    slug: "pixelate",
    label: "Pixelate",
    style: { filter: "url(#fx-pixelate)" },
  },
  {
    slug: "blur-sharpen-median",
    label: "Blur",
    style: { filter: "blur(5px)", scale: "1.08" },
  },
  {
    slug: "crop",
    label: "Crop",
    style: { scale: "2.4", transformOrigin: "62% 34%" },
  },
  {
    slug: "rotate-flip",
    label: "Rotate",
    style: { rotate: "-12deg", scale: "0.7" },
  },
]

export function EffectGrid({ slugs }: { slugs: ReadonlySet<string> }) {
  return (
    <>
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter id="fx-duotone" colorInterpolationFilters="sRGB">
          <feColorMatrix values={GRAYSCALE} />
          <feComponentTransfer>
            <feFuncR tableValues=".09 1" type="table" />
            <feFuncG tableValues=".13 .84" type="table" />
            <feFuncB tableValues=".36 .62" type="table" />
          </feComponentTransfer>
        </filter>
        <filter id="fx-posterize" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR tableValues="0 .33 .66 1" type="discrete" />
            <feFuncG tableValues="0 .33 .66 1" type="discrete" />
            <feFuncB tableValues="0 .33 .66 1" type="discrete" />
          </feComponentTransfer>
        </filter>
        <filter id="fx-pixelate" x="0" y="0" width="1" height="1">
          <feFlood x="4" y="4" width="2" height="2" />
          <feComposite width="10" height="10" />
          <feTile result="dots" />
          <feComposite in="SourceGraphic" in2="dots" operator="in" />
          <feMorphology operator="dilate" radius="5" />
        </filter>
      </svg>
      <ul className="grid grid-cols-2 lg:grid-cols-4">
        {EFFECTS.filter((effect) => slugs.has(effect.slug)).map(
          (effect, index) => (
            <li key={effect.slug}>
              <Link
                href={`/${effect.slug}`}
                className="focus-ring group relative block focus-visible:-outline-offset-4!"
              >
                <Play className="relative aspect-[4/3] overflow-hidden bg-surface-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset("/sample.jpg")}
                    alt=""
                    loading="lazy"
                    style={effect.style}
                    className="size-full object-cover"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset("/sample.jpg")}
                    alt=""
                    loading="lazy"
                    style={
                      { "--d": `${300 + (index % 4) * 160}ms` } as CSSProperties
                    }
                    className="wipe size-full object-cover"
                  />
                </Play>
                <span className="absolute bottom-3 left-3 rounded-full bg-[#14161a] px-3.5 py-1.5 text-sm font-medium text-white transition-colors group-hover:bg-white group-hover:text-[#14161a] sm:bottom-4 sm:left-4">
                  {effect.label}
                </span>
              </Link>
            </li>
          )
        )}
      </ul>
    </>
  )
}
