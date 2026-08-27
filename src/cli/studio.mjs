import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { FileSystemError } from "../core/errors.mjs";

const PROJECT_ROOT = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const ROOTS = {
  web: path.join(PROJECT_ROOT, "web"),
  core: path.join(PROJECT_ROOT, "src", "core"),
  examples: path.join(PROJECT_ROOT, "examples"),
};

const CONTENT_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".svg", "image/svg+xml; charset=utf-8"],
]);

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

function resolvePublishedPath(pathname) {
  let root;
  let relative;
  if (pathname === "/" || pathname === "/index.html") {
    root = ROOTS.web;
    relative = "index.html";
  } else if (pathname.startsWith("/core/")) {
    root = ROOTS.core;
    relative = pathname.slice("/core/".length);
  } else if (pathname.startsWith("/examples/")) {
    root = ROOTS.examples;
    relative = pathname.slice("/examples/".length);
  } else {
    root = ROOTS.web;
    relative = pathname.slice(1);
  }

  const candidate = path.resolve(root, relative);
  const fromRoot = path.relative(root, candidate);
  if (fromRoot.startsWith("..") || path.isAbsolute(fromRoot)) {
    return null;
  }
  return candidate;
}
function respond(response, statusCode, body, headers = {}) {
  response.writeHead(statusCode, { ...SECURITY_HEADERS, ...headers });
  response.end(body);
}

async function serve(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    respond(response, 405, "Method Not Allowed\n", { Allow: "GET, HEAD" });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    respond(response, 400, "Bad Request\n");
    return;
  }
  const filename = resolvePublishedPath(pathname);
  if (filename === null) {
    respond(response, 404, "Not Found\n");
    return;
  }

  try {
    const metadata = await stat(filename);
    if (!metadata.isFile()) {
      respond(response, 404, "Not Found\n");
      return;
    }
    const body = request.method === "HEAD" ? "" : await readFile(filename);
    respond(response, 200, body, {
      "Content-Type": CONTENT_TYPES.get(path.extname(filename)) ?? "application/octet-stream",
    });
  } catch (error) {
    if (error.code === "ENOENT") {
      respond(response, 404, "Not Found\n");
      return;
    }
    throw error;
  }
}

export async function startStudio({ port = 4173 } = {}) {
  const server = createServer((request, response) => {
    serve(request, response).catch((error) => {
      console.error(error);
      if (!response.headersSent) {
        respond(response, 500, "Internal Server Error\n");
      } else {
        response.destroy(error);
      }
    });
  });

  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    });
  } catch (error) {
    throw new FileSystemError(
      "STUDIO_LISTEN_ERROR",
      `Could not start Studio on 127.0.0.1:${port}: ${error.message}`,
      { cause: error },
    );
  }

  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/`;
  return {
    url,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}
