import {
  Body,
  Controller,
  Inject,
  Post,
  Req,
  Res,
  UploadedFiles,
  UseInterceptors,
  applyDecorators,
} from "@nestjs/common";
import {
  FileFieldsInterceptor,
  FileInterceptor,
  FilesInterceptor,
} from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from "@nestjs/swagger";
import type { Request, Response } from "express";
import { getRouteByWorkerPath } from "@image-everything/contracts";

import { ImagesService } from "@/images/images.service";
import {
  assertAggregate,
  bodyOptions,
  requestIdFor,
  base64UploadOptions,
  multipleUploadOptions,
  pairUploadOptions,
  parseToolOptions,
  requireCompareFiles,
  requireMultipleFiles,
  requireSingleFile,
  requireWatermarkFiles,
  singleUploadOptions,
} from "@/shared/multipart";
import { sendWorkerResponse } from "@/shared/worker-response";
import { ProblemException, problem } from "@/shared/problem";
import type {
  WorkerResultKind,
  WorkerUpload,
} from "@/worker/image-worker.client";

const singleBody = {
  schema: {
    type: "object",
    required: ["file"],
    properties: {
      file: { type: "string", format: "binary" },
      options: {
        type: "string",
        description: "JSON encoded options from the operation's v2 schema",
      },
    },
  },
};

const watermarkBody = {
  schema: {
    type: "object",
    required: ["file"],
    properties: {
      file: { type: "string", format: "binary" },
      overlay: { type: "string", format: "binary" },
      options: { type: "string" },
    },
  },
};

const multipleBody = {
  schema: {
    type: "object",
    required: ["files"],
    properties: {
      files: {
        type: "array",
        items: { type: "string", format: "binary" },
      },
      options: { type: "string" },
    },
  },
};

const compareBody = {
  schema: {
    type: "object",
    required: ["file", "other"],
    properties: {
      file: { type: "string", format: "binary" },
      other: { type: "string", format: "binary" },
      options: { type: "string" },
    },
  },
};

@ApiTags("images-v2")
@ApiBearerAuth("api-key")
@Controller("api/v2/images")
export class V2ImagesController {
  constructor(@Inject(ImagesService) private readonly images: ImagesService) {}

  @Post("compress")
  @SingleImageRoute("Compress an image", "image")
  compress(@Req() request: Request, @Res() response: Response) {
    return this.single("compress", "image", request, response);
  }

  @Post("compress-to-size")
  @SingleImageRoute("Compress toward a target byte size", "image")
  compressToSize(@Req() request: Request, @Res() response: Response) {
    return this.single("compress-to-size", "image", request, response);
  }

  @Post("resize")
  @SingleImageRoute("Resize an image", "image")
  resize(@Req() request: Request, @Res() response: Response) {
    return this.single("resize", "image", request, response);
  }

  @Post("convert")
  @SingleImageRoute("Convert an image to an explicit output format", "image")
  convert(@Req() request: Request, @Res() response: Response) {
    return this.single("convert", "image", request, response);
  }

  @Post("responsive")
  @SingleImageRoute("Build a responsive image set", "zip")
  responsive(@Req() request: Request, @Res() response: Response) {
    return this.single("responsive", "zip", request, response);
  }

  @Post("quick-enhance")
  @SingleImageRoute("Apply deterministic image enhancement", "image")
  quickEnhance(@Req() request: Request, @Res() response: Response) {
    return this.single("quick-enhance", "image", request, response);
  }

  @Post("crop")
  @SingleImageRoute("Crop an image", "image")
  crop(@Req() request: Request, @Res() response: Response) {
    return this.single("crop", "image", request, response);
  }

  @Post("rotate")
  @SingleImageRoute("Rotate or flip an image", "image")
  rotate(@Req() request: Request, @Res() response: Response) {
    return this.single("rotate", "image", request, response);
  }

  @Post("trim")
  @SingleImageRoute("Trim matching image borders", "image")
  trim(@Req() request: Request, @Res() response: Response) {
    return this.single("trim", "image", request, response);
  }

  @Post("extend")
  @SingleImageRoute("Extend or pad an image canvas", "image")
  extend(@Req() request: Request, @Res() response: Response) {
    return this.single("extend", "image", request, response);
  }

  @Post("alpha")
  @SingleImageRoute("Change or extract image alpha", "image")
  alpha(@Req() request: Request, @Res() response: Response) {
    return this.single("alpha", "image", request, response);
  }

  @Post("adjust")
  @SingleImageRoute("Adjust image color", "image")
  adjust(@Req() request: Request, @Res() response: Response) {
    return this.single("adjust", "image", request, response);
  }

  @Post("normalize")
  @SingleImageRoute("Normalize image tones or apply CLAHE", "image")
  normalize(@Req() request: Request, @Res() response: Response) {
    return this.single("normalize", "image", request, response);
  }

  @Post("filter")
  @SingleImageRoute("Apply a deterministic image filter", "image")
  filter(@Req() request: Request, @Res() response: Response) {
    return this.single("filter", "image", request, response);
  }

  @Post("blur-sharpen")
  @SingleImageRoute("Blur, sharpen, or median-filter an image", "image")
  blurSharpen(@Req() request: Request, @Res() response: Response) {
    return this.single("blur-sharpen", "image", request, response);
  }

  @Post("pixelate")
  @SingleImageRoute("Pixelate an image", "image")
  pixelate(@Req() request: Request, @Res() response: Response) {
    return this.single("pixelate", "image", request, response);
  }

  @Post("watermark")
  @WatermarkRoute()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "file", maxCount: 1 },
        { name: "overlay", maxCount: 1 },
      ],
      pairUploadOptions,
    ),
  )
  async watermark(
    @UploadedFiles()
    fields:
      | { file?: Express.Multer.File[]; overlay?: Express.Multer.File[] }
      | undefined,
    @Body("options") optionsRaw: string | undefined,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const { file, overlay } = requireWatermarkFiles(fields);
    const files = overlay ? [file, overlay] : [file];
    assertAggregate(files, optionsRaw);
    const uploads: WorkerUpload[] = [{ fieldName: "file", file }];
    if (overlay) uploads.push({ fieldName: "overlay", file: overlay });
    await this.forward({
      route: "watermark",
      kind: "image",
      uploads,
      optionsRaw,
      request,
      response,
      originalName: file.originalname,
    });
  }

  @Post("frame")
  @SingleImageRoute("Add a frame or rounded corners", "image")
  frame(@Req() request: Request, @Res() response: Response) {
    return this.single("frame", "image", request, response);
  }

  @Post("collage")
  @MultipleImageRoute("Build a collage or contact sheet", "image")
  @UseInterceptors(FilesInterceptor("files", undefined, multipleUploadOptions))
  collage(@Req() request: Request, @Res() response: Response) {
    return this.multiple("collage", "image", 2, request, response);
  }

  @Post("metadata")
  @SingleImageRoute("Inspect recognized image metadata", "json")
  metadata(@Req() request: Request, @Res() response: Response) {
    return this.single("metadata", "json", request, response);
  }

  @Post("metadata/clean")
  @SingleImageRoute("Clean image metadata", "image")
  cleanMetadata(@Req() request: Request, @Res() response: Response) {
    return this.single("metadata/clean", "image", request, response);
  }

  @Post("metadata/edit")
  @SingleImageRoute("Write whitelisted image metadata", "image")
  editMetadata(@Req() request: Request, @Res() response: Response) {
    return this.single("metadata/edit", "image", request, response);
  }

  @Post("analyze/stats")
  @SingleImageRoute("Analyze image statistics", "json")
  stats(@Req() request: Request, @Res() response: Response) {
    return this.single("analyze/stats", "json", request, response);
  }

  @Post("analyze/palette")
  @SingleImageRoute("Extract an image palette", "json")
  palette(@Req() request: Request, @Res() response: Response) {
    return this.single("analyze/palette", "json", request, response);
  }

  @Post("analyze/histogram")
  @SingleImageRoute("Build an image histogram", "json")
  histogram(@Req() request: Request, @Res() response: Response) {
    return this.single("analyze/histogram", "json", request, response);
  }

  @Post("analyze/compare")
  @CompareRoute("Compare two images", "json")
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "file", maxCount: 1 },
        { name: "other", maxCount: 1 },
      ],
      pairUploadOptions,
    ),
  )
  compare(@Req() request: Request, @Res() response: Response) {
    return this.compareFiles("analyze/compare", "json", request, response);
  }

  @Post("analyze/compare/diff")
  @CompareRoute("Render a PNG difference view", "image")
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "file", maxCount: 1 },
        { name: "other", maxCount: 1 },
      ],
      pairUploadOptions,
    ),
  )
  compareDiff(@Req() request: Request, @Res() response: Response) {
    return this.compareFiles(
      "analyze/compare/diff",
      "image",
      request,
      response,
    );
  }

  @Post("process")
  @SingleImageRoute("Run a validated single-encode pipeline", "image")
  process(@Req() request: Request, @Res() response: Response) {
    return this.single("process", "image", request, response);
  }

  @Post("batch")
  @MultipleImageRoute("Run one pipeline over multiple images", "zip")
  @UseInterceptors(FilesInterceptor("files", undefined, multipleUploadOptions))
  batch(@Req() request: Request, @Res() response: Response) {
    return this.multiple("batch", "zip", 1, request, response);
  }

  @Post("decode")
  @SingleImageRoute(
    "Decode an image into raw pixels and a layout manifest",
    "zip",
  )
  decode(@Req() request: Request, @Res() response: Response) {
    return this.single("decode", "zip", request, response);
  }

  @Post("encode")
  @SingleImageRoute("Encode raw RGB or RGBA pixels as an image", "image")
  encode(@Req() request: Request, @Res() response: Response) {
    return this.single("encode", "image", request, response);
  }

  @Post("to-base64")
  @SingleImageRoute(
    "Validate and serialize an image as Base64 or a data URL",
    "json",
  )
  to_base64(@Req() request: Request, @Res() response: Response) {
    return this.single("to-base64", "json", request, response);
  }

  @Post("from-base64")
  @SingleImageRoute(
    "Decode a Base64 text file and convert the resulting image",
    "image",
    base64UploadOptions,
  )
  from_base64(@Req() request: Request, @Res() response: Response) {
    return this.single("from-base64", "image", request, response);
  }

  @Post("validate")
  @SingleImageRoute("Validate the complete pixel payload of an image", "json")
  validate(@Req() request: Request, @Res() response: Response) {
    return this.single("validate", "json", request, response);
  }

  @Post("color-space")
  @SingleImageRoute("Convert to sRGB, grayscale, or CMYK.", "image")
  color_space(@Req() request: Request, @Res() response: Response) {
    return this.single("color-space", "image", request, response);
  }

  @Post("extract-channel")
  @SingleImageRoute("Export a red, green, blue, or alpha channel.", "image")
  extract_channel(@Req() request: Request, @Res() response: Response) {
    return this.single("extract-channel", "image", request, response);
  }

  @Post("duotone")
  @SingleImageRoute("Map luminance between two chosen colors.", "image")
  duotone(@Req() request: Request, @Res() response: Response) {
    return this.single("duotone", "image", request, response);
  }

  @Post("posterize")
  @SingleImageRoute("Reduce the number of intensity levels.", "image")
  posterize(@Req() request: Request, @Res() response: Response) {
    return this.single("posterize", "image", request, response);
  }

  @Post("solarize")
  @SingleImageRoute("Invert intensities above a threshold.", "image")
  solarize(@Req() request: Request, @Res() response: Response) {
    return this.single("solarize", "image", request, response);
  }

  @Post("levels")
  @SingleImageRoute("Set black and white points and midtone gamma.", "image")
  levels(@Req() request: Request, @Res() response: Response) {
    return this.single("levels", "image", request, response);
  }

  @Post("color-matrix")
  @SingleImageRoute("Apply a custom 3 by 3 RGB color transform.", "image")
  color_matrix(@Req() request: Request, @Res() response: Response) {
    return this.single("color-matrix", "image", request, response);
  }

  @Post("convolve")
  @SingleImageRoute(
    "Detect edges, emboss, sharpen, or apply a custom kernel.",
    "image",
  )
  convolve(@Req() request: Request, @Res() response: Response) {
    return this.single("convolve", "image", request, response);
  }

  @Post("morphology")
  @SingleImageRoute(
    "Dilate or erode color intensity while preserving alpha.",
    "image",
  )
  morphology(@Req() request: Request, @Res() response: Response) {
    return this.single("morphology", "image", request, response);
  }

  @Post("replace-color")
  @SingleImageRoute("Replace colors within a chosen RGB distance.", "image")
  replace_color(@Req() request: Request, @Res() response: Response) {
    return this.single("replace-color", "image", request, response);
  }

  @Post("chroma-key")
  @SingleImageRoute(
    "Remove a selected background color with soft edges.",
    "image",
  )
  chroma_key(@Req() request: Request, @Res() response: Response) {
    return this.single("chroma-key", "image", request, response);
  }

  @Post("noise")
  @SingleImageRoute("Add reproducible monochrome or color grain.", "image")
  noise(@Req() request: Request, @Res() response: Response) {
    return this.single("noise", "image", request, response);
  }

  @Post("affine")
  @SingleImageRoute(
    "Scale, shear, or reflect with a two-dimensional matrix.",
    "image",
  )
  affine(@Req() request: Request, @Res() response: Response) {
    return this.single("affine", "image", request, response);
  }

  @Post("vignette")
  @SingleImageRoute("Darken image edges with a radial falloff.", "image")
  vignette(@Req() request: Request, @Res() response: Response) {
    return this.single("vignette", "image", request, response);
  }

  @Post("shadow")
  @SingleImageRoute("Add a soft shadow behind image alpha.", "image")
  shadow(@Req() request: Request, @Res() response: Response) {
    return this.single("shadow", "image", request, response);
  }

  @Post("reflection")
  @SingleImageRoute("Add a fading reflection below the image.", "image")
  reflection(@Req() request: Request, @Res() response: Response) {
    return this.single("reflection", "image", request, response);
  }

  @Post("tile")
  @SingleImageRoute("Repeat an image in a grid.", "image")
  tile(@Req() request: Request, @Res() response: Response) {
    return this.single("tile", "image", request, response);
  }

  @Post("slice")
  @SingleImageRoute(
    "Split an image into tiles with exact layout coordinates.",
    "zip",
  )
  slice(@Req() request: Request, @Res() response: Response) {
    return this.single("slice", "zip", request, response);
  }

  @Post("sprite-sheet")
  @MultipleImageRoute(
    "Pack multiple images into an atlas with frame coordinates.",
    "zip",
  )
  @UseInterceptors(FilesInterceptor("files", undefined, multipleUploadOptions))
  sprite_sheet(@Req() request: Request, @Res() response: Response) {
    return this.multiple("sprite-sheet", "zip", 1, request, response);
  }

  @Post("icon-set")
  @SingleImageRoute(
    "Generate PNG sizes and a multi-resolution ICO bundle.",
    "zip",
  )
  icon_set(@Req() request: Request, @Res() response: Response) {
    return this.single("icon-set", "zip", request, response);
  }

  @Post("pixel-inspect")
  @SingleImageRoute(
    "Read exact RGBA values at an oriented pixel coordinate.",
    "json",
  )
  pixel_inspect(@Req() request: Request, @Res() response: Response) {
    return this.single("pixel-inspect", "json", request, response);
  }

  @Post("fingerprint")
  @SingleImageRoute(
    "Calculate a perceptual hash and SHA-256 of the source bytes.",
    "json",
  )
  fingerprint(@Req() request: Request, @Res() response: Response) {
    return this.single("fingerprint", "json", request, response);
  }

  @Post("auto-orient")
  @SingleImageRoute(
    "Bake EXIF orientation into pixels and remove the orientation tag.",
    "image",
  )
  auto_orient(@Req() request: Request, @Res() response: Response) {
    return this.single("auto-orient", "image", request, response);
  }

  @Post("redact")
  @SingleImageRoute("Cover, blur, or pixelate selected rectangles.", "image")
  redact(@Req() request: Request, @Res() response: Response) {
    return this.single("redact", "image", request, response);
  }

  private async single(
    route: string,
    kind: WorkerResultKind,
    request: Request,
    response: Response,
  ): Promise<void> {
    const file = requireSingleFile(request.file);
    const optionsRaw = bodyOptions(request);
    assertAggregate([file], optionsRaw);
    await this.forward({
      route,
      kind,
      uploads: [{ fieldName: "file", file }],
      optionsRaw,
      request,
      response,
      originalName: file.originalname,
      fallbackZipName:
        route === "responsive" ? "responsive-images.zip" : undefined,
    });
  }

  private async multiple(
    route: string,
    kind: WorkerResultKind,
    minimum: number,
    request: Request,
    response: Response,
  ): Promise<void> {
    const files = requireMultipleFiles(
      request.files as Express.Multer.File[] | undefined,
      minimum,
    );
    const optionsRaw = bodyOptions(request);
    assertAggregate(files, optionsRaw);
    await this.forward({
      route,
      kind,
      uploads: files.map((file) => ({ fieldName: "files", file })),
      optionsRaw,
      request,
      response,
      originalName: files[0]?.originalname,
      fallbackZipName: route === "batch" ? "batch.zip" : undefined,
    });
  }

  private async compareFiles(
    route: string,
    kind: WorkerResultKind,
    request: Request,
    response: Response,
  ): Promise<void> {
    const fields = request.files as
      | { file?: Express.Multer.File[]; other?: Express.Multer.File[] }
      | undefined;
    const optionsRaw = bodyOptions(request);
    const { file, other } = requireCompareFiles(fields);
    assertAggregate([file, other], optionsRaw);
    await this.forward({
      route,
      kind,
      uploads: [
        { fieldName: "file", file },
        { fieldName: "other", file: other },
      ],
      optionsRaw,
      request,
      response,
      originalName: file.originalname,
    });
  }

  private async forward(args: {
    route: string;
    kind: WorkerResultKind;
    uploads: WorkerUpload[];
    optionsRaw?: string;
    request: Request;
    response: Response;
    originalName?: string;
    fallbackZipName?: string;
  }): Promise<void> {
    const definition = getRouteByWorkerPath(`/v2/${args.route}`);
    if (!definition || definition.resultKind !== args.kind) {
      throw new ProblemException(
        problem({
          status: 500,
          code: "INTERNAL_ERROR",
          detail: "The API route is not mapped to a valid worker operation.",
        }),
      );
    }
    const options = parseToolOptions(definition.toolId, args.optionsRaw);
    assertUploadContract(definition.toolId, options, args.uploads);
    const requestId = requestIdFor(args.request);
    args.response.setHeader("X-Request-Id", requestId);
    const worker = await this.images.execute(
      {
        route: args.route,
        uploads: args.uploads,
        options,
        requestId,
      },
      args.response,
    );
    await sendWorkerResponse({
      worker,
      response: args.response,
      kind: args.kind,
      routeId: definition.id,
      originalName: args.originalName,
      fallbackZipName: args.fallbackZipName,
    });
  }
}

function assertUploadContract(
  toolId: string,
  options: unknown,
  uploads: WorkerUpload[],
): void {
  if (toolId !== "watermark") return;
  const kind = (options as { kind: "image" | "text" }).kind;
  const hasOverlay = uploads.some((upload) => upload.fieldName === "overlay");
  if ((kind === "image") !== hasOverlay) {
    throw new ProblemException(
      problem({
        status: 422,
        code: "INVALID_OPERATION_COMBINATION",
        detail:
          kind === "image"
            ? 'Image watermark options require an "overlay" upload.'
            : "Text watermark options cannot be combined with an overlay upload.",
      }),
    );
  }
}

function SingleImageRoute(
  summary: string,
  kind: WorkerResultKind,
  uploadOptions = singleUploadOptions,
) {
  return applyDecorators(
    ApiOperation({ summary }),
    ApiConsumes("multipart/form-data"),
    ApiBody(singleBody),
    UseInterceptors(FileInterceptor("file", uploadOptions)),
    ApiProduces(
      kind === "json"
        ? "application/json"
        : kind === "zip"
          ? "application/zip"
          : "image/*",
    ),
  );
}

function WatermarkRoute() {
  return applyDecorators(
    ApiOperation({ summary: "Apply a text or image watermark" }),
    ApiConsumes("multipart/form-data"),
    ApiBody(watermarkBody),
    ApiProduces("image/*"),
  );
}

function MultipleImageRoute(summary: string, kind: WorkerResultKind) {
  return applyDecorators(
    ApiOperation({ summary }),
    ApiConsumes("multipart/form-data"),
    ApiBody(multipleBody),
    ApiProduces(kind === "zip" ? "application/zip" : "image/*"),
  );
}

function CompareRoute(summary: string, kind: WorkerResultKind) {
  return applyDecorators(
    ApiOperation({ summary }),
    ApiConsumes("multipart/form-data"),
    ApiBody(compareBody),
    ApiProduces(kind === "json" ? "application/json" : "image/png"),
  );
}
