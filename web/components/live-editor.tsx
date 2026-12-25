"use client"

import * as React from "react"

import { asset } from "@/lib/asset"

const WIDTH = 1200
const HEIGHT = 750
const DARK = [23, 32, 92] as const
const LIGHT = [255, 214, 158] as const

type Effect = {
  id: string
  label: string
  endpoint: string
  control: string
  min: number
  max: number
  step: number
  initial: number
  format: (value: number) => string
  options: (value: number) => Record<string, unknown>
  output: (value: number) => string
  draw: (pixels: Uint8ClampedArray, value: number) => void
}

const fullSize = () => `${WIDTH} × ${HEIGHT}`

function eachPixel(
  pixels: Uint8ClampedArray,
  apply: (index: number) => void
): void {
  for (let index = 0; index < pixels.length; index += 4) apply(index)
}

const luminance = (pixels: Uint8ClampedArray, index: number) =>
  0.2126 * pixels[index] +
  0.7152 * pixels[index + 1] +
  0.0722 * pixels[index + 2]

const cropRect = (value: number) => {
  const width = Math.round((WIDTH * value) / 100)
  const height = Math.round((HEIGHT * value) / 100)
  return {
    left: Math.round((WIDTH - width) * 0.62),
    top: Math.round((HEIGHT - height) * 0.62),
    width,
    height,
  }
}

const EFFECTS: Effect[] = [
  {
    id: "duotone",
    label: "Duotone",
    endpoint: "/api/v2/images/duotone",
    control: "Amount",
    min: 0,
    max: 1,
    step: 0.05,
    initial: 1,
    format: (value) => `${Math.round(value * 100)}%`,
    options: (amount) => ({ dark: "#17205c", light: "#ffd69e", amount }),
    output: fullSize,
    draw: (pixels, amount) =>
      eachPixel(pixels, (index) => {
        const tone = luminance(pixels, index) / 255
        for (let channel = 0; channel < 3; channel++) {
          const mapped = DARK[channel] + (LIGHT[channel] - DARK[channel]) * tone
          pixels[index + channel] += (mapped - pixels[index + channel]) * amount
        }
      }),
  },
  {
    id: "adjust",
    label: "Saturation",
    endpoint: "/api/v2/images/adjust",
    control: "Saturation",
    min: 0,
    max: 2,
    step: 0.05,
    initial: 1.6,
    format: (value) => `${value.toFixed(2)}×`,
    options: (saturation) => ({ saturation }),
    output: fullSize,
    draw: (pixels, saturation) =>
      eachPixel(pixels, (index) => {
        const tone = luminance(pixels, index)
        for (let channel = 0; channel < 3; channel++) {
          pixels[index + channel] =
            tone + (pixels[index + channel] - tone) * saturation
        }
      }),
  },
  {
    id: "crop",
    label: "Crop",
    endpoint: "/api/v2/images/crop",
    control: "Area kept",
    min: 30,
    max: 100,
    step: 1,
    initial: 64,
    format: (value) => `${value}%`,
    options: (value) => ({ mode: "rectangle", ...cropRect(value) }),
    output: (value) => {
      const { width, height } = cropRect(value)
      return `${width} × ${height}`
    },
    draw: (pixels, value) => {
      const { left, top, width, height } = cropRect(value)
      eachPixel(pixels, (index) => {
        const x = (index / 4) % WIDTH
        const y = Math.floor(index / 4 / WIDTH)
        const inside =
          x >= left && x < left + width && y >= top && y < top + height
        if (!inside) {
          for (let channel = 0; channel < 3; channel++) {
            pixels[index + channel] =
              pixels[index + channel] * 0.18 + 255 * 0.68
          }
        }
      })
    },
  },
  {
    id: "pixelate",
    label: "Pixelate",
    endpoint: "/api/v2/images/pixelate",
    control: "Block size",
    min: 2,
    max: 64,
    step: 1,
    initial: 20,
    format: (value) => `${value} px`,
    options: (blockSize) => ({ blockSize }),
    output: fullSize,
    draw: (pixels, size) => {
      for (let y = 0; y < HEIGHT; y += size) {
        for (let x = 0; x < WIDTH; x += size) {
          const right = Math.min(x + size, WIDTH)
          const bottom = Math.min(y + size, HEIGHT)
          const sum = [0, 0, 0]
          for (let row = y; row < bottom; row++)
            for (let column = x; column < right; column++)
              for (let channel = 0; channel < 3; channel++)
                sum[channel] += pixels[(row * WIDTH + column) * 4 + channel]
          const count = (right - x) * (bottom - y)
          for (let row = y; row < bottom; row++)
            for (let column = x; column < right; column++)
              for (let channel = 0; channel < 3; channel++)
                pixels[(row * WIDTH + column) * 4 + channel] =
                  sum[channel] / count
        }
      }
    },
  },
  {
    id: "posterize",
    label: "Posterize",
    endpoint: "/api/v2/images/posterize",
    control: "Levels",
    min: 2,
    max: 12,
    step: 1,
    initial: 3,
    format: (value) => String(value),
    options: (levels) => ({ levels }),
    output: fullSize,
    draw: (pixels, levels) =>
      eachPixel(pixels, (index) => {
        for (let channel = 0; channel < 3; channel++) {
          const step = 255 / (levels - 1)
          pixels[index + channel] =
            Math.round(pixels[index + channel] / step) * step
        }
      }),
  },
]

const SWEEP_MS = 5200

export function LiveEditor() {
  const [active, setActive] = React.useState(0)
  const [values, setValues] = React.useState(() =>
    EFFECTS.map((effect) => effect.initial)
  )
  const [source, setSource] = React.useState<ImageData | null>(null)
  const [touched, setTouched] = React.useState(false)
  const [visible, setVisible] = React.useState(false)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const effect = EFFECTS[active]
  const value = values[active]

  React.useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const context = canvas.current?.getContext("2d")
      if (!context) return
      context.drawImage(image, 0, 0, WIDTH, HEIGHT)
      setSource(context.getImageData(0, 0, WIDTH, HEIGHT))
    }
    image.src = asset("/sample.jpg")
    return () => {
      image.onload = null
    }
  }, [])

  React.useEffect(() => {
    const context = canvas.current?.getContext("2d")
    if (!context || !source) return
    const frame = requestAnimationFrame(() => {
      const next = new ImageData(
        new Uint8ClampedArray(source.data),
        WIDTH,
        HEIGHT
      )
      effect.draw(next.data, value)
      context.putImageData(next, 0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [effect, source, value])

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.4 }
    )
    if (canvas.current) observer.observe(canvas.current)
    return () => observer.disconnect()
  }, [])

  // Sweeps each control through its range until someone takes over.
  React.useEffect(() => {
    if (touched || !visible || !source) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const current = EFFECTS[active]
    const start = performance.now()
    const timer = setInterval(() => {
      const progress = (performance.now() - start) / SWEEP_MS
      if (progress >= 1) {
        setActive((active + 1) % EFFECTS.length)
        return
      }
      const position = 0.5 - 0.5 * Math.cos(progress * Math.PI * 2)
      const raw = current.max - (current.max - current.min) * position * 0.92
      const stepped = Number(
        (Math.round(raw / current.step) * current.step).toFixed(2)
      )
      setValues((all) =>
        all.map((item, index) => (index === active ? stepped : item))
      )
    }, 70)
    return () => clearInterval(timer)
  }, [active, source, touched, visible])

  return (
    <div
      onPointerDown={() => setTouched(true)}
      onKeyDown={() => setTouched(true)}
      className="frame"
    >
      <div
        role="group"
        aria-label="Try an edit"
        className="scroll-none flex gap-1 overflow-x-auto border-b px-3 py-2.5"
      >
        {EFFECTS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={index === active}
            onClick={() => setActive(index)}
            className="segment"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_19rem]">
        <canvas
          ref={canvas}
          width={WIDTH}
          height={HEIGHT}
          role="img"
          aria-label={`Mountain lake at sunrise with ${effect.label.toLowerCase()} applied`}
          className="block aspect-[8/5] h-auto w-full bg-surface-3"
        />

        <div className="flex min-w-0 flex-col border-t text-sm lg:border-t-0 lg:border-l">
          <label className="block p-5">
            <span className="flex items-baseline justify-between gap-4">
              <span className="font-medium">{effect.control}</span>
              <output className="tabular-nums">{effect.format(value)}</output>
            </span>
            <input
              type="range"
              min={effect.min}
              max={effect.max}
              step={effect.step}
              value={value}
              onChange={(event) => {
                const next = Number(event.target.value)
                setTouched(true)
                setValues((current) =>
                  current.map((item, index) => (index === active ? next : item))
                )
              }}
              className="mt-3 h-6 w-full cursor-pointer accent-brand"
            />
          </label>

          <div className="flex-1 border-t p-5">
            <p className="text-muted-foreground">Same thing over HTTP</p>
            <div className="mt-3 min-h-40 font-mono text-xs leading-relaxed">
              <p className="break-all">
                <span className="text-brand">POST</span> {effect.endpoint}
              </p>
              <pre className="mt-2 whitespace-pre-wrap text-muted-foreground">
                {JSON.stringify(effect.options(value), null, 2)}
              </pre>
            </div>
          </div>

          <p className="flex justify-between gap-4 border-t p-5">
            <span className="text-muted-foreground">Output</span>
            <span className="tabular-nums">{effect.output(value)} px</span>
          </p>
        </div>
      </div>
    </div>
  )
}
