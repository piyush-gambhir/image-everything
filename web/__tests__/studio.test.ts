import { expect, it } from "vitest"
import { dimensions, extractChannel } from "@/app/(product)/studio/render"

it.each([
  [1600, 1000, 640, 640, 400],
  [1000, 1600, 640, 400, 640],
  [192, 256, 1920, 192, 256],
  [1, 10000, 640, 1, 640],
])(
  "fits %i × %i inside %i without upscaling",
  (naturalWidth, naturalHeight, limit, width, height) => {
    const photo = new Image()
    Object.defineProperties(photo, {
      naturalWidth: { value: naturalWidth },
      naturalHeight: { value: naturalHeight },
    })
    expect(dimensions(photo, limit)).toEqual({ width, height })
  }
)

it.each([0, 1, 2, 3])("exports channel %i as opaque grayscale", (index) => {
  const pixels = new Uint8ClampedArray([21, 40, 100, 0, 250, 125, 12, 255])
  const a = pixels[index],
    b = pixels[index + 4]
  extractChannel(pixels, index)
  expect([...pixels]).toEqual([a, a, a, 255, b, b, b, 255])
})
