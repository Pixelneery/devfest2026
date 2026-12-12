import "server-only";

import { ReportError } from "./reports";

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ReportError(400, "Kirim data JSON yang valid.");
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ReportError) return jsonResponse({ error: error.message }, error.status);
  console.error("Repair report API failed.", { name: error instanceof Error ? error.name : "unknown" });
  return jsonResponse({ error: "Permintaan laporan belum berhasil diproses. Silakan coba lagi." }, 500);
}
