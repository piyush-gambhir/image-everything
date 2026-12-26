"use client"

import * as React from "react"
import { Check, MousePointer2 } from "lucide-react"

import { asset } from "@/lib/asset"

const DARK = [23, 32, 92] as const
const LIGHT = [255, 214, 158] as const

type Size = { width: number; height: number }
type Point = { x: number; y: number }
type Rect = { left: number; top: number; right: number; bottom: number }
type Corner = "tl" | "tr" | "bl" | "br"

/** The photo is wide on a desktop and nearly square on a phone. */
const WIDE: Size = { width: 1200, height: 390 }
const TALL: Size = { width: 900, height: 720 }

type Effect = {
  id: string
  label: string
  endpoint: string
  control: string
  /** Weakest and strongest setting, from the bottom of the photo to the top. */
  from: number
  to: number
  step: number
  format: (value: number) => string
  options: (value: number) => Record<string, unknown>
  draw: (pixels: Uint8ClampedArray, value: number, size: Size) => void
}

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

const EFFECTS: Effect[] = [
  {
    id: "duotone",
    label: "Duotone",
    endpoint: "/api/v2/images/duotone",
    control: "Amount",
    from: 0,
    to: 1,
    step: 0.05,
    format: (value) => `${Math.round(value * 100)}%`,
    options: (amount) => ({ dark: "#17205c", light: "#ffd69e", amount }),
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
    from: 0,
    to: 2,
    step: 0.05,
    format: (value) => `${value.toFixed(2)}×`,
    options: (saturation) => ({ saturation }),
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
    id: "pixelate",
    label: "Pixelate",
    endpoint: "/api/v2/images/pixelate",
    control: "Block size",
    from: 2,
    to: 64,
    step: 1,
    format: (value) => `${value} px`,
    options: (blockSize) => ({ blockSize }),
    draw: (pixels, size, { width, height }) => {
      for (let y = 0; y < height; y += size) {
        for (let x = 0; x < width; x += size) {
          const right = Math.min(x + size, width)
          const bottom = Math.min(y + size, height)
          const sum = [0, 0, 0]
          for (let row = y; row < bottom; row++)
            for (let column = x; column < right; column++)
              for (let channel = 0; channel < 3; channel++)
                sum[channel] += pixels[(row * width + column) * 4 + channel]
          const count = (right - x) * (bottom - y)
          for (let row = y; row < bottom; row++)
            for (let column = x; column < right; column++)
              for (let channel = 0; channel < 3; channel++)
                pixels[(row * width + column) * 4 + channel] =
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
    from: 12,
    to: 2,
    step: 1,
    format: (value) => String(value),
    options: (levels) => ({ levels }),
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

const TOOLS = [
  ...EFFECTS.map(({ id, label }) => ({ id, label })),
  { id: "crop", label: "Crop" },
]

const START: Point = { x: 0.36, y: 0.2 }
const FRAMED: Rect = { left: 0.3, top: 0.12, right: 0.78, bottom: 0.86 }
const SMALLEST = 0.12

const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value))

const settingAt = (effect: Effect, y: number) => {
  // The very top and bottom are hard to reach, so the range ends before them.
  const strength = clamp((0.92 - y) / 0.84)
  const raw = effect.from + (effect.to - effect.from) * strength
  return Number((Math.round(raw / effect.step) * effect.step).toFixed(2))
}

const pixelRect = (rect: Rect, { width, height }: Size) => {
  const left = Math.round(rect.left * width)
  const top = Math.round(rect.top * height)
  return {
    left,
    top,
    width: Math.round(rect.right * width) - left,
    height: Math.round(rect.bottom * height) - top,
  }
}

const moveCorner = (rect: Rect, corner: Corner, { x, y }: Point): Rect => ({
  left: corner.endsWith("l") ? clamp(x, 0, rect.right - SMALLEST) : rect.left,
  right: corner.endsWith("r") ? clamp(x, rect.left + SMALLEST) : rect.right,
  top: corner.startsWith("t") ? clamp(y, 0, rect.bottom - SMALLEST) : rect.top,
  bottom: corner.startsWith("b") ? clamp(y, rect.top + SMALLEST) : rect.bottom,
})

const moveRect = (rect: Rect, dx: number, dy: number): Rect => {
  const x = clamp(dx, -rect.left, 1 - rect.right)
  const y = clamp(dy, -rect.top, 1 - rect.bottom)
  return {
    left: rect.left + x,
    right: rect.right + x,
    top: rect.top + y,
    bottom: rect.bottom + y,
  }
}

/** Follows [time, ...numbers] stops, easing between each pair. */
const follow = (stops: number[][], time: number) => {
  const next = stops.findIndex((stop) => stop[0] > time)
  if (next === -1) return stops[stops.length - 1].slice(1)
  if (next === 0) return stops[0].slice(1)
  const [before, after] = [stops[next - 1], stops[next]]
  const part = (time - before[0]) / (after[0] - before[0])
  const eased = part * part * (3 - 2 * part)
  return before
    .slice(1)
    .map((value, index) => value + (after[index + 1] - value) * eased)
}

const EFFECT_STOPS = [
  [0, 0.94, 0.5],
  [350, 0.94, 0.5],
  [1700, 0.2, 0.2],
  [2300, 0.2, 0.2],
  [3500, 0.6, 0.82],
  [4700, 0.4, 0.14],
  [5600, 0.4, 0.14],
]
const CROP_STOPS = [
  [0, 0, 0, 1, 1],
  [500, 0, 0, 1, 1],
  [1500, 0, 0, 0.56, 0.78],
  [2000, 0, 0, 0.56, 0.78],
  [3300, 0.36, 0.12, 0.92, 0.9],
  [3800, 0.36, 0.12, 0.92, 0.9],
  [4600, 0.36, 0.12, 0.8, 0.9],
  [5600, 0.36, 0.12, 0.8, 0.9],
]
const DEMO_MS = 6000

/** One photo to edit by hand, and the API request that does the same. */
export function LiveEditor() {
  const [tool, setTool] = React.useState(EFFECTS[0].id)
  const [at, setAt] = React.useState(START)
  const [rect, setRect] = React.useState(FRAMED)
  const [size, setSize] = React.useState(WIDE)
  const [source, setSource] = React.useState<ImageData | null>(null)
  const [visible, setVisible] = React.useState(false)
  // The demo hand plays each tool in turn until someone picks one.
  const [chosen, setChosen] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [hand, setHand] = React.useState<Point | null>(null)
  const [round, setRound] = React.useState(0)

  const stage = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const drag = React.useRef<{
    corner: Corner | null
    from: Point
    rect: Rect
  } | null>(null)

  const effect = EFFECTS.find((item) => item.id === tool)
  const value = effect ? settingAt(effect, at.y) : 0

  React.useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)")
    const update = () => setSize(query.matches ? TALL : WIDE)
    update()
    query.addEventListener("change", update)
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.4 }
    )
    if (stage.current) observer.observe(stage.current)
    return () => {
      query.removeEventListener("change", update)
      observer.disconnect()
    }
  }, [])

  React.useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const scratch = document.createElement("canvas")
      scratch.width = size.width
      scratch.height = size.height
      const context = scratch.getContext("2d")
      if (!context) return
      // The same crop as `object-fit: cover` with `object-position: 50% 20%`.
      const scale = Math.max(
        size.width / image.naturalWidth,
        size.height / image.naturalHeight
      )
      const width = image.naturalWidth * scale
      const height = image.naturalHeight * scale
      context.drawImage(
        image,
        (size.width - width) * 0.5,
        (size.height - height) * 0.2,
        width,
        height
      )
      setSource(context.getImageData(0, 0, size.width, size.height))
    }
    image.src = asset("/sample.jpg")
    return () => {
      image.onload = null
    }
  }, [size])

  React.useEffect(() => {
    const context = canvas.current?.getContext("2d")
    if (!context || !source || !effect) return
    const next = new ImageData(
      new Uint8ClampedArray(source.data),
      source.width,
      source.height
    )
    effect.draw(next.data, value, source)
    context.putImageData(next, 0, 0)
  }, [effect, source, value])

  React.useEffect(() => {
    if (!visible || busy || !source) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const time = now - start
      if (time > DEMO_MS) {
        setHand(null)
        if (chosen) return
        const next =
          (TOOLS.findIndex((item) => item.id === tool) + 1) % TOOLS.length
        setTool(TOOLS[next].id)
        setRound((count) => count + 1)
        return
      }
      if (tool === "crop") {
        const [left, top, right, bottom] = follow(CROP_STOPS, time)
        setRect({ left, top, right, bottom })
        // Pull a corner, then hold the middle to move, then pull again.
        const [grip] = follow(
          [
            [0, 0],
            [1500, 0],
            [2000, 1],
            [3300, 1],
            [3800, 0],
          ],
          time
        )
        setHand({
          x: right + ((left + right) / 2 - right) * grip,
          y: bottom + ((top + bottom) / 2 - bottom) * grip,
        })
      } else {
        const [x, y] = follow(EFFECT_STOPS, time)
        setAt({ x, y })
        setHand({ x, y })
      }
      frame = requestAnimationFrame(step)
    })
    return () => {
      cancelAnimationFrame(frame)
      setHand(null)
    }
  }, [visible, busy, source, tool, chosen, round])

  const takeOver = () => {
    setBusy(true)
    setChosen(true)
  }

  const select = (id: string) => {
    setChosen(true)
    setBusy(false)
    setTool(id)
    setAt(START)
    setRect(FRAMED)
    setRound(round + 1)
  }

  const pointOf = (event: React.PointerEvent): Point => {
    const box = stage.current!.getBoundingClientRect()
    return {
      x: clamp((event.clientX - box.left) / box.width),
      y: clamp((event.clientY - box.top) / box.height),
    }
  }

  const grab = (event: React.PointerEvent, corner: Corner | null) => {
    if (event.button !== 0) return
    event.stopPropagation()
    takeOver()
    stage.current?.setPointerCapture(event.pointerId)
    const from = pointOf(event)
    drag.current = { corner, from, rect }
    if (effect) setAt(from)
  }

  const onMove = (event: React.PointerEvent) => {
    const held = drag.current
    if (!held) return
    const point = pointOf(event)
    if (effect) setAt(point)
    else if (held.corner) setRect(moveCorner(held.rect, held.corner, point))
    else
      setRect(moveRect(held.rect, point.x - held.from.x, point.y - held.from.y))
  }

  const release = () => {
    drag.current = null
  }

  /** Arrow keys do what dragging does. */
  const onKey = (
    event: React.KeyboardEvent,
    move: (dx: number, dy: number) => void
  ) => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-0.03, 0],
      ArrowRight: [0.03, 0],
      ArrowUp: [0, -0.04],
      ArrowDown: [0, 0.04],
    }
    const by = steps[event.key]
    if (!by) return
    event.preventDefault()
    takeOver()
    move(...by)
  }

  const crop = pixelRect(rect, size)
  const options = JSON.stringify(
    effect ? effect.options(value) : { mode: "rectangle", ...crop }
  )
  const output = effect ? size : crop
  const percent = (part: number) => `${part * 100}%`

  return (
    <div className="desk">
      <div role="group" aria-label="Pick an edit" className="desk-tools">
        {TOOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === tool}
            onClick={() => select(item.id)}
            className="segment"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        ref={stage}
        className="photo"
        onPointerEnter={(event) =>
          event.pointerType === "mouse" && setBusy(true)
        }
        onPointerLeave={() => !chosen && setBusy(false)}
        onPointerDown={(event) => effect && grab(event, null)}
        onPointerMove={onMove}
        onPointerUp={release}
        onPointerCancel={release}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset("/sample.jpg")}
          alt="Mountain lake at sunrise"
          draggable={false}
        />
        <canvas
          ref={canvas}
          width={size.width}
          height={size.height}
          aria-hidden
          hidden={!effect}
          style={{ clipPath: `inset(0 0 0 ${percent(at.x)})` }}
        />

        {effect ? (
          <>
            <span
              aria-hidden
              className="photo-line"
              style={{ left: percent(at.x) }}
            />
            <div
              role="slider"
              tabIndex={0}
              aria-label={effect.control}
              aria-orientation="vertical"
              aria-valuemin={Math.min(effect.from, effect.to)}
              aria-valuemax={Math.max(effect.from, effect.to)}
              aria-valuenow={value}
              aria-valuetext={effect.format(value)}
              className="photo-grip"
              style={{ left: percent(at.x), top: percent(at.y) }}
              onKeyDown={(event) =>
                onKey(event, (dx, dy) =>
                  setAt({
                    x: clamp(at.x + dx),
                    y: clamp(at.y + dy, 0.08, 0.92),
                  })
                )
              }
            >
              <span className="photo-value" data-side={at.x > 0.7 && "left"}>
                {effect.control} {effect.format(value)}
              </span>
            </div>
          </>
        ) : (
          <div
            className="photo-crop"
            style={{
              left: percent(rect.left),
              top: percent(rect.top),
              right: percent(1 - rect.right),
              bottom: percent(1 - rect.bottom),
            }}
          >
            <button
              type="button"
              aria-label="Move the crop with the arrow keys"
              className="photo-move"
              onPointerDown={(event) => grab(event, null)}
              onKeyDown={(event) =>
                onKey(event, (dx, dy) => setRect(moveRect(rect, dx, dy)))
              }
            />
            {(
              [
                ["tl", "top left"],
                ["tr", "top right"],
                ["bl", "bottom left"],
                ["br", "bottom right"],
              ] as const
            ).map(([corner, name]) => (
              <button
                key={corner}
                type="button"
                aria-label={`Move the ${name} corner with the arrow keys`}
                className={`photo-corner ${corner}`}
                onPointerDown={(event) => grab(event, corner)}
                onKeyDown={(event) =>
                  onKey(event, (dx, dy) =>
                    setRect(
                      moveCorner(rect, corner, {
                        x: (corner.endsWith("l") ? rect.left : rect.right) + dx,
                        y:
                          (corner.startsWith("t") ? rect.top : rect.bottom) +
                          dy,
                      })
                    )
                  )
                }
              />
            ))}
          </div>
        )}

        {hand && (
          <span
            aria-hidden
            className="photo-hand"
            style={{ left: percent(hand.x), top: percent(hand.y) }}
          >
            <MousePointer2 />
          </span>
        )}
      </div>

      <div className="desk-bar">
        <p className="desk-request">
          <span>
            <b>POST</b> {effect?.endpoint ?? "/api/v2/images/crop"}
          </span>
          <span>file=lake.jpg</span>
          <span>options={options}</span>
        </p>
        <p className="desk-status">
          {chosen ? (
            <>
              <Check aria-hidden />
              {output.width} × {output.height} px
            </>
          ) : effect ? (
            "Drag anywhere on the photo"
          ) : (
            "Drag a corner"
          )}
        </p>
      </div>
    </div>
  )
}
