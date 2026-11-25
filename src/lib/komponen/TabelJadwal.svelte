<script lang="ts">
  import Chip from './Chip.svelte';
  import { selDari, type JadwalBulan } from '$lib/jadwal';
  import { labelTanggal } from '$lib/tanggal';

  let {
    jadwal,
    tanggal,
    saya,
    hariIni
  }: { jadwal: JadwalBulan; tanggal: string[]; saya: string; hariIni: string } = $props();
</script>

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
        <tr class:ini={t === hariIni}>
          <th class="kolom-tanggal" scope="row">{labelTanggal(t)}</th>
          {#each jadwal.kolom as k (k.id)}
            {@const sel = selDari(jadwal, t, k.id)}
            <td class:sendiri={k.id === saya}>
              {#if sel}
                <Chip status={sel.status} />
              {:else}
                <span class="kosong">–</span>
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
    border: 1px solid var(--line);
    background: var(--surface);
  }

  table {
    border-collapse: separate;
    border-spacing: 0;
    /*
     * Selalu selebar wadah; bila isi lebih lebar dari wadah, tabel melebihi
     * dan digulir (kolom tak pernah menyempit di bawah isinya).
     */
    width: 100%;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    height: 36px;
    padding: 3px 8px;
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
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--surface);
    color: var(--ink);
    font-weight: 600;
  }

  .kolom-tanggal {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--surface);
    color: var(--muted);
    font-weight: 400;
    text-align: left;
    border-right: 2px solid var(--line);
    /* Kolom menggulir di atas sel lain; sinari tepi kanan agar tak tampak terpotong. */
    box-shadow: 4px 0 4px -4px rgb(0 0 0 / 0.35);
  }

  thead .kolom-tanggal {
    z-index: 3;
  }

  /* Baris genap digariskan agar mudah dipindai pada tabel lebar. */
  tbody tr:nth-child(even) > * {
    background: var(--bg);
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
</style>
