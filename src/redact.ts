/** Errors may repeat an address or a header with a password or a token, which is no use for understanding them. */
export const withoutSecrets = (value: string): string =>
  value
    .replace(/\/\/[^\s/@"'<>]+@/g, "//")
    .replace(/[^\s/@"'<>]*:[^\s/@"'<>]+@(?=[\w[])/g, "")
    .replace(/\?[^\s"'<>?=]+=[^\s"'<>]*/g, "")
    .replace(/#[^\s"'<>#=]+=[^\s"'<>]*/g, "")
    .replace(/\b(authorization["']?\s*[:=]\s*["']?(?:[a-z]+\s+)?)[^\s"',;]+/gi, "$1…")
    // Without the name of the header it may be a plain sentence such as "Basic authentication failed".
    .replace(/\b(bearer|basic)\s+(?=\S*\d|\S{16})[^\s"',;]+/gi, "$1 …")
    .replace(/\b([\w-]*(?:token|secret|password|api[_-]?key)["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|["']?[^\s"',;&]+)/gi, "$1…");
