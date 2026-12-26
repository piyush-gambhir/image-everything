import type { CSSProperties, ReactNode } from "react"

import { asset } from "@/lib/asset"

function Photo({ style }: { style?: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={asset("/sample.jpg")} alt="" draggable={false} style={style} />
  )
}

function Print({
  label,
  clear,
  children,
}: {
  label: string
  /** Shows the checkerboard behind see-through parts. */
  clear?: boolean
  children: ReactNode
}) {
  return (
    <div className="print">
      <div className={`print-photo ${clear ? "print-clear" : ""}`}>
        {children}
      </div>
      <p className="print-label">{label}</p>
    </div>
  )
}

/** One photo, printed after six different edits. The filters live in EffectGrid. */
export const PRINTS = [
  <Print key="gray" label="Black and white">
    <Photo style={{ filter: "grayscale(1) contrast(1.25)" }} />
  </Print>,
  <Print key="duotone" label="Duotone">
    <Photo style={{ filter: "url(#fx-duotone)", objectPosition: "70% 0" }} />
  </Print>,
  <Print key="color" label="Adjust color">
    <Photo style={{ objectPosition: "30% 0", filter: "saturate(0.15)" }} />
    <Photo
      style={{
        objectPosition: "30% 0",
        filter: "saturate(1.9)",
        clipPath: "polygon(58% 0, 100% 0, 100% 100%, 42% 100%)",
      }}
    />
  </Print>,
  <Print key="crop" label="Rounded frame" clear>
    <Photo
      style={{
        clipPath: "inset(9% round 18%)",
        objectPosition: "62% 0",
      }}
    />
  </Print>,
  <Print key="posterize" label="Posterize">
    <Photo style={{ filter: "url(#fx-posterize)", objectPosition: "85% 0" }} />
  </Print>,
  <Print key="pixelate" label="Pixelate">
    <Photo style={{ filter: "url(#fx-pixelate)", objectPosition: "50% 0" }} />
  </Print>,
]
