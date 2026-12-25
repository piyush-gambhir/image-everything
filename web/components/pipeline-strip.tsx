import { asset } from "@/lib/asset"

const STEPS = [
  { title: "Upload", detail: "1600 × 1000", frame: "w-full", image: "" },
  { title: "Resize", detail: "width: 1200", frame: "w-3/4", image: "" },
  {
    title: "Adjust",
    detail: "saturation: 1.4",
    frame: "w-3/4",
    image: "saturate-[1.4]",
  },
  {
    title: "Frame",
    detail: "radius: 32",
    frame: "w-3/4",
    image: "rounded-xl saturate-[1.4]",
  },
]

export function PipelineStrip() {
  return (
    <ol className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4">
      {STEPS.map((step) => (
        <li key={step.title}>
          <div className="grid aspect-[8/5] place-items-center overflow-hidden rounded-lg bg-surface-3">
            <div className={`${step.frame} aspect-[8/5]`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset("/sample.jpg")}
                alt=""
                loading="lazy"
                className={`size-full object-cover ${step.image}`}
              />
            </div>
          </div>
          <p className="mt-3 flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{step.title}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {step.detail}
            </span>
          </p>
        </li>
      ))}
    </ol>
  )
}
