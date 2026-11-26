<script lang="ts">
  import { eksporCadanganExcel } from '$lib/ekspor/cadangan';

  let mengunduh = $state(false);
  let galat = $state('');
  let kabar = $state('');

  async function unduh() {
    galat = '';
    kabar = '';
    mengunduh = true;
    try {
      await eksporCadanganExcel();
      kabar = 'Cadangan data berhasil diunduh.';
    } catch (e) {
      galat = e instanceof Error ? e.message : 'Gagal membuat cadangan data.';
    } finally {
      mengunduh = false;
    }
  }
</script>

<svelte:head><title>Cadangan Data — Jadwal Shift</title></svelte:head>

<div class="halaman">
  <h2>Cadangan data</h2>
  <p class="ket">
    Mengekspor seluruh tabel utama (pengguna, grup, pola, aturan, wewenang, override, tukar shift,
    absen, dan riwayat) ke satu berkas Excel untuk arsip berkala.
  </p>

  <button type="button" disabled={mengunduh} onclick={unduh}>
    {mengunduh ? 'Menyiapkan cadangan…' : 'Unduh cadangan Excel'}
  </button>

  {#if galat}<p class="galat">{galat}</p>{/if}
  {#if kabar}<p class="kabar">{kabar}</p>{/if}
</div>

<style>
  .halaman {
    max-width: 640px;
    padding: 16px;
  }

  h2 {
    margin: 0 0 8px;
    font-size: 18px;
  }

  .ket {
    margin: 0 0 16px;
    color: var(--muted);
  }

  button {
    min-height: 44px;
    padding: 8px 16px;
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    border-radius: 3px;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .galat {
    color: var(--danger);
  }

  .kabar {
    color: var(--accent);
  }
</style>
