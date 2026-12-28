import { z } from "zod"
import {
  audioFileTypes,
  imageFileTypes,
  videoFileTypes,
} from "@/utils/zod/file-types"

const emailSchema = z.email({ error: "Invalid email address" })

const urlSchema = z.url({ error: "Invalid URL" })

const stringSchema = z.string().min(1, { error: "String cannot be empty" })

const numberSchema = z.number().min(0, { error: "Number must be positive" })

const integerSchema = z.number().int({ error: "Value must be an integer" })

const dateSchema = z.date({ error: "Invalid date" })

const stringArraySchema = z.array(z.string(), {
  error: "Array must contain strings",
})

const passwordSchema = z
  .string()
  .min(8, { error: "Password must be at least 8 characters long" })
  .max(16, { error: "Password must be no more than 16 characters long" })
  .regex(/[a-z]/, {
    error: "Password must contain at least one lowercase letter",
  })
  .regex(/[A-Z]/, {
    error: "Password must contain at least one uppercase letter",
  })
  .regex(/\d/, { error: "Password must contain at least one number" })
  .regex(/[@$!%*?&]/, {
    error:
      "Password must contain at least one special character (@, $, !, %, *, ?, &)",
  })

const createFileSchema = (
  kind: string,
  maxFileSize: number,
  allowedTypes: string[]
) =>
  z.object({
    type: z.string().refine((type) => allowedTypes.includes(type), {
      error: `Invalid ${kind} type. Only ${allowedTypes.join(", ")} are allowed.`,
    }),
    size: z.number().refine((size) => size <= maxFileSize, {
      error: `File size should be less than ${maxFileSize / (1024 * 1024)} MB.`,
    }),
  })

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
})

function validate(schema: z.ZodType, input: unknown) {
  try {
    schema.parse(input)
    return { valid: true, message: "" }
  } catch (e) {
    if (e instanceof z.ZodError) {
      return { valid: false, message: e.issues[0]?.message ?? "Invalid input" }
    }
    return { valid: false, message: "An unknown error occurred" }
  }
}
export function validateEmail(email: string): {
  valid: boolean
  message: string
} {
  return validate(emailSchema, email)
}

export function validateURL(url: string): { valid: boolean; message: string } {
  return validate(urlSchema, url)
}

export function validateString(str: string): {
  valid: boolean
  message: string
} {
  return validate(stringSchema, str)
}

export function validateNumber(num: number): {
  valid: boolean
  message: string
} {
  return validate(numberSchema, num)
}

export function validateInteger(num: number): {
  valid: boolean
  message: string
} {
  return validate(integerSchema, num)
}

export function validateDate(date: Date): { valid: boolean; message: string } {
  return validate(dateSchema, date)
}

export function validateStringArray(arr: string[]): {
  valid: boolean
  message: string
} {
  return validate(stringArraySchema, arr)
}

export function validatePassword(password: string): {
  valid: boolean
  message: string
} {
  return validate(passwordSchema, password)
}

export function validateSignUpCredentials(credentials: {
  email: string
  password: string
}): {
  valid: boolean
  message: string
} {
  return validate(signUpSchema, credentials)
}

export function validateImageFile({
  imageFile,
  maxFileSize = 5 * 1024 * 1024,
  allowedTypes = imageFileTypes,
}: {
  imageFile: { type: string; size: number }
  maxFileSize?: number
  allowedTypes?: string[]
}): { valid: boolean; message: string } {
  return validate(
    createFileSchema("image", maxFileSize, allowedTypes),
    imageFile
  )
}

export function validateVideoFile({
  videoFile,
  maxFileSize = 100 * 1024 * 1024,
  allowedTypes = videoFileTypes,
}: {
  videoFile: { type: string; size: number }
  maxFileSize?: number
  allowedTypes?: string[]
}): { valid: boolean; message: string } {
  return validate(
    createFileSchema("video", maxFileSize, allowedTypes),
    videoFile
  )
}

export function validatePDFFile({
  pdfFile,
  maxFileSize = 10 * 1024 * 1024,
  allowedTypes = ["application/pdf"],
}: {
  pdfFile: { type: string; size: number }
  maxFileSize?: number
  allowedTypes?: string[]
}): { valid: boolean; message: string } {
  return validate(createFileSchema("PDF", maxFileSize, allowedTypes), pdfFile)
}

export function validateAudioFile({
  audioFile,
  maxFileSize = 50 * 1024 * 1024,
  allowedTypes = audioFileTypes,
}: {
  audioFile: { type: string; size: number }
  maxFileSize?: number
  allowedTypes?: string[]
}): { valid: boolean; message: string } {
  return validate(
    createFileSchema("audio", maxFileSize, allowedTypes),
    audioFile
  )
}
