<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, setContext, type Snippet } from 'svelte';
  import Pemberitahuan from '$lib/komponen/Pemberitahuan.svelte';
  import TombolTema from '$lib/komponen/TombolTema.svelte';
  import { catatAktivitas, hapusAktivitas, sudahKedaluwarsa } from '$lib/sesi';
  import { supabase } from '$lib/supabase';

  let { children } = $props();

  let siap = $state(false);
  let galat = $state('');
  let nama = $state('');
  let peran = $state('');
  let subPeran = $state<string | null>(null);
  let saya = $state('');
  let sapaan = $state('Selamat datang');
  let jumlahTukarPending = $state(0);
  let menuTerbuka = $state(false);
  let atasEl = $state<HTMLElement>();
  let ringkasanMobile = $state<Snippet | null>(null);

  setContext('ringkasan-mobile', (isi: Snippet | null) => (ringkasanMobile = isi));

  // Tinggi bilah atas untuk header tabel/hari yang menempel di bawahnya.
  $effect(() => {
    if (!atasEl) return;
    const atur = () =>
      document.documentElement.style.setProperty('--tinggi-atas', `${atasEl!.offsetHeight}px`);
    atur();
    const pengamat = new ResizeObserver(atur);
    pengamat.observe(atasEl);
    return () => pengamat.disconnect();
  });

  // Tutup menu setiap kali pindah halaman.
  $effect(() => {
    page.url.pathname;
    menuTerbuka = false;
  });

  function keJadwal(e: MouseEvent) {
    if (!page.url.pathname.startsWith('/jadwal')) return;
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('jadwal-ulang'));
    menuTerbuka = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function tekanTombol(e: KeyboardEvent) {
    if (e.key === 'Escape') menuTerbuka = false;
  }

  async function muatTukarPending() {
    if (peran !== 'admin' && peran !== 'supervisor') {
      jumlahTukarPending = 0;
      return;
    }
    const { count } = await supabase
      .from('tukar_shift')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'menunggu')
      .eq('disetujui_rekan', true);
    jumlahTukarPending = count ?? 0;
  }

  function kapital(teks: string): string {
    return teks ? teks[0].toUpperCase() + teks.slice(1) : '';
  }

  const labelPeran = $derived(
    subPeran
      ? `${kapital(peran)} · ${kapital(subPeran)}`
      : kapital(peran)
  );

  async function muat() {
    galat = '';

    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      hapusAktivitas();
      await goto('/masuk');
      return;
    }

    if (sudahKedaluwarsa()) {
      hapusAktivitas();
      await supabase.auth.signOut();
      await goto('/masuk?kedaluwarsa=1');
      return;
    }

    const { data: profil, error } = await supabase
      .from('profiles')
      .select('nama, peran, sub_peran, aktif, wajib_ganti_sandi')
      .eq('id', data.session.user.id)
      .maybeSingle();

    if (error) {
      galat = 'Gagal memuat data pengguna.';
      return;
    }

    if (!profil || !profil.aktif) {
      await supabase.auth.signOut();
      await goto('/masuk');
      return;
    }

    if (profil.wajib_ganti_sandi && page.url.pathname !== '/ganti-sandi') {
      await goto('/ganti-sandi');
    }

    if (profil.peran !== 'admin' && page.url.pathname.startsWith('/kelola')) {
      await goto('/jadwal');
      return;
    }

    nama = profil.nama;
    peran = profil.peran;
    subPeran = profil.sub_peran ?? null;
    saya = data.session.user.id;
    try {
      const kunci = `pernah-masuk-${saya}`;
      if (localStorage.getItem(kunci)) {
        sapaan = 'Selamat datang kembali';
      } else {
        sapaan = 'Selamat datang';
        localStorage.setItem(kunci, '1');
      }
    } catch {
      sapaan = 'Selamat datang';
    }
    catatAktivitas();
    siap = true;
    void muatTukarPending();
  }

  async function keluar() {
    siap = false;
    hapusAktivitas();
    await supabase.auth.signOut();
    await goto('/masuk');
  }

  onMount(() => {
    void muat();
    let terakhirCatat = 0;

    const segarkanAktivitas = () => {
      if (document.visibilityState === 'visible' && sudahKedaluwarsa()) {
        siap = false;
        hapusAktivitas();
        void supabase.auth.signOut().then(() => goto('/masuk?kedaluwarsa=1'));
        return;
      }
      const sekarang = Date.now();
      if (sekarang - terakhirCatat >= 60_000) {
        terakhirCatat = sekarang;
        catatAktivitas(sekarang);
      }
    };

    window.addEventListener('pointerdown', segarkanAktivitas);
    window.addEventListener('keydown', segarkanAktivitas);
    document.addEventListener('visibilitychange', segarkanAktivitas);

    const perbaruiNama = (e: Event) => {
      const detail = (e as CustomEvent<{ nama?: string }>).detail;
      if (detail?.nama) nama = detail.nama;
    };
    window.addEventListener('profil-diubah', perbaruiNama);

    const { data: langganan } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        siap = false;
        hapusAktivitas();
        if (!page.url.pathname.startsWith('/masuk')) {
          void goto('/masuk');
        }
      }
    });

    const saluranTukar = supabase
      .channel('nav-tukar-pending')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tukar_shift' }, () => {
        void muatTukarPending();
      })
      .subscribe();

    return () => {
      window.removeEventListener('pointerdown', segarkanAktivitas);
      window.removeEventListener('keydown', segarkanAktivitas);
      document.removeEventListener('visibilitychange', segarkanAktivitas);
      window.removeEventListener('profil-diubah', perbaruiNama);
      langganan.subscription.unsubscribe();
      void saluranTukar.unsubscribe();
    };
  });
</script>

{#if galat}
  <p class="pesan">
    {galat}
    <button onclick={muat}>Coba lagi</button>
  </p>
{:else if !siap}
  <p class="pesan">Memuat...</p>
{:else}
  <div class="shell">
    <div class="atas" bind:this={atasEl}>
      <header class="bilah">
        <a class="judul" href="/jadwal" onclick={keJadwal}>Jadwal Shift</a>

        <div class="alat">
          <a class="ikon-profil" href="/profil" aria-label="Profil saya" title="Profil">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="3.5" />
              <path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />
            </svg>
            <span class="titik" aria-hidden="true"></span>
          </a>

          <button
            class="menu-toggle"
            type="button"
            aria-expanded={menuTerbuka}
            aria-controls="navigasi-utama"
            onclick={() => (menuTerbuka = !menuTerbuka)}
          >
            Menu
            <svg class="chev" class:putar={menuTerbuka} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </header>

      <div id="navigasi-utama" class:terbuka={menuTerbuka} class="menu-panel">
        <nav class="nav" aria-label="Navigasi utama">
          <a href="/jadwal" class:aktif={page.url.pathname.startsWith('/jadwal')} aria-current={page.url.pathname.startsWith('/jadwal') ? 'page' : undefined}>Jadwal</a>
          <a href="/tukar" class:aktif={page.url.pathname.startsWith('/tukar')} aria-current={page.url.pathname.startsWith('/tukar') ? 'page' : undefined}>
            {peran === 'karyawan' ? 'Ajukan Tukar' : 'Persetujuan Tukar'}
            {#if (peran === 'admin' || peran === 'supervisor') && jumlahTukarPending > 0}
              <span class="badge-nav" aria-label={`${jumlahTukarPending} menunggu persetujuan`}>{jumlahTukarPending}</span>
            {/if}
          </a>
          <a href="/absen" class:aktif={page.url.pathname.startsWith('/absen')} aria-current={page.url.pathname.startsWith('/absen') ? 'page' : undefined}>Absen</a>
          <a href="/rekap" class:aktif={page.url.pathname.startsWith('/rekap')} aria-current={page.url.pathname.startsWith('/rekap') ? 'page' : undefined}>Rekap</a>
          {#if peran === 'admin' || peran === 'supervisor'}
            <a href="/riwayat" class:aktif={page.url.pathname.startsWith('/riwayat')} aria-current={page.url.pathname.startsWith('/riwayat') ? 'page' : undefined}>Riwayat</a>
          {/if}
          {#if peran === 'admin'}
            <a href="/kelola/pengguna" class:aktif={page.url.pathname.startsWith('/kelola')} aria-current={page.url.pathname.startsWith('/kelola') ? 'page' : undefined}>Kelola</a>
          {/if}
          <a href="/profil" class:aktif={page.url.pathname.startsWith('/profil')} aria-current={page.url.pathname.startsWith('/profil') ? 'page' : undefined}>Profil</a>
        </nav>

        {#if ringkasanMobile}
          <div class="ringkasan-mobile">
            {@render ringkasanMobile()}
          </div>
        {/if}

        <div class="aku">
          <TombolTema />
          <Pemberitahuan {saya} />
          <span class="identitas">
            <span class="sapaan">{sapaan},</span>
            <span class="nama-user">{nama}</span>
            {#if labelPeran}
              <span class="peran-badge">{labelPeran}</span>
            {/if}
          </span>
          <button class="tautan" onclick={keluar}>Keluar</button>
        </div>
      </div>
    </div>

    <main class="isi">
      {@render children()}
    </main>
  </div>
{/if}

<svelte:window onkeydown={tekanTombol} />

<style>
  .shell {
    min-height: 100dvh;
  }

  /* Bilah atas + menu menempel; isi halaman menggulir penuh. */
  .atas {
    position: sticky;
    top: 0;
    z-index: 40;
  }

  .bilah {
    display: flex;
    align-items: center;
    gap: 8px;
    border-bottom: 1px solid var(--line);
    padding: 6px 16px;
    background: color-mix(in srgb, var(--surface) 82%, transparent);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
  }

  .judul {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--ink);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }

  .judul:hover {
    color: var(--accent);
  }

  .alat {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
  }

  .ikon-profil {
    position: relative;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: var(--r-kecil);
    color: var(--ink);
    text-decoration: none;
  }

  .ikon-profil:hover {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .ikon-profil svg {
    width: 21px;
    height: 21px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .ikon-profil .titik {
    position: absolute;
    top: 9px;
    right: 9px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px var(--surface);
  }

  .menu-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid var(--control);
    border-radius: var(--r-kecil);
    background: var(--surface);
    color: var(--ink);
    font-size: 14px;
    font-weight: 600;
  }

  .chev {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .chev.putar {
    transform: rotate(180deg);
  }

  .menu-panel {
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
  }

  .menu-toggle {
    display: none;
  }

  .nav {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 8px 12px;
  }

  .nav a {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--r-kecil);
    color: var(--muted);
    text-decoration: none;
    white-space: nowrap;
  }

  .nav a:hover {
    color: var(--ink);
    background: var(--bg);
  }

  .nav a.aktif {
    color: var(--ink);
    background: var(--accent-soft);
    font-weight: 600;
  }

  .aku {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-left: auto;
    padding: 8px 16px 8px 0;
    color: var(--muted);
  }

  .ringkasan-mobile {
    display: none;
  }

  .identitas {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 6px;
  }

  .sapaan {
    font-size: 13px;
    color: var(--muted);
    white-space: nowrap;
  }

  .nama-user {
    color: var(--ink);
    font-weight: 500;
  }

  .peran-badge {
    font-size: 12px;
    padding: 2px 8px;
    border-radius: var(--r-pil);
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--muted);
    white-space: nowrap;
  }

  .tautan {
    background: none;
    border: 0;
    color: var(--accent);
    padding: 4px;
  }

  .badge-nav {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    margin-left: 6px;
    border-radius: var(--r-pil);
    background: var(--danger);
    color: var(--bg);
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
  }

  .isi {
    display: block;
  }

  @media (max-width: 640px) {
    .bilah {
      padding: 6px 12px;
    }

    .menu-toggle {
      display: inline-flex;
    }

    .menu-panel {
      display: none;
      max-height: calc(100dvh - 56px);
      overflow-y: auto;
    }

    .menu-panel.terbuka {
      display: block;
    }

    .ringkasan-mobile {
      display: block;
    }

    .nav {
      padding: 8px;
    }

    .nav a {
      padding: 0 10px;
      font-size: 14px;
    }

    .aku {
      margin-left: 0;
      padding: 10px 12px 12px;
      border-top: 1px solid var(--line);
    }
  }

  .pesan {
    padding: 24px 16px;
    color: var(--muted);
  }

  .pesan button {
    margin-left: 8px;
  }
</style>
