import { API_URL, type Envelope } from "../api";
import { authClient } from "../auth-client";
import type { FieldError } from "./types";

/**
 * Transport for the authenticated `/api/v1/admin/*` endpoints.
 *
 * Every dashboard module goes through `request`, so the auth header, JSON
 * handling and error envelope live in one place.
 */

export class AdminApiError extends Error {
  readonly status: number;
  readonly fields: FieldError[];

  constructor(message: string, status: number, fields: FieldError[] = []) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** The Better Auth session token used as the Bearer credential. */
async function sessionToken(): Promise<string> {
  const sessionRes = await authClient.getSession();
  const token = sessionRes?.data?.session?.token;
  if (!token) throw new AdminApiError("Not signed in", 401);
  return token;
}

/** Parses the API envelope, converting failures into AdminApiError. */
export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; meta?: Envelope<T>["meta"]; message: string }> {
  let authHeader: Record<string, string> = {};
  try {
    const token = await sessionToken();
    if (token) authHeader = { Authorization: `Bearer ${token}` };
  } catch {
    // Continue without a token: the API answers 401 and the caller surfaces it.
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...authHeader,
      ...(init.headers ?? {}),
    },
    credentials: "include",
    cache: "no-store",
  });

  const body = (await response.json().catch(() => null)) as
    | (Envelope<T> & { errors?: FieldError[] })
    | null;

  if (!response.ok || !body?.success) {
    throw new AdminApiError(
      body?.message ?? `Request failed with status ${response.status}`,
      response.status,
      body?.errors ?? [],
    );
  }

  return { data: body.data, meta: body.meta, message: body.message };
}
