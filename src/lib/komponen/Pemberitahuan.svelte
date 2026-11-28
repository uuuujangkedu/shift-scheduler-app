<script lang="ts">
  import { goto } from '$app/navigation';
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

  function tujuanNotif(n: Notifikasi): string | null {
    if (n.tautan && n.tautan.startsWith('/')) return n.tautan;
    if (n.jenis === 'jadwal') return '/jadwal';
    if (n.jenis === 'absen') return '/absen';
    if (n.jenis === 'tukar') return '/tukar';
    if (n.jenis === 'profil') return '/riwayat?tabel=profiles';
    return null;
  }

  function warnaJenis(jenis: string): string {
    if (jenis === 'jadwal') return 'var(--accent)';
    if (jenis === 'absen') return 'var(--absen-ink)';
    if (jenis === 'tukar') return '#059669';
    if (jenis === 'profil') return '#7c3aed';
    return 'var(--muted)';
  }

  function labelJenis(jenis: string): string {
    if (jenis === 'jadwal') return 'Jadwal';
    if (jenis === 'absen') return 'Absen';
    if (jenis === 'tukar') return 'Tukar';
    if (jenis === 'profil') return 'Profil';
    return jenis;
  }

  function labelTujuan(tujuan: string): string {
    if (tujuan.startsWith('/jadwal')) return 'Lihat Jadwal';
    if (tujuan.startsWith('/absen')) return 'Lihat Absen';
    if (tujuan.startsWith('/tukar')) return 'Lihat Tukar Shift';
    if (tujuan.startsWith('/riwayat')) return 'Lihat Riwayat';
    return 'Buka Halaman';
  }

  async function bukaTujuan(n: Notifikasi, tujuan: string) {
    void dibaca(n);
    el?.close();
    await goto(tujuan);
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
        {@const tujuan = tujuanNotif(n)}
        <li
          class:baru={!n.dibaca_pada}
          class="item"
          style="border-left-color: {warnaJenis(n.jenis)};"
        >
          <div class="info">
            <div class="baris-atas">
              <span class="chip-jenis" style="--jenis-warna: {warnaJenis(n.jenis)};"
                >{labelJenis(n.jenis)}</span
              >
              <span class="judul">{n.judul}</span>
            </div>
            {#if n.isi}<span class="isi">{n.isi}</span>{/if}
            <span class="waktu">
              {tampilWaktu(n.dibuat_pada)}{#if !n.dibaca_pada} · Belum dibaca{/if}
            </span>
          </div>
          <div class="aksi-item">
            {#if !n.dibaca_pada}
              <button type="button" class="tombol-kecil sekunder" onclick={() => dibaca(n)}>
                Tandai dibaca
              </button>
            {/if}
            {#if tujuan}
              <button type="button" class="tombol-kecil" onclick={() => bukaTujuan(n, tujuan)}>
                {labelTujuan(tujuan)} →
              </button>
            {/if}
          </div>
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
    border-radius: var(--r);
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

  .item + .item {
    border-top: 1px solid var(--line);
  }

  .item {
    display: grid;
    gap: 8px;
    padding: 10px 16px;
    padding-left: 13px;
    border-left: 3px solid var(--line);
    color: var(--ink);
  }

  .info {
    display: grid;
    gap: 4px;
  }

  .baris-atas {
    display: flex;
    align-items: baseline;
    gap: 7px;
    flex-wrap: wrap;
  }

  .chip-jenis {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 1px 7px;
    border-radius: var(--r-pil);
    border: 1px solid var(--jenis-warna);
    color: var(--jenis-warna);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .aksi-item {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .tombol-kecil {
    font-size: 12px;
    padding: 4px 10px;
    border-radius: var(--r-kecil);
    border: 1px solid var(--accent-solid);
    background: var(--accent-solid);
    color: #fff;
    font-weight: 600;
    cursor: pointer;
  }

  .tombol-kecil.sekunder {
    background: var(--surface);
    color: var(--ink);
    border-color: var(--line);
    font-weight: 400;
  }

  li.baru.item {
    background: color-mix(in srgb, var(--surface) 90%, var(--accent) 10%);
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
