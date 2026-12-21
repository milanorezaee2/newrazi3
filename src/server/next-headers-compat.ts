import { currentRequest } from "./request-context";

/** Reproduce the async request-scoped read surface used by API handlers. */
export async function headers(): Promise<Headers> {
  return currentRequest().headers;
}

export async function cookies() {
  return currentRequest().cookies;
}
