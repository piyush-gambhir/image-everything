"use client"
import { Choice } from "@/components/ui/field-controls"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDownToLine,
  Columns2,
  ImagePlus,
  LockKeyhole,
  RotateCcw,
} from "lucide-react"
import Image from "next/image"
import { asset } from "@/lib/asset"
import {
  channels,
  dimensions,
  looks,
  renderPhoto,
  type Format,
  type Look,
} from "./render"
import s from "./studio.module.css"

type Source = { image: HTMLImageElement; name: string }
type Output = { url: string; size: number }

export function Studio({
  extract = false,
  convert = false,
}: {
  extract?: boolean
  convert?: boolean
}) {
  const initialLook = extract ? "Red" : "Original"
  const initialLimit = extract || convert ? Infinity : 1920
  const [file, setFile] = useState<File>()
  const [source, setSource] = useState<Source>()

  const [error, setError] = useState("")
  const [look, setLook] = useState<Look>(initialLook)
  const [limit, setLimit] = useState(initialLimit)
  const [quality, setQuality] = useState(85)
  const [format, setFormat] = useState<Format>(
    extract || convert ? "png" : "jpeg"
  )
  const [before, setBefore] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const request = useMemo(
    () => ({ source, limit, look, format, quality }),
    [source, limit, look, format, quality]
  )
  const [result, setResult] = useState<Output & { request: typeof request }>()
  const output = result?.request === request ? result : undefined

  function defaultFormat(photo?: File): Format {
    if (convert) return photo?.type === "image/png" ? "webp" : "png"
    return extract || photo?.type === "image/png" ? "png" : "jpeg"
  }
  function changePhoto(next?: File) {
    setError("")
    setSource(undefined)
    setFile(next)
    reset(next)
  }
  function reset(photo?: File) {
    setLook(initialLook)
    setLimit(initialLimit)
    setQuality(85)
    setFormat(defaultFormat(photo))
    setBefore(false)
  }

  function open(next?: File) {
    if (!next) return
    if (
      next.size > 25 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(next.type)
    ) {
      setError("Choose a JPEG, PNG or WebP up to 25 MB.")
      return
    }
    changePhoto(next)
  }

  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : asset("/sample.jpg")
    const image = new window.Image()
    image.onload = () => {
      if (image.naturalWidth * image.naturalHeight > 50000000) {
        setError("Choose a photo under 50 megapixels.")
        return
      }
      setSource({ image, name: file?.name ?? "Mountains · Sample" })
    }
    image.onerror = () =>
      setError("Unable to open this photo. Try another file.")
    image.src = url
    return () => {
      image.onload = image.onerror = null
      if (file) URL.revokeObjectURL(url)
    }
  }, [file])

  useEffect(() => {
    const { source, limit, look, format, quality } = request
    if (!source) return
    let active = true

    const timer = setTimeout(async () => {
      try {
        const blob = await renderPhoto(
          source.image,
          limit,
          look,
          format,
          quality
        )
        if (!active) return
        const url = URL.createObjectURL(blob)
        setResult({ request, url, size: blob.size })
        setError("")
      } catch {
        if (active)
          setError(
            "Couldn’t prepare this image. Try a smaller size or another format."
          )
      }
    }, 140)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [request])

  useEffect(() => {
    if (!result) return
    return () => URL.revokeObjectURL(result.url)
  }, [result])

  const size = source && dimensions(source.image, limit)
  const name = file?.name.replace(/\.[^.]+$/, "") || "mountains"
  return (
    <div className={s.studio} data-extract={extract}>
      <header className={s.heading}>
        <div>
          <h1>
            {convert
              ? "Convert image"
              : extract
                ? "Extract channel"
                : "Photo studio"}
          </h1>
          <p>
            <LockKeyhole />
            {extract
              ? "Export grayscale on this device."
              : convert
                ? "Drop a photo anywhere to convert it on this device."
                : "Your photo stays on this device."}
          </p>
        </div>
        <input
          hidden
          type="file"
          data-page-drop="a photo"
          ref={input}
          accept="image/jpeg,image/png,image/webp"
          aria-label="Choose a photo"
          onChange={(e) => {
            open(e.target.files?.[0])
            e.target.value = ""
          }}
        />
        <button onClick={() => input.current?.click()}>
          <ImagePlus />
          Open photo
        </button>
      </header>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      <div className={s.workspace}>
        <section aria-label="Photo preview" className={s.preview}>
          <div className={s.stage}>
            {source && (
              <Image
                unoptimized
                fill
                alt="Photo preview"
                src={
                  before || result?.request.source !== source
                    ? source.image.src
                    : result.url
                }
              />
            )}
            <button
              disabled={!source}
              aria-pressed={before}
              onClick={() => setBefore(!before)}
            >
              <Columns2 />
              {before
                ? extract
                  ? "Show channel"
                  : convert
                    ? "Show conversion"
                    : "Show edit"
                : "Show original"}
            </button>
          </div>
          <div className={s.meta}>
            <span>
              {source?.name}
              {convert && file && " · " + Math.ceil(file.size / 1024) + " KB"}
            </span>
            {file && (
              <button
                onClick={() => {
                  changePhoto()
                }}
              >
                Use sample
              </button>
            )}
          </div>
          {!extract && !convert && (
            <>
              <div className={s.row}>
                <h2>Look</h2>
                <button onClick={() => reset(file)}>
                  <RotateCcw />
                  Reset
                </button>
              </div>
              <div className={s.looks}>
                {looks.map((label) => (
                  <button
                    key={label}
                    aria-pressed={look === label}
                    onClick={() => {
                      setLook(label)
                      setBefore(false)
                    }}
                  >
                    <span>
                      {source && (
                        <Image unoptimized alt="" fill src={source.image.src} />
                      )}
                    </span>
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}{" "}
        </section>
        <section aria-label="Export settings" className={s.panel}>
          {extract ? (
            <fieldset>
              <legend>Channel</legend>
              <div className={s.channels}>
                {channels.map((label) => (
                  <button
                    key={label}
                    aria-pressed={look === label}
                    onClick={() => {
                      setLook(label)
                      setBefore(false)
                    }}
                  >
                    <span />
                    {label}
                  </button>
                ))}
              </div>
              <p>
                {look === "Alpha"
                  ? "White is opaque. Black is transparent."
                  : "Brighter areas contain more " + look.toLowerCase() + "."}
              </p>
            </fieldset>
          ) : (
            <>
              <h2>{convert ? "Convert to" : "Export"}</h2>
              {!convert && (
                <label>
                  Longest side
                  <Choice
                    label="Longest side"
                    className="mt-2"
                    value={String(limit)}
                    onChange={(v) => setLimit(Number(v))}
                    options={[640, 1080, 1920, 2560].map((n) => ({
                      label: "Up to " + n + " px",
                      value: String(n),
                    }))}
                  />
                </label>
              )}
            </>
          )}
          <fieldset>
            <legend className={convert ? "sr-only" : undefined}>Format</legend>
            <div className={s.formats}>
              {(["jpeg", "png", "webp"] as const).map((type) => (
                <button
                  key={type}
                  aria-pressed={format === type}
                  onClick={() => setFormat(type)}
                >
                  {type === "webp" ? "WebP" : type.toUpperCase()}
                </button>
              ))}
            </div>
          </fieldset>
          {format !== "png" && (
            <label>
              <span className={s.row}>
                Quality <span>{quality}%</span>
              </span>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </label>
          )}
          <div className={s.summary} aria-live="polite">
            {size && (
              <span>
                {size.width} × {size.height} px
              </span>
            )}
            <span>
              {output
                ? Math.ceil(output.size / 1024) + " KB"
                : error
                  ? ""
                  : "Preparing…"}
            </span>
          </div>
          <a
            className={s.download}
            href={output?.url}
            aria-disabled={!output}
            download={
              name +
              (convert
                ? "-converted."
                : extract
                  ? "-" + look.toLowerCase() + "."
                  : "-edited.") +
              (format === "jpeg" ? "jpg" : format)
            }
          >
            <ArrowDownToLine />
            Download {format === "webp" ? "WebP" : format.toUpperCase()}
          </a>
          <p>
            JPEG, PNG or WebP up to 25 MB. Animated images export as a still.
            {format === "jpeg" && " JPEG uses a white background."}
          </p>
        </section>
      </div>
    </div>
  )
}
