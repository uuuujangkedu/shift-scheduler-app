<script lang="ts">
  import { onMount } from 'svelte';
  import HarianJadwal from '$lib/komponen/HarianJadwal.svelte';
  import KalenderJadwal from '$lib/komponen/KalenderJadwal.svelte';
  import PilihanTampilan from '$lib/komponen/PilihanTampilan.svelte';
  import TabelJadwal from '$lib/komponen/TabelJadwal.svelte';
  import {
    muatBulan,
    simpanTampilan,
    tampilanAwal,
    type JadwalBulan,
    type Tampilan
  } from '$lib/jadwal';
  import { supabase } from '$lib/supabase';
  import { akhirBulan, daftarTanggal, hariIni, labelBulan, tambahHari } from '$lib/tanggal';

  const ini = hariIni();

  let tahun = $state(Number(ini.slice(0, 4)));
  let bulan = $state(Number(ini.slice(5, 7)));
  let tampilan = $state<Tampilan>('tabel');
  let tanggalAktif = $state(ini);
  let saya = $state('');
  let jadwal = $state<JadwalBulan | null>(null);
  let galat = $state('');
  let memuat = $state(true);

  const kunciBulan = (t: number, b: number) => `${t}-${String(b).padStart(2, '0')}`;

  /** Jaga tanggalAktif tetap di bulan yang sedang dimuat. */
  function rapikanTanggal() {
    const awal = `${kunciBulan(tahun, bulan)}-01`;
    const akhir = akhirBulan(tahun, bulan);
    if (tanggalAktif < awal || tanggalAktif > akhir) {
      tanggalAktif = ini >= awal && ini <= akhir ? ini : awal;
    }
  }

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
    rapikanTanggal();
    muat();
  }

  function ubahTampilan(t: Tampilan) {
    tampilan = t;
    simpanTampilan(t);
    rapikanTanggal();
  }

  function bukaHari(t: string) {
    tanggalAktif = t;
    ubahTampilan('harian');
  }

  function pindahHari(delta: number) {
    const baru = tambahHari(tanggalAktif, delta);
    tanggalAktif = baru;
    if (baru.slice(0, 7) !== kunciBulan(tahun, bulan)) {
      tahun = Number(baru.slice(0, 4));
      bulan = Number(baru.slice(5, 7));
      muat();
    }
  }

  onMount(async () => {
    tampilan = tampilanAwal();
    rapikanTanggal();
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
  <PilihanTampilan nilai={tampilan} onubah={ubahTampilan} />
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
  {:else if tampilan === 'tabel'}
    <TabelJadwal {jadwal} {saya} hariIni={ini} tanggal={daftarTanggal(tahun, bulan)} />
  {:else if tampilan === 'kalender'}
    <KalenderJadwal {jadwal} {tahun} {bulan} {saya} hariIni={ini} onpilih={bukaHari} />
  {:else}
    <HarianJadwal {jadwal} tanggal={tanggalAktif} {saya} onpindah={pindahHari} />
  {/if}
{/if}

<style>
  .kepala {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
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