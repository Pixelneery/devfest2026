import { errorResponse, jsonResponse, readJson } from "@/lib/report-http";
import { updateReport } from "@/lib/report-store";
import { parseOwnerUpdate } from "@/lib/reports";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const input = parseOwnerUpdate(await readJson(request));
    return jsonResponse({ report: await updateReport(id, input) });
  } catch (error) {
    return errorResponse(error);
  }
}
