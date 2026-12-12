"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

type Profile = "resident-a" | "resident-b" | "owner";
type Status = "reported" | "in_progress" | "resolved";
type OwnerDraft = { status: Status; note: string };
type OwnerSaveState = { saving: boolean; error: string };
type ReportDraft = { scope: "shared" | "private"; location: string; title: string; description: string };
type Report = {
  id: string;
  title: string;
  description: string;
  scope: "shared" | "private";
  location: string;
  reporterId: string;
  status: Status;
  note: string;
  affectedBy: string[];
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
};

const profiles = {
  "resident-a": { name: "Penghuni A", room: "A-01" },
  "resident-b": { name: "Penghuni B", room: "B-02" },
  owner: { name: "Pemilik", room: "Semua kamar" },
};
const statuses: Record<Status, string> = {
  reported: "Dilaporkan",
  in_progress: "Diproses",
  resolved: "Selesai",
};
const date = (value: string) => new Date(value).toLocaleString("id-ID", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

function subscribeToCompactLayout(onChange: () => void) {
  const query = window.matchMedia("(max-width: 999px)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const isCompactLayout = () => window.matchMedia("(max-width: 999px)").matches;
const serverLayout = () => false;

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...options });
  } catch {
    throw new Error("Koneksi terputus. Periksa internet Anda, lalu coba lagi.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Koneksi bermasalah. Coba lagi sebentar.");
  if (!data) throw new Error("Data belum bisa dibaca. Silakan coba lagi.");
  return data as T;
}

function StatusLabel({ status }: { status: Status }) {
  return <span className={`status status-${status}`}>{statuses[status]}</span>;
}

function RepairProgress({ status }: { status: Status }) {
  const steps = Object.entries(statuses) as [Status, string][];
  const current = steps.findIndex(([value]) => value === status);
  return <ol className="repair-progress" aria-label="Perkembangan perbaikan">
    {steps.map(([value, label], index) => <li key={value} className={`progress-step ${index < current ? "is-complete" : index === current ? "is-current" : ""}`} aria-current={index === current ? "step" : undefined}>
      <span className="progress-dot" aria-hidden="true">{index < current ? "✓" : index + 1}</span><span>{label}</span>
    </li>)}
  </ol>;
}

function OwnerForm({ report, draft, saveState, onDraftChange, onSaveStateChange, onSave }: {
  report: Report;
  draft: OwnerDraft | undefined;
  saveState: OwnerSaveState | undefined;
  onDraftChange: (draft: OwnerDraft) => void;
  onSaveStateChange: (state: OwnerSaveState) => void;
  onSave: (report: Report) => Promise<void>;
}) {
  const { status, note } = draft ?? { status: report.status, note: report.note };
  const { saving, error } = saveState ?? { saving: false, error: "" };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!note.trim()) { onSaveStateChange({ saving: false, error: "Tulis catatan tindak lanjut terlebih dahulu." }); return; }
    onSaveStateChange({ saving: true, error: "" });
    try {
      const result = await request<{ report: Report }>(`/api/reports/${encodeURIComponent(report.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: "owner", status, note: note.trim() }),
      });
      await onSave(result.report);
      onSaveStateChange({ saving: false, error: "" });
    } catch (cause) {
      onSaveStateChange({ saving: false, error: cause instanceof Error ? cause.message : "Perubahan belum tersimpan. Coba lagi." });
    }
  }

  return (
    <form className="owner-form" onSubmit={save}>
      <h3>Tindak lanjut pemilik</h3>
      <p className="field-help">Perbarui status dan catatan yang dapat dibaca penghuni.</p>
      <label htmlFor="update-status">Status laporan</label>
      <select id="update-status" value={status} onChange={(event) => onDraftChange({ status: event.target.value as Status, note })} disabled={saving}>
        {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <label htmlFor="update-note">Catatan terbaru</label>
      <textarea id="update-note" value={note} onChange={(event) => onDraftChange({ status, note: event.target.value })} required maxLength={1000} rows={3} placeholder="Tulis tindakan atau jadwal perbaikan" disabled={saving} />
      {error && <p className="form-error" role="alert">{error} Isian Anda tetap tersimpan di formulir.</p>}
      <button className="button button-pine" type="submit" disabled={saving}>{saving ? "Menyimpan perubahan…" : "Simpan perkembangan"}</button>
    </form>
  );
}

function ReportDetails({ report, profile, joining, joinPending, joinError, ownerDraft, ownerSaveState, onDraftChange, onSaveStateChange, onJoin, onSave }: {
  report: Report | undefined;
  profile: Profile;
  joining: boolean;
  joinPending: boolean;
  joinError: string;
  ownerDraft: OwnerDraft | undefined;
  ownerSaveState: OwnerSaveState | undefined;
  onDraftChange: (draft: OwnerDraft) => void;
  onSaveStateChange: (state: OwnerSaveState) => void;
  onJoin: (report: Report) => void;
  onSave: (report: Report) => Promise<void>;
}) {
  if (!report) return <section className="report-detail detail-empty" aria-labelledby="detail-heading">
    <p className="section-label">Detail laporan</p><h2 id="detail-heading">Catatan tersimpan di sini.</h2><p>Pilih laporan untuk membaca keterangan dan perkembangannya.</p>
  </section>;

  const joined = report.affectedBy.includes(profile);
  return <section className="report-detail" aria-labelledby="detail-heading">
    <div className="detail-top"><span>Detail laporan</span>{report.isDemo && <span className="data-label">Data demo</span>}</div>
    <div className="detail-location">{report.scope === "private" ? `Kamar ${report.location}` : report.location}</div>
    <h2 id="detail-heading">{report.title}</h2>
    <RepairProgress status={report.status} />
    <dl className="report-meta">
      <div><dt>Pelapor</dt><dd>{profiles[report.reporterId as Profile]?.name ?? "Penghuni"}</dd></div>
      <div><dt>Lingkup</dt><dd>{report.scope === "shared" ? "Fasilitas bersama" : "Kamar pribadi"}</dd></div>
      <div><dt>Dilaporkan</dt><dd><time dateTime={report.createdAt}>{date(report.createdAt)}</time></dd></div>
    </dl>
    <div className="detail-description"><h3>Keterangan penghuni</h3><p>{report.description}</p></div>
    <div className="latest-update"><h3>Catatan terbaru pemilik</h3><p>{report.note || "Belum ada catatan dari pemilik. Laporan sudah masuk dalam antrean."}</p>{report.note && <time dateTime={report.updatedAt}>Diperbarui {date(report.updatedAt)}</time>}</div>
    {report.scope === "shared" && <div className="affected-section">
      <div><strong>{report.affectedBy.length} penghuni terdampak</strong><p>{report.status === "resolved" ? "Perbaikan sudah ditandai selesai." : "Masalah yang sama cukup dilaporkan sekali."}</p></div>
      {profile !== "owner" && <button className="button button-secondary join-button" disabled={joinPending || joined || report.status === "resolved"} onClick={() => onJoin(report)}>
        {joining ? "Mencatat…" : joined ? "Anda tercatat terdampak" : report.status === "resolved" ? "Laporan sudah selesai" : "Saya juga terdampak"}
      </button>}
      {joinError && <p className="form-error" role="alert">{joinError}</p>}
    </div>}
    {profile === "owner" && <OwnerForm key={report.id} report={report} draft={ownerDraft} saveState={ownerSaveState} onDraftChange={onDraftChange} onSaveStateChange={onSaveStateChange} onSave={onSave} />}
  </section>;
}

export default function Home() {
  const [profile, setProfile] = useState<Profile>("resident-a");
  const [reports, setReports] = useState<Report[]>([]);
  const [storage, setStorage] = useState<"firestore" | "memory" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshWarning, setRefreshWarning] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState<"shared" | "mine">("shared");
  const [showResolved, setShowResolved] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<{ id: string; message: string } | null>(null);
  const [scope, setScope] = useState<"shared" | "private">("shared");
  const [location, setLocation] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [touched, setTouched] = useState({ title: false, description: false });
  const [ownerDrafts, setOwnerDrafts] = useState<Record<string, OwnerDraft>>({});
  const [ownerSaveStates, setOwnerSaveStates] = useState<Record<string, OwnerSaveState>>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  const fetchNumber = useRef(0);
  const activeProfile = useRef<Profile>("resident-a");
  const reportDrafts = useRef<Partial<Record<Profile, ReportDraft>>>({});
  const compact = useSyncExternalStore(subscribeToCompactLayout, isCompactLayout, serverLayout);
  const isOwner = profile === "owner";
  const current = profiles[profile];

  async function load(background = false) {
    if (profile !== activeProfile.current) return;
    if (background) setRefreshing(true);
    const sequence = ++fetchNumber.current;
    try {
      const result = await request<{ reports: Report[]; storage: "firestore" | "memory" }>(`/api/reports?profile=${profile}`);
      if (sequence !== fetchNumber.current) return;
      setError("");
      setRefreshWarning("");
      setReports(result.reports);
      setStorage(result.storage);
    } catch (cause) {
      if (sequence !== fetchNumber.current) return;
      if (background) setRefreshWarning("Perubahan sudah tersimpan. Daftar belum berhasil diperbarui; Anda dapat mencoba memuatnya lagi.");
      else setError(cause instanceof Error ? cause.message : "Laporan belum bisa dimuat.");
    } finally {
      if (sequence === fetchNumber.current) { setLoading(false); setRefreshing(false); }
    }
  }

  useEffect(() => {
    const sequence = ++fetchNumber.current;
    request<{ reports: Report[]; storage: "firestore" | "memory" }>(`/api/reports?profile=${profile}`)
      .then((result) => {
        if (sequence !== fetchNumber.current) return;
        setReports(result.reports);
        setStorage(result.storage);
        setError("");
      })
      .catch((cause: unknown) => {
        if (sequence === fetchNumber.current) setError(cause instanceof Error ? cause.message : "Laporan belum bisa dimuat.");
      })
      .finally(() => {
        if (sequence === fetchNumber.current) setLoading(false);
      });
    return () => { fetchNumber.current += 1; };
  }, [profile]);

  useEffect(() => {
    if (!compact) detailDialog.current?.close();
  }, [compact]);

  const visible = reports
    .filter((report) => isOwner || (view === "shared" ? report.scope === "shared" : report.reporterId === profile || report.affectedBy.includes(profile)))
    .filter((report) => showResolved || report.status !== "resolved")
    .sort((a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || b.createdAt.localeCompare(a.createdAt));
  const groups = new Map<string, Report[]>();
  for (const report of visible) {
    const label = report.scope === "private" ? `Kamar ${report.location}` : report.location;
    groups.set(label, [...(groups.get(label) ?? []), report]);
  }
  const selected = reports.find((report) => report.id === selectedId) ?? visible[0];
  const unresolved = reports.filter((report) => report.status !== "resolved").length;

  function switchProfile(value: Profile) {
    reportDrafts.current[profile] = { scope, location, title, description };
    const draft = reportDrafts.current[value];
    setScope(draft?.scope ?? "shared");
    setLocation(draft?.location ?? "");
    setTitle(draft?.title ?? "");
    setDescription(draft?.description ?? "");
    setTouched({ title: false, description: false });
    setFormError("");
    activeProfile.current = value;
    fetchNumber.current += 1;
    setProfile(value);
    setReports([]);
    setStorage(null);
    setLoading(true);
    setError("");
    setRefreshWarning("");
    setRefreshing(false);
    setSelectedId(null);
    setView("shared");
    setNotice("");
    setJoinError(null);
  }

  async function created(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isOwner || saving) return;
    if (title.trim().length < 3 || description.trim().length < 10 || (scope === "shared" && !location.trim())) {
      setFormError("Isi lokasi, judul minimal 3 karakter, dan keterangan minimal 10 karakter.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const result = await request<{ report: Report }>("/api/reports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, scope, location: scope === "private" ? current.room : location.trim(), title: title.trim(), description: description.trim() }),
      });
      setReports((previous) => [result.report, ...previous]);
      setSelectedId(result.report.id);
      setView(scope === "shared" ? "shared" : "mine");
      setShowResolved(false);
      setNotice("Laporan terkirim. Pemilik dapat melihat dan menindaklanjutinya.");
      dialog.current?.close();
      setTitle(""); setDescription(""); setLocation("");
      setTouched({ title: false, description: false });
      await load(true);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Laporan belum terkirim. Silakan coba lagi.");
    } finally { setSaving(false); }
  }

  async function join(report: Report) {
    if (joiningId || isOwner || report.affectedBy.includes(profile)) return;
    setJoiningId(report.id);
    setJoinError(null);
    try {
      const result = await request<{ report: Report }>(`/api/reports/${encodeURIComponent(report.id)}/join`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile }),
      });
      setReports((previous) => previous.map((item) => item.id === result.report.id ? result.report : item));
      setNotice(`Anda tercatat terdampak di ${report.location}. Ikuti perbaikannya di Laporan saya.`);
      await load(true);
    } catch (cause) {
      setJoinError({ id: report.id, message: cause instanceof Error ? cause.message : "Belum berhasil bergabung. Coba lagi." });
    } finally { setJoiningId(null); }
  }

  async function saveOwnerUpdate(report: Report) {
    setOwnerDrafts((previous) => {
      const next = { ...previous };
      delete next[report.id];
      return next;
    });
    if (activeProfile.current !== "owner") return;
    setReports((previous) => previous.map((item) => item.id === report.id ? report : item));
    setNotice("Perkembangan tersimpan. Penghuni dapat membaca catatan terbaru.");
    await load(true);
  }

  function restoreReportFocus() {
    if (document.activeElement !== document.body && !detailDialog.current?.contains(document.activeElement)) return;
    (document.querySelector<HTMLButtonElement>(".report-row") ?? document.getElementById("demo-profile"))?.focus();
  }

  const details = <ReportDetails report={selected} profile={profile} joining={joiningId === selected?.id} joinPending={joiningId !== null} joinError={joinError?.id === selected?.id ? joinError?.message ?? "" : ""} ownerDraft={selected ? ownerDrafts[selected.id] : undefined} ownerSaveState={selected ? ownerSaveStates[selected.id] : undefined} onDraftChange={(draft) => { if (selected) setOwnerDrafts((previous) => ({ ...previous, [selected.id]: draft })); }} onSaveStateChange={(state) => { if (selected) setOwnerSaveStates((previous) => ({ ...previous, [selected.id]: state })); }} onJoin={(report) => void join(report)} onSave={saveOwnerUpdate} />;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#laporan">Langsung ke laporan</a>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group"><span className="brand">Sekos<span aria-hidden="true">.</span></span><span className="brand-purpose">Urus perbaikan,<br />tetap nyaman sekos.</span></div>
          <div className="profile-control">
            <label htmlFor="demo-profile">Profil demo</label>
            <select id="demo-profile" value={profile} onChange={(event) => switchProfile(event.target.value as Profile)} disabled={saving || joiningId !== null}>
              <option value="resident-a">Penghuni A · A-01</option>
              <option value="resident-b">Penghuni B · B-02</option>
              <option value="owner">Pemilik kos</option>
            </select>
          </div>
        </div>
      </header>

      <div className="demo-strip"><div className="page-width"><strong>Mode demo</strong><span>Ganti profil untuk mencoba peran penghuni dan pemilik.</span><span className="demo-data">Data demo</span></div></div>

      <main id="laporan" className="page-width main-content">
        <div className="workspace-context"><span>Kos demo</span><span className="context-divider" aria-hidden="true">/</span><span>{isOwner ? "Ruang pemilik" : `Kamar ${current.room}`}</span></div>
        <div className="page-heading">
          <div><h1>Catatan perbaikan<span>.</span></h1><p>{isOwner ? "Yang belum selesai, kita dahulukan." : "Ada yang rusak? Laporkan dan ikuti perbaikannya di sini."}</p></div>
          {!isOwner && <button className="button button-primary report-cta" onClick={() => { setFormError(""); dialog.current?.showModal(); }}>Laporkan kerusakan</button>}
          {isOwner && <div className="owner-caption"><span>Antrean perbaikan</span><strong>{loading ? "Memuat laporan…" : error ? "Laporan belum tersedia" : `${unresolved} laporan belum selesai`}</strong></div>}
        </div>

        {storage === "memory" && <div className="storage-notice"><strong>Penyimpanan sementara.</strong> Data demo dapat hilang saat server dimulai ulang.</div>}
        <div className={`feedback ${notice ? "has-notice" : ""}`} role="status" aria-live="polite">{notice && <><span>{notice}</span><button type="button" className="notice-close" aria-label="Tutup pemberitahuan" onClick={() => setNotice("")}>Tutup</button></>}</div>
        {refreshWarning && <div className="refresh-warning" role="status"><p>{refreshWarning}</p><button type="button" className="button button-secondary" disabled={refreshing} onClick={() => void load(true)}>{refreshing ? "Memuat ulang…" : "Muat ulang laporan"}</button></div>}

        <div className="queue-toolbar">
          <nav className="view-tabs" aria-label="Tampilan laporan">
            {isOwner ? <span className="current-view">Semua laporan</span> : <>
              <button className={view === "shared" ? "active" : ""} aria-pressed={view === "shared"} onClick={() => { setView("shared"); setSelectedId(null); }}>Bersama</button>
              <button className={view === "mine" ? "active" : ""} aria-pressed={view === "mine"} onClick={() => { setView("mine"); setSelectedId(null); }}>Laporan saya</button>
            </>}
          </nav>
          <label className="resolved-toggle"><input type="checkbox" checked={showResolved} onChange={(event) => { setShowResolved(event.target.checked); setSelectedId(null); }} />Tampilkan selesai</label>
        </div>

        {loading ? <section className="loading-state" role="status" aria-live="polite"><span className="loading-line" /><h2>Memuat catatan perbaikan…</h2><p>Menyiapkan laporan untuk {current.name}.</p></section>
          : error ? <section className="empty-state error-state" role="alert"><p className="section-label">Koneksi bermasalah</p><h2>Laporan belum bisa dimuat.</h2><p>{error}</p><button className="button button-pine" onClick={() => { setLoading(true); setError(""); void load(); }}>Coba muat lagi</button></section>
          : <div className="ledger-layout">
            <section className="report-list" aria-label="Daftar laporan per lokasi">
              <div className="list-intro"><h2>{isOwner ? "Antrean per lokasi" : view === "shared" ? "Fasilitas bersama" : "Laporan & dampak saya"}</h2><span>{visible.length} laporan</span></div>
              {visible.length === 0 ? <div className="empty-state"><h3>{view === "mine" && !isOwner ? "Belum ada laporan dari Anda." : "Belum ada laporan di tampilan ini."}</h3><p>{showResolved ? "Laporan baru akan muncul di sini." : "Tampilkan laporan selesai untuk melihat catatan sebelumnya."}</p>{!isOwner && <button className="button button-secondary" onClick={() => dialog.current?.showModal()}>Laporkan kerusakan</button>}</div> : Array.from(groups.entries()).map(([label, items]) => <section className="location-group" key={label}>
                <div className="location-heading"><h3>{label}</h3><span>{items.length} laporan</span></div>
                <ul>{items.map((report) => <li key={report.id}>
                  <button className={`report-row ${selected?.id === report.id ? "selected" : ""}`} data-report-id={report.id} onClick={() => { setSelectedId(report.id); if (compact) detailDialog.current?.showModal(); }} aria-pressed={selected?.id === report.id} aria-haspopup={compact ? "dialog" : undefined}>
                    <span className="row-top"><span className="location-label">{report.scope === "private" ? `Kamar ${report.location}` : report.location}</span><StatusLabel status={report.status} /></span>
                    <strong className="report-title">{report.title}</strong>
                    <span className="report-excerpt">{report.note || report.description}</span>
                    <span className="row-bottom"><span>{report.scope === "shared" ? `${report.affectedBy.length} penghuni terdampak` : "Laporan kamar"}</span><time dateTime={report.createdAt}>{date(report.createdAt)}</time></span>
                  </button>
                </li>)}</ul>
              </section>)}
              <p className="list-footnote">Satu masalah, satu laporan. Bergabung jika Anda juga terdampak.</p>
            </section>

            {!compact && <div className="desktop-detail">{details}</div>}
          </div>}
      </main>

      <footer className="page-width footer"><span>Sekos. Nyaman dirawat bersama.</span><span>Profil adalah navigasi demo, bukan akun masuk.</span></footer>

      <dialog ref={detailDialog} className="detail-sheet" aria-labelledby="detail-heading" onClose={restoreReportFocus} onClick={(event) => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close(); } }}>
        <div className="sheet-toolbar"><span className="sheet-handle" aria-hidden="true" /><button type="button" className="sheet-close" onClick={() => detailDialog.current?.close()}>Kembali ke laporan</button></div>
        {compact && details}
      </dialog>

      <dialog ref={dialog} className="report-dialog" aria-labelledby="form-title" aria-describedby="form-description">
        <form onSubmit={created}>
          <div className="dialog-top"><span>Kos demo · {current.name}</span><button type="button" className="close-dialog" onClick={() => dialog.current?.close()}>Tutup</button></div>
          <h2 id="form-title">Apa yang perlu diperbaiki?</h2>
          <p id="form-description">Ceritakan kerusakannya agar pemilik tahu harus mulai dari mana. Gunakan data demo.</p>
          <fieldset disabled={saving}><legend>Lokasi kerusakan</legend><div className="scope-options"><label className={scope === "shared" ? "scope-selected" : ""}><input type="radio" name="scope" value="shared" checked={scope === "shared"} onChange={() => setScope("shared")} />Fasilitas bersama</label><label className={scope === "private" ? "scope-selected" : ""}><input type="radio" name="scope" value="private" checked={scope === "private"} onChange={() => setScope("private")} />Kamar saya</label></div>
            {scope === "shared" ? <><label htmlFor="report-location">Nama lokasi</label><input id="report-location" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Contoh: Dapur bersama" required maxLength={100} list="shared-locations" /><datalist id="shared-locations"><option value="Ruang bersama" /><option value="Ruang cuci" /><option value="Dapur bersama" /><option value="Koridor lantai 1" /></datalist></> : <div className="inferred-room"><strong>Kamar {current.room}</strong><span>Lokasi mengikuti profil demo Anda.</span></div>}
            <label htmlFor="report-title">Apa yang rusak?</label><input id="report-title" value={title} onChange={(event) => setTitle(event.target.value)} onBlur={() => setTouched((previous) => ({ ...previous, title: true }))} placeholder="Contoh: Keran wastafel bocor" minLength={3} maxLength={120} required aria-describedby="report-title-hint" aria-invalid={touched.title && title.trim().length < 3} />
            <p id="report-title-hint" className={`input-hint ${touched.title && title.trim().length < 3 ? "input-hint-error" : ""}`}>{touched.title && title.trim().length < 3 ? "Tulis judul minimal 3 karakter." : "Sebutkan fasilitas dan masalahnya."}</p>
            <label htmlFor="report-description">Keterangan kerusakan</label><textarea id="report-description" value={description} onChange={(event) => setDescription(event.target.value)} onBlur={() => setTouched((previous) => ({ ...previous, description: true }))} placeholder="Jelaskan kondisi dan kapan mulai terjadi." rows={4} minLength={10} maxLength={2000} required aria-describedby="report-description-hint" aria-invalid={touched.description && description.trim().length < 10} />
            <p id="report-description-hint" className={`input-hint ${touched.description && description.trim().length < 10 ? "input-hint-error" : ""}`}>{touched.description && description.trim().length < 10 ? "Tambahkan keterangan minimal 10 karakter." : "Cukup jelaskan kondisi yang Anda temui (minimal 10 karakter)."}</p>
          </fieldset>
          {formError && <p className="form-error" role="alert">{formError} Isian Anda tetap ada, silakan coba kembali.</p>}
          <div className="form-actions"><p>{scope === "shared" ? "Terlihat oleh semua penghuni kos." : "Terlihat oleh Anda dan pemilik kos."}</p><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Mengirim laporan…" : "Kirim laporan"}</button></div>
        </form>
      </dialog>
    </div>
  );
}
