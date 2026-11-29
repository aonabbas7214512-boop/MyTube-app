const DB_ERROR_PATTERN =
  /pgrst|postgres|postgrest|supabase|relation\s+["'`]?[\w.]+["'`]?\s+does\s+not\s+exist|column\s+["'`]?[\w.]+["'`]?\s+does\s+not\s+exist|foreign\s+key|violates\s+.*constraint|duplicate\s+key|row-level\s+security|\brls\b|\bjwt\b|invalid\s+claim|permission\s+denied\s+for\s+(table|relation)|schema\s+cache|could\s+not\s+find\s+the\s+.*table/i;

const NETWORK_ERROR_PATTERN =
  /typeerror:\s*failed\s+to\s+fetch|failed\s+to\s+fetch|networkerror|network\s+request\s+failed|err_internet_disconnected|err_network|load\s+failed|econnrefused|enotfound|etimedout|you\s+appear\s+to\s+be\s+offline/i;

const RUNNER_ERROR_PATTERN =
  /piston|judge0|remote\s+execution\s+service|sandbox\s+worker|worker\s+crash|service\s+is\s+temporarily\s+busy|aborterror|timeout/i;

const FILE_IO_ERROR_PATTERN =
  /storage|bucket|receipts|payload\s+too\s+large|entity\s+too\s+large|file\s+too\s+large|exceeded\s+the\s+maximum\s+allowed\s+size|quotaexceedederror|notreadableerror|notallowederror|invalid\s+mime|unsupported\s+file|upload\s+failed|unable\s+to\s+upload|could\s+not\s+read\s+selected\s+file|filesystem/i;

const INTERNAL_LEAK_PATTERN =
  /\n\s*at\s+\S+|\b(typeerror|referenceerror|syntaxerror|rangeerror)\b:|status\s*(4\d\d|5\d\d)|[a-z]:\\[\w\\.-]+|\/src\/[\w/.-]+/i;

export const SANITIZED_MESSAGES = {
  database:
    "Unable to sync account details right now. Please check your connection or refresh the page.",
  runner:
    "Code execution service is temporarily busy. Please try running again in a few moments.",
  network: "Network issue detected. Please verify your internet connection.",
  fileIo: "Unable to process file. Please try again with a valid format.",
  screenshotUpload:
    "Unable to upload screenshot. Please make sure the image is under 5MB.",
  generic:
    "Something unexpected occurred. Our team has been notified. Please try again.",
} as const;

function extractRawErrorText(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error.trim();
  if (error instanceof Error) {
    return `${error.name ? `${error.name}: ` : ""}${error.message}`.trim();
  }
  if (typeof error === "object") {
    const record = error as Record<string, unknown>;
    const parts = [
      record.code,
      record.name,
      record.message,
      record.error_description,
      record.details,
      record.hint,
      record.error,
    ].filter((part): part is string => typeof part === "string" && part.trim().length > 0);
    return parts.join(" ").trim();
  }
  return String(error).trim();
}

export function getSanitizedErrorMessage(
  error: unknown,
  fallback: string = SANITIZED_MESSAGES.generic,
): string {
  const raw = extractRawErrorText(error);
  if (!raw) return fallback;

  if (NETWORK_ERROR_PATTERN.test(raw)) {
    return SANITIZED_MESSAGES.network;
  }

  if (DB_ERROR_PATTERN.test(raw)) {
    return SANITIZED_MESSAGES.database;
  }

  if (RUNNER_ERROR_PATTERN.test(raw)) {
    return SANITIZED_MESSAGES.runner;
  }

  if (FILE_IO_ERROR_PATTERN.test(raw)) {
    return SANITIZED_MESSAGES.fileIo;
  }

  if (INTERNAL_LEAK_PATTERN.test(raw)) {
    return fallback;
  }

  // Never expose raw JS Error messages (e.g., "Cannot read properties of undefined") to end users.
  if (error instanceof Error) {
    return fallback;
  }

  // If the message is already clean and concise user-facing text, keep it only when
  // no custom fallback overrides it, or return fallback for opaque low-level messages.
  if (raw.length > 180 || raw.includes("{") || /\bsql\b/i.test(raw)) {
    return fallback;
  }

  return fallback !== SANITIZED_MESSAGES.generic ? fallback : raw;
}

export function getSanitizedUploadErrorMessage(error: unknown): string {
  const raw = extractRawErrorText(error);
  if (NETWORK_ERROR_PATTERN.test(raw)) {
    return SANITIZED_MESSAGES.network;
  }
  return SANITIZED_MESSAGES.screenshotUpload;
}
