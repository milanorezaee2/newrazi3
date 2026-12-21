export interface CookieOptions {
  domain?: string;
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  sameSite?: boolean | "lax" | "none" | "strict";
  secure?: boolean;
  partitioned?: boolean;
}

export interface RequestCookie {
  name: string;
  value: string;
}

export interface ReadonlyRequestCookies {
  get(name: string): RequestCookie | undefined;
  getAll(): RequestCookie[];
}

function decodeCookie(value: string): string {
  try { return decodeURIComponent(value); }
  catch { return value; }
}

class RequestCookies {
  private readonly values: Map<string, string>;

  constructor(header: string | null) {
    this.values = new Map();
    for (const part of (header ?? "").split(";")) {
      const separator = part.indexOf("=");
      if (separator < 1) continue;
      const name = part.slice(0, separator).trim();
      const value = part.slice(separator + 1).trim();
      if (name && !this.values.has(name)) this.values.set(name, decodeCookie(value));
    }
  }

  get(name: string): RequestCookie | undefined {
    const value = this.values.get(name);
    return value === undefined ? undefined : { name, value };
  }

  getAll(): RequestCookie[] {
    return [...this.values].map(([name, value]) => ({ name, value }));
  }
}

function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) throw new TypeError("invalid_cookie_name");
  const parts = [`${name}=${encodeURIComponent(value)}`];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.trunc(options.maxAge)}`);
  if (options.domain) parts.push(`Domain=${options.domain}`);
  if (options.path) parts.push(`Path=${options.path}`);
  if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure) parts.push("Secure");
  if (options.partitioned) parts.push("Partitioned");
  if (options.sameSite) parts.push(`SameSite=${options.sameSite === true ? "Strict" : options.sameSite[0].toUpperCase() + options.sameSite.slice(1)}`);
  return parts.join("; ");
}

class ResponseCookies {
  constructor(private readonly headers: Headers) {}

  set(name: string, value: string, options?: CookieOptions): void {
    this.headers.append("set-cookie", serializeCookie(name, value, options));
  }

  delete(name: string, options: CookieOptions = {}): void {
    this.set(name, "", { ...options, maxAge: 0, expires: new Date(0) });
  }
}

class NextURL extends URL {
  clone(): NextURL {
    return new NextURL(this.href);
  }
}

/** Minimal request surface used by the existing API handlers during migration. */
export class NextRequest extends Request {
  readonly nextUrl: NextURL;
  readonly cookies: RequestCookies;

  constructor(input: string | URL | Request, init?: RequestInit) {
    super(input, init);
    this.nextUrl = new NextURL(this.url);
    this.cookies = new RequestCookies(this.headers.get("cookie"));
  }
}

/** Web-standard Response adapter for the NextResponse methods used by API handlers. */
export class NextResponse extends Response {
  readonly cookies: ResponseCookies;

  constructor(body?: BodyInit | null, init?: ResponseInit) {
    super(body, init);
    this.cookies = new ResponseCookies(this.headers);
  }

  static json(body: unknown, init: ResponseInit = {}): NextResponse {
    const headers = new Headers(init.headers);
    if (!headers.has("content-type")) headers.set("content-type", "application/json; charset=utf-8");
    return new NextResponse(JSON.stringify(body), { ...init, headers });
  }

  static redirect(url: string | URL, status = 307): NextResponse {
    const location = url instanceof URL ? url.href : url;
    return new NextResponse(null, { status, headers: { location } });
  }
}
