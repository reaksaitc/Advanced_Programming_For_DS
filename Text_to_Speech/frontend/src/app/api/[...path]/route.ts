import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const endpoint = path.join("/");
  if (!["health", "ready", "generate"].includes(endpoint)) {
    return Response.json({ detail: "API endpoint not found." }, { status: 404 });
  }
  const method = endpoint === "generate" ? "POST" : "GET";
  if (request.method !== method) return Response.json({ detail: "Method not allowed." }, { status: 405, headers: { Allow: method } });
  const controller = new AbortController();
  const abort = () => controller.abort();
  request.signal.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, method === "POST" ? 15 * 60 * 1000 : 8000);
  try {
    const headers = new Headers();
    if (request.headers.has("content-type")) headers.set("Content-Type", request.headers.get("content-type")!);
    // Enforce a bounded upload before buffering multipart data for the backend.
    let body: Uint8Array<ArrayBuffer> | undefined;
    if (method === "POST") {
      const limit = 11 * 1024 * 1024;
      const reader = request.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (reader) {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > limit) {
            await reader.cancel();
            return Response.json({ detail: "The upload is too large. Reference recordings must be 10 MB or smaller." }, { status: 413 });
          }
          chunks.push(chunk.value);
        }
      }
      body = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    }
    const upstream = await fetch(`${process.env.API_INTERNAL_URL || "http://127.0.0.1:8000"}/${endpoint}`, {
      method, headers, body, cache: "no-store", signal: controller.signal,
    });
    const responseHeaders = new Headers({ "Cache-Control": "no-store" });
    for (const name of ["Content-Type", "Content-Disposition", "X-Generation-Seconds", "X-Audio-Duration", "Retry-After"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    // Small WAV responses are buffered so timeout/listener ownership ends here.
    return new Response(await upstream.arrayBuffer(), { status: upstream.status, headers: responseHeaders });
  } catch {
    return Response.json({ detail: controller.signal.aborted ? "The request timed out or was interrupted. Check engine readiness before trying again." : "The speech engine is unavailable. Please try again shortly." }, { status: controller.signal.aborted ? 504 : 502 });
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", abort);
  }
}

export const GET = proxy;
export const POST = proxy;
