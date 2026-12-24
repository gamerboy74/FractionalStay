/**
 * FractionalStay Resilient API Client
 * Senior Developer Standard: Centralized, typed HTTP client with error interception,
 * timeout guards, and response normalization.
 */

import { AppError, UnauthorizedError, NotFoundError, AvailabilityConflictError } from "./errors";

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
}

class ApiClient {
  private defaultTimeout = 12000;

  private async execute<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const { timeoutMs = this.defaultTimeout, retries = 1, ...customInit } = options;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const headers = new Headers(customInit.headers || {});
    if (!headers.has("Content-Type") && customInit.body && typeof customInit.body === "string") {
      headers.set("Content-Type", "application/json");
    }

    try {
      const response = await fetch(endpoint, {
        ...customInit,
        headers,
        signal: customInit.signal || controller.signal,
      });

      if (!response.ok) {
        let errorData: any = null;
        try {
          errorData = await response.json();
        } catch {
          // Response body was not JSON
        }

        const message = errorData?.error || errorData?.message || `Request failed with status ${response.status}`;

        if (response.status === 401) throw new UnauthorizedError(message);
        if (response.status === 404) throw new NotFoundError(message);
        if (response.status === 409) throw new AvailabilityConflictError(message);

        throw new AppError(message, response.status, errorData?.code);
      }

      return (await response.json()) as T;
    } catch (err: any) {
      if (err.name === "AbortError") {
        throw new AppError("Network request timed out. Please check your connection.", 408, "TIMEOUT");
      }
      if (retries > 0 && !["AbortError", "AppError"].includes(err.name)) {
        return this.execute<T>(endpoint, { ...options, retries: retries - 1 });
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  public get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.execute<T>(endpoint, { ...options, method: "GET" });
  }

  public post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.execute<T>(endpoint, {
      ...options,
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public put<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.execute<T>(endpoint, {
      ...options,
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.execute<T>(endpoint, { ...options, method: "DELETE" });
  }
}

export const apiClient = new ApiClient();
