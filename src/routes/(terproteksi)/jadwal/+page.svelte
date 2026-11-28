<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import type { RealtimeChannel } from '@supabase/supabase-js';
  import DialogUbah from '$lib/komponen/DialogUbah.svelte';
  import HarianJadwal from '$lib/komponen/HarianJadwal.svelte';
  import KalenderJadwal from '$lib/komponen/KalenderJadwal.svelte';
  import KartuRingkasan from '$lib/komponen/KartuRingkasan.svelte';
  import PilihanTampilan from '$lib/komponen/PilihanTampilan.svelte';
  import RingkasanMenu from '$lib/komponen/RingkasanMenu.svelte';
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
  // Jadwal bulan berjalan, terpisah dari bulan yang sedang dilihat: kartu ringkasan
  // dan banner "hari ini" harus tetap benar saat pengguna pindah bulan.
  let jadwalHari = $state<JadwalBulan | null>(null);
  let ringkasan = $state<RingkasanDashboard | null>(null);
  let galat = $state('');
  let memuat = $state(true);
  let mengekspor = $state(false);

  let cari = $state('');
  let status = $state<Status | 'semua'>('semua');
  let hanyaSaya = $state(false);

  let ubah = $state<{ tanggal: string; kolom: Kolom; sel: Sel | undefined } | null>(null);

  const bolehUbah = $derived(peran === 'admin' || peran === 'supervisor');

  const kunciBulan = (t: number, b: number) => `${t}-${String(b).padStart(2, '0')}`;
  const kunciBulanIni = () => `${ini.slice(0, 4)}-${ini.slice(5, 7)}`;

  const kolomTampil = $derived(
    jadwal
      ? saringKolom(jadwal, jadwal.kolom, { cari, status, hanyaSaya }, tanggalAktif, saya)
      : []
  );

  const jadwalTampil = $derived(jadwal ? { ...jadwal, kolom: kolomTampil } : null);

  const banner = $derived.by((): ShiftTerdekat | undefined => {
    if (!jadwalHari || !saya) return undefined;
    // Banner memakai jadwal bulan berjalan, bukan bulan yang sedang dilihat.
    return shiftBerikutnya(
      (t) => jadwalHari!.sel.get(`${t}|${saya}`)?.status,
      sekarang,
      akhirBulan(Number(ini.slice(0, 4)), Number(ini.slice(5, 7)))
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
      const j = await muatBulan(tahun, bulan);
      jadwal = j;
      if (kunciBulan(tahun, bulan) === kunciBulanIni()) {
        jadwalHari = j;
      } else if (!jadwalHari) {
        jadwalHari = await muatBulan(Number(ini.slice(0, 4)), Number(ini.slice(5, 7)));
      }
    } catch {
      galat = 'Gagal memuat jadwal. Coba lagi.';
    }
    memuat = false;
  }

  /** Klik "Jadwal Shift" di bilah atas saat sudah di halaman ini: kembali ke bulan berjalan. */
  function ulangJadwal() {
    tahun = Number(ini.slice(0, 4));
    bulan = Number(ini.slice(5, 7));
    tanggalAktif = ini;
    void muat();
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
      const j = await muatBulan(tahun, bulan);
      jadwal = j;
      if (kunciBulan(tahun, bulan) === kunciBulanIni()) {
        jadwalHari = j;
      } else {
        jadwalHari = await muatBulan(Number(ini.slice(0, 4)), Number(ini.slice(5, 7)));
      }
      if (peran) ringkasan = await muatRingkasanDashboard(peran, saya);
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
    window.addEventListener('jadwal-ulang', ulangJadwal);
    return () => {
      clearInterval(jam);
      window.removeEventListener('jadwal-ulang', ulangJadwal);
    };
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

{#snippet ringkasanTerkini()}
  {#if banner}
    <p class="banner">
      <svg class="ikon-jam" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      <span>{teksBanner(banner)}</span>
    </p>
  {/if}

  {#if jadwalHari}
    <KartuRingkasan
      {peran}
      {saya}
      jadwal={jadwalHari}
      hariIni={ini}
      {sekarang}
      {banner}
      {ringkasan}
    />
  {/if}
{/snippet}

<RingkasanMenu isi={ringkasanTerkini} />

{#if galat}
  <p class="pesan">
    {galat}
    <button onclick={muat}>Coba lagi</button>
  </p>
{:else if memuat}
  <p class="pesan">Memuat...</p>
{:else if jadwal}
  <div class="ringkasan-halaman">
    {@render ringkasanTerkini()}
  </div>

  <section class="kontrol" aria-label="Bulan dan tampilan">
    <div class="bulan">
      <button class="panah" onclick={() => geser(-1)} aria-label="Bulan sebelumnya">‹</button>
      <span class="judul-bulan">{labelBulan(tahun, bulan)}</span>
      <button class="panah" onclick={() => geser(1)} aria-label="Bulan berikutnya">›</button>
    </div>

    <div class="kontrol-kanan">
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

  {#if jadwal.kolom.length === 0}
    <p class="pesan kosong">
      Belum ada jadwal untuk {labelBulan(tahun, bulan)}. Coba bulan lain atau hubungi admin.
    </p>
  {:else}
    <div class="saring">
      {#if tampilan !== 'kalender'}
        <input
          class="cari"
          type="search"
          bind:value={cari}
          autocomplete="off"
          placeholder="Nama..."
          aria-label="Cari nama"
        />

        <select class="status" bind:value={status} aria-label="Status">
          <option value="semua">Semua</option>
          <option value="pagi">Pagi</option>
          <option value="malam">Malam</option>
          <option value="off">Off</option>
          <option value="cuti">Cuti</option>
          <option value="izin">Izin</option>
          <option value="sakit">Sakit</option>
        </select>
      {/if}

      <label class="saya">
        <input type="checkbox" bind:checked={hanyaSaya} />
        Hanya saya
      </label>
    </div>

    {#if tampilan === 'kalender'}
      <div class="papan kalender">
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

      <div class="papan" class:tabel={tampilan === 'tabel'}>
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
    {/if}

    <p class="keterangan">
      <span class="legenda"><span class="titik pagi" aria-hidden="true"></span> PAGI 08:00–20:00</span>
      <span class="legenda"><span class="titik malam" aria-hidden="true"></span> MALAM 20:00–08:00</span>
      <span class="legenda"><span class="titik off" aria-hidden="true"></span> OFF</span>
    </p>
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
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 10px 16px 0;
    padding: 10px 14px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-line);
    border-radius: var(--r);
    color: var(--ink);
    font-weight: 600;
    font-size: 14px;
  }

  @media (max-width: 640px) {
    .ringkasan-halaman {
      display: none;
    }
  }

  .ikon-jam {
    width: 17px;
    height: 17px;
    flex-shrink: 0;
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .kontrol {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin: 10px 16px 0;
    padding: 8px 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--r);
  }

  .bulan {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    background: var(--bg);
    border-radius: var(--r-pil);
  }

  .judul-bulan {
    font-weight: 600;
    min-width: 11ch;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  .panah {
    display: grid;
    place-items: center;
    width: 40px;
    min-height: 40px;
    padding: 0;
    background: none;
    border: 0;
    border-radius: var(--r-pil);
    color: var(--ink);
    font-size: 20px;
    line-height: 1;
  }

  .panah:hover {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .kontrol-kanan {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .ekspor-btn {
    background: var(--surface);
    border: 1px solid var(--control);
    border-radius: var(--r-kecil);
    color: var(--ink);
    padding: 6px 10px;
    font-size: 14px;
  }

  .ekspor-btn:disabled {
    opacity: 0.6;
  }

  .saring {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 8px;
    margin: 10px 16px 0;
  }

  .cari {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 44px;
    border: 1px solid var(--control);
    border-radius: var(--r-kecil);
    background: var(--surface);
    color: var(--ink);
    padding: 8px 12px;
  }

  .status {
    flex-shrink: 0;
    max-width: 9.5rem;
    min-height: 44px;
    border: 1px solid var(--control);
    border-radius: var(--r-kecil);
    background: var(--surface);
    color: var(--ink);
    padding: 8px 10px;
  }

  .saya {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 6px;
    min-height: 44px;
    font-size: 15px;
    color: var(--ink);
    white-space: nowrap;
  }

  .saya input {
    min-height: 0;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--accent-solid);
  }

  .catatan {
    margin: 8px 16px 0;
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

  .kosong {
    margin: 10px 16px;
  }

  .papan {
    margin: 10px 0 0;
  }

  /* Tabel tidak punya bantalan sendiri; kalender dan harian sudah. */
  .papan.tabel {
    margin-left: 16px;
    margin-right: 16px;
  }

  .keterangan {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 14px;
    margin: 12px 16px 24px;
    color: var(--muted);
    font-size: 13px;
  }

  .legenda {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .titik {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .titik.pagi {
    background: var(--pagi-dot);
  }

  .titik.malam {
    background: var(--malam-dot);
  }

  .titik.off {
    background: var(--control);
  }

  @media (max-width: 640px) {
    .banner {
      margin: 8px 12px 0;
      padding: 8px 12px;
      font-size: 13px;
    }

    .kontrol {
      margin: 8px 12px 0;
      padding: 8px;
    }

    .bulan {
      width: 100%;
      justify-content: space-between;
    }

    .kontrol-kanan {
      width: 100%;
      justify-content: space-between;
    }

    .saring {
      margin: 8px 12px 0;
    }

    .catatan {
      margin: 8px 12px 0;
    }

    .kosong {
      margin: 8px 12px;
    }

    .papan {
      margin: 8px 0 0;
    }

    .papan.tabel {
      margin-left: 12px;
      margin-right: 12px;
    }

    .keterangan {
      margin: 10px 12px 20px;
      font-size: 12px;
    }
  }
</style>
