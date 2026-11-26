<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { RealtimeChannel } from '@supabase/supabase-js';
  import {
    langgananNotifikasi,
    muatNotifikasi,
    tandaiDibaca,
    tandaiSemuaDibaca,
    type Notifikasi
  } from '$lib/notifikasi';
  import { tampilWaktu } from '$lib/tanggal';

  let { saya }: { saya: string } = $props();

  let daftar = $state<Notifikasi[]>([]);
  let belumDibaca = $state(0);
  let memuat = $state(true);
  let galat = $state('');
  let el = $state<HTMLDialogElement>();
  let saluran: RealtimeChannel | undefined;

  async function muat() {
    memuat = true;
    galat = '';
    try {
      const hasil = await muatNotifikasi();
      daftar = hasil.daftar;
      belumDibaca = hasil.belumDibaca;
    } catch {
      galat = 'Gagal memuat pemberitahuan.';
    }
    memuat = false;
  }

  onMount(async () => {
    await muat();
    saluran = langgananNotifikasi(saya, (n) => {
      daftar = [n, ...daftar];
      if (!n.dibaca_pada) belumDibaca++;
    });
  });

  onDestroy(() => {
    saluran?.unsubscribe();
  });

  async function dibaca(n: Notifikasi) {
    if (n.dibaca_pada) return;
    const sekarang = new Date().toISOString();
    daftar = daftar.map((x) => (x.id === n.id ? { ...x, dibaca_pada: sekarang } : x));
    belumDibaca = Math.max(0, belumDibaca - 1);
    try {
      await tandaiDibaca(n.id);
    } catch {
      await muat();
    }
  }

  async function semuaDibaca() {
    try {
      await tandaiSemuaDibaca();
      const sekarang = new Date().toISOString();
      daftar = daftar.map((x) => ({ ...x, dibaca_pada: x.dibaca_pada ?? sekarang }));
      belumDibaca = 0;
    } catch {
      galat = 'Gagal menandai. Coba lagi.';
    }
  }
</script>

<button class="tautan" onclick={() => el?.showModal()}>
  Pemberitahuan{belumDibaca > 0 ? ` (${belumDibaca})` : ''}
</button>

<dialog bind:this={el} aria-labelledby="judul-notif">
  <div class="kepala">
    <h2 id="judul-notif">Pemberitahuan</h2>
    <div class="aksi-kepala">
      {#if daftar.length > 0}
        <button class="tautan" onclick={semuaDibaca} disabled={belumDibaca === 0}>
          Tandai semua dibaca
        </button>
      {/if}
      <button class="tautan" onclick={() => el?.close()}>Tutup</button>
    </div>
  </div>

  {#if memuat}
    <p class="pesan">Memuat...</p>
  {:else if galat}
    <p class="pesan">
      {galat}
      <button onclick={muat}>Coba lagi</button>
    </p>
  {:else if daftar.length === 0}
    <p class="pesan">Belum ada pemberitahuan.</p>
  {:else}
    <ul>
      {#each daftar as n (n.id)}
        <li class:baru={!n.dibaca_pada}>
          <button class="baris" onclick={() => dibaca(n)}>
            <span class="judul">{n.judul}</span>
            {#if n.isi}<span class="isi">{n.isi}</span>{/if}
            <span class="waktu">
              {tampilWaktu(n.dibuat_pada)}{#if !n.dibaca_pada} · Belum dibaca{/if}
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</dialog>

<style>
  .tautan {
    background: none;
    border: 0;
    color: var(--accent);
    padding: 4px;
  }

  dialog {
    width: min(26rem, calc(100vw - 32px));
    max-height: min(32rem, calc(100dvh - 32px));
    border: 1px solid var(--control);
    border-radius: 4px;
    padding: 0;
    background: var(--surface);
    color: var(--ink);
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 0.4);
  }

  .kepala {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--line);
    position: sticky;
    top: 0;
    background: var(--surface);
  }

  .aksi-kepala {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .aksi-kepala .tautan:disabled {
    color: var(--muted);
    opacity: 0.6;
    cursor: default;
  }

  h2 {
    margin: 0;
    font-size: 17px;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li + li .baris {
    border-top: 1px solid var(--line);
  }

  .baris {
    display: grid;
    gap: 2px;
    width: 100%;
    padding: 10px 16px;
    background: none;
    border: 0;
    border-radius: 0;
    text-align: left;
    color: var(--ink);
    cursor: pointer;
  }

  li.baru .baris {
    border-left: 3px solid var(--accent);
  }

  .judul {
    font-weight: 600;
  }

  .isi {
    color: var(--muted);
  }

  .waktu {
    color: var(--muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .pesan {
    padding: 12px 16px;
    color: var(--muted);
  }

  .pesan button {
    margin-left: 8px;
  }
</style>
