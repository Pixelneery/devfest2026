import "server-only";

import { randomUUID } from "node:crypto";
import { FieldValue, Firestore } from "@google-cloud/firestore";
import {
  demoReports,
  joinedReport,
  newReport,
  ownerUpdatedReport,
  ReportError,
  validateReportId,
  visibleReports,
  type CreateReportInput,
  type ProfileId,
  type Report,
  type ResidentId,
  type UpdateReportInput,
} from "./reports";

type Storage = "firestore" | "memory";
type FirestoreState = { db: Firestore; projectId: string; seeded?: Promise<void> };

const state = globalThis as typeof globalThis & {
  __sekosMemoryReports?: Map<string, Report>;
  __sekosFirestore?: FirestoreState;
};

function storageMode(): Storage {
  const mode = process.env.SEKOS_STORAGE;
  if (!mode || mode === "memory") return "memory";
  if (mode === "firestore") return "firestore";
  throw new ReportError(503, "SEKOS_STORAGE harus bernilai memory atau firestore.");
}

function memoryReports(): Map<string, Report> {
  state.__sekosMemoryReports ??= new Map(demoReports().map((report) => [report.id, report]));
  return state.__sekosMemoryReports;
}

async function seedFirestore(db: Firestore): Promise<void> {
  const marker = db.collection("sekos_meta").doc("repair-reports-demo-v1");
  await db.runTransaction(async (transaction) => {
    if ((await transaction.get(marker)).exists) return;
    const seeds = demoReports();
    const refs = seeds.map((report) => db.collection("sekos_reports").doc(report.id));
    const existing = await transaction.getAll(...refs);
    seeds.forEach((report, index) => {
      if (!existing[index].exists) transaction.create(refs[index], report);
    });
    transaction.create(marker, { seededAt: new Date().toISOString() });
  });
}

async function withFirestore<T>(operation: (db: Firestore) => Promise<T>): Promise<T> {
  try {
    const projectId = process.env.GOOGLE_CLOUD_PROJECT;
    if (!projectId) {
      throw new ReportError(503, "Penyimpanan Firestore memerlukan GOOGLE_CLOUD_PROJECT dan kredensial Application Default Credentials.");
    }
    if (!state.__sekosFirestore || state.__sekosFirestore.projectId !== projectId) {
      state.__sekosFirestore = { projectId, db: new Firestore({ projectId }) };
    }
    const firestore = state.__sekosFirestore;
    firestore.seeded ??= seedFirestore(firestore.db).catch((error: unknown) => {
      firestore.seeded = undefined;
      throw error;
    });
    await firestore.seeded;
    return await operation(firestore.db);
  } catch (error) {
    if (error instanceof ReportError) throw error;
    const code = error && typeof error === "object" && "code" in error ? error.code : "unknown";
    console.error("Firestore repair-report storage failed; no memory fallback used.", { code });
    throw new ReportError(
      503,
      "Firestore tidak tersedia. Periksa kredensial Application Default Credentials, GOOGLE_CLOUD_PROJECT, dan izin akses Firestore. Penyimpanan tidak dialihkan ke memori.",
    );
  }
}

function requireReport(report: Report | undefined): Report {
  if (!report) throw new ReportError(404, "Laporan tidak ditemukan.");
  return report;
}

export async function listReports(profile: ProfileId): Promise<{ reports: Report[]; storage: Storage }> {
  const storage = storageMode();
  const reports = storage === "memory"
    ? [...memoryReports().values()]
    : await withFirestore(async (db) => {
      const snapshot = await db.collection("sekos_reports").get();
      return snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as Report);
    });
  return { reports: visibleReports(reports, profile), storage };
}

export async function createReport(input: CreateReportInput): Promise<Report> {
  const report = newReport(input, randomUUID());
  if (storageMode() === "memory") {
    memoryReports().set(report.id, report);
  } else {
    await withFirestore(async (db) => {
      await db.collection("sekos_reports").doc(report.id).create(report);
    });
  }
  return report;
}

export async function updateReport(id: string, input: UpdateReportInput): Promise<Report> {
  validateReportId(id);
  if (storageMode() === "memory") {
    const reports = memoryReports();
    const report = ownerUpdatedReport(requireReport(reports.get(id)), input);
    reports.set(id, report);
    return report;
  }
  return withFirestore(async (db) => {
    const ref = db.collection("sekos_reports").doc(id);
    return db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const current = requireReport(snapshot.exists ? { ...snapshot.data(), id } as Report : undefined);
      const report = ownerUpdatedReport(current, input);
      transaction.update(ref, { status: report.status, note: report.note, updatedAt: report.updatedAt });
      return report;
    });
  });
}

export async function joinReport(id: string, profile: ResidentId): Promise<Report> {
  validateReportId(id);
  if (storageMode() === "memory") {
    const reports = memoryReports();
    const report = joinedReport(requireReport(reports.get(id)), profile);
    reports.set(id, report);
    return report;
  }
  return withFirestore(async (db) => {
    const ref = db.collection("sekos_reports").doc(id);
    return db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const current = requireReport(snapshot.exists ? { ...snapshot.data(), id } as Report : undefined);
      const report = joinedReport(current, profile);
      if (report !== current) {
        transaction.update(ref, {
          affectedBy: FieldValue.arrayUnion(profile),
          updatedAt: report.updatedAt,
        });
      }
      return report;
    });
  });
}
