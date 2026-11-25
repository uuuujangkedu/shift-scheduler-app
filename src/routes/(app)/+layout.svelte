<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabase';

  let { children } = $props();

  let siap = $state(false);
  let galat = $state('');
  let nama = $state('');

  async function muat() {
    galat = '';

    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      await goto('/masuk');
      return;
    }

    const { data: profil, error } = await supabase
      .from('profiles')
      .select('nama, aktif, wajib_ganti_sandi')
      .eq('id', data.session.user.id)
      .single();

    if (error) {
      galat = 'Gagal memuat data pengguna.';
      return;
    }

    if (!profil.aktif) {
      await supabase.auth.signOut();
      await goto('/masuk');
      return;
    }

    if (profil.wajib_ganti_sandi && page.url.pathname !== '/ganti-sandi') {
      await goto('/ganti-sandi');
    }

    nama = profil.nama;
    siap = true;
  }

  async function keluar() {
    await supabase.auth.signOut();
    await goto('/masuk');
  }

  onMount(muat);
</script>

{#if galat}
  <p class="pesan">
    {galat}
    <button onclick={muat}>Coba lagi</button>
  </p>
{:else if !siap}
  <p class="pesan">Memuat...</p>
{:else}
  <header class="bilah">
    <span class="judul">Jadwal Shift</span>
    <span class="aku">
      {nama}
      <button class="tautan" onclick={keluar}>Keluar</button>
    </span>
  </header>

  {@render children()}
{/if}

<style>
  .bilah {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 1px solid var(--line);
    padding: 8px 16px;
    background: var(--surface);
  }

  .judul {
    font-weight: 600;
  }

  .aku {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--muted);
  }

  .tautan {
    background: none;
    border: 0;
    color: var(--accent);
    padding: 4px;
  }

  .pesan {
    padding: 24px 16px;
    color: var(--muted);
  }

  .pesan button {
    margin-left: 8px;
  }
</style>
