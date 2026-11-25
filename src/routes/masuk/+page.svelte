<script lang="ts">
  import { PUBLIC_EMAIL_DOMAIN } from '$env/static/public';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabase';
  import { muatJadwalPublik, type JadwalPublik } from '$lib/jadwal-publik';
  import { tampilTanggal } from '$lib/tanggal';

  let jadwal = $state<JadwalPublik[]>([]);
  let jadwalGalat = $state('');
  let jadwalMemuat = $state(true);
  const hari = (tanggal: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(new Date(`${tanggal}T12:00:00`));
  async function muatJadwal() { try { jadwal = await muatJadwalPublik(); } catch { jadwalGalat = 'Jadwal belum dapat dimuat.'; } finally { jadwalMemuat = false; } }

  let username = $state('');
  let sandi = $state('');
  let galat = $state('');
  let memuat = $state(false);

  onMount(muatJadwal);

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

  <section class="jadwal-publik">
    <h2>Jadwal minggu ini</h2>
    {#if jadwalMemuat}<p>Memuat jadwal…</p>{:else if jadwalGalat}<p class="galat">{jadwalGalat}</p>{:else}<div class="hari">{#each [...new Set(jadwal.map((j) => j.tanggal))] as tanggal (tanggal)}<article><h3>{hari(tanggal)} <small>{tampilTanggal(tanggal)}</small></h3>{#each jadwal.filter((j) => j.tanggal === tanggal) as j (j.nama)}<div class="baris"><span>{j.nama}</span><strong class={j.status}>{j.status.toUpperCase()}</strong></div>{/each}</article>{/each}</div>{/if}
  </section>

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
  .masuk { max-width: 760px; margin: 0 auto; padding: 24px 16px; }
  .jadwal-publik { margin: 20px 0 28px; }
  .jadwal-publik h2 { font-size: 18px; }
  .hari { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  article { padding: 10px; border: 1px solid var(--line); background: var(--surface); border-radius: 3px; }
  h3 { margin: 0 0 6px; font-size: 14px; text-transform: capitalize; }
  small { display: block; color: var(--muted); font-weight: 400; }
  .baris { display: flex; justify-content: space-between; gap: 8px; padding: 6px 0; border-top: 1px solid var(--line); }
  strong { font-size: 12px; }
  .pagi { color: var(--pagi-ink); } .malam { color: var(--malam-ink); } .off { color: var(--off-ink); }
  .cuti, .izin, .sakit { color: var(--danger); }
  form { max-width: 360px; margin: 0 auto; }
  @media (max-width: 600px) { .masuk { padding: 16px 12px; } .hari { grid-template-columns: 1fr; } }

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
