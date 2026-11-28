<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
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
  let akunTerbuka = $state(false);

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
    <header class="bilah">
      <a class="judul" href="/jadwal">Jadwal Shift</a>
      <button
        class="akun-toggle"
        type="button"
        aria-expanded={akunTerbuka}
        aria-controls="akun-menu"
        aria-label="Buka menu akun"
        onclick={() => (akunTerbuka = !akunTerbuka)}
      >
        <span></span><span></span><span></span>
      </button>
      <span id="akun-menu" class:terbuka={akunTerbuka} class="aku">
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
      </span>
    </header>

    <button
      class="menu-toggle"
      type="button"
      aria-expanded={menuTerbuka}
      aria-controls="navigasi-utama"
      aria-label="Buka navigasi"
      onclick={() => (menuTerbuka = !menuTerbuka)}
    >
      <span></span><span></span><span></span>
    </button>

    <nav id="navigasi-utama" class:terbuka={menuTerbuka} class="nav" aria-label="Navigasi utama">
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

    <main class:jadwal={page.url.pathname.startsWith('/jadwal')} class="isi">
      {@render children()}
    </main>
  </div>
{/if}

<style>
  .shell {
    height: 100vh;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .isi {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: auto;
  }

  .isi.jadwal {
    overflow: hidden;
  }

  .bilah {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    border-bottom: 1px solid var(--line);
    padding: 8px 16px;
    background: var(--surface);
  }

  .judul {
    color: var(--ink);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }

  .akun-toggle {
    display: none;
  }

  .aku {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px 10px;
    color: var(--muted);
    margin-left: auto;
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
    border-radius: 3px;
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

  .menu-toggle {
    display: none;
  }

  .nav {
    display: flex;
    flex-shrink: 0;
    gap: 4px;
    padding: 0 16px;
    border-bottom: 1px solid var(--line);
    background: var(--surface);
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .nav::-webkit-scrollbar {
    display: none;
  }

  .nav a {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    min-height: 44px;
    padding: 0 12px;
    color: var(--muted);
    text-decoration: none;
    border-bottom: 2px solid transparent;
    white-space: nowrap;
  }

  .nav a.aktif {
    color: var(--ink);
    border-bottom-color: var(--accent);
    font-weight: 600;
  }

  .badge-nav {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    margin-left: 6px;
    border-radius: 999px;
    background: var(--danger);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
  }

  @media (max-width: 640px) {
    .isi.jadwal {
      overflow: auto;
    }

    .bilah {
      padding: 8px 12px;
    }

    .akun-toggle {
      display: grid;
      gap: 4px;
      width: 44px;
      min-height: 44px;
      padding: 10px;
      border: 1px solid var(--control);
      border-radius: 3px;
      background: var(--surface);
    }

    .akun-toggle span {
      height: 2px;
      background: var(--ink);
    }

    .aku {
      display: none;
      width: 100%;
      margin-left: 0;
    }

    .aku.terbuka {
      display: flex;
    }

    .menu-toggle {
      display: grid;
      gap: 4px;
      width: 44px;
      min-height: 44px;
      padding: 10px;
      border: 1px solid var(--control);
      border-radius: 3px;
      background: var(--surface);
    }

    .menu-toggle span {
      height: 2px;
      background: var(--ink);
    }

    .nav {
      display: none;
      padding: 0;
    }

    .nav.terbuka {
      display: flex;
      width: 100%;
      flex-direction: column;
      align-items: stretch;
    }

    .nav a {
      padding: 0 10px;
      font-size: 14px;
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
