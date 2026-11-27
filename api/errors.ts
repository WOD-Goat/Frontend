/** Error thrown by the API client for a non-2xx response. */
export class ApiError extends Error {
  readonly status: number;
  /** Machine-readable `code` from the response body, when the route sends one. */
  readonly code?: string;
  /** Other fields of the error body, e.g. `currentDay` or `nextUnlockAt`. */
  readonly extra: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code?: string,
    extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}
