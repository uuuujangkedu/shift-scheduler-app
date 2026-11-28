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
    onpilih,
    hanyaSaya = false
  }: {
    jadwal: JadwalBulan;
    tahun: number;
    bulan: number;
    saya: string;
    hariIni: string;
    onpilih: (tanggal: string) => void;
    hanyaSaya?: boolean;
  } = $props();

  const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  const tanggal = $derived(daftarTanggal(tahun, bulan));
  // Senin dulu: Minggu (0) digeser ke ujung kanan.
  const geser = $derived((hariMinggu(tanggal[0]) + 6) % 7);
</script>

<div class="bingkai">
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
        aria-label={hanyaSaya
          ? `${labelPanjang(t)}. ${sel ? `Saya ${sel.status}.` : 'Tidak ada jadwal.'}`
          : `${labelPanjang(t)}. ${sel ? `Saya ${sel.status}. ` : ''}Pagi ${c.pagi}, malam ${c.malam}${c.kurang ? ', kurang' : ''}`}
      >
        <span class="tgl">{Number(t.slice(8))}</span>
        {#if !hanyaSaya}
          <span class="jml">
            <span class="mini pagi">P{c.pagi}</span>
            <span class="mini malam">M{c.malam}</span>
          </span>
        {/if}
        {#if sel}<Chip status={sel.status} />{/if}
        {#if !hanyaSaya && c.kurang}<span class="kurang">Kurang</span>{/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .bingkai {
    padding: 0 16px 16px;
  }

  .kisi {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    grid-auto-rows: minmax(76px, auto);
    gap: 1px;
    background: var(--line);
    border: 1px solid var(--line);
    border-radius: var(--r);
    overflow: hidden;
    max-width: 1000px;
    margin: 0 auto;
  }

  .kepala-hari {
    background: var(--bg);
    padding: 6px 4px;
    text-align: center;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .kosong {
    background: var(--bg);
  }

  .sel {
    background: var(--surface);
    border: 0;
    border-radius: 0;
    min-height: 0;
    padding: 5px 6px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    text-align: left;
    color: var(--ink);
  }

  .sel:hover {
    background: var(--bg);
  }

  .sel.ini {
    box-shadow: inset 0 0 0 2px var(--accent);
  }

  .tgl {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.1;
    color: var(--ink);
  }

  .jml {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
  }

  .mini {
    display: inline-block;
    border-radius: var(--r-pil);
    padding: 1px 6px;
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .mini.pagi {
    background: var(--pagi-bg);
    color: var(--pagi-ink);
  }

  .mini.malam {
    background: var(--malam-bg);
    color: var(--malam-ink);
  }

  .kurang {
    border-radius: var(--r-pil);
    padding: 1px 6px;
    background: var(--absen-bg);
    color: var(--absen-ink);
    font-size: 11px;
    font-weight: 600;
  }

  @media (max-width: 479px) {
    .bingkai {
      padding: 0 12px 12px;
    }

    .kisi {
      grid-auto-rows: minmax(68px, auto);
    }

    .sel {
      padding: 4px;
    }
  }
</style>
