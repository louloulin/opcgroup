/**
 * Neutralise LIKE/ILIKE pattern metacharacters in user-supplied search input.
 *
 * PostgREST `.or(\`col.ilike.%${input}%\`)` would let a user inject extra
 * wildcards (`%` matches any sequence, `_` matches one character) or break out
 * of the OR syntax with `,`. Always run user input through this before
 * composing an `ilike` pattern.
 */
export function escapeLike(input: string): string {
  return input.replace(/([%_\\,])/g, "\\$1");
}

/**
 * Build a safe `ilike` pattern from a user substring.
 *   search = "50%_off" → "%50\\%\\_off%"
 */
export function likePattern(input: string, mode: "contains" | "prefix" | "exact" = "contains"): string {
  const escaped = escapeLike(input);
  switch (mode) {
    case "prefix":
      return `${escaped}%`;
    case "exact":
      return escaped;
    case "contains":
    default:
      return `%${escaped}%`;
  }
}