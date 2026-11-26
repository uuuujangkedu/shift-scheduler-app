<script lang="ts">
  import { onMount } from 'svelte';
  import {
    buatPengguna,
    daftarPengguna,
    resetSandi,
    saranUsername,
    ubahAktif,
    ubahPengguna,
    PERAN,
    SUB_PERAN,
    type Peran,
    type SubPeran,
    type Pengguna
  } from '$lib/kelola';

  let pengguna = $state<Pengguna[]>([]);
  let memuat = $state(true);
  let galat = $state('');
  let kabar = $state('');

  let username = $state('');
  let nama = $state('');
  let sandi = $state('');
  let peran = $state<Peran>('karyawan');
  let subPeran = $state<SubPeran | ''>('');
  let ikutRotasi = $state(true);
  let mengirim = $state(false);
  let cari = $state('');
  let filterPeran = $state<'semua' | Peran>('semua');
  let filterSubPeran = $state<'semua' | SubPeran>('semua');
  let filterStatus = $state<'semua' | 'aktif' | 'nonaktif'>('semua');
  let edit = $state<Pengguna | null>(null);
  let sandiTarget = $state<Pengguna | null>(null);
  let sandiBaru = $state('');

  const saran = $derived(saranUsername(username, pengguna));

  const tampil = $derived(pengguna.filter((p) =>
    `${p.nama} ${p.username} ${p.sub_peran ?? ''}`.toLowerCase().includes(cari.toLowerCase()) &&
    (filterPeran === 'semua' || p.peran === filterPeran) &&
    (filterSubPeran === 'semua' || p.sub_peran === filterSubPeran) &&
    (filterStatus === 'semua' || (filterStatus === 'aktif' ? p.aktif : !p.aktif))
  ));

  async function simpanEdit() {
    if (!edit) return;
    try { await ubahPengguna(edit); edit = null; await muat(); kabar = 'Pengguna diperbarui.'; }
    catch (err) { galat = err instanceof Error ? err.message : 'Gagal menyimpan.'; }
  }

  async function ubahStatus(p: Pengguna) {
    try { await ubahAktif(p.id, !p.aktif); await muat(); kabar = p.aktif ? 'Akun dinonaktifkan.' : 'Akun diaktifkan.'; }
    catch (err) { galat = err instanceof Error ? err.message : 'Gagal mengubah status.'; }
  }

  async function kirimReset() {
    if (!sandiTarget) return;
    if (sandiBaru.length < 8) { galat = 'Sandi minimal 8 karakter.'; return; }
    try { await resetSandi(sandiTarget.id, sandiBaru); sandiTarget = null; sandiBaru = ''; kabar = 'Sandi direset; pengguna wajib menggantinya saat masuk.'; }
    catch (err) { galat = err instanceof Error ? err.message : 'Gagal mereset sandi.'; }
  }

  async function muat() {
    memuat = true;
    galat = '';
    try {
      pengguna = await daftarPengguna();
    } catch {
      galat = 'Gagal memuat daftar pengguna. Coba lagi.';
    }
    memuat = false;
  }

  async function kirim(e: SubmitEvent) {
    e.preventDefault();
    galat = '';
    kabar = '';

    if (!/^[a-z0-9._-]{2,32}$/.test(username)) {
      galat = 'Username: huruf kecil, angka, titik, strip (2–32 karakter).';
      return;
    }
    if (!nama.trim() || sandi.length < 8) {
      galat = 'Nama wajib diisi, sandi minimal 8 karakter.';
      return;
    }

    mengirim = true;
    try {
      await buatPengguna({ username, nama: nama.trim(), sandi, peran, sub_peran: subPeran || null, ikut_rotasi: ikutRotasi });
      kabar = `Akun ${username} dibuat. Sampaikan sandi sementara; ia wajib menggantinya saat masuk.`;
      username = '';
      nama = '';
      sandi = '';
      peran = 'karyawan';
      subPeran = '';
      ikutRotasi = true;
      await muat();
    } catch (err) {
      galat = err instanceof Error ? err.message : 'Gagal membuat akun. Coba lagi.';
    }
    mengirim = false;
  }

  const teksPeran: Record<Peran, string> = {
    admin: 'Admin',
    supervisor: 'Supervisor',
    karyawan: 'Karyawan'
  };

  onMount(muat);
</script>

<h2 class="judul">Kelola · Pengguna</h2>

<section class="buat">
  <h3>Buat akun</h3>
  <form onsubmit={kirim}>
    <label>
      Username
      <input bind:value={username} autocomplete="off" required />
      {#if saran.length > 0 && pengguna.some((p) => p.username === username)}
        <small>Username sudah dipakai. Saran: {#each saran as pilihan, i}<button type="button" class="saran" onclick={() => (username = pilihan)}>{pilihan}</button>{#if i < saran.length - 1}, {/if}{/each}</small>
      {/if}
    </label>

    <label>
      Nama lengkap
      <input bind:value={nama} autocomplete="off" required />
    </label>

    <label>
      Sandi sementara
      <input bind:value={sandi} type="password" autocomplete="new-password" required />
    </label>

    <label>
      Peran
      <select bind:value={peran}>
        {#each PERAN as p (p.id)}
          <option value={p.id}>{p.teks}</option>
        {/each}
      </select>
    </label>

    <label>
      Sub peran
      <select bind:value={subPeran}>
        <option value="">Tidak ada</option>
        {#each SUB_PERAN as sp (sp.id)}
          <option value={sp.id}>{sp.teks}</option>
        {/each}
      </select>
    </label>

    <label class="centang">
      <input type="checkbox" bind:checked={ikutRotasi} />
      Ikut rotasi
    </label>

    <button type="submit" disabled={mengirim}>{mengirim ? 'Menyimpan...' : 'Buat akun'}</button>
  </form>

  {#if galat}<p class="galat">{galat}</p>{/if}
  {#if kabar}<p class="kabar">{kabar}</p>{/if}
</section>

<section class="daftar">
  <h3>Daftar pengguna ({tampil.length})</h3>
  <div class="filters"><input bind:value={cari} placeholder="Cari nama/username" /><select bind:value={filterPeran}><option value="semua">Semua peran</option>{#each PERAN as p}<option value={p.id}>{p.teks}</option>{/each}</select><select bind:value={filterSubPeran}><option value="semua">Semua sub peran</option>{#each SUB_PERAN as sp}<option value={sp.id}>{sp.teks}</option>{/each}</select><select bind:value={filterStatus}><option value="semua">Semua status</option><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option></select></div>

  {#if memuat}
    <p class="pesan">Memuat...</p>
  {:else}
    <table>
      <thead>
        <tr><th>Nama</th><th>Username</th><th>Peran</th><th>Rotasi</th><th>Status</th><th>Aksi</th></tr>
      </thead>
      <tbody>
        {#each tampil as p (p.id)}
          <tr class:mati={!p.aktif}><td>{p.nama}</td><td class="mono">{p.username}</td><td>{teksPeran[p.peran]}{p.sub_peran ? ` | ${p.sub_peran}` : ''}</td><td>{p.ikut_rotasi ? 'Ya' : 'Tidak'}</td><td>{p.aktif ? 'Aktif' : 'Nonaktif'}</td><td><button onclick={() => (edit = { ...p })}>Edit</button> <button onclick={() => ubahStatus(p)}>{p.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button> <button onclick={() => (sandiTarget = p)}>Reset sandi</button></td></tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

{#if edit}<dialog open><form onsubmit={(e) => { e.preventDefault(); simpanEdit(); }}><h3>Edit {edit.username}</h3><label>Nama<input bind:value={edit.nama} /></label><label>Peran<select bind:value={edit.peran}>{#each PERAN as p}<option value={p.id}>{p.teks}</option>{/each}</select></label><label>Sub peran<select value={edit.sub_peran ?? ''} onchange={(e) => { if (edit) edit.sub_peran = (e.currentTarget.value as SubPeran) || null; }}><option value="">Tidak ada</option>{#each SUB_PERAN as sp}<option value={sp.id}>{sp.teks}</option>{/each}</select></label><label class="centang"><input type="checkbox" bind:checked={edit.ikut_rotasi} /> Ikut rotasi</label><button>Simpan</button><button type="button" onclick={() => (edit = null)}>Batal</button></form></dialog>{/if}
{#if sandiTarget}<dialog open><form onsubmit={(e) => { e.preventDefault(); kirimReset(); }}><h3>Reset sandi {sandiTarget.username}</h3><label>Sandi sementara<input type="password" bind:value={sandiBaru} minlength="8" /></label><button>Reset</button><button type="button" onclick={() => (sandiTarget = null)}>Batal</button></form></dialog>{/if}

<style>
  .judul {
    margin: 0;
    padding: 16px 16px 0;
    font-size: 18px;
  }

  .buat,
  .daftar {
    padding: 12px 16px;
  }

  h3 {
    margin: 0 0 8px;
    font-size: 14px;
    letter-spacing: 0.04em;
    color: var(--muted);
    font-weight: 600;
  }

  form {
    display: grid;
    gap: 10px;
    max-width: 420px;
  }

  label {
    display: grid;
    gap: 4px;
    color: var(--muted);
    font-size: 13px;
  }

  input,
  select {
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    padding: 8px 10px;
  }

  .centang {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    color: var(--ink);
  }

  .centang input {
    min-height: 0;
    width: 20px;
    height: 20px;
    margin: 0;
  }

  button {
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    border-radius: 3px;
    font-weight: 600;
    padding: 8px 12px;
    justify-self: start;
  }

  .galat {
    color: var(--danger);
  }

  small {
    color: var(--muted);
  }

  .saran {
    min-height: 28px;
    padding: 2px 6px;
    background: none;
    border: 0;
    color: var(--accent);
    font-weight: 400;
  }

  .kabar {
    color: var(--ink);
  }

  .pesan {
    color: var(--muted);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }

  th,
  td {
    text-align: left;
    padding: 6px 10px;
    border-bottom: 1px solid var(--line);
  }

  th {
    color: var(--muted);
    font-weight: 600;
    font-size: 13px;
  }

  tr.mati td {
    color: var(--muted);
  }

  .mono {
    font-family: 'IBM Plex Mono', monospace;
  }
</style>
