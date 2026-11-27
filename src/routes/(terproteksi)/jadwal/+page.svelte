<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import type { RealtimeChannel } from '@supabase/supabase-js';
  import DialogUbah from '$lib/komponen/DialogUbah.svelte';
  import HarianJadwal from '$lib/komponen/HarianJadwal.svelte';
  import KalenderJadwal from '$lib/komponen/KalenderJadwal.svelte';
  import KartuRingkasan from '$lib/komponen/KartuRingkasan.svelte';
  import PilihanTampilan from '$lib/komponen/PilihanTampilan.svelte';
  import TabelJadwal from '$lib/komponen/TabelJadwal.svelte';
  import { muatRingkasanDashboard, type RingkasanDashboard } from '$lib/ringkasan';
  import {
    hapusOverride,
    muatBulan,
    simpanOverride,
    simpanTampilan,
    tampilanAwal,
    type JadwalBulan,
    type Kolom,
    type Sel,
    type Status,
    type Tampilan
  } from '$lib/jadwal';
  import { hitungBerturut, saringKolom, shiftBerikutnya, type ShiftTerdekat } from '$lib/jadwal-hari';
  import { eksporJadwalExcel } from '$lib/ekspor/excel';
  import { eksporJadwalPdf } from '$lib/ekspor/pdf';
  import { muatRekap } from '$lib/rekap';
  import { supabase } from '$lib/supabase';
  import {
    akhirBulan,
    daftarTanggal,
    hariIni,
    labelBulan,
    tambahHari,
    tampilTanggal,
    waktuJakarta
  } from '$lib/tanggal';

  const ini = hariIni();

  let tahun = $state(Number(ini.slice(0, 4)));
  let bulan = $state(Number(ini.slice(5, 7)));
  let tampilan = $state<Tampilan>('tabel');
  let tanggalAktif = $state(ini);
  let sekarang = $state(waktuJakarta());
  let saya = $state('');
  let peran = $state('');
  let jadwal = $state<JadwalBulan | null>(null);
  let ringkasan = $state<RingkasanDashboard | null>(null);
  let galat = $state('');
  let memuat = $state(true);
  let mengekspor = $state(false);

  let cari = $state('');
  let status = $state<Status | 'semua'>('semua');
  let hanyaSaya = $state(false);

  let ubah = $state<{ tanggal: string; kolom: Kolom; sel: Sel | undefined } | null>(null);

  const bolehUbah = $derived(peran === 'admin' || peran === 'supervisor');
  const bulanIni = $derived(tahun === Number(ini.slice(0, 4)) && bulan === Number(ini.slice(5, 7)));

  const kunciBulan = (t: number, b: number) => `${t}-${String(b).padStart(2, '0')}`;

  const kolomTampil = $derived(
    jadwal
      ? saringKolom(jadwal, jadwal.kolom, { cari, status, hanyaSaya }, tanggalAktif, saya)
      : []
  );

  const jadwalTampil = $derived(jadwal ? { ...jadwal, kolom: kolomTampil } : null);

  const banner = $derived.by((): ShiftTerdekat | undefined => {
    if (!jadwal || !saya) return undefined;
    // Banner hanya benar bila bulan yang dimuat adalah bulan berjalan.
    if (tahun !== Number(ini.slice(0, 4)) || bulan !== Number(ini.slice(5, 7))) return undefined;
    // ponytail: batas = akhir bulan yang dimuat; bila shift berikutnya jatuh bulan depan, banner kosong.
    return shiftBerikutnya(
      (t) => jadwal!.sel.get(`${t}|${saya}`)?.status,
      sekarang,
      akhirBulan(tahun, bulan)
    );
  });

  function teksBanner(b: ShiftTerdekat): string {
    const kapan =
      b.tanggal === sekarang.tanggal
        ? 'hari ini'
        : b.tanggal === tambahHari(sekarang.tanggal, -1)
          ? 'kemarin'
          : b.tanggal === tambahHari(sekarang.tanggal, 1)
            ? 'besok'
            : tampilTanggal(b.tanggal);

    return b.sedang
      ? `Sekarang shift ${b.status.toUpperCase()}, sampai ${b.selesai}.`
      : `Shift berikutnya: ${b.status.toUpperCase()}, ${kapan} ${b.mulai} – ${b.selesai}.`;
  }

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
    simpanTampilan(t, peran);
    rapikanTanggal();
    if (t !== 'harian') void fokusHariIni();
  }

  async function fokusHariIni() {
    await tick();
    // Scroll ke tanggalAktif jika ditentukan dari luar (mis. notif); jika tidak, ke hari ini.
    const target = tanggalAktif !== ini
      ? document.querySelector<HTMLElement>(`.papan tr[data-tgl="${tanggalAktif}"]`)
      : document.querySelector<HTMLElement>('.papan .ini');
    target?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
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

  function bukaUbah(tanggal: string, kolom: Kolom) {
    if (!bolehUbah) return;
    ubah = { tanggal, kolom, sel: jadwal?.sel.get(`${tanggal}|${kolom.id}`) };
  }

  async function simpanUbah(s: Status, catatan: string): Promise<void> {
    if (!ubah || !jadwal) return;
    if (jadwal.maks !== null) {
      const berturut = hitungBerturut(jadwal, ubah.tanggal, ubah.kolom.id, s);
      if (berturut > jadwal.maks) {
        throw new Error(
          `Maks. ${jadwal.maks} shift kerja berturut-turut. Jadwal ini akan menjadi ${berturut} hari berturut.`
        );
      }
    }
    await simpanOverride(
      { tanggal: ubah.tanggal, profileId: ubah.kolom.id, status: s, catatan },
      saya
    );
    await muat();
    await fokusHariIni();
  }

  async function kembalikanUbah(): Promise<void> {
    if (!ubah) return;
    await hapusOverride(ubah.tanggal, ubah.kolom.id);
    await muat();
    await fokusHariIni();
  }

  let saluran: RealtimeChannel | undefined;
  let tundaRealtime: ReturnType<typeof setTimeout> | undefined;

  async function muatSenyap() {
    try {
      const [j, r] = await Promise.all([
        muatBulan(tahun, bulan),
        peran ? muatRingkasanDashboard(peran, saya) : Promise.resolve(null)
      ]);
      jadwal = j;
      if (r) ringkasan = r;
    } catch {
      // Abaikan galat sementara saat sinkronisasi latar belakang.
    }
  }

  function jadwalkanSegar() {
    clearTimeout(tundaRealtime);
    tundaRealtime = setTimeout(() => void muatSenyap(), 300);
  }

  onMount(() => {
    // Perbarui banner saat jam berganti (termasuk lewat tengah malam).
    const jam = setInterval(() => (sekarang = waktuJakarta()), 60_000);
    return () => clearInterval(jam);
  });

  onMount(async () => {
    const { data } = await supabase.auth.getUser();
    saya = data.user?.id ?? '';
    const { data: profil } = await supabase
      .from('profiles')
      .select('peran')
      .eq('id', saya)
      .maybeSingle();
    peran = profil?.peran ?? '';
    if (peran === 'karyawan') hanyaSaya = true;
    tampilan = tampilanAwal(peran);

    // Baca query param dari notifikasi: ?t=YYYY-MM&d=YYYY-MM-DD
    const params = new URLSearchParams(window.location.search);
    const paramT = params.get('t'); // mis. '2026-12'
    const paramD = params.get('d'); // mis. '2026-12-01'
    if (paramT && /^\d{4}-\d{2}$/.test(paramT)) {
      tahun = Number(paramT.slice(0, 4));
      bulan = Number(paramT.slice(5, 7));
    }
    if (paramD && /^\d{4}-\d{2}-\d{2}$/.test(paramD)) {
      tanggalAktif = paramD;
    }

    rapikanTanggal();
    await Promise.all([
      muat(),
      muatRingkasanDashboard(peran, saya)
        .then((r) => (ringkasan = r))
        .catch(() => {})
    ]);
    await fokusHariIni();

    saluran = supabase
      .channel('jadwal-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shift_override' }, jadwalkanSegar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'anggota_grup' }, jadwalkanSegar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'grup_periode' }, jadwalkanSegar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tukar_shift' }, jadwalkanSegar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pengajuan_absen' }, jadwalkanSegar)
      .subscribe();
  });

  onDestroy(() => {
    clearTimeout(tundaRealtime);
    saluran?.unsubscribe();
  });
</script>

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
    {#if banner}
      <p class="banner">{teksBanner(banner)}</p>
    {/if}

    {#if bulanIni}
      <KartuRingkasan {peran} {saya} {jadwal} hariIni={ini} {sekarang} {banner} {ringkasan} />
    {/if}

    <section class="kepala">
      <div class="bulan">
        <button class="panah" onclick={() => geser(-1)} aria-label="Bulan sebelumnya">‹</button>
        <span class="judul-bulan">{labelBulan(tahun, bulan)}</span>
        <button class="panah" onclick={() => geser(1)} aria-label="Bulan berikutnya">›</button>
      </div>
      <div class="kanan-kepala">
        <PilihanTampilan nilai={tampilan} onubah={ubahTampilan} />
        {#if bolehUbah}
          <button
            type="button"
            class="ekspor-btn"
            disabled={mengekspor}
            onclick={async () => {
              if (!jadwal) return;
              mengekspor = true;
              try {
                const rekap = await muatRekap(tahun, bulan);
                await eksporJadwalExcel(tahun, bulan, jadwal, rekap);
              } finally {
                mengekspor = false;
              }
            }}
          >
            Excel
          </button>
          <button
            type="button"
            class="ekspor-btn"
            disabled={mengekspor}
            onclick={async () => {
              if (!jadwal) return;
              mengekspor = true;
              try {
                const rekap = await muatRekap(tahun, bulan);
                eksporJadwalPdf(tahun, bulan, jadwal, rekap);
              } finally {
                mengekspor = false;
              }
            }}
          >
            PDF
          </button>
        {/if}
      </div>
    </section>

    <div class="saring">
      {#if tampilan !== 'kalender'}
        <label class="cari">
          <span>Cari nama</span>
          <input type="search" bind:value={cari} autocomplete="off" placeholder="Nama" />
        </label>

        <label class="status">
          <span>Status</span>
          <select bind:value={status}>
            <option value="semua">Semua</option>
            <option value="pagi">Pagi</option>
            <option value="malam">Malam</option>
            <option value="off">Off</option>
            <option value="cuti">Cuti</option>
            <option value="izin">Izin</option>
            <option value="sakit">Sakit</option>
          </select>
        </label>
      {/if}

      <label class="saya">
        <input type="checkbox" bind:checked={hanyaSaya} />
        Hanya saya
      </label>
    </div>

    {#if tampilan === 'kalender'}
      <div class="papan">
        <KalenderJadwal
          {jadwal}
          {tahun}
          {bulan}
          {saya}
          hariIni={ini}
          onpilih={bukaHari}
          {hanyaSaya}
        />
      </div>
    {:else}
      {#if tampilan === 'tabel' && status !== 'semua'}
        <p class="catatan">Status dilihat pada {tampilTanggal(tanggalAktif)}.</p>
      {/if}

      <div class="papan">
        {#if jadwalTampil && kolomTampil.length === 0}
          <p class="pesan">Tidak ada yang cocok dengan saringan.</p>
        {:else if jadwalTampil && tampilan === 'tabel'}
          <TabelJadwal
            jadwal={jadwalTampil}
            {saya}
            hariIni={ini}
            tanggal={daftarTanggal(tahun, bulan)}
            {bolehUbah}
            onubah={bukaUbah}
          />
        {:else if jadwalTampil}
          <HarianJadwal
            jadwal={jadwalTampil}
            tanggal={tanggalAktif}
            {saya}
            onpindah={pindahHari}
            {bolehUbah}
            onubah={bukaUbah}
          />
        {/if}
      </div>

      <p class="keterangan">PAGI 08:00–20:00 · MALAM 20:00–08:00 · OFF</p>
    {/if}
  {/if}
{/if}

{#if ubah}
  <DialogUbah
    nama={ubah.kolom.nama}
    tanggal={ubah.tanggal}
    awal={ubah.sel?.status ?? null}
    adaOverride={!!ubah.sel && ubah.sel.sumber !== 'rotasi'}
    onsimpan={simpanUbah}
    onkembalikan={kembalikanUbah}
    ontutup={() => (ubah = null)}
  />
{/if}

<style>
  .banner {
    margin: 0;
    padding: 8px 16px;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    border-left: 3px solid var(--accent);
    font-weight: 600;
  }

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

  .kanan-kepala {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .ekspor-btn {
    background: var(--surface);
    border: 1px solid var(--control);
    border-radius: 3px;
    color: var(--ink);
    padding: 6px 10px;
    font-size: 14px;
    cursor: pointer;
  }

  .ekspor-btn:disabled {
    opacity: 0.6;
  }

  .saring {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 8px 12px;
    padding: 0 16px 8px;
  }

  .saring label {
    display: grid;
    gap: 2px;
    font-size: 13px;
    color: var(--muted);
  }

  .cari {
    flex: 1 1 10rem;
    max-width: 320px;
  }

  .cari input {
    width: 100%;
    box-sizing: border-box;
  }

  .cari input,
  .status select {
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    padding: 8px 10px;
  }

  .saya {
    display: flex !important;
    align-items: center;
    gap: 6px;
    font-size: 15px !important;
    color: var(--ink) !important;
  }

  .saya input {
    min-height: 0;
    width: 20px;
    height: 20px;
    margin: 0;
  }

  .catatan {
    margin: 0;
    padding: 0 16px 8px;
    color: var(--muted);
    font-size: 13px;
  }

  .pesan {
    padding: 16px;
    color: var(--muted);
  }

  .pesan button {
    margin-left: 8px;
  }

  /* Isi halaman yang menggulir sendiri; kepala dan saringan tetap diam. */
  .papan {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }

  /* Selalu terlihat: di luar area gulir. */
  .keterangan {
    margin: 0;
    padding: 6px 16px;
    background: var(--bg);
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-size: 13px;
  }

  @media (max-width: 640px) {
    .banner {
      padding: 8px 12px;
      font-size: 14px;
    }

    .kepala {
      padding: 10px 12px;
    }

    .bulan {
      width: 100%;
      justify-content: space-between;
    }

    .kanan-kepala {
      width: 100%;
      justify-content: space-between;
    }

    .saring {
      padding: 0 12px 8px;
    }

    .keterangan {
      padding: 6px 12px;
      font-size: 12px;
    }
  }
</style>