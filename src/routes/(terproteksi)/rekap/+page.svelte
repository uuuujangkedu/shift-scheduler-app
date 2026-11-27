<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabase';
  import { muatBulan } from '$lib/jadwal';
  import { eksporJadwalExcel } from '$lib/ekspor/excel';
  import { eksporJadwalPdf } from '$lib/ekspor/pdf';
  import { geserBulan, muatRekap, type BarisRekap } from '$lib/rekap';
  import { hariIni, labelBulan } from '$lib/tanggal';

  const sekarang = hariIni();
  let tahun = $state(Number(sekarang.slice(0, 4)));
  let bulan = $state(Number(sekarang.slice(5, 7)));

  let saya = $state('');
  let baris = $state<BarisRekap[]>([]);
  let memuat = $state(true);
  let mengekspor = $state(false);
  let galat = $state('');

  async function muat() {
    galat = '';
    memuat = true;
    try {
      if (!saya) {
        const u = await supabase.auth.getUser();
        saya = u.data.user?.id ?? '';
      }
      baris = await muatRekap(tahun, bulan);
    } catch {
      galat = 'Gagal memuat rekap bulanan.';
    } finally {
      memuat = false;
    }
  }

  function pindahBulan(selisih: number) {
    const tujuan = geserBulan(tahun, bulan, selisih);
    tahun = tujuan.tahun;
    bulan = tujuan.bulan;
    muat();
  }

  async function ekspor(format: 'excel' | 'pdf') {
    galat = '';
    mengekspor = true;
    try {
      const jadwal = await muatBulan(tahun, bulan);
      if (format === 'excel') {
        await eksporJadwalExcel(tahun, bulan, jadwal, baris);
      } else {
        eksporJadwalPdf(tahun, bulan, jadwal, baris);
      }
    } catch {
      galat = 'Gagal mengekspor berkas.';
    } finally {
      mengekspor = false;
    }
  }

  onMount(muat);
</script>

<svelte:head><title>Rekap Bulanan — Jadwal Shift</title></svelte:head>

<div class="halaman">
  <div class="kepala">
    <div class="nav-bulan">
      <button type="button" class="panah" aria-label="Bulan sebelumnya" onclick={() => pindahBulan(-1)}>
        ‹
      </button>
      <h2>Rekap · {labelBulan(tahun, bulan)}</h2>
      <button type="button" class="panah" aria-label="Bulan berikutnya" onclick={() => pindahBulan(1)}>
        ›
      </button>
    </div>
    <div class="ekspor">
      <button type="button" class="sekunder" disabled={memuat || mengekspor || baris.length === 0} onclick={() => ekspor('excel')}>
        Ekspor Excel
      </button>
      <button type="button" class="sekunder" disabled={memuat || mengekspor || baris.length === 0} onclick={() => ekspor('pdf')}>
        Ekspor PDF
      </button>
    </div>
  </div>

  <p class="catatan">Shift malam dihitung pada tanggal mulainya. Total jam = (pagi + malam) × 12.</p>

  {#if galat}
    <p class="galat">{galat} <button type="button" onclick={muat}>Coba lagi</button></p>
  {:else if memuat}
    <p class="pesan">Memuat…</p>
  {:else if baris.length === 0}
    <p class="pesan">Belum ada data rekap untuk bulan ini.</p>
  {:else}
    <div class="bungkus">
      <table>
        <thead>
          <tr>
            <th class="kolom-nama">Nama</th>
            <th>Pagi</th>
            <th>Malam</th>
            <th>Off</th>
            <th>Cuti</th>
            <th>Izin</th>
            <th>Sakit</th>
            <th>Total jam</th>
          </tr>
        </thead>
        <tbody>
          {#each baris as r (r.profile_id)}
            <tr class:sendiri={r.profile_id === saya}>
              <th scope="row" class="kolom-nama">{r.nama}</th>
              <td class="angka">{r.jml_pagi}</td>
              <td class="angka">{r.jml_malam}</td>
              <td class="angka">{r.jml_off}</td>
              <td class="angka">{r.jml_cuti}</td>
              <td class="angka">{r.jml_izin}</td>
              <td class="angka">{r.jml_sakit}</td>
              <td class="angka total">{r.total_jam}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>

<style>
  .halaman {
    max-width: 1000px;
    padding: 16px;
  }

  .kepala {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 6px;
  }

  .nav-bulan {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  h2 {
    margin: 0;
    font-size: 18px;
    min-width: 180px;
    text-align: center;
  }

  .panah,
  .sekunder {
    min-width: 44px;
    min-height: 44px;
    padding: 8px 12px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--control);
    border-radius: 3px;
    cursor: pointer;
  }

  .panah {
    font-size: 18px;
  }

  .ekspor {
    display: flex;
    gap: 8px;
  }

  .catatan {
    margin: 0 0 12px;
    font-size: 13px;
    color: var(--muted);
  }

  .galat {
    color: var(--danger);
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .galat button {
    min-height: 44px;
    padding: 8px 12px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--control);
    border-radius: 3px;
    cursor: pointer;
  }

  .pesan {
    color: var(--muted);
  }

  .bungkus {
    overflow-x: auto;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: var(--surface);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--surface);
  }

  th,
  td {
    padding: 10px 12px;
    border-bottom: 1px solid var(--line);
    border-right: 1px solid var(--line);
    text-align: left;
  }

  thead th {
    font-size: 13px;
    color: var(--muted);
    font-weight: 600;
    white-space: nowrap;
  }

  .kolom-nama {
    position: sticky;
    left: 0;
    background: var(--surface);
    border-right: 2px solid var(--control);
    font-weight: 600;
    white-space: nowrap;
  }

  tr.sendiri .kolom-nama,
  tr.sendiri td {
    background: var(--ini-bg);
  }

  .angka {
    font-family: 'IBM Plex Mono', monospace;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .total {
    font-weight: 600;
  }

  @media (max-width: 640px) {
    .halaman {
      padding: 12px;
      width: 100%;
      box-sizing: border-box;
    }

    .nav-bulan {
      width: 100%;
      justify-content: space-between;
    }

    h2 {
      min-width: 0;
      font-size: 16px;
    }

    .ekspor {
      width: 100%;
    }

    .ekspor button {
      flex: 1;
    }
  }
</style>
