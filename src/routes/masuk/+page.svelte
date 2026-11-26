<script lang="ts">
  import { PUBLIC_EMAIL_DOMAIN } from '$env/static/public';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import TombolTema from '$lib/komponen/TombolTema.svelte';
  import { catatAktivitas } from '$lib/sesi';
  import { supabase } from '$lib/supabase';

  let username = $state('');
  let sandi = $state('');
  let tampilkanSandi = $state(false);
  let galat = $state('');
  let memuat = $state(false);

  onMount(() => {
    if (page.url.searchParams.get('kedaluwarsa') === '1') {
      galat = 'Sesi berakhir karena tidak aktif selama 7 hari. Silakan masuk kembali.';
    }
  });

  async function masuk(e: SubmitEvent) {
    e.preventDefault();
    galat = '';
    memuat = true;

    const email = `${username.trim().toLowerCase()}@${PUBLIC_EMAIL_DOMAIN}`;
    const { data: masukData, error } = await supabase.auth.signInWithPassword({ email, password: sandi });

    if (error || !masukData.user) {
      memuat = false;
      // Username salah dan sandi salah sengaja tidak dibedakan.
      galat = 'Username atau sandi salah.';
      return;
    }

    const { data: profil } = await supabase
      .from('profiles')
      .select('aktif')
      .eq('id', masukData.user.id)
      .maybeSingle();

    if (!profil || !profil.aktif) {
      await supabase.auth.signOut();
      memuat = false;
      galat = 'Akun tidak aktif.';
      return;
    }

    catatAktivitas();
    memuat = false;
    await goto('/jadwal');
  }
</script>

<!-- From Uiverse.io by themrsami - https://uiverse.io/themrsami/happy-dingo-51
MIT License, Copyright (c) themrsami (themrsami) -->
<!-- From Uiverse.io by Jedi-hongbin - https://uiverse.io/Jedi-hongbin/modern-sloth-8
MIT License, Copyright (c) Jedi-hongbin (hongbin) -->
<main class="masuk">
  <div class="atas-masuk">
    <a class="tombol-kembali" href="/" aria-label="Kembali ke jadwal">
      <svg height="16" width="16" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M874.690416 495.52477c0 11.2973-9.168824 20.466124-20.466124 20.466124l-604.773963 0 188.083679 188.083679c7.992021 7.992021 7.992021 20.947078 0 28.939099-4.001127 3.990894-9.240455 5.996574-14.46955 5.996574-5.239328 0-10.478655-1.995447-14.479783-5.996574l-223.00912-223.00912c-3.837398-3.837398-5.996574-9.046027-5.996574-14.46955 0-5.433756 2.159176-10.632151 5.996574-14.46955l223.019353-223.029586c7.992021-7.992021 20.957311-7.992021 28.949332 0 7.992021 8.002254 7.992021 20.957311 0 28.949332l-188.073446 188.073446 604.753497 0C865.521592 475.058646 874.690416 484.217237 874.690416 495.52477z"></path></svg>
      <span>Kembali</span>
    </a>
    <TombolTema />
  </div>
  <h1>Jadwal Shift</h1>

  <form onsubmit={masuk}>
    <label>
      Username
      <input bind:value={username} name="username" autocomplete="username" required />
    </label>

    <label>
      Sandi
      <span class="bungkus-sandi">
        <input
          bind:value={sandi}
          name="sandi"
          type={tampilkanSandi ? 'text' : 'password'}
          autocomplete="current-password"
          required
        />
        <button
          class="lihat-sandi"
          type="button"
          aria-label={tampilkanSandi ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
          title={tampilkanSandi ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
          onclick={() => (tampilkanSandi = !tampilkanSandi)}
        >
          {#if tampilkanSandi}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /><path d="m4 4 16 16" /></svg>
          {:else}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></svg>
          {/if}
        </button>
      </span>
    </label>

    {#if galat}
      <p class="galat">{galat}</p>
    {/if}

    <button type="submit" disabled={memuat}>{memuat ? 'Memuat...' : 'Masuk'}</button>
  </form>
</main>

<style>
  .masuk {
    box-sizing: border-box;
    width: min(100%, 392px);
    min-height: 100dvh;
    margin: 0 auto;
    padding: 24px 16px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .atas-masuk {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 16px;
  }

  .tombol-kembali {
    display: inline-flex;
    min-height: 44px;
    padding: 0 12px;
    gap: 8px;
    align-items: center;
    justify-content: center;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--control);
    border-radius: 3px;
    text-decoration: none;
    transition: background-color 150ms ease, border-color 150ms ease;
    cursor: pointer;
  }

  .tombol-kembali > svg {
    width: 16px;
    height: 16px;
    fill: currentColor;
    stroke: none;
    transition: transform 150ms ease;
  }

  .tombol-kembali:hover > svg {
    transform: translateX(-3px);
  }

  .tombol-kembali:hover {
    border-color: var(--ink);
  }

  form {
    display: grid;
    gap: 12px;
    padding: 24px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 3px;
  }

  label {
    display: grid;
    gap: 4px;
    color: var(--muted);
  }

  .bungkus-sandi {
    position: relative;
    display: block;
  }

  .bungkus-sandi input {
    width: 100%;
    box-sizing: border-box;
    padding-right: 42px;
  }

  .lihat-sandi {
    position: absolute;
    top: 50%;
    right: 4px;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 6px;
    background: none;
    border: 0;
    color: var(--muted);
  }

  .lihat-sandi:hover,
  .lihat-sandi:focus-visible {
    color: var(--ink);
  }

  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }

  input {
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    padding: 10px;
    transition: border-color 150ms ease;
  }

  input:focus {
    border-color: var(--accent);
  }

  .galat {
    margin: 0;
    color: var(--danger);
  }

  form > button {
    background: linear-gradient(90deg, #6366f1, var(--accent));
    color: #fff;
    border: 0;
    border-radius: 6px;
    font-weight: 700;
    padding: 10px 16px;
    margin-top: 4px;
    transition: filter 150ms ease, transform 150ms ease;
  }

  form > button:hover:not(:disabled) {
    filter: brightness(1.08);
    transform: translateY(-1px);
  }

  form > button:disabled {
    cursor: wait;
    opacity: 0.7;
  }
</style>
