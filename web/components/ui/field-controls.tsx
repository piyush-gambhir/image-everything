"use client"

import { useState } from "react"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { Popover } from "radix-ui"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select"

export function Choice({
  id,
  label,
  value,
  options,
  onChange,
  className = "",
}: {
  id?: string
  label?: string
  value: string
  options: readonly { value: string; label: string; disabled?: boolean }[]
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        id={id}
        aria-label={label}
        className={"choice " + className}
      >
        <SelectValue placeholder="Choose an option" />
      </SelectTrigger>
      <SelectContent position="popper" sideOffset={4} className="choice-menu">
        {options.map((option) => (
          <SelectItem
            disabled={option.disabled}
            key={option.value}
            value={option.value}
            data-value={option.value}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const colors = [
  "#ffffff",
  "#d4d7dc",
  "#677281",
  "#112233",
  "#000000",
  "#ff5023",
  "#ffb2e5",
  "#facc15",
  "#10b981",
  "#2563eb",
]
export function Swatch({
  label,
  color,
  onChange,
}: {
  label: string
  color: string
  onChange: (value: string) => void
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        className="swatch"
        aria-label={label + " color picker"}
        style={{ backgroundColor: color }}
      />
      <Popover.Portal>
        <Popover.Content
          className="picker"
          sideOffset={8}
          collisionPadding={12}
          aria-label={"Choose " + label}
        >
          <div className="grid grid-cols-5 gap-2">
            {colors.map((hex) => (
              <button
                type="button"
                key={hex}
                aria-label={hex}
                className="swatch"
                style={{ backgroundColor: hex }}
                onClick={() => onChange(hex)}
              />
            ))}
          </div>
          {["Red", "Green", "Blue"].map((channel, index) => {
            const start = index * 2 + 1
            const current = parseInt(color.slice(start, start + 2), 16)
            return (
              <label
                key={channel}
                className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2 text-sm"
              >
                {channel}
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={current}
                  onChange={(e) =>
                    onChange(
                      color.slice(0, start) +
                        Number(e.target.value).toString(16).padStart(2, "0") +
                        color.slice(start + 2)
                    )
                  }
                />
                <span className="text-right tabular-nums">{current}</span>
              </label>
            )
          })}
          <Popover.Close className="picker-done">Done</Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

const pad = (value: number) => String(value).padStart(2, "0")
export function DateField({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const [month, setMonth] = useState(() =>
    value ? new Date(value) : new Date()
  )
  const y = month.getFullYear(),
    m = month.getMonth()
  const first = new Date(y, m, 1).getDay(),
    count = new Date(y, m + 1, 0).getDate()
  const [day, time = "00:00"] = value.split("T")
  const date = (d: number) => [y, pad(m + 1), pad(d)].join("-")
  return (
    <Popover.Root>
      <Popover.Trigger id={id} className="date-field">
        <CalendarDays size={16} />
        {value.replace("T", " ") || "Choose date and time"}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="picker"
          sideOffset={6}
          collisionPadding={10}
          aria-label="Capture date and time"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setMonth(new Date(y, m - 1, 1))}
            >
              <ChevronLeft size={16} />
            </button>
            {month.toLocaleDateString("en", { month: "long" })}
            <input
              type="number"
              aria-label="Year"
              className="w-16 rounded-lg p-2"
              key={y}
              defaultValue={y}
              onBlur={(e) => {
                const v = Number(e.target.value)
                if (v >= 1000 && v <= 9999) setMonth(new Date(v, m, 1))
                else e.target.value = String(y)
              }}
            />
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setMonth(new Date(y, m + 1, 1))}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-sm">
            {Array.from("SMTWTFS", (s, i) => (
              <span key={i} className="text-xs text-muted-foreground">
                {s}
              </span>
            ))}
            {Array.from({ length: count }, (_, i) => (
              <button
                type="button"
                key={i}
                style={{ gridColumnStart: i === 0 ? first + 1 : undefined }}
                aria-pressed={day === date(i + 1)}
                onClick={() => onChange(date(i + 1) + "T" + time)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="clock-row flex items-center gap-2">
            {["Hour", "Minute"].map((label, i) => (
              <Choice
                key={label}
                label={label}
                value={time.split(":")[i]}
                options={Array.from({ length: i ? 60 : 24 }, (_, v) => ({
                  value: pad(v),
                  label: pad(v),
                }))}
                onChange={(v) =>
                  onChange(
                    (day || date(1)) +
                      "T" +
                      (i ? time.slice(0, 3) + v : v + time.slice(2))
                  )
                }
              />
            ))}
            <button type="button" onClick={() => onChange("")}>
              Clear
            </button>
            <Popover.Close className="picker-done">Done</Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
