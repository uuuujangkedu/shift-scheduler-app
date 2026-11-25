<script lang="ts">
  import { onMount } from 'svelte';
  import TabelJadwal from '$lib/komponen/TabelJadwal.svelte';
  import { muatBulan, type JadwalBulan } from '$lib/jadwal';
  import { supabase } from '$lib/supabase';
  import { daftarTanggal, hariIni, labelBulan } from '$lib/tanggal';

  const ini = hariIni();

  let tahun = $state(Number(ini.slice(0, 4)));
  let bulan = $state(Number(ini.slice(5, 7)));
  let saya = $state('');
  let jadwal = $state<JadwalBulan | null>(null);
  let galat = $state('');
  let memuat = $state(true);

  async function muat() {
    memuat = true;
    galat = '';
    try {
      jadwal = await muatBulan(tahun, bulan);
    } catch {
      galat = 'Gagal memuat jadwal. Coba lagi.';
    }
    memuat = false;
  }

  function geser(arah: number) {
    const baru = bulan + arah;
    if (baru < 1) {
      bulan = 12;
      tahun--;
    } else if (baru > 12) {
      bulan = 1;
      tahun++;
    } else {
      bulan = baru;
    }
    muat();
  }

  onMount(async () => {
    const { data } = await supabase.auth.getUser();
    saya = data.user?.id ?? '';
    await muat();
  });
</script>

<section class="kepala">
  <div class="bulan">
    <button class="panah" onclick={() => geser(-1)} aria-label="Bulan sebelumnya">‹</button>
    <span class="judul-bulan">{labelBulan(tahun, bulan)}</span>
    <button class="panah" onclick={() => geser(1)} aria-label="Bulan berikutnya">›</button>
  </div>
</section>

{#if galat}
  <p class="pesan">
    {galat}
    <button onclick={muat}>Coba lagi</button>
  </p>
{:else if memuat}
  <p class="pesan">Memuat...</p>
{:else if jadwal}
  {#if jadwal.kolom.length === 0}
    <p class="pesan">Belum ada orang yang ikut rotasi.</p>
  {:else}
    <TabelJadwal {jadwal} {saya} hariIni={ini} tanggal={daftarTanggal(tahun, bulan)} />
  {/if}
{/if}

<style>
  .kepala {
    padding: 12px 16px;
  }

  .bulan {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .judul-bulan {
    font-weight: 600;
    min-width: 12ch;
    text-align: center;
  }

  .panah {
    background: none;
    border: 1px solid var(--control);
    border-radius: 3px;
    color: var(--ink);
    font-size: 18px;
    line-height: 1;
    min-width: 44px;
  }

  .pesan {
    padding: 16px;
    color: var(--muted);
  }

  .pesan button {
    margin-left: 8px;
  }
</style>
