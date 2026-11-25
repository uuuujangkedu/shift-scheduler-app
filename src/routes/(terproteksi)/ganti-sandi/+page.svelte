<script lang="ts">
  import { goto } from '$app/navigation';
  import { supabase } from '$lib/supabase';

  let sandi1 = $state('');
  let sandi2 = $state('');
  let galat = $state('');
  let memuat = $state(false);

  async function simpan(e: SubmitEvent) {
    e.preventDefault();
    galat = '';

    if (sandi1.length < 8) {
      galat = 'Sandi minimal 8 karakter.';
      return;
    }

    if (sandi1 !== sandi2) {
      galat = 'Ulangi sandi tidak sama.';
      return;
    }

    memuat = true;
    const { error } = await supabase.auth.updateUser({ password: sandi1 });

    if (error) {
      memuat = false;
      galat = 'Gagal menyimpan sandi. Coba lagi.';
      return;
    }

    await supabase.rpc('selesai_ganti_sandi');
    memuat = false;
    await goto('/jadwal');
  }
</script>

<main class="ganti">
  <h2>Ganti sandi</h2>
  <p>Sandi sementara harus diganti sebelum memakai aplikasi.</p>

  <form onsubmit={simpan}>
    <label>
      Sandi baru
      <input bind:value={sandi1} type="password" autocomplete="new-password" required />
    </label>

    <label>
      Ulangi sandi baru
      <input bind:value={sandi2} type="password" autocomplete="new-password" required />
    </label>

    {#if galat}
      <p class="galat">{galat}</p>
    {/if}

    <button type="submit" disabled={memuat}>{memuat ? 'Menyimpan...' : 'Simpan'}</button>
  </form>
</main>

<style>
  .ganti {
    max-width: 360px;
    margin: 0 auto;
    padding: 24px 16px;
  }

  p {
    color: var(--muted);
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
