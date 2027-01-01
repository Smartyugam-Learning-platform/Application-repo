import { firebaseAuth } from "./firebase";

const BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

interface Options {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  keepalive?: boolean;
}

export async function api<T>(path: string, { method = "GET", body, keepalive }: Options = {}): Promise<T> {
  const user = firebaseAuth().currentUser;
  const send = (token?: string) =>
    fetch(`${BASE}${path}`, {
      method,
      keepalive,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  let response: Response;
  try {
    response = await send(await user?.getIdToken());
    if (response.status === 401 && user) {
      // The token may have just expired. Ask Firebase for a new one and try once more.
      response = await send(await user.getIdToken(true));
    }
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0, "network");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      data?.error?.message ?? "Something went wrong. Please try again.",
      response.status,
      data?.error?.code ?? "http_error",
    );
  }
  return data as T;
}
