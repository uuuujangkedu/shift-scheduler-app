<script lang="ts">
  import Chip from './Chip.svelte';
  import type { JadwalBulan, Kolom, Status } from '$lib/jadwal';
  import { kelompokHari, type ShiftTerdekat } from '$lib/jadwal-hari';
  import type { RingkasanDashboard } from '$lib/ringkasan';
  import { tambahHari, tampilTanggal } from '$lib/tanggal';

  let {
    peran,
    saya,
    jadwal,
    hariIni,
    sekarang,
    banner,
    ringkasan
  }: {
    peran: string;
    saya: string;
    jadwal: JadwalBulan;
    hariIni: string;
    sekarang: { tanggal: string; jam: number; menit: number };
    banner: ShiftTerdekat | undefined;
    ringkasan: RingkasanDashboard | null;
  } = $props();

  const hari = $derived(kelompokHari(jadwal, hariIni));
  const statusSaya = $derived(jadwal.sel.get(`${hariIni}|${saya}`)?.status);

  function kapital(teks: string): string {
    return teks ? teks[0].toUpperCase() + teks.slice(1) : '';
  }

  function daftarNama(daftar: Kolom[]): string {
    return daftar.length > 0 ? daftar.map((k) => k.nama).join(', ') : 'Belum ada petugas';
  }

  const ringkasanPeran = $derived.by(() => {
    const tp = ringkasan?.totalPeran ?? {};
    const bagian: string[] = [];
    if (tp.karyawan) bagian.push(`${tp.karyawan} Karyawan`);
    if (tp.supervisor) bagian.push(`${tp.supervisor} Supervisor`);
    if (tp.admin) bagian.push(`${tp.admin} Admin`);
    return bagian.length > 0 ? `Total aktif: ${bagian.join(', ')}` : '';
  });

  const infoSupervisor = $derived.by(() => {
    const jam = sekarang.jam;
    if (jam >= 8 && jam < 20) {
      return {
        labelBerjalan: 'Shift Pagi (08:00–20:00)',
        petugasBerjalan: hari.pagi,
        labelBerikut: 'Shift Malam Hari Ini (20:00–08:00)',
        petugasBerikut: hari.malam
      };
    }
    if (jam >= 20) {
      const besok = kelompokHari(jadwal, tambahHari(hariIni, 1));
      return {
        labelBerjalan: 'Shift Malam (20:00–08:00)',
        petugasBerjalan: hari.malam,
        labelBerikut: 'Shift Pagi Besok (08:00–20:00)',
        petugasBerikut: besok.pagi
      };
    }
    const kemarin = kelompokHari(jadwal, tambahHari(hariIni, -1));
    return {
      labelBerjalan: 'Shift Malam (20:00–08:00)',
      petugasBerjalan: kemarin.malam.length > 0 ? kemarin.malam : hari.malam,
      labelBerikut: 'Shift Pagi Hari Ini (08:00–20:00)',
      petugasBerikut: hari.pagi
    };
  });

  function jamShiftSaya(s: string | undefined): string {
    if (s === 'pagi') return '08:00–20:00';
    if (s === 'malam') return '20:00–08:00';
    if (s === 'off') return 'Libur';
    if (s) return 'Tidak hadir';
    return 'Belum terjadwal';
  }

  /** Persen shift hari ini yang sudah berjalan (0–100), atau null bila bukan shift kerja. */
  function progresShift(s: Status | undefined): number | null {
    if (s !== 'pagi' && s !== 'malam') return null;
    const kini = sekarang.jam * 60 + sekarang.menit;
    const mulai = s === 'pagi' ? 8 * 60 : 20 * 60;
    const panjang = 12 * 60;
    if (kini <= mulai) return 0;
    if (kini >= mulai + panjang) return 100;
    return Math.round(((kini - mulai) / panjang) * 100);
  }

  const progres = $derived(progresShift(statusSaya));

  function teksTukarTerakhir(t: { status: string; disetujui_rekan: boolean } | null): string {
    if (!t) return '';
    if (t.status === 'menunggu') {
      return t.disetujui_rekan ? 'Tukar Shift: Menunggu persetujuan' : 'Tukar Shift: Menunggu rekan';
    }
    if (t.status === 'disetujui') return 'Tukar Shift: Disetujui';
    if (t.status === 'ditolak') return 'Tukar Shift: Ditolak';
    if (t.status === 'dibatalkan') return 'Tukar Shift: Dibatalkan';
    return `Tukar Shift: ${t.status}`;
  }

  function teksBerikut(b: ShiftTerdekat): string {
    const kapan =
      b.tanggal === hariIni
        ? 'Hari ini'
        : b.tanggal === tambahHari(hariIni, 1)
          ? 'Besok'
          : tampilTanggal(b.tanggal);
    return b.sedang
      ? `Sedang ${b.status.toUpperCase()} (selesai ${b.selesai})`
      : `${kapan}: Shift ${b.status.toUpperCase()} (${b.mulai}–${b.selesai})`;
  }
</script>

{#snippet shiftSaya()}
  <div class="baris-shift">
    {#if statusSaya}
      <Chip status={statusSaya} kode />
      <span class="jam">{jamShiftSaya(statusSaya)}</span>
      {#if statusSaya === 'pagi' || statusSaya === 'malam'}
        <span class="durasi">Shift {kapital(statusSaya)} · 12 Jam</span>
      {/if}
    {:else}
      <span class="sub">Belum terjadwal</span>
    {/if}
  </div>
  {#if progres !== null}
    <div
      class="progres"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={progres}
      aria-label="Progres shift hari ini"
    >
      <span style={`width: ${progres}%`}></span>
    </div>
  {/if}
{/snippet}

{#snippet ikonTukar()}
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 8h13l-3-3M20 16H7l3 3" />
  </svg>
{/snippet}

{#snippet ikonKalender()}
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
{/snippet}

{#snippet ikonJam()}
  <svg class="ikon-jam" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
{/snippet}

{#if peran === 'admin'}
  <section class="grid-kartu empat" aria-label="Ringkasan operasional">
    <div class="kartu">
      <div class="atas">
        <span class="label">Shift Pagi Hari Ini</span>
        <span class="sub">08:00–20:00</span>
      </div>
      <div class="angka">
        {hari.pagi.length} Orang
        {#if hari.pagi.length < jadwal.min}
          <span class="peringatan">Min {jadwal.min}</span>
        {/if}
      </div>
      <p class="detail">{daftarNama(hari.pagi)}</p>
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Shift Malam Hari Ini</span>
        <span class="sub">20:00–08:00</span>
      </div>
      <div class="angka">
        {hari.malam.length} Orang
        {#if hari.malam.length < jadwal.min}
          <span class="peringatan">Min {jadwal.min}</span>
        {/if}
      </div>
      <p class="detail">{daftarNama(hari.malam)}</p>
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Libur / Off Hari Ini</span>
        {#if hari.absen.length > 0}
          <span class="sub">{hari.absen.length} Absen</span>
        {/if}
      </div>
      <div class="angka">{hari.off.length} Off</div>
      <p class="detail">{daftarNama(hari.off)}</p>
      {#if ringkasanPeran}
        <p class="meta">{ringkasanPeran}</p>
      {/if}
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Persetujuan Tukar Shift</span>
      </div>
      <div class="angka">{ringkasan?.pendingTukar ?? 0} Menunggu</div>
      <div class="aksi-kartu">
        <a href="/tukar" class="btn-kecil">Tinjau Tukar</a>
        <a href="/kelola/pengguna" class="btn-kecil sekunder">+ Tambah User</a>
      </div>
    </div>
  </section>
{:else if peran === 'supervisor'}
  <section class="grid-kartu empat" aria-label="Ringkasan pengawasan">
    <div class="kartu">
      <div class="atas">
        <span class="label">Shift Berjalan</span>
      </div>
      <div class="angka">
        {infoSupervisor.petugasBerjalan.length} Orang
        {#if infoSupervisor.petugasBerjalan.length < jadwal.min}
          <span class="peringatan">Min {jadwal.min}</span>
        {/if}
      </div>
      <p class="meta">{infoSupervisor.labelBerjalan}</p>
      <p class="detail">{daftarNama(infoSupervisor.petugasBerjalan)}</p>
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Shift Berikutnya</span>
      </div>
      <div class="angka">{infoSupervisor.petugasBerikut.length} Orang</div>
      <p class="meta">{infoSupervisor.labelBerikut}</p>
      <p class="detail">{daftarNama(infoSupervisor.petugasBerikut)}</p>
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Antrean Tukar Shift</span>
      </div>
      <div class="angka">{ringkasan?.pendingTukar ?? 0} Menunggu</div>
      <div class="aksi-kartu">
        <a href="/tukar" class="btn-kecil">Tinjau Tukar</a>
      </div>
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Jadwal Saya Hari Ini</span>
      </div>
      {@render shiftSaya()}
      <div class="aksi-kartu">
        <a href="/absen" class="btn-kecil sekunder">Ajukan Absen</a>
      </div>
    </div>
  </section>
{:else if peran === 'karyawan'}
  <section class="grid-kartu tiga" aria-label="Ringkasan pribadi">
    <div class="kartu">
      <div class="atas">
        <span class="label">Jadwal Saya Hari Ini</span>
        <span class="sub">{tampilTanggal(hariIni)}</span>
      </div>
      {@render shiftSaya()}
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Aksi Cepat</span>
      </div>
      <div class="aksi-kartu">
        <a href="/tukar" class="btn-kecil">
          {@render ikonTukar()}
          Ajukan Tukar Shift
        </a>
        <a href="/absen" class="btn-kecil sekunder">
          {@render ikonKalender()}
          Ajukan Absen
        </a>
      </div>
    </div>

    <div class="kartu">
      <div class="atas">
        <span class="label">Shift Berikutnya &amp; Pengajuan</span>
      </div>
      <p class="detail">
        {@render ikonJam()}
        <span>{banner ? teksBerikut(banner) : 'Tidak ada jadwal kerja dekat ini.'}</span>
      </p>
      {#if ringkasan?.tukarTerakhir}
        <p class="meta">{teksTukarTerakhir(ringkasan.tukarTerakhir)}</p>
      {/if}
    </div>
  </section>
{/if}

<style>
  .grid-kartu {
    display: grid;
    gap: 10px;
    padding: 10px 16px 0;
  }

  .grid-kartu.empat {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .grid-kartu.tiga {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .kartu {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--r);
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .atas {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
  }

  .label {
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
  }

  .sub {
    font-size: 12px;
    color: var(--muted);
  }

  .angka {
    font-size: 18px;
    font-weight: 700;
    color: var(--ink);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .baris-shift {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 8px;
    margin-top: 2px;
  }

  .jam {
    font-size: 14px;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .durasi {
    margin-left: auto;
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
  }

  .progres {
    height: 6px;
    border-radius: var(--r-pil);
    background: var(--line);
    overflow: hidden;
  }

  .progres > span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
  }

  .detail {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    margin: 0;
    font-size: 13px;
    color: var(--ink);
    line-height: 1.35;
  }

  .meta {
    margin: 0;
    font-size: 12px;
    color: var(--muted);
  }

  .ikon-jam {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
    margin-top: 1px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
    color: var(--muted);
  }

  .peringatan {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: var(--r-pil);
    background: color-mix(in srgb, var(--danger) 15%, transparent);
    color: var(--danger);
  }

  .aksi-kartu {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: auto;
    padding-top: 4px;
  }

  .btn-kecil {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 6px 12px;
    border-radius: var(--r-kecil);
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;
    background: var(--accent-solid);
    color: #fff;
    border: 1px solid var(--accent-solid);
  }

  .btn-kecil.sekunder {
    background: var(--bg);
    color: var(--ink);
    border-color: var(--control);
  }

  .btn-kecil svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  @media (max-width: 960px) {
    .grid-kartu.empat,
    .grid-kartu.tiga {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 640px) {
    .grid-kartu {
      padding: 10px 12px 0;
    }

    .grid-kartu.empat,
    .grid-kartu.tiga {
      grid-template-columns: 1fr;
    }

    .btn-kecil {
      min-height: 44px;
      font-size: 13px;
    }
  }
</style>
