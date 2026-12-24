/**
 * Minimal ambient types so pure TypeScript helpers that use `import type { ... } from "next"`
 * typecheck without installing Next.js. Never emitted into the bundle.
 */
declare module "next" {
  export type Metadata = Record<string, unknown>;
  export type Viewport = Record<string, unknown>;
  export namespace MetadataRoute {
    type ImageResponse = unknown;
    type Robots = {
      rules: Array<Record<string, unknown>> | Record<string, unknown>;
      sitemap?: string | string[];
      host?: string;
    };
    type Sitemap = Array<Record<string, unknown>>;
  }
}

declare module "next/server" {
  export class NextRequest {}
  export class NextResponse {}
}
