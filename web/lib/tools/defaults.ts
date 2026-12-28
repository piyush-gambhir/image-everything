export const resizeDefaults = {
  width: 1600,
  fit: "inside",
  position: "center",
  kernel: "lanczos3",
  background: "#00000000",
  withoutEnlargement: true,
  withoutReduction: false,
} as const
export const extendDefaults = {
  top: 24,
  right: 24,
  bottom: 24,
  left: 24,
  mode: "background",
  background: "#00000000",
} as const
export const normalizeDefaults = {
  mode: "normalize",
  lower: 1,
  upper: 99,
  width: 3,
  height: 3,
  maxSlope: 3,
} as const
export const filterDefaults = {
  kind: "grayscale",
  alpha: false,
  value: 128,
  grayscale: true,
  color: "#6d5dfc",
} as const
export const enhanceDefaults = {
  normalize: true,
  brightness: 1,
  saturation: 1,
  hue: 0,
  sharpen: true,
} as const
