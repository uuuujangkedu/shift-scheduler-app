<script lang="ts">
  import Chip from './Chip.svelte';
  import { selDari, type JadwalBulan, type Kolom, type Status } from '$lib/jadwal';
  import { labelTanggal, tampilTanggal } from '$lib/tanggal';

  let {
    jadwal,
    tanggal,
    saya,
    hariIni,
    bolehUbah = false,
    onubah
  }: {
    jadwal: JadwalBulan;
    tanggal: string[];
    saya: string;
    hariIni: string;
    bolehUbah?: boolean;
    onubah?: (tanggal: string, kolom: Kolom) => void;
  } = $props();
</script>

{#snippet isi(status: Status | undefined)}
  {#if status}
    <Chip {status} />
  {:else}
    <span class="kosong">–</span>
  {/if}
{/snippet}

<div class="bungkus">
  <table>
    <thead>
      <tr>
        <th class="kolom-tanggal">Tanggal</th>
        {#each jadwal.kolom as k (k.id)}
          <th class="nama" class:sendiri={k.id === saya} title={k.grup ?? 'tanpa grup'}>{k.nama}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each tanggal as t (t)}
        <tr class:ini={t === hariIni} data-tgl={t}>
          <th class="kolom-tanggal" scope="row">
            {labelTanggal(t)}
            {#if t === hariIni}
              <span class="badge-ini"><span aria-hidden="true">•</span> Hari Ini</span>
            {/if}
          </th>
          {#each jadwal.kolom as k (k.id)}
            {@const sel = selDari(jadwal, t, k.id)}
            {@const diubah = !!sel && sel.sumber !== 'rotasi'}
            <td class:sendiri={k.id === saya} class:override={diubah} title={diubah ? 'Jadwal diubah manual' : undefined}>
              {#if bolehUbah}
                <button
                  class="pilih"
                  onclick={() => onubah?.(t, k)}
                  aria-label={`Ubah jadwal ${k.nama}, ${tampilTanggal(t)}`}
                >
                  {@render isi(sel?.status)}
                  {#if diubah}<span class="titik-ubah" aria-hidden="true"></span>{/if}
                </button>
              {:else}
                {@render isi(sel?.status)}
                {#if diubah}<span class="titik-ubah" aria-hidden="true"></span>{/if}
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .bungkus {
    /* Papan mengisi penuh lebar halaman web; di HP menggulir mendatar. */
    min-width: 0;
    border-radius: var(--r);
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  table {
    border-collapse: separate;
    border-spacing: 0;
    /*
     * Latar dan garis di tabel, bukan di .bungkus: bila isi lebih lebar dari
     * wadah, tabel melimpah keluar .bungkus; dengan latar di tabel, kolom yang
     * melimpah tetap berlatar sama (tidak menampakkan latar halaman yang gelap).
     */
    background: var(--surface);
    border: 1px solid var(--line);
    width: 100%;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    height: 36px;
    padding: 4px 8px;
    border-bottom: 1px solid var(--line);
    border-right: 1px solid var(--line);
    vertical-align: middle;
    text-align: center;
    white-space: nowrap;
  }

  /* Garis luar dari .bungkus; hindari garis ganda di tepi. */
  tr > :last-child {
    border-right: 0;
  }

  tbody tr:last-child > * {
    border-bottom: 0;
  }

  thead th {
    background: var(--surface);
    color: var(--ink);
    font-weight: 600;
  }

  .badge-ini {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-left: 6px;
    padding: 1px 7px;
    border-radius: var(--r-pil);
    background: var(--accent-soft);
    border: 1px solid var(--accent-line);
    color: var(--accent);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0;
  }

  .kolom-tanggal {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--surface);
    color: var(--muted);
    font-weight: 400;
    text-align: left;
    /* Garis beku lebih tegas + bayangan: nama yang tergeser ke bawah kolom ini
       terbaca sebagai "tertutup kolom beku", bukan teks rusak. */
    border-left: 1px solid var(--line);
    border-right: 2px solid var(--control);
    box-shadow: 6px 0 8px -6px rgb(0 0 0 / 0.5);
  }

  thead .kolom-tanggal {
    z-index: 3;
  }

  /* Hari ini: seluruh baris diberi latar, bukan hanya pojok kolom Tanggal. */
  tbody tr.ini > * {
    background: var(--ini-bg);
  }

  .sendiri {
    border-top: 2px solid var(--accent);
  }

  tr.ini .kolom-tanggal {
    border-left: 3px solid var(--accent);
    color: var(--ink);
    font-weight: 600;
  }

  .kosong {
    color: var(--muted);
  }

  /* Sel yang bisa diketuk untuk mengubah jadwal: seluruh sel jadi sasaran sentuh. */
  .pilih {
    display: block;
    width: 100%;
    min-height: 30px;
    padding: 0;
    background: none;
    border: 0;
    border-radius: 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  .pilih:hover {
    background: var(--bg);
  }

  /* Sel yang jadwalnya diubah manual (sumber != rotasi) */
  td.override {
    background: color-mix(in srgb, var(--surface) 88%, var(--amber) 12%);
    position: relative;
  }

  tbody tr.ini > td.override {
    background: color-mix(in srgb, var(--ini-bg) 80%, var(--amber) 20%);
  }

  .titik-ubah {
    display: inline-block;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--amber);
    vertical-align: super;
    margin-left: 2px;
    flex-shrink: 0;
  }

  @media (max-width: 640px) {
    /*
     * Saat "Hanya saya" aktif, width: 100% sebelumnya memberi sisa lebar
     * hampir seluruhnya ke kolom Tanggal. Semua kolom dibuat sama agar papan
     * tetap padat dan konsisten dengan tampilan banyak nama.
     */
    table {
      width: max-content;
      min-width: 100%;
    }

    .kolom-tanggal,
    th.nama,
    td {
      width: 6rem;
      min-width: 6rem;
    }

    .kolom-tanggal {
      white-space: normal;
    }

    .badge-ini {
      margin-left: 0;
      margin-top: 3px;
    }
  }
</style>
