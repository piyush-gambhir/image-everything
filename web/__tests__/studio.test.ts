import { expect, it } from "vitest"
import { dimensions } from "@/app/studio/render"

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
