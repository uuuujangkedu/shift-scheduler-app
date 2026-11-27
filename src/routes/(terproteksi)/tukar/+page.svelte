<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { RealtimeChannel } from '@supabase/supabase-js';
  import { supabase } from '$lib/supabase';
  import {
    ajukanTukar,
    batalkanTukar,
    jawabTukar,
    muatTukar,
    prosesTukar,
    type Tukar
  } from '$lib/tukar';
  import { tampilTanggal } from '$lib/tanggal';
  import { warnaUser } from '$lib/warna-user';

  let saya = $state('');
  let peran = $state('');
  let orang = $state<{ id: string; nama: string }[]>([]);
  let profilMap = $state<Record<string, string>>({});
  let profilPeranMap = $state<Record<string, string>>({});
  let catatanPilihan = $state<Record<number, string>>({});
  let daftar = $state<Tukar[]>([]);

  let t1 = $state('');
  let t2 = $state('');
  let rekan = $state('');
  let alasan = $state('');
  let galat = $state('');
  let kabar = $state('');

  let saluran: RealtimeChannel | undefined;
  let tundaMuat: ReturnType<typeof setTimeout> | undefined;

  async function segarkan() {
    try {
      daftar = await muatTukar();
    } catch {
      galat = 'Gagal memuat pengajuan tukar.';
    }
  }

  async function muat() {
    const u = await supabase.auth.getUser();
    saya = u.data.user?.id ?? '';

    const [profilSaya, semuaProfil] = await Promise.all([
      supabase.from('profiles').select('peran').eq('id', saya).single(),
      supabase.from('profiles').select('id, nama, peran, aktif').order('nama')
    ]);

    if (profilSaya.error) {
      galat = 'Gagal memuat peran pengguna.';
      return;
    }

    peran = String(profilSaya.data?.peran ?? '').toLowerCase();

    const peta: Record<string, string> = {};
    const petaPeran: Record<string, string> = {};
    const daftarRekan: { id: string; nama: string }[] = [];
    for (const p of semuaProfil.data ?? []) {
      peta[p.id] = p.nama;
      petaPeran[p.id] = p.peran;
      if (p.aktif && p.peran === 'karyawan' && p.id !== saya) {
        daftarRekan.push({ id: p.id, nama: p.nama });
      }
    }
    profilMap = peta;
    profilPeranMap = petaPeran;
    orang = daftarRekan;
    await segarkan();
  }

  async function kirim(e: SubmitEvent) {
    e.preventDefault();
    galat = '';
    kabar = '';
    try {
      await ajukanTukar(rekan, t1, t2 || null, alasan);
      kabar = 'Permintaan tukar dikirim.';
      t1 = '';
      t2 = '';
      rekan = '';
      alasan = '';
      await segarkan();
    } catch {
      galat = 'Gagal mengirim permintaan.';
    }
  }

  async function jawab(id: number, ok: boolean) {
    galat = '';
    try {
      await jawabTukar(id, ok);
      await segarkan();
    } catch {
      galat = 'Gagal menjawab permintaan.';
    }
  }

  async function batalkan(id: number) {
    if (!confirm('Batalkan pengajuan tukar ini?')) return;
    galat = '';
    try {
      await batalkanTukar(id);
      await segarkan();
    } catch {
      galat = 'Gagal membatalkan pengajuan.';
    }
  }

  async function proses(id: number, ok: boolean) {
    galat = '';
    try {
      await prosesTukar(id, ok, catatanPilihan[id] ?? '');
      catatanPilihan = { ...catatanPilihan, [id]: '' };
      await segarkan();
    } catch {
      galat = 'Gagal memproses permintaan.';
    }
  }

  function namaOrang(id: string): string {
    return profilMap[id] ?? id.slice(0, 8);
  }

  function formatAktor(id: string): string {
    const n = namaOrang(id);
    const pr = profilPeranMap[id];
    return pr ? `${n} (${pr[0].toUpperCase() + pr.slice(1)})` : n;
  }

  onMount(async () => {
    await muat();
    saluran = supabase
      .channel('tukar-shift-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tukar_shift' },
        () => {
          clearTimeout(tundaMuat);
          tundaMuat = setTimeout(() => void segarkan(), 250);
        }
      )
      .subscribe();
  });

  onDestroy(() => {
    clearTimeout(tundaMuat);
    saluran?.unsubscribe();
  });
</script>

<h2 class="judul">{peran === 'karyawan' ? 'Ajukan tukar shift' : 'Persetujuan tukar shift'}</h2>

{#if peran === 'karyawan'}
  <section>
    <h3>Ajukan tukar</h3>
    <form onsubmit={kirim}>
      <label>
        Dengan siapa
        <select bind:value={rekan} required>
          <option value="">Pilih orang…</option>
          {#each orang as o (o.id)}
            <option value={o.id}>{o.nama}</option>
          {/each}
        </select>
      </label>
      <label>
        Tanggal 1
        <input type="date" bind:value={t1} required />
      </label>
      <label>
        Tanggal 2 (opsional)
        <input type="date" bind:value={t2} />
      </label>
      <label>
        Alasan
        <input bind:value={alasan} maxlength="200" />
      </label>
      <button>Kirim</button>
    </form>
  </section>
{/if}

{#if galat}<p class="galat">{galat}</p>{/if}
{#if kabar}<p class="kabar">{kabar}</p>{/if}

<section>
  <h3>Pengajuan</h3>
  {#if daftar.length === 0}
    <p class="pesan">Belum ada pengajuan.</p>
  {:else}
    <ul>
      {#each daftar as d (d.id)}
        {@const warnaPemohon = warnaUser(d.pemohon_id)}
        {@const warnaRekan = warnaUser(d.rekan_id)}
        {@const terlibat = d.pemohon_id === saya || d.rekan_id === saya}
        <li
          class:milik-saya={terlibat}
          style="border-left-color: {warnaPemohon};"
        >
          <div class="info">
            <div class="pasangan">
              <span class="user-chip" style="--user-warna: {warnaPemohon};">
                <span class="user-titik" aria-hidden="true"></span>
                <strong>{namaOrang(d.pemohon_id)}</strong>
              </span>
              <span class="panah">↔</span>
              <span class="user-chip" style="--user-warna: {warnaRekan};">
                <span class="user-titik" aria-hidden="true"></span>
                <strong>{namaOrang(d.rekan_id)}</strong>
              </span>
              {#if terlibat}
                <span class="tag-saya">Terkait Anda</span>
              {/if}
            </div>
            <span>
              {tampilTanggal(d.tanggal_1)}{d.tanggal_2 ? ` dan ${tampilTanggal(d.tanggal_2)}` : ''}
            </span>
            <span>
              Status: {d.status}{d.disetujui_rekan ? ' · diterima rekan' : ''}
            </span>
            {#if d.alasan}
              <span>Alasan: {d.alasan}</span>
            {/if}
            {#if d.status === 'ditolak' && !d.disetujui_rekan && !d.diproses_oleh}
              <span>Ditolak oleh: {namaOrang(d.rekan_id)} (Rekan)</span>
            {:else if d.diproses_oleh}
              <span>
                {d.status === 'ditolak'
                  ? 'Ditolak'
                  : d.status === 'dibatalkan'
                    ? 'Dibatalkan'
                    : 'Disetujui'} oleh: {formatAktor(d.diproses_oleh)}
              </span>
            {/if}
            {#if d.catatan_proses}
              <span>Catatan: {d.catatan_proses}</span>
            {/if}
          </div>

          <div class="aksi">
            {#if d.pemohon_id === saya && d.status === 'menunggu'}
              <button onclick={() => batalkan(d.id)}>Batalkan</button>
            {/if}
            {#if d.rekan_id === saya && d.status === 'menunggu' && !d.disetujui_rekan}
              <button onclick={() => jawab(d.id, true)}>Terima</button>
              <button onclick={() => jawab(d.id, false)}>Tolak</button>
            {/if}
            {#if (peran === 'admin' || peran === 'supervisor') && d.disetujui_rekan && d.status === 'menunggu'}
              <input
                type="text"
                placeholder="Catatan / alasan (opsional)"
                maxlength="300"
                value={catatanPilihan[d.id] ?? ''}
                oninput={(e) =>
                  (catatanPilihan = { ...catatanPilihan, [d.id]: e.currentTarget.value })}
              />
              <button onclick={() => proses(d.id, true)}>Setujui</button>
              <button onclick={() => proses(d.id, false)}>Tolak</button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .judul {
    margin: 0;
    padding: 16px;
    font-size: 18px;
  }

  section {
    padding: 12px 16px;
  }

  h3 {
    font-size: 14px;
    color: var(--muted);
  }

  form {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: end;
  }

  label {
    display: grid;
    gap: 2px;
    color: var(--muted);
    font-size: 13px;
  }

  input,
  select {
    padding: 8px;
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
  }

  button {
    min-height: 44px;
    padding: 8px 12px;
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    border-radius: 3px;
  }

  ul {
    list-style: none;
    padding: 0;
    margin: 0;
    max-width: 700px;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
    align-items: center;
    padding: 10px 12px;
    border-bottom: 1px solid var(--line);
    border-left: 4px solid var(--line);
    border-radius: 3px;
  }

  li.milik-saya {
    background: var(--ini-bg);
  }

  .pasangan {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .user-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .user-titik {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--user-warna);
    flex-shrink: 0;
  }

  .tag-saya {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--accent);
    color: #fff;
    font-weight: 600;
  }

  .info {
    display: grid;
    gap: 2px;
  }

  .aksi {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  li span {
    color: var(--muted);
    font-size: 13px;
  }

  .pesan,
  .galat,
  .kabar {
    margin: 8px 16px;
  }

  .galat {
    color: var(--danger);
  }
</style>
