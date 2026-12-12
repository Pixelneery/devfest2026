import assert from 'node:assert/strict';

const base = process.argv[2] || 'http://localhost:3000';

async function request(path, method = 'GET', body) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
}

const initial = await request('/api/reports?profile=resident-a');
assert.equal(initial.status, 200);
assert.ok(initial.body.reports.every((report) => report.scope === 'shared' || report.reporterId === 'resident-a'));

const created = await request('/api/reports', 'POST', {
  profile: 'resident-a', scope: 'private', location: 'A-01',
  title: 'Data demo: pemeriksaan laporan kamar',
  description: 'Data demo pengujian: keran menetes setelah ditutup.',
});
assert.equal(created.status, 201);
const id = created.body.report.id;
const other = await request('/api/reports?profile=resident-b');
assert.ok(!other.body.reports.some((report) => report.id === id));

const forbidden = await request(`/api/reports/${id}`, 'PATCH', {
  profile: 'resident-b', status: 'resolved', note: 'Data demo: perubahan tidak diizinkan.',
});
assert.equal(forbidden.status, 403);

const updated = await request(`/api/reports/${id}`, 'PATCH', {
  profile: 'owner', status: 'resolved', note: 'Data demo: alur laporan kamar berhasil diperiksa.',
});
assert.equal(updated.status, 200);
const refreshed = await request('/api/reports?profile=resident-a');
assert.equal(refreshed.body.reports.find((report) => report.id === id)?.status, 'resolved');

const shared = await request('/api/reports', 'POST', {
  profile: 'resident-a', scope: 'shared', location: 'Area bersama',
  title: 'Data demo: pemeriksaan laporan bersama',
  description: 'Data demo pengujian: lampu area bersama perlu diperiksa.',
});
assert.equal(shared.status, 201);
const sharedId = shared.body.report.id;
for (let attempt = 0; attempt < 2; attempt++) {
  const joined = await request(`/api/reports/${sharedId}/join`, 'POST', { profile: 'resident-b' });
  assert.equal(joined.status, 200);
  assert.equal(joined.body.report.affectedBy.length, 2);
}
assert.equal((await request(`/api/reports/${sharedId}`, 'PATCH', {
  profile: 'owner', status: 'resolved', note: 'Data demo: tombol terdampak berhasil diperiksa.',
})).status, 200);

const invalid = await request('/api/reports', 'POST', {
  profile: 'resident-a', scope: 'private', location: 'B-02',
  title: 'Data demo: kamar berbeda', description: 'Pengujian validasi lokasi kamar yang berbeda.',
});
assert.equal(invalid.status, 400);
console.log(`PASS (${initial.body.storage}): private filtering, report creation, role validation, owner update, refresh persistence, idempotent shared joins, room validation.`);
