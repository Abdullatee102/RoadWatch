import { z } from "zod";

/**
 * Formats Zod validation issues into a safe summary containing only
 * field names and error messages (never raw secret values).
 */
export function formatEnvValidationErrors(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const key = issue.path.join(".") || "ENV";
      return `  - ${key}: ${issue.message}`;
    })
    .join("\n");
}
