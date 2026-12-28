import { expect, it } from "vitest"
import { validateImageFile } from "@/lib/files"
import { getWeekNumber } from "@/utils/calendar"
import { formatDuration, getDurationProgress } from "@/utils/duration"
import { parseTime, parseDate } from "@/utils/time-parser"
import { parseTimestamp } from "@/utils/timestamp"
import { getTimezoneOffset, isDaylightSavingTime } from "@/utils/timezone"

it("rejects empty images even when the MIME type is supported", () => {
  expect(
    validateImageFile(new File([], "empty.png", { type: "image/png" }))
  ).toMatch(/empty$/)
})

it("counts ISO weeks across a year boundary", () => {
  expect(getWeekNumber(new Date(2021, 0, 1))).toBe(53)
  expect(getWeekNumber(new Date(2021, 0, 4))).toBe(1)
})

it("rejects impossible calendar days, timestamps and clock readings", () => {
  expect(parseDate("2023-02-29")).toBeNull()
  expect(parseTime("13:00 PM")).toBeNull()
  expect(parseTime("11:60 AM")).toBeNull()
  expect(parseTimestamp(Infinity)).toBeNull()
})

it("renders subsecond durations and clamps progress before the start", () => {
  expect(formatDuration(500)).toBe("0s")
  expect(formatDuration(-500, { verbose: true })).toBe("0 seconds")
  expect(getDurationProgress(Date.now() + 60000, 1000)).toBe(0)
})

it("uses the target zone's offset and summer time regardless of host zone", () => {
  const july = "2025-07-01T12:00:00.751Z"
  expect(getTimezoneOffset(july, "Asia/Kathmandu")).toBe(345)
  expect(getTimezoneOffset(july, "America/New_York")).toBe(-240)
  expect(isDaylightSavingTime(july, "America/New_York")).toBe(true)
  expect(isDaylightSavingTime(july, "Australia/Sydney")).toBe(false)
})
