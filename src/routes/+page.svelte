<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import TombolTema from '$lib/komponen/TombolTema.svelte';
  import { muatJadwalPublik, type JadwalPublik } from '$lib/jadwal-publik';
  import { hariIni, tambahHari, tampilTanggal, waktuJakarta } from '$lib/tanggal';

  let jadwal = $state<JadwalPublik[]>([]);
  let galat = $state('');
  let memuat = $state(true);
  let geserMinggu = $state(0);
  let sekarang = $state(waktuJakarta());
  let namaHover = $state<string | null>(null);
  let namaKunci = $state<string | null>(null);

  const namaSorot = $derived(namaKunci ?? namaHover);
  const tanggalList = $derived([...new Set(jadwal.map((j) => j.tanggal))]);

  const hari = (tanggal: string) =>
    new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(new Date(`${tanggal}T12:00:00`));
  const hariBerlangsung = (tanggal: string) => tanggal === sekarang.tanggal;

  const labelMinggu = $derived.by(() => {
    if (geserMinggu === 0) return 'Jadwal minggu ini · Senin–Minggu';
    if (tanggalList.length >= 2) {
      return `Jadwal minggu · ${tampilTanggal(tanggalList[0])} – ${tampilTanggal(tanggalList[tanggalList.length - 1])}`;
    }
    return geserMinggu < 0
      ? `Jadwal ${Math.abs(geserMinggu)} minggu lalu · Senin–Minggu`
      : `Jadwal ${geserMinggu} minggu depan · Senin–Minggu`;
  });

  const shiftBerjalan = $derived.by(() => {
    const jam = sekarang.jam;
    if (jam >= 8 && jam < 20) {
      return { status: 'pagi' as const, tanggal: sekarang.tanggal, label: 'Shift Pagi (08:00–20:00)' };
    }
    if (jam >= 20) {
      return { status: 'malam' as const, tanggal: sekarang.tanggal, label: 'Shift Malam (20:00–08:00)' };
    }
    return {
      status: 'malam' as const,
      tanggal: tambahHari(sekarang.tanggal, -1),
      label: 'Shift Malam (20:00–08:00)'
    };
  });

  function isShiftLive(tanggal: string, status: string): boolean {
    return tanggal === shiftBerjalan.tanggal && status === shiftBerjalan.status;
  }

  const petugasSaatIni = $derived(
    jadwal
      .filter((j) => j.tanggal === shiftBerjalan.tanggal && j.status === shiftBerjalan.status)
      .map((j) => j.nama)
  );

  const rekapMinggu = $derived.by(() => {
    const peta = new Map<string, { nama: string; pagi: number; malam: number; off: number; lain: number }>();
    for (const j of jadwal) {
      let item = peta.get(j.nama);
      if (!item) {
        item = { nama: j.nama, pagi: 0, malam: 0, off: 0, lain: 0 };
        peta.set(j.nama, item);
      }
      if (j.status === 'pagi') item.pagi++;
      else if (j.status === 'malam') item.malam++;
      else if (j.status === 'off') item.off++;
      else item.lain++;
    }
    return [...peta.values()].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  });

  async function muat() {
    memuat = true;
    galat = '';
    try {
      jadwal = await muatJadwalPublik(geserMinggu);
    } catch {
      galat = 'Jadwal belum dapat dimuat.';
    } finally {
      memuat = false;
    }
  }

  async function pindahMinggu(delta: number) {
    geserMinggu = delta === 0 ? 0 : geserMinggu + delta;
    namaKunci = null;
    await muat();
  }

  function toggleNama(e: MouseEvent, nama: string) {
    e.stopPropagation();
    namaKunci = namaKunci === nama ? null : nama;
  }

  async function fokusHariIni() {
    await tick();
    document.querySelector<HTMLElement>('.berlangsung')?.scrollIntoView({
      block: 'center',
      behavior: 'smooth'
    });
  }

  let intervalJam: ReturnType<typeof setInterval> | undefined;

  onMount(async () => {
    intervalJam = setInterval(() => (sekarang = waktuJakarta()), 60_000);
    await muat();
    if (window.matchMedia('(max-width: 600px)').matches) await fokusHariIni();
  });

  onDestroy(() => {
    clearInterval(intervalJam);
  });
</script>

<svelte:head><title>Jadwal Shift</title></svelte:head>
<svelte:window onclick={() => (namaKunci = null)} />

<main class="publik">
  <header>
    <h1>Jadwal Shift</h1>
    <div class="kanan-publik">
      <TombolTema />
      <a class="login" href="/masuk">Masuk</a>
    </div>
  </header>

  <div class="subbar">
    <div class="nav-minggu-grup">
      <button
        type="button"
        class="nav-minggu"
        onclick={() => pindahMinggu(-1)}
        disabled={memuat}
        aria-label="Minggu sebelumnya"
        title="Minggu sebelumnya"
      >‹</button>
      <p class="subjudul">{labelMinggu}</p>
      <button
        type="button"
        class="nav-minggu"
        onclick={() => pindahMinggu(1)}
        disabled={memuat}
        aria-label="Minggu berikutnya"
        title="Minggu berikutnya"
      >›</button>
      {#if geserMinggu !== 0}
        <button type="button" class="reset-minggu" onclick={() => pindahMinggu(0)} disabled={memuat}>
          Minggu ini
        </button>
      {/if}
    </div>
    <p class="info-jam">Pagi 08:00–20:00 · Malam 20:00–08:00</p>
  </div>

  {#if memuat}
    <p class="pesan">Memuat jadwal…</p>
  {:else if galat}
    <p class="galat">
      {galat}
      <button onclick={muat}>Coba lagi</button>
      {#if geserMinggu !== 0}
        <button onclick={() => pindahMinggu(0)}>Kembali ke minggu ini</button>
      {/if}
    </p>
  {:else if jadwal.length === 0}
    <p class="pesan">Belum ada jadwal.</p>
  {:else}
    <div class="hari">
      {#each tanggalList as tanggal (tanggal)}
        <section class:berlangsung={hariBerlangsung(tanggal)}>
          <h2>
            <span>
              {hari(tanggal)}
              {#if hariBerlangsung(tanggal)}<span class="label-hari">Hari ini</span>{/if}
            </span>
            <small>{tampilTanggal(tanggal)}</small>
          </h2>
          <ul>
            {#each jadwal.filter((j) => j.tanggal === tanggal) as j (j.nama)}
              {@const aktifLive = isShiftLive(tanggal, j.status)}
              <li>
                <button
                  type="button"
                  class="baris-nama"
                  class:disorot={namaSorot === j.nama}
                  class:redup={namaSorot !== null && namaSorot !== j.nama}
                  aria-pressed={namaKunci === j.nama}
                  onmouseenter={() => (namaHover = j.nama)}
                  onmouseleave={() => (namaHover = null)}
                  onclick={(e) => toggleNama(e, j.nama)}
                >
                  <span class="nama-teks">{j.nama}</span>
                  <span class="pill-wrap">
                    {#if aktifLive}
                      <span class="live-dot" title="Sedang bertugas saat ini" aria-label="Sedang berlangsung"></span>
                    {/if}
                    <strong class="pill {j.status}">{j.status.toUpperCase()}</strong>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/each}

      <section class="ringkasan-minggu" aria-label="Ringkasan minggu ini">
        <h2>
          <span>Ringkasan Minggu Ini</span>
          <small>Rekap &amp; petugas aktif</small>
        </h2>

        <div class="tugas-aktif">
          <span class="tugas-label">{shiftBerjalan.label}</span>
          <p class="tugas-nama">
            {#if petugasSaatIni.length > 0}
              {petugasSaatIni.join(', ')}
            {:else if geserMinggu !== 0}
              Lihat minggu ini untuk petugas aktif
            {:else}
              Belum ada petugas
            {/if}
          </p>
        </div>

        <ul class="daftar-rekap">
          {#each rekapMinggu as r (r.nama)}
            <li>
              <button
                type="button"
                class="baris-nama"
                class:disorot={namaSorot === r.nama}
                class:redup={namaSorot !== null && namaSorot !== r.nama}
                aria-pressed={namaKunci === r.nama}
                onmouseenter={() => (namaHover = r.nama)}
                onmouseleave={() => (namaHover = null)}
                onclick={(e) => toggleNama(e, r.nama)}
              >
                <span class="nama-teks">{r.nama}</span>
                <span class="rekap-angka">
                  <span class="cnt pagi-cnt" title="Pagi">{r.pagi}P</span>
                  <span class="cnt malam-cnt" title="Malam">{r.malam}M</span>
                  <span class="cnt off-cnt" title="Off">{r.off}O</span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    </div>
  {/if}
</main>

<style>
  .publik {
    --pagi-pill-bg: color-mix(in srgb, #f59e0b 14%, transparent);
    --pagi-pill-bd: color-mix(in srgb, #f59e0b 36%, transparent);
    --pagi-pill-ink: #92400e;
    --malam-pill-bg: color-mix(in srgb, #4f46e5 13%, transparent);
    --malam-pill-bd: color-mix(in srgb, #4f46e5 34%, transparent);
    --malam-pill-ink: #3730a3;
    --off-pill-bg: color-mix(in srgb, var(--muted) 10%, transparent);
    --off-pill-bd: color-mix(in srgb, var(--muted) 26%, transparent);
    --off-pill-ink: var(--muted);

    max-width: 1100px;
    margin: 0 auto;
    padding: 16px;
    color: var(--ink);
  }

  :global(:root[data-tema='gelap']) .publik {
    --pagi-pill-ink: #fcd34d;
    --malam-pill-bg: color-mix(in srgb, #6366f1 18%, transparent);
    --malam-pill-bd: color-mix(in srgb, #818cf8 38%, transparent);
    --malam-pill-ink: #a5b4fc;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-tema='terang'])) .publik {
      --pagi-pill-ink: #fcd34d;
      --malam-pill-bg: color-mix(in srgb, #6366f1 18%, transparent);
      --malam-pill-bd: color-mix(in srgb, #818cf8 38%, transparent);
      --malam-pill-ink: #a5b4fc;
    }
  }

  header {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    border-bottom: 1px solid var(--line);
    padding: 12px 0;
    margin-bottom: 10px;
    background: var(--bg);
  }

  .kanan-publik {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  h1 {
    font-size: 24px;
    margin: 0;
  }

  .subbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    margin-bottom: 16px;
  }

  .nav-minggu-grup {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .subjudul {
    color: var(--muted);
    margin: 0;
    font-size: 15px;
  }

  .nav-minggu {
    min-height: 32px;
    min-width: 32px;
    padding: 0 8px;
    background: var(--surface);
    border: 1px solid var(--control);
    border-radius: 3px;
    color: var(--ink);
    font-size: 16px;
    line-height: 1;
    transition: background-color 150ms ease, border-color 150ms ease;
  }

  .nav-minggu:hover:not(:disabled) {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  }

  .reset-minggu {
    min-height: 32px;
    padding: 2px 10px;
    background: var(--surface);
    border: 1px solid var(--control);
    border-radius: 3px;
    color: var(--accent);
    font-size: 12px;
    font-weight: 600;
  }

  .info-jam {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
  }

  .login {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 8px 14px;
    background: var(--accent);
    color: #fff;
    text-decoration: none;
    border: 1px solid var(--accent);
    border-radius: 3px;
    font-weight: 600;
  }

  .hari {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  section {
    border: 1px solid var(--line);
    background: var(--surface);
    border-radius: 4px;
    padding: 12px;
    transition: border-color 150ms ease, background-color 150ms ease;
  }

  section:hover {
    border-color: color-mix(in srgb, var(--control) 65%, var(--line));
  }

  section.berlangsung {
    border-color: var(--accent);
    border-left: 3px solid var(--accent);
  }

  .ringkasan-minggu {
    display: flex;
    flex-direction: column;
  }

  .label-hari {
    display: inline-block;
    margin-left: 6px;
    padding: 2px 6px;
    background: var(--accent);
    color: #fff;
    border-radius: 3px;
    font-size: 11px;
    text-transform: none;
    vertical-align: middle;
  }

  h2 {
    font-size: 16px;
    margin: 0 0 8px;
    text-transform: capitalize;
  }

  small {
    display: block;
    color: var(--muted);
    font-weight: 400;
    font-size: 12px;
    text-transform: none;
  }

  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  li {
    border-top: 1px solid var(--line);
  }

  .baris-nama {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    min-height: 36px;
    padding: 6px 6px;
    margin: 0;
    background: transparent;
    border: 0;
    border-radius: 3px;
    color: inherit;
    font: inherit;
    text-align: left;
    transition: background-color 150ms ease, opacity 150ms ease;
  }

  .baris-nama:hover {
    background: color-mix(in srgb, var(--accent) 7%, transparent);
  }

  .baris-nama.disorot {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
  }

  .baris-nama.disorot .nama-teks {
    font-weight: 600;
    color: var(--accent);
  }

  .baris-nama.redup {
    opacity: 0.36;
  }

  .nama-teks {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pill-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .live-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #16a34a;
    box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.5);
    animation: live-pulse 2.2s ease-in-out infinite;
  }

  @keyframes live-pulse {
    0%,
    100% {
      opacity: 1;
      box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.45);
    }
    50% {
      opacity: 0.7;
      box-shadow: 0 0 0 5px rgba(22, 163, 74, 0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .live-dot {
      animation: none;
    }
  }

  .pill {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
    line-height: 1.35;
  }

  .pill.pagi {
    background: var(--pagi-pill-bg);
    border: 1px solid var(--pagi-pill-bd);
    color: var(--pagi-pill-ink);
  }

  .pill.malam {
    background: var(--malam-pill-bg);
    border: 1px solid var(--malam-pill-bd);
    color: var(--malam-pill-ink);
  }

  .pill.off {
    background: var(--off-pill-bg);
    border: 1px solid var(--off-pill-bd);
    color: var(--off-pill-ink);
  }

  .pill.cuti,
  .pill.izin,
  .pill.sakit {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent);
    color: var(--danger);
  }

  .tugas-aktif {
    padding: 8px 10px;
    margin-bottom: 8px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--accent) 8%, transparent);
    border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
  }

  .tugas-label {
    display: block;
    font-size: 11px;
    font-weight: 600;
    color: var(--accent);
    margin-bottom: 2px;
  }

  .tugas-nama {
    margin: 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
  }

  .rekap-angka {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }

  .cnt {
    padding: 1px 5px;
    border-radius: 3px;
  }

  .pagi-cnt {
    background: var(--pagi-pill-bg);
    color: var(--pagi-pill-ink);
  }

  .malam-cnt {
    background: var(--malam-pill-bg);
    color: var(--malam-pill-ink);
  }

  .off-cnt {
    background: var(--off-pill-bg);
    color: var(--off-pill-ink);
  }

  .pesan {
    color: var(--muted);
  }

  .galat {
    color: var(--danger);
  }

  .galat button {
    min-height: 36px;
    padding: 4px 10px;
    margin-left: 8px;
  }

  @media (max-width: 900px) {
    .hari {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (max-width: 600px) {
    .publik {
      padding: 16px 12px;
    }

    .hari {
      grid-template-columns: 1fr;
    }

    .ringkasan-minggu {
      display: none;
    }

    h1 {
      font-size: 21px;
    }

    section {
      padding: 10px;
    }
  }
</style>
