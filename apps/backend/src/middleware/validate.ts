import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

/**
 * Parses the request body with a strict Zod schema and replaces it with the parsed value.
 * Failures throw a ZodError, which the error handler turns into 400 VALIDATION_ERROR.
 */
export function validate(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
}
