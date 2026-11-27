<script lang="ts">
  import { onMount } from 'svelte';
  import DialogKonfirmasi from '$lib/komponen/DialogKonfirmasi.svelte';
  import { supabase } from '$lib/supabase';
  import {
    buatPengguna,
    daftarPengguna,
    daftarPeran,
    daftarSubPeran,
    hapusPengguna,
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

  let saya     = $state('');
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
  let menyimpanEdit = $state(false);
  let galatEdit = $state('');

  // ---- Dialog hapus pengguna ----
  let hapusTarget: Pengguna | null = $state(null);
  let konfirmasiUsername = $state('');
  let menghapus = $state(false);
  let galatHapus = $state('');

  // ---- Dialog reset sandi ----
  let sandiTarget: Pengguna | null = $state(null);
  let sandiBaru = $state('');
  let mereset = $state(false);
  let galatReset = $state('');

  // ---- Dialog konfirmasi status / hapus peran ----
  let konfirmasi: {
    judul: string;
    pesan: string;
    label: string;
    bahaya: boolean;
    aksi: () => Promise<void>;
  } | null = $state(null);
  let memprosesKonfirmasi = $state(false);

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
      const [uRes, pList, prList, spList] = await Promise.all([
        supabase.auth.getUser(),
        daftarPengguna(),
        daftarPeran(),
        daftarSubPeran()
      ]);
      saya = uRes.data.user?.id ?? '';
      pengguna = pList;
      daftarP = prList;
      daftarSP = spList;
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

  function bukaEdit(p: Pengguna) {
    galatEdit = '';
    edit = { ...p };
  }

  async function simpanEdit() {
    if (!edit) return;
    galatEdit = '';
    const usernameBaru = edit.username.trim().toLowerCase();
    const namaBaru = edit.nama.trim();
    if (!/^[a-z0-9._-]{2,32}$/.test(usernameBaru)) {
      galatEdit = 'Username: huruf kecil, angka, titik, strip (2–32 karakter).';
      return;
    }
    if (!namaBaru) {
      galatEdit = 'Nama lengkap wajib diisi.';
      return;
    }
    if (pengguna.some((p) => p.id !== edit!.id && p.username === usernameBaru)) {
      galatEdit = 'Username sudah dipakai pengguna lain.';
      return;
    }
    menyimpanEdit = true;
    try {
      await ubahPengguna({ ...edit, username: usernameBaru, nama: namaBaru });
      edit = null;
      await muat();
      kabar = 'Pengguna diperbarui.';
    } catch (err) {
      galatEdit = err instanceof Error ? err.message : 'Gagal menyimpan.';
    }
    menyimpanEdit = false;
  }

  function bukaHapus(p: Pengguna) {
    galatHapus = '';
    konfirmasiUsername = '';
    hapusTarget = p;
  }

  async function konfirmasiHapus() {
    if (!hapusTarget) return;
    if (konfirmasiUsername.trim().toLowerCase() !== hapusTarget.username) {
      galatHapus = 'Username konfirmasi tidak sesuai.';
      return;
    }
    menghapus = true;
    galatHapus = '';
    try {
      const targetNama = hapusTarget.nama;
      await hapusPengguna(hapusTarget.id);
      hapusTarget = null;
      konfirmasiUsername = '';
      await muat();
      kabar = `Akun ${targetNama} telah dihapus permanen.`;
    } catch (err) {
      galatHapus = err instanceof Error ? err.message : 'Gagal menghapus akun.';
    }
    menghapus = false;
  }

  function mintaUbahStatus(p: Pengguna) {
    const akanAktif = !p.aktif;
    konfirmasi = {
      judul: akanAktif ? 'Aktifkan akun?' : 'Nonaktifkan akun?',
      pesan: akanAktif
        ? `Akun ${p.nama} (${p.username}) akan diaktifkan kembali dan dapat masuk ke aplikasi.`
        : `Akun ${p.nama} (${p.username}) akan dinonaktifkan dan langsung kehilangan akses login.`,
      label: akanAktif ? 'Aktifkan' : 'Nonaktifkan',
      bahaya: !akanAktif,
      aksi: async () => {
        try {
          await ubahAktif(p.id, akanAktif);
          await muat();
          kabar = akanAktif ? 'Akun diaktifkan.' : 'Akun dinonaktifkan.';
        } catch (err) {
          galat = err instanceof Error ? err.message : 'Gagal mengubah status.';
        }
      }
    };
  }

  function bukaResetSandi(p: Pengguna) {
    galatReset = '';
    sandiBaru = '';
    sandiTarget = p;
  }

  async function kirimReset() {
    if (!sandiTarget) return;
    galatReset = '';
    if (sandiBaru.length < 8) {
      galatReset = 'Sandi minimal 8 karakter.';
      return;
    }
    mereset = true;
    try {
      await resetSandi(sandiTarget.id, sandiBaru);
      sandiTarget = null;
      sandiBaru = '';
      kabar = 'Sandi direset.';
    } catch (err) {
      galatReset = err instanceof Error ? err.message : 'Gagal mereset sandi.';
    }
    mereset = false;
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

  function mintaHapusPeran(namaPeran: string) {
    konfirmasi = {
      judul: 'Hapus peran?',
      pesan: `Peran "${namaPeran}" akan dihapus dari daftar pilihan.`,
      label: 'Hapus',
      bahaya: true,
      aksi: async () => {
        memuatPeran = true;
        galatPeran = '';
        try {
          await hapusPeran(namaPeran);
          daftarP = await daftarPeran();
        } catch (err) {
          galatPeran = err instanceof Error ? err.message : 'Gagal menghapus peran.';
        }
        memuatPeran = false;
      }
    };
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

  function mintaHapusSP(namaSP: string) {
    konfirmasi = {
      judul: 'Hapus sub peran?',
      pesan: `Sub peran "${namaSP}" akan dihapus dari daftar pilihan.`,
      label: 'Hapus',
      bahaya: true,
      aksi: async () => {
        memuatSP = true;
        galatSP = '';
        try {
          await hapusSubPeran(namaSP);
          daftarSP = await daftarSubPeran();
        } catch (err) {
          galatSP = err instanceof Error ? err.message : 'Gagal menghapus sub peran.';
        }
        memuatSP = false;
      }
    };
  }

  async function jalankanKonfirmasi() {
    if (!konfirmasi) return;
    memprosesKonfirmasi = true;
    await konfirmasi.aksi();
    memprosesKonfirmasi = false;
    konfirmasi = null;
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
      <span class="ket-input">Sub peran hanya label tambahan; tidak mengubah hak akses peran utama.</span>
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
    <div class="tabel-bungkus">
      <table>
        <thead>
          <tr><th>Nama</th><th>Username</th><th>Peran</th><th>Rotasi</th><th>Status</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          {#each tampil as p (p.id)}
            <tr class:mati={!p.aktif}>
              <td class="td-nama" data-label="Nama">
                <span>{p.nama}</span>
                {#if p.id === saya}<span class="tag-anda">Anda</span>{/if}
              </td>
              <td class="mono" data-label="Username">{p.username}</td>
              <td data-label="Peran">{kapital(p.peran)}{p.sub_peran ? ` | ${kapital(p.sub_peran)}` : ''}</td>
              <td data-label="Rotasi">{p.ikut_rotasi ? 'Ya' : 'Tidak'}</td>
              <td data-label="Status">{p.aktif ? 'Aktif' : 'Nonaktif'}</td>
              <td class="td-aksi" data-label="Aksi">
                <button onclick={() => bukaEdit(p)}>Edit</button>
                {#if p.id !== saya}
                  <button class="sekunder" onclick={() => mintaUbahStatus(p)}>{p.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                {/if}
                <button class="sekunder" onclick={() => bukaResetSandi(p)}>Reset sandi</button>
                {#if p.id !== saya}
                  <button class="hapus" onclick={() => bukaHapus(p)}>Hapus</button>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>

<!-- ============================================================ -->
<!-- Dialog: Edit pengguna                                        -->
<!-- ============================================================ -->
{#if edit}
  <div class="overlay" role="presentation" onclick={() => (edit = null)}>
    <dialog open onclick={(e) => e.stopPropagation()}>
      <form onsubmit={(e) => { e.preventDefault(); simpanEdit(); }}>
        <h3>Edit pengguna</h3>
        {#if galatEdit}<p class="galat">{galatEdit}</p>{/if}
        <label>
          Username (untuk login)
          <input bind:value={edit.username} autocomplete="off" required />
          <small>Huruf kecil, angka, titik, atau strip (2–32 karakter). Mengubah ini akan mengubah username login pengguna.</small>
        </label>
        <label>
          Nama lengkap
          <input bind:value={edit.nama} required />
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
          <span class="ket-input">Sub peran hanya label tambahan; tidak mengubah hak akses peran utama.</span>
        </label>
        <label class="centang">
          <input type="checkbox" bind:checked={edit.ikut_rotasi} /> Ikut rotasi
        </label>
        <div class="tombol-baris">
          <button type="submit" disabled={menyimpanEdit}>{menyimpanEdit ? 'Menyimpan...' : 'Simpan'}</button>
          <button type="button" class="sekunder" onclick={() => (edit = null)} disabled={menyimpanEdit}>Batal</button>
        </div>
      </form>
    </dialog>
  </div>
{/if}

<!-- ============================================================ -->
<!-- Dialog: Hapus akun permanen                                  -->
<!-- ============================================================ -->
{#if hapusTarget}
  <div class="overlay" role="presentation" onclick={() => { if (!menghapus) hapusTarget = null; }}>
    <dialog open onclick={(e) => e.stopPropagation()}>
      <form onsubmit={(e) => { e.preventDefault(); konfirmasiHapus(); }}>
        <h3>Hapus akun permanen</h3>
        <p class="peringatan-hapus">
          Akun <strong>{hapusTarget.nama}</strong> (<span class="mono">{hapusTarget.username}</span>) beserta data jadwal, grup, pengajuan absen, dan tukar shift terkait akan <strong>dihapus permanen</strong> dan tidak bisa dipulihkan.
        </p>
        <p class="bantu-hapus">
          Jika hanya ingin mencabut akses login sementara tanpa menghapus data, gunakan tombol <strong>Nonaktifkan</strong>.
        </p>
        {#if galatHapus}<p class="galat">{galatHapus}</p>{/if}
        <label>
          Ketik <strong class="mono">{hapusTarget.username}</strong> untuk konfirmasi
          <input
            bind:value={konfirmasiUsername}
            placeholder={hapusTarget.username}
            autocomplete="off"
            disabled={menghapus}
            required
          />
        </label>
        <div class="tombol-baris">
          <button
            type="submit"
            class="hapus-konfirmasi"
            disabled={menghapus || konfirmasiUsername.trim().toLowerCase() !== hapusTarget.username}
          >
            {menghapus ? 'Menghapus...' : 'Hapus permanen'}
          </button>
          <button type="button" class="sekunder" onclick={() => (hapusTarget = null)} disabled={menghapus}>Batal</button>
        </div>
      </form>
    </dialog>
  </div>
{/if}

<!-- ============================================================ -->
<!-- Dialog: Reset sandi                                          -->
<!-- ============================================================ -->
{#if sandiTarget}
  <div class="overlay" role="presentation" onclick={() => { if (!mereset) sandiTarget = null; }}>
    <dialog open onclick={(e) => e.stopPropagation()}>
      <form onsubmit={(e) => { e.preventDefault(); kirimReset(); }}>
        <h3>Reset sandi {sandiTarget.username}</h3>
        {#if galatReset}<p class="galat">{galatReset}</p>{/if}
        <label>
          Sandi sementara
          <input type="password" bind:value={sandiBaru} minlength="8" disabled={mereset} required />
          <small>Minimal 8 karakter. Pengguna wajib mengganti sandi saat login berikutnya.</small>
        </label>
        <div class="tombol-baris">
          <button type="submit" disabled={mereset || sandiBaru.length < 8}>
            {mereset ? 'Mereset...' : 'Reset'}
          </button>
          <button type="button" class="sekunder" onclick={() => (sandiTarget = null)} disabled={mereset}>Batal</button>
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
              <button type="button" class="hapus" onclick={() => mintaHapusPeran(p)} disabled={memuatPeran}>Hapus</button>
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
            <button type="button" class="hapus" onclick={() => mintaHapusSP(sp)} disabled={memuatSP}>Hapus</button>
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

<DialogKonfirmasi
  buka={konfirmasi !== null}
  judul={konfirmasi?.judul ?? ''}
  pesan={konfirmasi?.pesan ?? ''}
  labelKonfirmasi={konfirmasi?.label ?? 'Ya'}
  bahaya={konfirmasi?.bahaya ?? false}
  sibuk={memprosesKonfirmasi}
  onkonfirmasi={jalankanKonfirmasi}
  onbatal={() => (konfirmasi = null)}
/>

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

  .ket-input {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.4;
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

  button.hapus-konfirmasi {
    background: var(--danger, #e53e3e);
    border-color: var(--danger, #e53e3e);
    color: #fff;
  }

  .peringatan-hapus {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink);
  }

  .bantu-hapus {
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
    color: var(--muted);
  }

  .tag-anda {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--accent);
    color: #fff;
    font-weight: 600;
    margin-left: 6px;
    vertical-align: middle;
  }

  .galat { color: var(--danger, #e53e3e); margin: 4px 0; }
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
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }

  .daftar-header h3 {
    margin: 0;
  }

  .aksi-kelola {
    display: flex;
    flex-wrap: wrap;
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
    box-sizing: border-box;
  }

  /* ---- Table ---- */
  .tabel-bungkus {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }

  th, td {
    text-align: left;
    padding: 8px 10px;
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
    gap: 6px;
    align-items: center;
  }

  .td-aksi button {
    font-size: 13px;
    padding: 5px 10px;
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
    padding: 20px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    width: 100%;
    max-width: 420px;
    max-height: 90dvh;
    overflow-y: auto;
    box-sizing: border-box;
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
    flex-wrap: wrap;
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
    min-width: 0;
  }

  .tambah-baris button {
    justify-self: auto;
  }

  button.tutup {
    justify-self: end;
  }

  /* ============================================================ */
  /* Responsive Mobile (<= 720px)                                 */
  /* ============================================================ */
  @media (max-width: 720px) {
    .buat,
    .daftar {
      padding: 12px;
    }

    .buat form {
      max-width: none;
    }

    .filters {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .filters input {
      grid-column: 1 / -1;
      min-width: 0;
      width: 100%;
    }

    .filters select {
      min-width: 0;
      width: 100%;
    }

    .tabel-bungkus {
      overflow-x: visible;
    }

    table,
    thead,
    tbody,
    tr,
    td {
      display: block;
      width: 100%;
      box-sizing: border-box;
    }

    thead {
      display: none;
    }

    tbody tr {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 3px;
      padding: 10px 12px;
      margin-bottom: 10px;
    }

    td {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px solid var(--line);
      font-size: 14px;
      text-align: right;
    }

    td::before {
      content: attr(data-label);
      color: var(--muted);
      font-size: 12px;
      font-weight: 600;
      text-align: left;
      flex-shrink: 0;
    }

    td.td-nama {
      font-weight: 600;
      font-size: 15px;
      justify-content: flex-start;
      text-align: left;
    }

    td.td-nama::before {
      display: none;
    }

    td.td-aksi {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-start;
      gap: 6px;
      padding: 10px 0 2px;
      border-bottom: 0;
    }

    td.td-aksi::before {
      display: none;
    }

    td.td-aksi button {
      min-height: 36px;
      padding: 6px 10px;
    }
  }
</style>
