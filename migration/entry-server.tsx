import { PassThrough } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router";
import { PreviewShell } from "./App";

/** Render one public preview URL fully, including lazy route components. */
export function render(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const output = new PassThrough();
    const chunks: Buffer[] = [];
    let settled = false;

    output.on("data", (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    output.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
    output.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString("utf8"));
    });

    const stream = renderToPipeableStream(
      <StaticRouter location={url}>
        <PreviewShell />
      </StaticRouter>,
      {
        onAllReady() {
          stream.pipe(output);
        },
        onShellError(error) {
          if (settled) return;
          settled = true;
          reject(error);
        },
        onError(error) {
          // React may recover from a rendering error, but preserve the error as
          // a build failure so a broken page cannot silently ship as prerendered.
          if (!settled) {
            settled = true;
            reject(error);
          }
        },
      },
    );
  });
}
