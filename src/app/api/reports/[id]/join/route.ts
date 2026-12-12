import { errorResponse, jsonResponse, readJson } from "@/lib/report-http";
import { joinReport } from "@/lib/report-store";
import { parseJoinProfile } from "@/lib/reports";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const profile = parseJoinProfile(await readJson(request));
    return jsonResponse({ report: await joinReport(id, profile) });
  } catch (error) {
    return errorResponse(error);
  }
}
