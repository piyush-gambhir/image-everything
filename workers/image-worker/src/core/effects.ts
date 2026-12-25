import {
  ChromaKeyOptionsSchema,
  ColorMatrixOptionsSchema,
  ColorSpaceOptionsSchema,
  ConvolveOptionsSchema,
  DuotoneOptionsSchema,
  ExtractChannelOptionsSchema,
  LIMITS,
  LevelsOptionsSchema,
  MAX_RAW_BYTES,
  MorphologyOptionsSchema,
  NoiseOptionsSchema,
  PosterizeOptionsSchema,
  ReplaceColorOptionsSchema,
  SolarizeOptionsSchema,
  type OutputFormat,
} from "@image-everything/contracts";
import sharp, { type Sharp } from "sharp";

import { DomainError } from "./errors";
import { enforceOutputDimensions, openStillImage } from "./input";
import { encodeImage, type ImageExecutionResult } from "./output";

type RgbaImage = {
  data: Buffer;
  width: number;
  height: number;
};
type Rgb = [number, number, number];

function byte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function rgb(hex: string): Rgb {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function deadlineCheck(started: number): void {
  if (Date.now() - started > LIMITS.deadlineMs) {
    throw new DomainError(
      "EXECUTION_TIMEOUT",
      "Image processing exceeded its execution deadline.",
      504,
      { retryable: true },
    );
  }
}

async function rgbaImage(buffer: Buffer): Promise<RgbaImage> {
  const opened = await openStillImage(buffer);
  enforceOutputDimensions(opened.width, opened.height);
  if (opened.width * opened.height * 4 > MAX_RAW_BYTES) {
    throw new DomainError(
      "OUTPUT_LIMIT_EXCEEDED",
      `Pixel effects require at most ${MAX_RAW_BYTES} bytes of decoded RGBA pixels.`,
      413,
    );
  }
  const { data, info } = await opened.image
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function rawPipeline(image: RgbaImage): Sharp {
  return sharp(image.data, {
    raw: { width: image.width, height: image.height, channels: 4 },
    limitInputPixels: LIMITS.maxInputPixels,
  }).timeout({ seconds: Math.ceil(LIMITS.deadlineMs / 1000) });
}

function setRgb(
  data: Buffer,
  offset: number,
  r: number,
  g: number,
  b: number,
): void {
  data[offset] = byte(r);
  data[offset + 1] = byte(g);
  data[offset + 2] = byte(b);
}

function morphologyPass(
  image: RgbaImage,
  radius: number,
  maximum: boolean,
  horizontal: boolean,
): void {
  const { width, height, data } = image;
  const length = horizontal ? width : height;
  const lines = horizontal ? height : width;
  const output = Buffer.from(data);
  const queue = new Int32Array(length);
  const started = Date.now();
  for (let line = 0; line < lines; line += 1) {
    if (line % 64 === 0) deadlineCheck(started);
    const offset = (index: number, channel: number) =>
      (horizontal ? line * width + index : index * width + line) * 4 + channel;
    for (let channel = 0; channel < 3; channel += 1) {
      let head = 0;
      let tail = 0;
      let next = 0;
      for (let index = 0; index < length; index += 1) {
        const right = Math.min(length - 1, index + radius);
        while (next <= right) {
          const value = data[offset(next, channel)];
          while (
            tail > head &&
            (maximum
              ? data[offset(queue[tail - 1], channel)] <= value
              : data[offset(queue[tail - 1], channel)] >= value)
          ) {
            tail -= 1;
          }
          queue[tail++] = next++;
        }
        while (queue[head] < index - radius) head += 1;
        output[offset(index, channel)] = data[offset(queue[head], channel)];
      }
    }
  }
  image.data = output;
}

function morphology(image: RgbaImage, radius: number, maximum: boolean): void {
  morphologyPass(image, radius, maximum, true);
  morphologyPass(image, radius, maximum, false);
}

function finish(
  image: RgbaImage,
  filename: string,
  options: { format: OutputFormat; quality: number; lossless: boolean },
): Promise<ImageExecutionResult> {
  return encodeImage(rawPipeline(image), options.format, filename, options);
}

export async function executeEffect(
  toolId: string,
  buffer: Buffer,
  filename: string,
  inputOptions: unknown,
): Promise<ImageExecutionResult> {
  switch (toolId) {
    case "color-space": {
      const options = ColorSpaceOptionsSchema.parse(inputOptions);
      const opened = await openStillImage(buffer);
      enforceOutputDimensions(opened.width, opened.height);
      return encodeImage(
        opened.image.toColourspace(options.space),
        options.format,
        filename,
        options,
      );
    }
    case "extract-channel": {
      const options = ExtractChannelOptionsSchema.parse(inputOptions);
      const opened = await openStillImage(buffer);
      enforceOutputDimensions(opened.width, opened.height);
      if (opened.width * opened.height * 4 > MAX_RAW_BYTES) {
        throw new DomainError(
          "OUTPUT_LIMIT_EXCEEDED",
          `Pixel effects require at most ${MAX_RAW_BYTES} bytes of decoded RGBA pixels.`,
          413,
        );
      }
      return encodeImage(
        opened.image
          .toColourspace("srgb")
          .ensureAlpha()
          .extractChannel(options.channel),
        options.format,
        filename,
        options,
      );
    }
    case "duotone": {
      const options = DuotoneOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const dark = rgb(options.dark);
      const light = rgb(options.light);
      const amount = options.amount;
      const keep = 1 - amount;
      const dr = dark[0];
      const dg = dark[1];
      const db = dark[2];
      const spanR = light[0] - dr;
      const spanG = light[1] - dg;
      const spanB = light[2] - db;
      const data = image.data;
      const started = Date.now();
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        const red = data[offset]!;
        const green = data[offset + 1]!;
        const blue = data[offset + 2]!;
        const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
        setRgb(
          data,
          offset,
          red * keep + (dr + spanR * luminance) * amount,
          green * keep + (dg + spanG * luminance) * amount,
          blue * keep + (db + spanB * luminance) * amount,
        );
      }
      return finish(image, filename, options);
    }
    case "posterize": {
      const options = PosterizeOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const factor = options.levels - 1;
      const lut = new Uint8Array(256);
      for (let v = 0; v < 256; v += 1) {
        lut[v] = byte((Math.round((v / 255) * factor) * 255) / factor);
      }
      const data = image.data;
      const started = Date.now();
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        data[offset] = lut[data[offset]!]!;
        data[offset + 1] = lut[data[offset + 1]!]!;
        data[offset + 2] = lut[data[offset + 2]!]!;
      }
      return finish(image, filename, options);
    }
    case "solarize": {
      const options = SolarizeOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const threshold = options.threshold;
      const lut = new Uint8Array(256);
      for (let v = 0; v < 256; v += 1) {
        lut[v] = v >= threshold ? 255 - v : v;
      }
      const data = image.data;
      const started = Date.now();
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        data[offset] = lut[data[offset]!]!;
        data[offset + 1] = lut[data[offset + 1]!]!;
        data[offset + 2] = lut[data[offset + 2]!]!;
      }
      return finish(image, filename, options);
    }
    case "levels": {
      const options = LevelsOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const lut = new Uint8Array(256);
      const span = options.white - options.black;
      const invGamma = 1 / options.gamma;
      for (let v = 0; v < 256; v += 1) {
        lut[v] = byte(
          255 *
            Math.pow(
              Math.max(0, Math.min(1, (v - options.black) / span)),
              invGamma,
            ),
        );
      }
      const data = image.data;
      const started = Date.now();
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        data[offset] = lut[data[offset]!]!;
        data[offset + 1] = lut[data[offset + 1]!]!;
        data[offset + 2] = lut[data[offset + 2]!]!;
      }
      return finish(image, filename, options);
    }
    case "color-matrix": {
      const options = ColorMatrixOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = options.matrix;
      const data = image.data;
      const started = Date.now();
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        const red = data[offset]!;
        const green = data[offset + 1]!;
        const blue = data[offset + 2]!;
        setRgb(
          data,
          offset,
          m0 * red + m1 * green + m2 * blue,
          m3 * red + m4 * green + m5 * blue,
          m6 * red + m7 * green + m8 * blue,
        );
      }
      return finish(image, filename, options);
    }
    case "convolve": {
      const options = ConvolveOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const presets = {
        edge: {
          kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1],
          scale: 1,
          offset: 0,
        },
        emboss: {
          kernel: [-2, -1, 0, -1, 1, 1, 0, 1, 2],
          scale: 1,
          offset: 128,
        },
        sharpen: {
          kernel: [0, -1, 0, -1, 5, -1, 0, -1, 0],
          scale: 1,
          offset: 0,
        },
        "box-blur": {
          kernel: [1, 1, 1, 1, 1, 1, 1, 1, 1],
          scale: 9,
          offset: 0,
        },
        custom: {
          kernel: options.kernel,
          scale: options.scale,
          offset: options.offset,
        },
      };

      const source = Buffer.allocUnsafe(image.width * image.height * 3);
      for (
        let offset = 0, dst = 0;
        offset < image.data.length;
        offset += 4, dst += 3
      ) {
        source[dst] = image.data[offset]!;
        source[dst + 1] = image.data[offset + 1]!;
        source[dst + 2] = image.data[offset + 2]!;
      }
      const convolved = await sharp(source, {
        raw: { width: image.width, height: image.height, channels: 3 },
        limitInputPixels: LIMITS.maxInputPixels,
      })
        .timeout({ seconds: Math.ceil(LIMITS.deadlineMs / 1000) })
        .convolve({ width: 3, height: 3, ...presets[options.preset] })
        .raw()
        .toBuffer();
      for (
        let offset = 0, src = 0;
        offset < image.data.length;
        offset += 4, src += 3
      ) {
        image.data[offset] = convolved[src]!;
        image.data[offset + 1] = convolved[src + 1]!;
        image.data[offset + 2] = convolved[src + 2]!;
      }
      return finish(image, filename, options);
    }
    case "morphology": {
      const options = MorphologyOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      morphology(image, options.radius, options.mode === "dilate");
      return finish(image, filename, options);
    }
    case "replace-color": {
      const options = ReplaceColorOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const from = rgb(options.from);
      const to = rgb(options.to);
      const squaredTolerance = options.tolerance ** 2;
      const fr = from[0];
      const fg = from[1];
      const fb = from[2];
      const tr = byte(to[0]);
      const tg = byte(to[1]);
      const tb = byte(to[2]);
      const data = image.data;
      const started = Date.now();
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        const dr = data[offset]! - fr;
        const dg = data[offset + 1]! - fg;
        const db = data[offset + 2]! - fb;
        if (dr * dr + dg * dg + db * db <= squaredTolerance) {
          data[offset] = tr;
          data[offset + 1] = tg;
          data[offset + 2] = tb;
        }
      }
      return finish(image, filename, options);
    }
    case "chroma-key": {
      const options = ChromaKeyOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      const key = rgb(options.color);
      const kr = key[0];
      const kg = key[1];
      const kb = key[2];
      const tol = options.tolerance;
      const softness = options.softness;
      const data = image.data;
      const started = Date.now();
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        const dr = data[offset]! - kr;
        const dg = data[offset + 1]! - kg;
        const db = data[offset + 2]! - kb;
        const distance = Math.sqrt(dr * dr + dg * dg + db * db);
        const coverage =
          distance <= tol
            ? 0
            : softness === 0
              ? 1
              : Math.min(1, (distance - tol) / softness);
        data[offset + 3] = byte(data[offset + 3]! * coverage);
      }
      return finish(image, filename, options);
    }
    case "noise": {
      const options = NoiseOptionsSchema.parse(inputOptions);
      const image = await rgbaImage(buffer);
      let state = options.seed;
      const amount = options.amount;
      const mono = options.monochrome;
      const data = image.data;
      const started = Date.now();
      const random = () => {
        state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
        return ((state / 4294967296) * 2 - 1) * amount;
      };
      for (let offset = 0; offset < data.length; offset += 4) {
        if ((offset & 0xfffff) === 0) deadlineCheck(started);
        const first = random();
        setRgb(
          data,
          offset,
          data[offset]! + first,
          data[offset + 1]! + (mono ? first : random()),
          data[offset + 2]! + (mono ? first : random()),
        );
      }
      return finish(image, filename, options);
    }
    default:
      throw new DomainError(
        "INVALID_OPTIONS",
        `Unknown image effect: ${toolId}.`,
        422,
      );
  }
}
