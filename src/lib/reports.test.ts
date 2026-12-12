import assert from "node:assert/strict";
import { test } from "node:test";
import {
  demoReports,
  joinedReport,
  newReport,
  parseCreateReport,
  parseJoinProfile,
  parseOwnerUpdate,
  parseProfile,
  ReportError,
  visibleReports,
} from "./reports.js";

const validInput = {
  profile: "resident-a",
  scope: "shared",
  location: "Dapur bersama",
  title: "Keran terus menetes",
  description: "Keran dapur terus menetes meskipun sudah ditutup.",
};

function hasStatus(status: number) {
  return (error: unknown) => error instanceof ReportError && error.status === status;
}

test("residents only see shared reports and their own private reports", () => {
  const reports = demoReports();
  for (const profile of ["resident-a", "resident-b"] as const) {
    const visible = visibleReports(reports, profile);
    assert.equal(visible.length, 5);
    assert.ok(visible.every((report) => report.scope === "shared" || report.reporterId === profile));
    const otherPrivate = reports.find((report) => report.scope === "private" && report.reporterId !== profile)!;
    assert.throws(() => joinedReport(otherPrivate, profile), hasStatus(404));
  }
  assert.equal(visibleReports(reports, "owner").length, 6);
  assert.ok(reports.every((report) => report.isDemo && report.description.startsWith("Laporan demo fiktif:")));
});

test("the API boundary validates profiles, text, status, and private room", () => {
  assert.equal(parseCreateReport({ ...validInput, title: "  Keran terus menetes  " }).title, "Keran terus menetes");
  assert.throws(() => parseProfile("resident-c"), hasStatus(400));
  assert.throws(() => parseCreateReport({ ...validInput, title: "  " }), hasStatus(400));
  assert.throws(() => parseCreateReport({ ...validInput, description: "x".repeat(2001) }), hasStatus(400));
  assert.throws(() => parseCreateReport({ ...validInput, scope: "private", location: "B-02" }), hasStatus(400));
  assert.equal(parseCreateReport({ ...validInput, scope: "private", location: "A-01" }).location, "A-01");
  assert.throws(() => parseOwnerUpdate({ profile: "resident-b", status: "resolved", note: "Done" }), hasStatus(403));
  assert.throws(() => parseOwnerUpdate({ profile: "owner", status: "closed", note: "Done" }), hasStatus(400));
  assert.throws(() => parseOwnerUpdate({ profile: "owner", status: "resolved", note: "" }), hasStatus(400));
  assert.throws(() => parseJoinProfile({ profile: "owner" }), hasStatus(403));
});

test("shared joins include the reporter, are idempotent, and reject new joins after resolution", () => {
  const report = newReport(parseCreateReport(validInput), "test-shared-report");
  assert.deepEqual(report.affectedBy, ["resident-a"]);
  const joined = joinedReport(report, "resident-b");
  assert.deepEqual(joined.affectedBy, ["resident-a", "resident-b"]);
  assert.equal(joinedReport(joined, "resident-b"), joined);
  assert.equal(joinedReport({ ...joined, status: "resolved" }, "resident-b").affectedBy.length, 2);
  assert.throws(() => joinedReport({ ...report, status: "resolved" }, "resident-b"), hasStatus(400));
  assert.equal(report.isDemo, true);
  assert.ok(Number.isFinite(Date.parse(report.createdAt)));
});
