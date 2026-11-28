<script lang="ts">
  import Chip from './Chip.svelte';
  import { kelompokHari } from '$lib/jadwal-hari';
  import type { JadwalBulan, Kolom } from '$lib/jadwal';
  import { labelPanjang } from '$lib/tanggal';

  let {
    jadwal,
    tanggal,
    saya,
    onpindah,
    bolehUbah = false,
    onubah
  }: {
    jadwal: JadwalBulan;
    tanggal: string;
    saya: string;
    onpindah: (delta: number) => void;
    bolehUbah?: boolean;
    onubah?: (tanggal: string, kolom: Kolom) => void;
  } = $props();

  const k = $derived(kelompokHari(jadwal, tanggal));

  const bagian = $derived([
    { judul: 'PAGI', jam: '08:00–20:00', orang: k.pagi, absen: false },
    { judul: 'MALAM', jam: '20:00–08:00', orang: k.malam, absen: false },
    { judul: 'OFF', jam: '', orang: k.off, absen: false },
    { judul: 'ABSEN', jam: '', orang: k.absen, absen: true }
  ]);
</script>

<div class="pindah">
  <button class="panah" onclick={() => onpindah(-1)} aria-label="Hari sebelumnya">‹</button>
  <span class="tanggal">{labelPanjang(tanggal)}</span>
  <button class="panah" onclick={() => onpindah(1)} aria-label="Hari berikutnya">›</button>
</div>

{#each bagian as b (b.judul)}
  <section class="bagian">
    <h2>
      {b.judul}
      <span class="jumlah">{b.orang.length}</span>
      {#if b.jam}<span class="jam">{b.jam}</span>{/if}
    </h2>

    {#if b.orang.length === 0}
      <p class="kosong">—</p>
    {:else}
      <ul>
        {#each b.orang as o (o.id)}
          {@const s = jadwal.sel.get(`${tanggal}|${o.id}`)}
          {@const diubah = !!s && s.sumber !== 'rotasi'}
          <li class:aku={o.id === saya} class:override={diubah}>
            {#if bolehUbah}
              <button class="pilih" onclick={() => onubah?.(tanggal, o)}>
                <span class="nama">{o.nama}</span>
                {#if b.absen && s}<Chip status={s.status} />{/if}
                {#if diubah}<span class="titik-ubah" aria-hidden="true" title="Jadwal diubah manual"></span>{/if}
              </button>
            {:else}
              <span class="nama">{o.nama}</span>
              {#if b.absen && s}<Chip status={s.status} />{/if}
              {#if diubah}<span class="titik-ubah" aria-hidden="true" title="Jadwal diubah manual"></span>{/if}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/each}

<style>
  .pindah {
    position: sticky;
    top: var(--tinggi-atas, 0px);
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 16px;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    border-radius: var(--r) var(--r) 0 0;
  }

  .tanggal {
    font-weight: 600;
    text-align: center;
  }

  .panah {
    background: none;
    border: 1px solid var(--control);
    border-radius: var(--r-kecil);
    color: var(--ink);
    font-size: 18px;
    line-height: 1;
    min-width: 44px;
  }

  .bagian {
    padding: 8px 16px;
    border-bottom: 1px solid var(--line);
  }

  h2 {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin: 4px 0;
    font-size: 13px;
    letter-spacing: 0.04em;
    color: var(--muted);
    font-weight: 600;
  }

  .jumlah {
    font-family: 'IBM Plex Mono', monospace;
  }

  .jam {
    font-weight: 400;
    font-size: 12px;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0;
    border-left: 3px solid transparent;
    padding-left: 8px;
  }

  li.aku {
    border-left-color: var(--accent);
    font-weight: 600;
  }

  li.override {
    background: color-mix(in srgb, transparent 85%, #d97706 15%);
    border-radius: 3px;
  }

  .titik-ubah {
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #d97706;
    flex-shrink: 0;
    margin-left: auto;
  }

  .kosong {
    margin: 4px 0;
    color: var(--muted);
  }

  /* Baris nama yang bisa diketuk untuk mengubah jadwal orang itu. */
  .pilih {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    padding: 0;
    background: none;
    border: 0;
    border-radius: 0;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  @media (max-width: 640px) {
    .pindah,
    .bagian {
      padding-left: 12px;
      padding-right: 12px;
    }
  }
</style>