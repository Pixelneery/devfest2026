import { errorResponse, jsonResponse, readJson } from "@/lib/report-http";
import { createReport, listReports } from "@/lib/report-store";
import { parseCreateReport, parseProfile } from "@/lib/reports";

export async function GET(request: Request) {
  try {
    const profile = parseProfile(new URL(request.url).searchParams.get("profile"));
    return jsonResponse(await listReports(profile));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = parseCreateReport(await readJson(request));
    return jsonResponse({ report: await createReport(input) }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
