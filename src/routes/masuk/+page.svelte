<script lang="ts">
  import { PUBLIC_EMAIL_DOMAIN } from '$env/static/public';
  import { goto } from '$app/navigation';
  import { supabase } from '$lib/supabase';

  let username = $state('');
  let sandi = $state('');
  let tampilkanSandi = $state(false);
  let galat = $state('');
  let memuat = $state(false);

  async function masuk(e: SubmitEvent) {
    e.preventDefault();
    galat = '';
    memuat = true;

    const email = `${username.trim().toLowerCase()}@${PUBLIC_EMAIL_DOMAIN}`;
    const { error } = await supabase.auth.signInWithPassword({ email, password: sandi });

    memuat = false;

    if (error) {
      // Username salah dan sandi salah sengaja tidak dibedakan.
      galat = 'Username atau sandi salah.';
      return;
    }

    await goto('/');
  }
</script>

<main class="masuk">
  <a class="kembali" href="/">← Kembali ke jadwal</a>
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
    max-width: 360px;
    margin: 0 auto;
    padding: 24px 16px;
  }

  .kembali {
    display: inline-block;
    margin-bottom: 16px;
    color: var(--accent);
  }

  form {
    display: grid;
    gap: 12px;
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
    padding: 8px 10px;
  }

  .galat {
    margin: 0;
    color: var(--danger);
  }

  button {
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    border-radius: 3px;
    font-weight: 600;
    padding: 8px 12px;
  }
</style>
