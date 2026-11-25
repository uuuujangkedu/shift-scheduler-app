<script lang="ts">
  import { onMount } from 'svelte';
  import {
    buatPengguna,
    daftarPengguna,
    PERAN,
    type Peran,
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
  let ikutRotasi = $state(true);
  let mengirim = $state(false);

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
      await buatPengguna({ username, nama: nama.trim(), sandi, peran, ikut_rotasi: ikutRotasi });
      kabar = `Akun ${username} dibuat. Sampaikan sandi sementara; ia wajib menggantinya saat masuk.`;
      username = '';
      nama = '';
      sandi = '';
      peran = 'karyawan';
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
  <h3>Daftar pengguna ({pengguna.length})</h3>

  {#if memuat}
    <p class="pesan">Memuat...</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>Nama</th>
          <th>Username</th>
          <th>Peran</th>
          <th>Rotasi</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {#each pengguna as p (p.id)}
          <tr class:mati={!p.aktif}>
            <td>{p.nama}</td>
            <td class="mono">{p.username}</td>
            <td>{teksPeran[p.peran]}</td>
            <td>{p.ikut_rotasi ? 'Ya' : 'Tidak'}</td>
            <td>{p.aktif ? 'Aktif' : 'Nonaktif'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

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
