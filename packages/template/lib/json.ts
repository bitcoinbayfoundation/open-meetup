import { z } from 'zod'

/**
 * JSON from outside the program (a fetch response, an API we call) enters
 * here and nowhere else: through a schema, so everything after it is typed.
 * A body that doesn't match throws, like any other failed request.
 */
export async function readJson<S extends z.ZodType>(
  res: Response,
  schema: S,
): Promise<z.output<S>> {
  const body: unknown = await res.json()
  return schema.parse(body)
}

/** The `{ error }` body our API routes answer with when they refuse a request. */
export const ApiError = z.object({ error: z.string().optional() })

/** The error message from one of our API responses, or `fallback`. */
export async function readApiError(res: Response, fallback: string): Promise<string> {
  const parsed = ApiError.safeParse(await res.json().catch(() => null))
  return parsed.success ? (parsed.data.error ?? fallback) : fallback
}
