<script lang="ts">
  import { onMount } from 'svelte';
  import {
    buatPengguna,
    daftarPengguna,
    daftarPeran,
    daftarSubPeran,
    tambahPeran,
    hapusPeran,
    tambahSubPeran,
    hapusSubPeran,
    resetSandi,
    saranUsername,
    ubahAktif,
    ubahPengguna,
    PERAN_SISTEM,
    type Pengguna
  } from '$lib/kelola';

  let pengguna = $state<Pengguna[]>([]);
  let daftarP  = $state<string[]>([]);
  let daftarSP = $state<string[]>([]);
  let memuat   = $state(true);
  let galat    = $state('');
  let kabar    = $state('');

  // ---- Form buat akun ----
  let username  = $state('');
  let nama      = $state('');
  let sandi     = $state('');
  let peran     = $state('karyawan');
  let subPeran  = $state('');
  let ikutRotasi = $state(true);
  let mengirim  = $state(false);

  // ---- Filter ----
  let cari         = $state('');
  let filterPeran  = $state('semua');
  let filterSubPeran = $state('semua');
  let filterStatus = $state<'semua' | 'aktif' | 'nonaktif'>('semua');

  // ---- Dialog edit pengguna ----
  let edit: Pengguna | null = $state(null);

  // ---- Dialog reset sandi ----
  let sandiTarget: Pengguna | null = $state(null);
  let sandiBaru = $state('');

  // ---- Dialog kelola peran ----
  let dialogPeran = $state(false);
  let inputPeranBaru = $state('');
  let memuatPeran = $state(false);
  let galatPeran  = $state('');

  // ---- Dialog kelola sub peran ----
  let dialogSubPeran = $state(false);
  let inputSubPeranBaru = $state('');
  let memuatSP  = $state(false);
  let galatSP   = $state('');

  const saran = $derived(saranUsername(username, pengguna));

  const tampil = $derived(pengguna.filter((p) =>
    `${p.nama} ${p.username} ${p.sub_peran ?? ''}`.toLowerCase().includes(cari.toLowerCase()) &&
    (filterPeran === 'semua' || p.peran === filterPeran) &&
    (filterSubPeran === 'semua' || p.sub_peran === filterSubPeran) &&
    (filterStatus === 'semua' || (filterStatus === 'aktif' ? p.aktif : !p.aktif))
  ));

  function kapital(t: string) {
    return t ? t[0].toUpperCase() + t.slice(1) : '';
  }

  async function muat() {
    memuat = true;
    galat  = '';
    try {
      [pengguna, daftarP, daftarSP] = await Promise.all([
        daftarPengguna(),
        daftarPeran(),
        daftarSubPeran()
      ]);
    } catch {
      galat = 'Gagal memuat data. Coba lagi.';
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
      username = ''; nama = ''; sandi = ''; peran = 'karyawan'; subPeran = ''; ikutRotasi = true;
      await muat();
    } catch (err) {
      galat = err instanceof Error ? err.message : 'Gagal membuat akun. Coba lagi.';
    }
    mengirim = false;
  }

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
    try { await resetSandi(sandiTarget.id, sandiBaru); sandiTarget = null; sandiBaru = ''; kabar = 'Sandi direset.'; }
    catch (err) { galat = err instanceof Error ? err.message : 'Gagal mereset sandi.'; }
  }

  // ---- Kelola Peran ----
  async function kirimTambahPeran() {
    const val = inputPeranBaru.trim().toLowerCase();
    if (!val || val.length < 2) { galatPeran = 'Nama peran minimal 2 karakter.'; return; }
    memuatPeran = true; galatPeran = '';
    try {
      await tambahPeran(val);
      inputPeranBaru = '';
      daftarP = await daftarPeran();
    } catch (err) {
      galatPeran = err instanceof Error ? err.message : 'Gagal menambah peran.';
    }
    memuatPeran = false;
  }

  async function kirimHapusPeran(nama: string) {
    memuatPeran = true; galatPeran = '';
    try {
      await hapusPeran(nama);
      daftarP = await daftarPeran();
    } catch (err) {
      galatPeran = err instanceof Error ? err.message : 'Gagal menghapus peran.';
    }
    memuatPeran = false;
  }

  // ---- Kelola Sub Peran ----
  async function kirimTambahSP() {
    const val = inputSubPeranBaru.trim().toLowerCase();
    if (!val || val.length < 2) { galatSP = 'Nama sub peran minimal 2 karakter.'; return; }
    memuatSP = true; galatSP = '';
    try {
      await tambahSubPeran(val);
      inputSubPeranBaru = '';
      daftarSP = await daftarSubPeran();
    } catch (err) {
      galatSP = err instanceof Error ? err.message : 'Gagal menambah sub peran.';
    }
    memuatSP = false;
  }

  async function kirimHapusSP(nama: string) {
    memuatSP = true; galatSP = '';
    try {
      await hapusSubPeran(nama);
      daftarSP = await daftarSubPeran();
    } catch (err) {
      galatSP = err instanceof Error ? err.message : 'Gagal menghapus sub peran.';
    }
    memuatSP = false;
  }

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
        {#each daftarP as p (p)}
          <option value={p}>{kapital(p)}</option>
        {/each}
      </select>
    </label>

    <label>
      Sub peran
      <select bind:value={subPeran}>
        <option value="">Tidak ada</option>
        {#each daftarSP as sp (sp)}
          <option value={sp}>{kapital(sp)}</option>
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
  <div class="daftar-header">
    <h3>Daftar pengguna ({tampil.length})</h3>
    <div class="aksi-kelola">
      <button class="sekunder" onclick={() => { dialogPeran = true; galatPeran = ''; inputPeranBaru = ''; }}>Kelola peran</button>
      <button class="sekunder" onclick={() => { dialogSubPeran = true; galatSP = ''; inputSubPeranBaru = ''; }}>Kelola sub peran</button>
    </div>
  </div>

  <div class="filters">
    <input bind:value={cari} placeholder="Cari nama/username" />
    <select bind:value={filterPeran}>
      <option value="semua">Semua peran</option>
      {#each daftarP as p (p)}<option value={p}>{kapital(p)}</option>{/each}
    </select>
    <select bind:value={filterSubPeran}>
      <option value="semua">Semua sub peran</option>
      {#each daftarSP as sp (sp)}<option value={sp}>{kapital(sp)}</option>{/each}
    </select>
    <select bind:value={filterStatus}>
      <option value="semua">Semua status</option>
      <option value="aktif">Aktif</option>
      <option value="nonaktif">Nonaktif</option>
    </select>
  </div>

  {#if memuat}
    <p class="pesan">Memuat...</p>
  {:else}
    <table>
      <thead>
        <tr><th>Nama</th><th>Username</th><th>Peran</th><th>Rotasi</th><th>Status</th><th>Aksi</th></tr>
      </thead>
      <tbody>
        {#each tampil as p (p.id)}
          <tr class:mati={!p.aktif}>
            <td>{p.nama}</td>
            <td class="mono">{p.username}</td>
            <td>{kapital(p.peran)}{p.sub_peran ? ` | ${kapital(p.sub_peran)}` : ''}</td>
            <td>{p.ikut_rotasi ? 'Ya' : 'Tidak'}</td>
            <td>{p.aktif ? 'Aktif' : 'Nonaktif'}</td>
            <td class="td-aksi">
              <button onclick={() => (edit = { ...p })}>Edit</button>
              <button onclick={() => ubahStatus(p)}>{p.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
              <button onclick={() => (sandiTarget = p)}>Reset sandi</button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<!-- ============================================================ -->
<!-- Dialog: Edit pengguna                                        -->
<!-- ============================================================ -->
{#if edit}
  <div class="overlay" role="presentation" onclick={() => (edit = null)}>
    <dialog open onclick={(e) => e.stopPropagation()}>
      <form onsubmit={(e) => { e.preventDefault(); simpanEdit(); }}>
        <h3>Edit {edit.username}</h3>
        <label>
          Nama
          <input bind:value={edit.nama} />
        </label>
        <label>
          Peran
          <select bind:value={edit.peran}>
            {#each daftarP as p (p)}<option value={p}>{kapital(p)}</option>{/each}
          </select>
        </label>
        <label>
          Sub peran
          <select
            value={edit.sub_peran ?? ''}
            onchange={(e) => { if (edit) edit.sub_peran = e.currentTarget.value || null; }}
          >
            <option value="">Tidak ada</option>
            {#each daftarSP as sp (sp)}<option value={sp}>{kapital(sp)}</option>{/each}
          </select>
        </label>
        <label class="centang">
          <input type="checkbox" bind:checked={edit.ikut_rotasi} /> Ikut rotasi
        </label>
        <div class="tombol-baris">
          <button type="submit">Simpan</button>
          <button type="button" class="sekunder" onclick={() => (edit = null)}>Batal</button>
        </div>
      </form>
    </dialog>
  </div>
{/if}

<!-- ============================================================ -->
<!-- Dialog: Reset sandi                                          -->
<!-- ============================================================ -->
{#if sandiTarget}
  <div class="overlay" role="presentation" onclick={() => (sandiTarget = null)}>
    <dialog open onclick={(e) => e.stopPropagation()}>
      <form onsubmit={(e) => { e.preventDefault(); kirimReset(); }}>
        <h3>Reset sandi {sandiTarget.username}</h3>
        <label>
          Sandi sementara
          <input type="password" bind:value={sandiBaru} minlength="8" />
        </label>
        <div class="tombol-baris">
          <button type="submit">Reset</button>
          <button type="button" class="sekunder" onclick={() => (sandiTarget = null)}>Batal</button>
        </div>
      </form>
    </dialog>
  </div>
{/if}

<!-- ============================================================ -->
<!-- Dialog: Kelola Peran                                         -->
<!-- ============================================================ -->
{#if dialogPeran}
  <div class="overlay" role="presentation" onclick={() => (dialogPeran = false)}>
    <dialog open onclick={(e) => e.stopPropagation()}>
      <h3>Kelola peran</h3>
      {#if galatPeran}<p class="galat">{galatPeran}</p>{/if}
      <ul class="daftar-kelola">
        {#each daftarP as p (p)}
          <li>
            <span>{kapital(p)}</span>
            {#if !PERAN_SISTEM.includes(p)}
              <button type="button" class="hapus" onclick={() => kirimHapusPeran(p)} disabled={memuatPeran}>Hapus</button>
            {:else}
              <span class="label-sistem">Sistem</span>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="tambah-baris">
        <input bind:value={inputPeranBaru} placeholder="Nama peran baru" disabled={memuatPeran} />
        <button type="button" onclick={kirimTambahPeran} disabled={memuatPeran || !inputPeranBaru.trim()}>
          {memuatPeran ? '...' : 'Tambah'}
        </button>
      </div>
      <button type="button" class="sekunder tutup" onclick={() => (dialogPeran = false)}>Tutup</button>
    </dialog>
  </div>
{/if}

<!-- ============================================================ -->
<!-- Dialog: Kelola Sub Peran                                     -->
<!-- ============================================================ -->
{#if dialogSubPeran}
  <div class="overlay" role="presentation" onclick={() => (dialogSubPeran = false)}>
    <dialog open onclick={(e) => e.stopPropagation()}>
      <h3>Kelola sub peran</h3>
      {#if galatSP}<p class="galat">{galatSP}</p>{/if}
      <ul class="daftar-kelola">
        {#each daftarSP as sp (sp)}
          <li>
            <span>{kapital(sp)}</span>
            <button type="button" class="hapus" onclick={() => kirimHapusSP(sp)} disabled={memuatSP}>Hapus</button>
          </li>
        {/each}
      </ul>
      <div class="tambah-baris">
        <input bind:value={inputSubPeranBaru} placeholder="Nama sub peran baru" disabled={memuatSP} />
        <button type="button" onclick={kirimTambahSP} disabled={memuatSP || !inputSubPeranBaru.trim()}>
          {memuatSP ? '...' : 'Tambah'}
        </button>
      </div>
      <button type="button" class="sekunder tutup" onclick={() => (dialogSubPeran = false)}>Tutup</button>
    </dialog>
  </div>
{/if}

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
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  button.sekunder {
    background: var(--surface);
    color: var(--ink);
    border-color: var(--line);
    font-weight: 400;
  }

  button.hapus {
    background: none;
    color: var(--danger, #e53e3e);
    border-color: var(--danger, #e53e3e);
    padding: 4px 8px;
    font-size: 12px;
    font-weight: 400;
  }

  .galat { color: var(--danger, #e53e3e); }
  small  { color: var(--muted); }
  .kabar { color: var(--ink); }
  .pesan { color: var(--muted); }

  .saran {
    min-height: 28px;
    padding: 2px 6px;
    background: none;
    border: 0;
    color: var(--accent);
    font-weight: 400;
  }

  /* ---- Header daftar + tombol kelola ---- */
  .daftar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .daftar-header h3 {
    margin: 0;
  }

  .aksi-kelola {
    display: flex;
    gap: 6px;
  }

  .aksi-kelola button {
    font-size: 13px;
    padding: 5px 10px;
  }

  /* ---- Filters ---- */
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 10px;
  }

  .filters input,
  .filters select {
    min-width: 140px;
  }

  /* ---- Table ---- */
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }

  th, td {
    text-align: left;
    padding: 6px 10px;
    border-bottom: 1px solid var(--line);
  }

  th {
    color: var(--muted);
    font-weight: 600;
    font-size: 13px;
  }

  tr.mati td { color: var(--muted); }

  .mono { font-family: 'IBM Plex Mono', monospace; }

  .td-aksi {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
  }

  .td-aksi button {
    font-size: 13px;
    padding: 5px 8px;
    font-weight: 400;
    justify-self: auto;
  }

  /* ============================================================ */
  /* Overlay + Dialog center                                      */
  /* ============================================================ */
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(0, 0, 0, 0.55);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }

  dialog {
    position: static;
    margin: 0;
    padding: 24px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    width: 100%;
    max-width: 420px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    display: grid;
    gap: 12px;
  }

  dialog h3 {
    margin: 0;
    font-size: 15px;
    color: var(--ink);
    font-weight: 600;
    letter-spacing: 0;
  }

  dialog form {
    display: grid;
    gap: 12px;
    max-width: none;
  }

  .tombol-baris {
    display: flex;
    gap: 8px;
  }

  /* ---- Dialog kelola peran/sub peran ---- */
  .daftar-kelola {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
    max-height: 240px;
    overflow-y: auto;
  }

  .daftar-kelola li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: var(--bg);
  }

  .label-sistem {
    font-size: 11px;
    color: var(--muted);
    border: 1px solid var(--line);
    border-radius: 3px;
    padding: 2px 6px;
  }

  .tambah-baris {
    display: flex;
    gap: 6px;
  }

  .tambah-baris input {
    flex: 1;
  }

  .tambah-baris button {
    justify-self: auto;
  }

  button.tutup {
    justify-self: end;
  }
</style>
