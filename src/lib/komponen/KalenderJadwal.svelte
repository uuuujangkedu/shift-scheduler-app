<script lang="ts">
  import Chip from './Chip.svelte';
  import { cakupanHari } from '$lib/jadwal-hari';
  import type { JadwalBulan } from '$lib/jadwal';
  import { daftarTanggal, hariMinggu, labelPanjang } from '$lib/tanggal';

  let {
    jadwal,
    tahun,
    bulan,
    saya,
    hariIni,
    onpilih
  }: {
    jadwal: JadwalBulan;
    tahun: number;
    bulan: number;
    saya: string;
    hariIni: string;
    onpilih: (tanggal: string) => void;
  } = $props();

  const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  const tanggal = $derived(daftarTanggal(tahun, bulan));
  // Senin dulu: Minggu (0) digeser ke ujung kanan.
  const geser = $derived((hariMinggu(tanggal[0]) + 6) % 7);
</script>

<div class="kisi" role="grid" aria-label="Kalender bulan">
  {#each HARI_PENDEK as h (h)}
    <div class="kepala-hari" role="columnheader">{h}</div>
  {/each}

  {#each Array(geser) as _, i (i)}
    <div class="kosong"></div>
  {/each}

  {#each tanggal as t (t)}
    {@const c = cakupanHari(jadwal, t)}
    {@const sel = jadwal.sel.get(`${t}|${saya}`)}
    <button
      class="sel"
      class:ini={t === hariIni}
      onclick={() => onpilih(t)}
      aria-label={`${labelPanjang(t)}. ${sel ? `Saya ${sel.status}. ` : ''}Pagi ${c.pagi}, malam ${c.malam}${c.kurang ? ', kurang' : ''}`}
    >
      <span class="tgl">{Number(t.slice(8))}</span>
      {#if sel}<Chip status={sel.status} />{/if}
      <span class="jml">P {c.pagi} · M {c.malam}</span>
      {#if c.kurang}<span class="kurang">Kurang</span>{/if}
    </button>
  {/each}
</div>

<style>
  .kisi {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 1px;
    background: var(--line);
    border: 1px solid var(--line);
    margin: 0 16px 16px;
  }

  .kepala-hari {
    background: var(--surface);
    padding: 6px 4px;
    text-align: center;
    font-size: 12px;
    color: var(--muted);
  }

  .kosong {
    background: var(--bg);
    min-height: 64px;
  }

  .sel {
    background: var(--surface);
    border: 0;
    border-radius: 0;
    min-height: 64px;
    padding: 4px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    text-align: left;
    font-size: 13px;
  }

  .sel.ini {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  .tgl {
    font-family: 'IBM Plex Mono', monospace;
  }

  .jml {
    color: var(--muted);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .kurang {
    color: var(--danger);
    font-size: 11px;
    font-weight: 600;
  }

  @media (max-width: 479px) {
    .kisi {
      margin: 0 8px 12px;
    }

    .sel {
      min-height: 56px;
    }
  }
</style>