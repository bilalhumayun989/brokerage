export class AppFailure extends Error {
  isOfflineOrTimeout: boolean;

  constructor(message: string, options?: { isOfflineOrTimeout?: boolean }) {
    super(message);
    this.name = "AppFailure";
    this.isOfflineOrTimeout = options?.isOfflineOrTimeout ?? false;
  }
}

interface RequestError {
  code?: string | null;
  message?: string | null;
  details?: unknown;
  status?: number | null;
  name?: string;
}

function looksLikeNetworkError(error: unknown): boolean {
  const text = `${(error as RequestError)?.name ?? ""} ${String(
    (error as RequestError)?.message ?? error,
  ).toLowerCase()}`;
  return (
    text.includes("failed to fetch") ||
    text.includes("fetch failed") ||
    text.includes("network") ||
    text.includes("timed out") ||
    text.includes("timeout") ||
    text.includes("networkerror") ||
    text.includes("connection refused") ||
    (error instanceof TypeError)
  );
}

export function mapError(error: unknown): AppFailure {
  if (error instanceof AppFailure) return error;

  if (looksLikeNetworkError(error)) {
    return new AppFailure(
      "No internet connection or request timed out. Please check your connection and try again.",
      { isOfflineOrTimeout: true },
    );
  }

  return new AppFailure("Something went wrong. Please try again.");
}
