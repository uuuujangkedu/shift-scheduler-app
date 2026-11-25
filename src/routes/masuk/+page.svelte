<script lang="ts">
  import { PUBLIC_EMAIL_DOMAIN } from '$env/static/public';
  import { goto } from '$app/navigation';
  import { supabase } from '$lib/supabase';

  let username = $state('');
  let sandi = $state('');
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
  <h1>Jadwal Shift</h1>

  <p class="publik"><a href="/publik">Lihat jadwal minggu ini tanpa login</a></p>

  <form onsubmit={masuk}>
    <label>
      Username
      <input bind:value={username} name="username" autocomplete="username" required />
    </label>

    <label>
      Sandi
      <input
        bind:value={sandi}
        name="sandi"
        type="password"
        autocomplete="current-password"
        required
      />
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

  form {
    display: grid;
    gap: 12px;
  }

  label {
    display: grid;
    gap: 4px;
    color: var(--muted);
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
