import { AsyncLocalStorage } from "node:async_hooks";
import type { NextRequest } from "./next-server-compat";

const requestContext = new AsyncLocalStorage<NextRequest>();

export function runWithRequestContext<T>(request: NextRequest, callback: () => T): T {
  return requestContext.run(request, callback);
}

export function currentRequest(): NextRequest {
  const request = requestContext.getStore();
  if (!request) throw new Error("request_context_unavailable");
  return request;
}
