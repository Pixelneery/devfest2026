export const PROFILE_IDS = ["resident-a", "resident-b", "owner"] as const;
export type ProfileId = (typeof PROFILE_IDS)[number];
export type ResidentId = Exclude<ProfileId, "owner">;
export type ReportScope = "shared" | "private";
export type ReportStatus = "reported" | "in_progress" | "resolved";

export const RESIDENT_ROOMS: Record<ResidentId, string> = {
  "resident-a": "A-01",
  "resident-b": "B-02",
};

export interface Report {
  id: string;
  title: string;
  description: string;
  scope: ReportScope;
  location: string;
  reporterId: ResidentId;
  status: ReportStatus;
  note: string;
  affectedBy: string[];
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

export interface CreateReportInput {
  profile: ResidentId;
  scope: ReportScope;
  location: string;
  title: string;
  description: string;
}

export interface UpdateReportInput {
  profile: "owner";
  status: ReportStatus;
  note: string;
}

export class ReportError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ReportError";
    this.status = status;
  }
}

export function parseProfile(value: unknown): ProfileId {
  if (value !== "resident-a" && value !== "resident-b" && value !== "owner") {
    throw new ReportError(400, "Profil harus resident-a, resident-b, atau owner.");
  }
  return value;
}

function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ReportError(400, "Kirim data dalam bentuk objek JSON.");
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== "string" || value.length > max) {
    throw new ReportError(400, `${label} harus berisi ${min}-${max} karakter.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw new ReportError(400, `${label} harus berisi ${min}-${max} karakter.`);
  }
  return trimmed;
}

export function parseCreateReport(value: unknown): CreateReportInput {
  const body = objectBody(value);
  const profile = parseProfile(body.profile);
  if (profile === "owner") {
    throw new ReportError(403, "Pilih profil penghuni untuk mengirim laporan.");
  }
  if (body.scope !== "shared" && body.scope !== "private") {
    throw new ReportError(400, "Jenis laporan harus shared (bersama) atau private (pribadi).");
  }
  const location = text(body.location, "Lokasi", 1, 100);
  if (body.scope === "private" && location !== RESIDENT_ROOMS[profile]) {
    throw new ReportError(400, `Laporan pribadi harus menggunakan nomor kamar Anda, ${RESIDENT_ROOMS[profile]}.`);
  }
  return {
    profile,
    scope: body.scope,
    location,
    title: text(body.title, "Judul", 3, 120),
    description: text(body.description, "Deskripsi", 10, 2000),
  };
}

export function parseOwnerUpdate(value: unknown): UpdateReportInput {
  const body = objectBody(value);
  const profile = parseProfile(body.profile);
  if (profile !== "owner") {
    throw new ReportError(403, "Hanya profil pemilik dalam demo yang dapat memperbarui laporan.");
  }
  if (body.status !== "reported" && body.status !== "in_progress" && body.status !== "resolved") {
    throw new ReportError(400, "Status harus reported, in_progress, atau resolved.");
  }
  return { profile, status: body.status, note: text(body.note, "Catatan pemilik", 1, 1000) };
}

export function parseJoinProfile(value: unknown): ResidentId {
  const profile = parseProfile(objectBody(value).profile);
  if (profile === "owner") {
    throw new ReportError(403, "Pilih profil penghuni untuk menandai bahwa Anda juga terdampak.");
  }
  return profile;
}

export function validateReportId(id: string): void {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    throw new ReportError(400, "ID laporan tidak valid.");
  }
}

// Profiles are demo navigation, not authenticated identities.
export function canViewReport(report: Report, profile: ProfileId): boolean {
  return report.scope === "shared" || profile === "owner" || report.reporterId === profile;
}

export function visibleReports(reports: Report[], profile: ProfileId): Report[] {
  return reports
    .filter((report) => canViewReport(report, profile))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}

export function newReport(input: CreateReportInput, id: string): Report {
  const now = new Date().toISOString();
  return {
    id,
    title: input.title,
    description: input.description,
    scope: input.scope,
    location: input.location,
    reporterId: input.profile,
    status: "reported",
    note: "",
    affectedBy: [input.profile],
    createdAt: now,
    updatedAt: now,
    isDemo: true,
  };
}

export function ownerUpdatedReport(report: Report, input: UpdateReportInput): Report {
  return { ...report, status: input.status, note: input.note, updatedAt: new Date().toISOString() };
}

export function joinedReport(report: Report, profile: ResidentId): Report {
  if (!canViewReport(report, profile)) {
    throw new ReportError(404, "Laporan tidak ditemukan.");
  }
  if (report.scope !== "shared") {
    throw new ReportError(400, "Anda hanya dapat ikut terdampak pada laporan fasilitas bersama.");
  }
  if (report.affectedBy.includes(profile)) return report;
  if (report.status === "resolved") {
    throw new ReportError(400, "Laporan ini sudah selesai. Buat laporan baru jika masalah muncul kembali.");
  }
  return {
    ...report,
    affectedBy: [...report.affectedBy, profile],
    updatedAt: new Date().toISOString(),
  };
}

export function demoReports(): Report[] {
  const now = Date.now();
  const examples: Array<{
    id: string;
    title: string;
    description: string;
    scope: ReportScope;
    location: string;
    reporterId: ResidentId;
    status: ReportStatus;
    note: string;
    affectedBy: ResidentId[];
    hoursAgo: number;
  }> = [
    {
      id: "demo-wifi",
      title: "WiFi ruang bersama sering terputus",
      description: "Laporan demo fiktif: WiFi di ruang bersama terputus saat panggilan video pada malam hari.",
      scope: "shared",
      location: "Ruang bersama",
      reporterId: "resident-a",
      status: "reported",
      note: "",
      affectedBy: ["resident-a", "resident-b"],
      hoursAgo: 1,
    },
    {
      id: "demo-laundry",
      title: "Mesin cuci berhenti sebelum membilas",
      description: "Laporan demo fiktif: mesin cuci sebelah kiri berhenti di tengah proses pencucian.",
      scope: "shared",
      location: "Ruang cuci",
      reporterId: "resident-b",
      status: "in_progress",
      note: "Catatan pemilik (demo): teknisi sudah dijadwalkan untuk memeriksa pompa pembuangan.",
      affectedBy: ["resident-b"],
      hoursAgo: 5,
    },
    {
      id: "demo-door",
      title: "Kait pintu kamar sulit mengunci",
      description: "Laporan demo fiktif: pintu kamar harus didorong kuat agar kaitnya mengunci.",
      scope: "private",
      location: "A-01",
      reporterId: "resident-a",
      status: "reported",
      note: "",
      affectedBy: ["resident-a"],
      hoursAgo: 8,
    },
    {
      id: "demo-ac",
      title: "AC menyala tetapi kamar tetap panas",
      description: "Laporan demo fiktif: AC di kamar mengeluarkan angin tetapi tidak terasa dingin.",
      scope: "private",
      location: "B-02",
      reporterId: "resident-b",
      status: "in_progress",
      note: "Catatan pemilik (demo): filter sudah dibersihkan. Selanjutnya, teknisi akan memeriksa sistem pendingin.",
      affectedBy: ["resident-b"],
      hoursAgo: 24,
    },
    {
      id: "demo-tap",
      title: "Keran dapur terus menetes",
      description: "Laporan demo fiktif: keran dapur bersama terus menetes meskipun sudah ditutup.",
      scope: "shared",
      location: "Dapur bersama",
      reporterId: "resident-a",
      status: "resolved",
      note: "Catatan pemilik (demo): karet keran sudah diganti dan air tidak lagi menetes.",
      affectedBy: ["resident-a"],
      hoursAgo: 48,
    },
    {
      id: "demo-light",
      title: "Lampu koridor dekat tangga berkedip",
      description: "Laporan demo fiktif: lampu di dekat tangga lantai satu berkedip pada malam hari.",
      scope: "shared",
      location: "Koridor lantai satu",
      reporterId: "resident-b",
      status: "reported",
      note: "",
      affectedBy: ["resident-b"],
      hoursAgo: 72,
    },
  ];
  return examples.map(({ hoursAgo, ...example }) => {
    const timestamp = new Date(now - hoursAgo * 3_600_000).toISOString();
    return { ...example, createdAt: timestamp, updatedAt: timestamp, isDemo: true };
  });
}
