"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type Profile = "resident-a" | "resident-b" | "owner";
type Status = "reported" | "in_progress" | "resolved";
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
  in_progress: "Ditangani",
  resolved: "Selesai",
};
const demoCopy: Record<string, string> = {
  "Shared lounge": "Ruang bersama",
  "Laundry room": "Ruang cuci",
  "Shared kitchen": "Dapur bersama",
  "First-floor corridor": "Koridor lantai 1",
  "WiFi disconnects in the shared lounge": "WiFi ruang bersama sering terputus",
  "Washing machine stops before the rinse": "Mesin cuci berhenti sebelum membilas",
  "Room door latch does not catch": "Kait pintu kamar sulit menutup",
  "AC runs but the room stays warm": "AC menyala, tetapi kamar tetap panas",
  "Kitchen tap kept dripping": "Keran dapur terus menetes",
  "Corridor light flickers near the stairs": "Lampu koridor dekat tangga berkedip",
  "Fictional demo report: the lounge WiFi drops during evening video calls.": "WiFi di ruang bersama sering terputus saat panggilan video pada malam hari.",
  "Fictional demo report: the left washing machine stops halfway through a cycle.": "Mesin cuci sebelah kiri berhenti di tengah proses dan belum membilas pakaian.",
  "Fictional demo report: my room door needs a firm push before the latch catches.": "Pintu kamar harus didorong kuat agar kaitnya menutup dengan benar.",
  "Fictional demo report: the AC in my room blows air without cooling it.": "AC kamar mengeluarkan angin, tetapi udara tidak terasa dingin.",
  "Fictional demo report: the shared kitchen tap continued to drip after being closed.": "Keran di dapur bersama tetap menetes meskipun sudah ditutup rapat.",
  "Fictional demo report: the light beside the first-floor stairs flickers at night.": "Lampu di samping tangga lantai satu berkedip pada malam hari.",
  "Demo owner update: a technician is booked to check the drain pump.": "Teknisi sudah dijadwalkan untuk memeriksa pompa pembuangan.",
  "Demo owner update: the filter has been cleaned; a cooling check is next.": "Filter sudah dibersihkan. Selanjutnya, teknisi memeriksa pendinginan.",
  "Demo owner update: the washer was replaced and the tap no longer drips.": "Karet keran sudah diganti dan keran tidak lagi menetes.",
};
const display = (text: string) => demoCopy[text] ?? text;
const date = (value: string) => new Date(value).toLocaleString("id-ID", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Koneksi bermasalah. Coba lagi sebentar.");
  if (!data) throw new Error("Data belum bisa dibaca. Silakan coba lagi.");
  return data as T;
}

function StatusLabel({ status }: { status: Status }) {
  return <span className={`status status-${status}`}>{statuses[status]}</span>;
}

function OwnerForm({ report, onSave }: {
  report: Report;
  onSave: (report: Report) => Promise<void>;
}) {
  const [status, setStatus] = useState<Status>(report.status);
  const [note, setNote] = useState(display(report.note));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) { setError("Tulis catatan tindak lanjut terlebih dahulu."); return; }
    setSaving(true);
    setError("");
    try {
      const result = await request<{ report: Report }>(`/api/reports/${encodeURIComponent(report.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: "owner", status, note: note.trim() }),
      });
      await onSave(result.report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Perubahan belum tersimpan. Coba lagi.");
    } finally { setSaving(false); }
  }

  return (
    <form className="owner-form" onSubmit={save}>
      <h3>Tindak lanjut pemilik</h3>
      <p className="field-help">Perbarui status dan catatan yang dapat dibaca penghuni.</p>
      <label htmlFor="update-status">Status laporan</label>
      <select id="update-status" value={status} onChange={(event) => setStatus(event.target.value as Status)} disabled={saving}>
        {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <label htmlFor="update-note">Catatan terbaru</label>
      <textarea id="update-note" value={note} onChange={(event) => setNote(event.target.value)} required maxLength={1000} rows={3} placeholder="Tulis tindakan atau jadwal perbaikan" disabled={saving} />
      {error && <p className="form-error" role="alert">{error} Isian Anda tetap tersimpan di formulir.</p>}
      <button className="button button-pine" type="submit" disabled={saving}>{saving ? "Menyimpan perubahan…" : "Simpan perkembangan"}</button>
    </form>
  );
}

export default function Home() {
  const [profile, setProfile] = useState<Profile>("resident-a");
  const [reports, setReports] = useState<Report[]>([]);
  const [storage, setStorage] = useState<"firestore" | "memory" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<"shared" | "mine">("shared");
  const [showResolved, setShowResolved] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [scope, setScope] = useState<"shared" | "private">("shared");
  const [location, setLocation] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const detail = useRef<HTMLElement>(null);
  const fetchNumber = useRef(0);
  const isOwner = profile === "owner";
  const current = profiles[profile];

  const load = useCallback(async () => {
    const sequence = ++fetchNumber.current;
    setLoading(true);
    setError("");
    try {
      const result = await request<{ reports: Report[]; storage: "firestore" | "memory" }>(`/api/reports?profile=${profile}`);
      if (sequence !== fetchNumber.current) return;
      setReports(result.reports);
      setStorage(result.storage);
    } catch (cause) {
      if (sequence !== fetchNumber.current) return;
      setError(cause instanceof Error ? cause.message : "Laporan belum bisa dimuat.");
    } finally {
      if (sequence === fetchNumber.current) setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
    return () => { fetchNumber.current += 1; };
  }, [load]);

  const visible = reports
    .filter((report) => isOwner || (view === "shared" ? report.scope === "shared" : report.reporterId === profile || report.affectedBy.includes(profile)))
    .filter((report) => showResolved || report.status !== "resolved")
    .sort((a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || b.createdAt.localeCompare(a.createdAt));
  const groups = new Map<string, Report[]>();
  for (const report of visible) {
    const label = report.scope === "private" ? `Kamar ${report.location}` : display(report.location);
    groups.set(label, [...(groups.get(label) ?? []), report]);
  }
  const selected = visible.find((report) => report.id === selectedId) ?? visible[0];
  const unresolved = reports.filter((report) => report.status !== "resolved").length;

  function switchProfile(value: Profile) {
    fetchNumber.current += 1;
    setProfile(value);
    setReports([]);
    setStorage(null);
    setLoading(true);
    setSelectedId(null);
    setView("shared");
    setNotice("");
    setJoinError("");
  }

  function selectReport(report: Report) {
    setSelectedId(report.id);
    setJoinError("");
    if (window.innerWidth < 1000) {
      requestAnimationFrame(() => {
        detail.current?.scrollIntoView({ behavior: "instant", block: "start" });
        detail.current?.focus({ preventScroll: true });
      });
    }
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
      await load();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Laporan belum terkirim. Silakan coba lagi.");
    } finally { setSaving(false); }
  }

  async function join(report: Report) {
    if (joining || isOwner || report.affectedBy.includes(profile)) return;
    setJoining(true);
    setJoinError("");
    try {
      const result = await request<{ report: Report }>(`/api/reports/${encodeURIComponent(report.id)}/join`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile }),
      });
      setReports((previous) => previous.map((item) => item.id === result.report.id ? result.report : item));
      setNotice("Anda tercatat terdampak. Perkembangannya juga ada di Laporan saya.");
      await load();
    } catch (cause) {
      setJoinError(cause instanceof Error ? cause.message : "Belum berhasil bergabung. Coba lagi.");
    } finally { setJoining(false); }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#laporan">Langsung ke laporan</a>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group"><span className="brand">Sekos<span aria-hidden="true">.</span></span><span className="brand-purpose">Urus perbaikan,<br />tetap nyaman sekos.</span></div>
          <div className="profile-control">
            <label htmlFor="demo-profile">Profil demo</label>
            <select id="demo-profile" value={profile} onChange={(event) => switchProfile(event.target.value as Profile)} disabled={saving || joining}>
              <option value="resident-a">Penghuni A · A-01</option>
              <option value="resident-b">Penghuni B · B-02</option>
              <option value="owner">Pemilik · Semua kamar</option>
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
          {isOwner && <div className="owner-caption"><span>Antrean perbaikan</span><strong>{loading ? "Memuat laporan…" : `${unresolved} laporan belum selesai`}</strong></div>}
        </div>

        {storage === "memory" && <div className="storage-notice"><strong>Penyimpanan sementara.</strong> Data demo dapat hilang saat server dimulai ulang.</div>}
        <div className={`feedback ${notice ? "has-notice" : ""}`} role="status" aria-live="polite">{notice}</div>

        <div className="queue-toolbar">
          <nav className="view-tabs" aria-label="Tampilan laporan">
            {isOwner ? <span className="current-view">Semua laporan</span> : <>
              <button className={view === "shared" ? "active" : ""} aria-pressed={view === "shared"} onClick={() => { setView("shared"); setSelectedId(null); setJoinError(""); }}>Bersama</button>
              <button className={view === "mine" ? "active" : ""} aria-pressed={view === "mine"} onClick={() => { setView("mine"); setSelectedId(null); setJoinError(""); }}>Laporan saya</button>
            </>}
          </nav>
          <label className="resolved-toggle"><input type="checkbox" checked={showResolved} onChange={(event) => setShowResolved(event.target.checked)} />Tampilkan selesai</label>
        </div>

        {loading ? <section className="loading-state" role="status" aria-live="polite"><span className="loading-line" /><h2>Memuat catatan perbaikan…</h2><p>Menyiapkan laporan untuk {current.name}.</p></section>
          : error ? <section className="empty-state error-state" role="alert"><p className="section-label">Koneksi bermasalah</p><h2>Laporan belum bisa dimuat.</h2><p>{error}</p><button className="button button-pine" onClick={() => void load()}>Coba muat lagi</button></section>
          : <div className="ledger-layout">
            <section className="report-list" aria-label="Daftar laporan per lokasi">
              <div className="list-intro"><h2>{isOwner ? "Antrean per lokasi" : view === "shared" ? "Fasilitas bersama" : "Laporan & dampak saya"}</h2><span>{visible.length} laporan</span></div>
              {visible.length === 0 ? <div className="empty-state"><h3>{view === "mine" && !isOwner ? "Belum ada laporan dari Anda." : "Belum ada laporan di tampilan ini."}</h3><p>{showResolved ? "Laporan baru akan muncul di sini." : "Tampilkan laporan selesai untuk melihat catatan sebelumnya."}</p>{!isOwner && <button className="button button-secondary" onClick={() => dialog.current?.showModal()}>Laporkan kerusakan</button>}</div> : Array.from(groups.entries()).map(([label, items]) => <section className="location-group" key={label}>
                <div className="location-heading"><h3>{label}</h3><span>{items.length} laporan</span></div>
                <ul>{items.map((report) => <li key={report.id}>
                  <button className={`report-row ${selected?.id === report.id ? "selected" : ""}`} onClick={() => selectReport(report)} aria-pressed={selected?.id === report.id}>
                    <span className="row-top"><span className="location-label">{report.scope === "private" ? `Kamar ${report.location}` : display(report.location)}</span><StatusLabel status={report.status} /></span>
                    <strong className="report-title">{display(report.title)}</strong>
                    <span className="report-excerpt">{display(report.note || report.description)}</span>
                    <span className="row-bottom"><span>{report.scope === "shared" ? `${report.affectedBy.length} penghuni terdampak` : "Laporan kamar"}</span><time dateTime={report.createdAt}>{date(report.createdAt)}</time></span>
                  </button>
                </li>)}</ul>
              </section>)}
              <p className="list-footnote">Satu masalah, satu laporan. Bergabung jika Anda juga terdampak.</p>
            </section>

            <section className="report-detail" ref={detail} tabIndex={-1} aria-labelledby="detail-heading">
              {selected ? <>
                <div className="detail-top"><span>Detail laporan</span>{selected.isDemo && <span className="data-label">Data demo</span>}</div>
                <div className="detail-location">{selected.scope === "private" ? `Kamar ${selected.location}` : display(selected.location)}</div>
                <h2 id="detail-heading">{display(selected.title)}</h2>
                <StatusLabel status={selected.status} />
                <dl className="report-meta"><div><dt>Pelapor</dt><dd>{profiles[selected.reporterId as Profile]?.name ?? "Penghuni"}</dd></div><div><dt>Lingkup</dt><dd>{selected.scope === "shared" ? "Fasilitas bersama" : "Kamar pribadi"}</dd></div><div><dt>Dilaporkan</dt><dd><time dateTime={selected.createdAt}>{date(selected.createdAt)}</time></dd></div></dl>
                <div className="detail-description"><h3>Keterangan penghuni</h3><p>{display(selected.description)}</p></div>
                <div className="latest-update"><h3>Catatan terbaru pemilik</h3><p>{selected.note ? display(selected.note) : "Belum ada catatan dari pemilik. Laporan sudah masuk dalam antrean."}</p>{selected.note && <time dateTime={selected.updatedAt}>Diperbarui {date(selected.updatedAt)}</time>}</div>
                {selected.scope === "shared" && <div className="affected-section"><div><strong>{selected.affectedBy.length} penghuni terdampak</strong><p>{selected.status === "resolved" ? "Perbaikan sudah ditandai selesai." : "Masalah yang sama cukup dilaporkan sekali."}</p></div>{!isOwner && <button className="button button-secondary join-button" disabled={joining || selected.affectedBy.includes(profile) || selected.status === "resolved"} onClick={() => void join(selected)}>{joining ? "Mencatat…" : selected.affectedBy.includes(profile) ? "Anda tercatat terdampak" : selected.status === "resolved" ? "Laporan sudah selesai" : "Saya juga terdampak"}</button>}{joinError && <p className="form-error" role="alert">{joinError}</p>}</div>}
                {isOwner && <OwnerForm key={selected.id} report={selected} onSave={async (report) => { setReports((previous) => previous.map((item) => item.id === report.id ? report : item)); setNotice("Perkembangan tersimpan. Penghuni dapat membaca catatan terbaru."); await load(); }} />}
                <a className="back-to-list" href="#laporan">Kembali ke daftar laporan</a>
              </> : <div className="detail-empty"><p className="section-label">Detail laporan</p><h2 id="detail-heading">Catatan tersimpan di sini.</h2><p>Pilih laporan untuk membaca keterangan dan perkembangannya.</p></div>}
            </section>
          </div>}
      </main>

      <footer className="page-width footer"><span>Sekos. Nyaman dirawat bersama.</span><span>Profil adalah navigasi demo, bukan akun masuk.</span></footer>

      <dialog ref={dialog} className="report-dialog" aria-labelledby="form-title" aria-describedby="form-description">
        <form onSubmit={created}>
          <div className="dialog-top"><span>Kos demo · {current.name}</span><button type="button" className="close-dialog" onClick={() => dialog.current?.close()}>Tutup</button></div>
          <h2 id="form-title">Apa yang perlu diperbaiki?</h2>
          <p id="form-description">Ceritakan kerusakannya agar pemilik tahu harus mulai dari mana. Gunakan data demo.</p>
          <fieldset disabled={saving}><legend>Lokasi kerusakan</legend><div className="scope-options"><label className={scope === "shared" ? "scope-selected" : ""}><input type="radio" name="scope" value="shared" checked={scope === "shared"} onChange={() => setScope("shared")} />Fasilitas bersama</label><label className={scope === "private" ? "scope-selected" : ""}><input type="radio" name="scope" value="private" checked={scope === "private"} onChange={() => setScope("private")} />Kamar saya</label></div>
            {scope === "shared" ? <><label htmlFor="report-location">Nama lokasi</label><input id="report-location" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Contoh: Dapur bersama" required maxLength={100} list="shared-locations" /><datalist id="shared-locations"><option value="Ruang bersama" /><option value="Ruang cuci" /><option value="Dapur bersama" /><option value="Koridor lantai 1" /></datalist></> : <div className="inferred-room"><strong>Kamar {current.room}</strong><span>Lokasi mengikuti profil demo Anda.</span></div>}
            <label htmlFor="report-title">Apa yang rusak?</label><input id="report-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Contoh: Keran wastafel bocor" minLength={3} maxLength={120} required />
            <label htmlFor="report-description">Keterangan kerusakan</label><textarea id="report-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Jelaskan kondisi dan kapan mulai terjadi (minimal 10 karakter)." rows={4} minLength={10} maxLength={2000} required />
          </fieldset>
          {formError && <p className="form-error" role="alert">{formError} Isian Anda tetap ada, silakan coba kembali.</p>}
          <div className="form-actions"><p>{scope === "shared" ? "Terlihat oleh semua penghuni kos." : "Terlihat oleh Anda dan pemilik kos."}</p><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Mengirim laporan…" : "Kirim laporan"}</button></div>
        </form>
      </dialog>
    </div>
  );
}
