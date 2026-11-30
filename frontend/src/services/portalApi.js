import { BASE_URL } from "./api";
import sessionManager from "../utils/sessionManager";

export async function portalRequest(
  path,
  { method = "GET", body, signal, headers = {} } = {},
) {
  const token = sessionManager.getTabToken();
  const sessionId = sessionManager.getTabSessionId();
  const form = body instanceof FormData;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    signal,
    credentials: "include",
    headers: {
      "X-Requested-With": "XMLHttpRequest",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(sessionId ? { "X-Session-Id": sessionId } : {}),
      ...(!form && body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw Object.assign(
      new Error(error.message || `Request failed (${res.status})`),
      {
        status: res.status,
        code: error.code,
        existingBatch: error.existingBatch,
        data: error.data,
        validationErrors: error.validationErrors,
      },
    );
  }
  if (res.headers.get("content-type")?.includes("application/json"))
    return (await res.json()).data;
  return res.blob();
}
export async function downloadPrivate(path, name, options) {
  const blob = await portalRequest(path, options);
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
