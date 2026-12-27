"use client"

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
  dimensions,
  looks,
  renderPhoto,
  type Format,
  type Look,
} from "./render"
import s from "./studio.module.css"

type Source = { image: HTMLImageElement; name: string }
type Output = { url: string; size: number }

export function Studio() {
  const [file, setFile] = useState<File>()
  const [source, setSource] = useState<Source>()

  const [error, setError] = useState("")
  const [look, setLook] = useState<Look>("Original")
  const [limit, setLimit] = useState(1920)
  const [quality, setQuality] = useState(85)
  const [format, setFormat] = useState<Format>("jpeg")
  const [before, setBefore] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const request = useMemo(
    () => ({ source, limit, look, format, quality }),
    [source, limit, look, format, quality]
  )
  const [result, setResult] = useState<Output & { request: typeof request }>()
  const output = result?.request === request ? result : undefined

  function changePhoto(next?: File) {
    setError("")
    setSource(undefined)
    setFile(next)
    reset()
    setFormat(next?.type === "image/png" ? "png" : "jpeg")
  }
  function reset() {
    setLook("Original")
    setLimit(1920)
    setQuality(85)
    setFormat(file?.type === "image/png" ? "png" : "jpeg")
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
    let url: string | undefined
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
        url = URL.createObjectURL(blob)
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
      if (url) URL.revokeObjectURL(url)
    }
  }, [request])

  const size = source && dimensions(source.image, limit)
  const name = file?.name.replace(/\.[^.]+$/, "") || "mountains"
  return (
    <div
      className={s.studio}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        open(e.dataTransfer.files[0])
      }}
    >
      <header className={s.heading}>
        <div>
          <h1>Photo studio</h1>
          <p>
            <LockKeyhole />
            Your photo stays on this device.
          </p>
        </div>
        <input
          hidden
          type="file"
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
                src={before || !output ? source.image.src : output.url}
              />
            )}
            <button
              disabled={!source}
              aria-pressed={before}
              onClick={() => setBefore(!before)}
            >
              <Columns2 />
              {before ? "Show edit" : "Show original"}
            </button>
          </div>
          <div className={s.meta}>
            <span>{source?.name}</span>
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
          <div className={s.row}>
            <h2>Look</h2>
            <button onClick={reset}>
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
        </section>
        <section aria-label="Export settings" className={s.panel}>
          <h2>Export</h2>
          <label>
            Longest side
            <select
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            >
              {[640, 1080, 1920, 2560].map((value) => (
                <option key={value} value={value}>
                  Up to {value} px
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Format</legend>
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
            download={name + "-edited." + (format === "jpeg" ? "jpg" : format)}
          >
            <ArrowDownToLine />
            Download {format === "webp" ? "WebP" : format.toUpperCase()}
          </a>
          <p>
            JPEG, PNG or WebP up to 25 MB. Animated images export as a still.
            JPEG uses a white background.
          </p>
        </section>
      </div>
    </div>
  )
}
