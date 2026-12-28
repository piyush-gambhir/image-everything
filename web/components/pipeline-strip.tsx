import type { CSSProperties } from "react"
import { Play } from "@/components/play"
import { asset } from "@/lib/asset"

const STEPS = [
  {
    title: "Upload",
    detail: "1600 × 1000",
    frame: "w-full",
    image: "",
    motion: "",
  },
  {
    title: "Resize",
    detail: "width: 1200",
    frame: "w-3/4",
    image: "",
    motion: "m-shrink",
  },
  {
    title: "Adjust",
    detail: "saturation: 1.4",
    frame: "w-3/4",
    image: "saturate-[1.4]",
    motion: "m-color",
  },
  {
    title: "Frame",
    detail: "radius: 32",
    frame: "w-3/4",
    image: "rounded-xl saturate-[1.4]",
    motion: "m-round",
  },
]

export function PipelineStrip() {
  return (
    <ol className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4">
      {STEPS.map((step, index) => (
        <li key={step.title}>
          <Play className="bg-raised grid aspect-[8/5] place-items-center overflow-hidden rounded-xl">
            <div className={`${step.frame} aspect-[8/5]`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset("/sample.jpg")}
                alt=""
                loading="lazy"
                style={{ "--d": `${200 + index * 450}ms` } as CSSProperties}
                className={`size-full object-cover ${step.image} ${step.motion}`}
              />
            </div>
          </Play>
          <p className="mt-3 flex items-baseline justify-between gap-3 text-[0.9375rem]">
            <span className="font-medium">{step.title}</span>
            <span className="text-soft font-mono text-[0.8125rem]">
              {step.detail}
            </span>
          </p>
        </li>
      ))}
    </ol>
  )
}
