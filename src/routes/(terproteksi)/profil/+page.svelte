<script lang="ts">
  import { onMount } from 'svelte';
  import { muatProfilSaya, simpanProfilSaya, ubahSandiSaya, type ProfilSaya } from '$lib/profil';

  let memuat = $state(true);
  let galatMuat = $state('');
  let profil = $state<ProfilSaya | null>(null);

  let nama = $state('');
  let username = $state('');
  let menyimpanProfil = $state(false);
  let galatProfil = $state('');
  let suksesProfil = $state('');

  let sandiBaru = $state('');
  let ulangiSandi = $state('');
  let tampilkanSandi = $state(false);
  let menyimpanSandi = $state(false);
  let galatSandi = $state('');
  let suksesSandi = $state('');

  function kapital(teks: string): string {
    return teks ? teks[0].toUpperCase() + teks.slice(1) : '';
  }

  async function muat() {
    memuat = true;
    galatMuat = '';
    try {
      const p = await muatProfilSaya();
      profil = p;
      nama = p.nama;
      username = p.username;
    } catch (e) {
      galatMuat = e instanceof Error ? e.message : 'Gagal memuat profil.';
    } finally {
      memuat = false;
    }
  }

  async function simpanProfil(e: SubmitEvent) {
    e.preventDefault();
    if (!profil) return;
    galatProfil = '';
    suksesProfil = '';

    const namaTrim = nama.trim();
    const userTrim = username.trim().toLowerCase();

    if (namaTrim.length < 2 || namaTrim.length > 80) {
      galatProfil = 'Nama harus 2 sampai 80 karakter.';
      return;
    }
    if (!/^[a-z0-9._-]{2,32}$/.test(userTrim)) {
      galatProfil = 'Username hanya boleh huruf kecil, angka, titik, garis bawah, atau strip (2–32 karakter).';
      return;
    }
    if (namaTrim === profil.nama && userTrim === profil.username) {
      suksesProfil = 'Tidak ada perubahan untuk disimpan.';
      return;
    }

    menyimpanProfil = true;
    try {
      const hasil = await simpanProfilSaya(namaTrim, userTrim, profil.username);
      profil = { ...profil, nama: hasil.nama, username: hasil.username };
      nama = hasil.nama;
      username = hasil.username;
      window.dispatchEvent(new CustomEvent('profil-diubah', { detail: { nama: hasil.nama } }));
      suksesProfil = 'Profil berhasil diperbarui.';
    } catch (err) {
      galatProfil = err instanceof Error ? err.message : 'Gagal menyimpan profil.';
    } finally {
      menyimpanProfil = false;
    }
  }

  async function simpanSandi(e: SubmitEvent) {
    e.preventDefault();
    galatSandi = '';
    suksesSandi = '';

    if (sandiBaru.length < 8) {
      galatSandi = 'Sandi minimal 8 karakter.';
      return;
    }
    if (sandiBaru !== ulangiSandi) {
      galatSandi = 'Ulangi sandi tidak sama.';
      return;
    }

    menyimpanSandi = true;
    try {
      await ubahSandiSaya(sandiBaru);
      sandiBaru = '';
      ulangiSandi = '';
      suksesSandi = 'Sandi berhasil diperbarui.';
    } catch (err) {
      galatSandi = err instanceof Error ? err.message : 'Gagal memperbarui sandi.';
    } finally {
      menyimpanSandi = false;
    }
  }

  onMount(muat);
</script>

<svelte:head><title>Profil — Jadwal Shift</title></svelte:head>

<div class="halaman">
  <h2>Profil Saya</h2>

  {#if galatMuat}
    <p class="galat">
      {galatMuat}
      <button type="button" class="btn-sekunder" onclick={muat}>Coba lagi</button>
    </p>
  {:else if memuat || !profil}
    <p class="pesan">Memuat…</p>
  {:else}
    <section class="kartu info-akun">
      <h3>Informasi Akun</h3>
      <dl class="daftar-info">
        <div>
          <dt>Peran</dt>
          <dd>
            {kapital(profil.peran)}
            {#if profil.sub_peran}
              · {kapital(profil.sub_peran)}
            {/if}
          </dd>
        </div>
        <div>
          <dt>Ikut rotasi</dt>
          <dd>{profil.ikut_rotasi ? 'Ya' : 'Tidak'}</dd>
        </div>
      </dl>
    </section>

    <section class="kartu">
      <h3>Ubah Data Profil</h3>
      <form onsubmit={simpanProfil}>
        <label>
          Nama lengkap
          <input
            bind:value={nama}
            type="text"
            minlength="2"
            maxlength="80"
            autocomplete="name"
            required
          />
        </label>

        <label>
          Username login
          <input
            bind:value={username}
            type="text"
            minlength="2"
            maxlength="32"
            autocomplete="username"
            autocapitalize="none"
            required
          />
          <span class="petunjuk">Huruf kecil, angka, titik (.), garis bawah (_), atau strip (-).</span>
        </label>

        {#if galatProfil}
          <p class="galat">{galatProfil}</p>
        {/if}
        {#if suksesProfil}
          <p class="sukses">{suksesProfil}</p>
        {/if}

        <button type="submit" class="btn-utama" disabled={menyimpanProfil}>
          {menyimpanProfil ? 'Menyimpan…' : 'Simpan Profil'}
        </button>
      </form>
    </section>

    <section class="kartu">
      <h3>Ubah Sandi</h3>
      <form onsubmit={simpanSandi}>
        <label>
          Sandi baru
          <input
            bind:value={sandiBaru}
            type={tampilkanSandi ? 'text' : 'password'}
            minlength="8"
            autocomplete="new-password"
            required
          />
        </label>

        <label>
          Ulangi sandi baru
          <input
            bind:value={ulangiSandi}
            type={tampilkanSandi ? 'text' : 'password'}
            minlength="8"
            autocomplete="new-password"
            required
          />
        </label>

        <label class="ceklis">
          <input type="checkbox" bind:checked={tampilkanSandi} />
          <span>Tampilkan sandi</span>
        </label>

        {#if galatSandi}
          <p class="galat">{galatSandi}</p>
        {/if}
        {#if suksesSandi}
          <p class="sukses">{suksesSandi}</p>
        {/if}

        <button type="submit" class="btn-utama" disabled={menyimpanSandi}>
          {menyimpanSandi ? 'Menyimpan…' : 'Perbarui Sandi'}
        </button>
      </form>
    </section>
  {/if}
</div>

<style>
  .halaman {
    width: 100%;
    max-width: 560px;
    box-sizing: border-box;
    padding: 16px;
    display: grid;
    gap: 16px;
  }

  h2 {
    margin: 0;
    font-size: 18px;
  }

  h3 {
    margin: 0 0 12px;
    font-size: 15px;
    color: var(--ink);
  }

  .kartu {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 4px;
    padding: 16px;
  }

  .daftar-info {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin: 0;
  }

  .daftar-info dt {
    font-size: 12px;
    color: var(--muted);
    margin-bottom: 2px;
  }

  .daftar-info dd {
    margin: 0;
    font-weight: 500;
  }

  form {
    display: grid;
    gap: 12px;
  }

  label {
    display: grid;
    gap: 4px;
    font-size: 14px;
    color: var(--muted);
  }

  label.ceklis {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    min-height: 36px;
  }

  label.ceklis input[type='checkbox'] {
    width: 18px;
    height: 18px;
    margin: 0;
  }

  input[type='text'],
  input[type='password'] {
    font: inherit;
    font-size: 16px;
    min-height: 44px;
    box-sizing: border-box;
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--bg);
    color: var(--ink);
    padding: 8px 10px;
  }

  input:focus {
    outline: none;
    border-color: var(--accent);
  }

  .petunjuk {
    font-size: 12px;
    color: var(--muted);
  }

  .btn-utama,
  .btn-sekunder {
    font: inherit;
    font-size: 15px;
    min-height: 44px;
    padding: 8px 14px;
    border-radius: 3px;
    cursor: pointer;
  }

  .btn-utama {
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    font-weight: 600;
    justify-self: start;
  }

  .btn-utama:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  .btn-sekunder {
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--control);
  }

  .galat {
    margin: 0;
    color: var(--danger);
    font-size: 14px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .sukses {
    margin: 0;
    color: #059669;
    font-size: 14px;
  }

  .pesan {
    margin: 0;
    color: var(--muted);
  }

  @media (max-width: 640px) {
    .halaman {
      padding: 12px;
    }

    .daftar-info {
      grid-template-columns: 1fr;
    }

    .btn-utama {
      width: 100%;
    }
  }
</style>
