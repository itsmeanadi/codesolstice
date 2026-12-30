import type { ApiErrorBody, HealthResponse, ReadinessResponse } from "../../types/api";

const CSRF_COOKIE_NAME = "brainstorm_csrf";
const REQUEST_TIMEOUT_MS = 20_000;

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly requestId: string;

  constructor(code: string, message: string, status: number, requestId = "-") {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!configured) {
    // Use same-origin relative URLs so Vite dev proxy keeps cookies & CSRF first-party.
    return "";
  }
  return configured.replace(/\/+$/, "");
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const encodedName = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(encodedName)) {
      return decodeURIComponent(trimmed.slice(encodedName.length));
    }
  }
  return null;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const err = (value as { error: unknown }).error;
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    "message" in err &&
    typeof (err as { code: unknown }).code === "string" &&
    typeof (err as { message: unknown }).message === "string"
  );
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers: customHeaders, method = "GET", timeoutMs = REQUEST_TIMEOUT_MS, ...rest } =
    options;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(customHeaders);
  headers.set("Accept", "application/json");
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const upperMethod = method.toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(upperMethod)) {
    const csrfToken = readCookie(CSRF_COOKIE_NAME);
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...rest,
      method: upperMethod,
      headers,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const parsed: unknown = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : null;

    if (!response.ok) {
      if (isApiErrorBody(parsed)) {
        throw new ApiClientError(
          parsed.error.code,
          parsed.error.message,
          response.status,
          parsed.error.request_id,
        );
      }
      throw new ApiClientError(
        "HTTP_ERROR",
        `Request failed with status ${response.status}.`,
        response.status,
        response.headers.get("X-Request-ID") ?? "-",
      );
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        "REQUEST_TIMEOUT",
        "The request timed out. Please check your connection and try again.",
        0,
      );
    }
    throw new ApiClientError(
      "NETWORK_ERROR",
      "Could not reach the Brainstorm backend service.",
      0,
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health");
}

export async function fetchReadiness(): Promise<ReadinessResponse> {
  return apiRequest<ReadinessResponse>("/ready");
}
