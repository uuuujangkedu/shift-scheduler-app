<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { supabase } from '$lib/supabase';
  import {
    labelAksi,
    labelTabel,
    muatRiwayat,
    ringkasanPerubahan,
    type BarisRiwayat
  } from '$lib/riwayat';
  import { tampilWaktu } from '$lib/tanggal';

  let memuat = $state(true);
  let galat = $state('');
  let peran = $state('');
  let daftar = $state<BarisRiwayat[]>([]);
  let profilMap = $state<Record<string, string>>({});
  let saringTabel = $state('semua');

  const pengelola = $derived(peran === 'admin' || peran === 'supervisor');

  const tabelTersedia = $derived(
    Array.from(new Set(daftar.map((d) => d.tabel))).sort((a, b) => a.localeCompare(b))
  );

  const daftarTampil = $derived(
    saringTabel === 'semua' ? daftar : daftar.filter((d) => d.tabel === saringTabel)
  );

  async function muat() {
    galat = '';
    memuat = true;
    try {
      const u = await supabase.auth.getUser();
      const saya = u.data.user?.id ?? '';

      const [profilSaya, semuaProfil] = await Promise.all([
        supabase.from('profiles').select('peran').eq('id', saya).single(),
        supabase.from('profiles').select('id, nama')
      ]);

      if (profilSaya.error) throw new Error('Gagal memuat peran pengguna.');
      peran = profilSaya.data?.peran ?? '';

      const peta: Record<string, string> = {};
      for (const p of semuaProfil.data ?? []) {
        peta[p.id] = p.nama;
      }
      profilMap = peta;

      if (peran === 'admin' || peran === 'supervisor') {
        daftar = await muatRiwayat(100);
        const paramTabel = page.url.searchParams.get('tabel');
        if (paramTabel && daftar.some((d) => d.tabel === paramTabel)) {
          saringTabel = paramTabel;
        }
      }
    } catch {
      galat = 'Gagal memuat riwayat perubahan.';
    } finally {
      memuat = false;
    }
  }

  onMount(muat);
</script>

<svelte:head><title>Riwayat — Jadwal Shift</title></svelte:head>

<div class="halaman">
  <div class="kepala">
    <h2>Riwayat perubahan</h2>
    {#if pengelola && !memuat}
      <label class="saring">
        Filter
        <select bind:value={saringTabel}>
          <option value="semua">Semua</option>
          {#each tabelTersedia as t (t)}
            <option value={t}>{labelTabel(t)}</option>
          {/each}
        </select>
      </label>
    {/if}
  </div>

  {#if galat}
    <p class="galat">{galat} <button type="button" onclick={muat}>Coba lagi</button></p>
  {:else if memuat}
    <p class="pesan">Memuat…</p>
  {:else if !pengelola}
    <p class="pesan">Halaman ini hanya untuk admin dan supervisor.</p>
  {:else if daftarTampil.length === 0}
    <p class="pesan">Belum ada riwayat perubahan.</p>
  {:else}
    <ul class="daftar">
      {#each daftarTampil as r (r.id)}
        <li class="item">
          <div class="baris-atas">
            <span class="waktu">{tampilWaktu(r.waktu)}</span>
            <strong>{r.oleh ? (profilMap[r.oleh] ?? r.oleh) : 'Sistem'}</strong>
            <span class="tag">{labelTabel(r.tabel)}</span>
            <span class="aksi aksi-{r.aksi.toLowerCase()}">{labelAksi(r.aksi)}</span>
          </div>
          <p class="ringkas">{ringkasanPerubahan(r.aksi, r.sebelum, r.sesudah, profilMap)}</p>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .halaman {
    max-width: 960px;
    padding: 16px;
  }

  .kepala {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
  }

  h2 {
    margin: 0;
    font-size: 18px;
  }

  .saring {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    color: var(--muted);
  }

  select {
    font: inherit;
    font-size: 16px;
    padding: 6px 10px;
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
  }

  .galat {
    color: var(--danger);
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .galat button {
    min-height: 44px;
    padding: 8px 12px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--control);
    border-radius: 3px;
    cursor: pointer;
  }

  .pesan {
    color: var(--muted);
  }

  .daftar {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .item {
    padding: 10px 0;
    border-bottom: 1px solid var(--line);
    display: grid;
    gap: 4px;
  }

  .baris-atas {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .waktu {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13px;
    color: var(--muted);
  }

  .tag,
  .aksi {
    font-size: 12px;
    padding: 2px 6px;
    border: 1px solid var(--line);
    border-radius: 3px;
  }

  .aksi-delete {
    color: var(--danger);
    border-color: var(--danger);
  }

  .aksi-insert {
    color: var(--accent);
    border-color: var(--accent);
  }

  .ringkas {
    margin: 0;
    font-size: 14px;
    color: var(--muted);
    word-break: break-word;
  }

  @media (max-width: 640px) {
    .halaman {
      padding: 12px;
      width: 100%;
      box-sizing: border-box;
    }

    .saring {
      width: 100%;
      justify-content: space-between;
    }

    .saring select {
      flex: 1;
      min-width: 0;
    }
  }
</style>
