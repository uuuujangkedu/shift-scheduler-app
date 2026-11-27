<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { RealtimeChannel } from '@supabase/supabase-js';
  import { supabase } from '$lib/supabase';
  import {
    ajukanTukar,
    batalkanTukar,
    cariRekanTersedia,
    jawabTukar,
    muatTukar,
    prosesTukar,
    type RekanTersedia,
    type Tukar
  } from '$lib/tukar';
  import { hariIni, tampilTanggal } from '$lib/tanggal';
  import { warnaUser } from '$lib/warna-user';

  let saya = $state('');
  let peran = $state('');
  let profilMap = $state<Record<string, string>>({});
  let profilPeranMap = $state<Record<string, string>>({});
  let catatanPilihan = $state<Record<number, string>>({});
  let daftar = $state<Tukar[]>([]);

  // Flow: pilih tanggal → tampil rekan eligible → pilih rekan → kirim
  let t1 = $state('');
  let t2 = $state('');
  let rekanPilihan = $state<RekanTersedia | null>(null);
  let rekanTersedia = $state<RekanTersedia[]>([]);
  let memuatRekan = $state(false);
  let tidakAdaRekan = $state(false);
  let alasan = $state('');
  let galat = $state('');
  let kabar = $state('');

  const minTanggal = hariIni();

  async function ubahTanggal(tgl: string) {
    t1 = tgl;
    rekanPilihan = null;
    rekanTersedia = [];
    tidakAdaRekan = false;
    if (!tgl) return;
    memuatRekan = true;
    galat = '';
    try {
      const hasil = await cariRekanTersedia(tgl);
      rekanTersedia = hasil;
      tidakAdaRekan = hasil.length === 0;
    } catch {
      galat = 'Gagal mencari rekan yang tersedia.';
    }
    memuatRekan = false;
  }

  function pilihRekan(r: RekanTersedia) {
    rekanPilihan = r;
  }

  function batalPilihRekan() {
    rekanPilihan = null;
  }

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
    for (const p of semuaProfil.data ?? []) {
      peta[p.id] = p.nama;
      petaPeran[p.id] = p.peran;
    }
    profilMap = peta;
    profilPeranMap = petaPeran;
    await segarkan();
  }

  async function kirim(e: SubmitEvent) {
    e.preventDefault();
    galat = '';
    kabar = '';
    if (!rekanPilihan) return;
    try {
      await ajukanTukar(rekanPilihan.id, t1, t2 || null, alasan);
      kabar = 'Permintaan tukar dikirim.';
      t1 = '';
      t2 = '';
      rekanPilihan = null;
      rekanTersedia = [];
      tidakAdaRekan = false;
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

    <!-- Langkah 1: Pilih tanggal -->
    <label class="label-blok">
      Tanggal shift saya
      <input
        type="date"
        min={minTanggal}
        value={t1}
        oninput={(e) => ubahTanggal(e.currentTarget.value)}
        required
      />
    </label>

    <!-- Langkah 2: Daftar rekan yang bisa tukar -->
    {#if t1 && memuatRekan}
      <p class="pesan-kecil">Mencari rekan yang tersedia…</p>
    {:else if t1 && tidakAdaRekan}
      <p class="pesan-kecil galat-kecil">
        Tidak ada rekan yang bisa tukar pada tanggal ini.<br />
        (Rekan harus punya shift berlawanan: {rekanTersedia.length === 0 ? '—' : ''})
      </p>
    {:else if t1 && rekanTersedia.length > 0 && !rekanPilihan}
      <div class="daftar-rekan">
        <p class="label-rekan">Pilih rekan untuk diajak tukar:</p>
        <ul class="list-rekan">
          {#each rekanTersedia as r (r.id)}
            {@const warna = warnaUser(r.id)}
            <li>
              <button
                type="button"
                class="tombol-rekan"
                onclick={() => pilihRekan(r)}
                style="--user-warna: {warna};"
              >
                <span class="user-titik" aria-hidden="true"></span>
                <span class="nama-rekan">{r.nama}</span>
                <span class="chip-shift chip-{r.shiftRekan}">{r.shiftRekan.toUpperCase()}</span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <!-- Langkah 3: Konfirmasi & kirim -->
    {#if rekanPilihan}
      <form onsubmit={kirim} class="form-konfirmasi">
        <div class="ringkasan-tukar">
          <span class="chip-shift chip-{rekanPilihan.shiftSaya}">Saya: {rekanPilihan.shiftSaya.toUpperCase()}</span>
          <span class="panah">↔</span>
          <span class="user-chip" style="--user-warna: {warnaUser(rekanPilihan.id)};">
            <span class="user-titik" aria-hidden="true"></span>
            <strong>{rekanPilihan.nama}</strong>
          </span>
          <span class="chip-shift chip-{rekanPilihan.shiftRekan}">{rekanPilihan.shiftRekan.toUpperCase()}</span>
          <button type="button" class="tombol-ganti" onclick={batalPilihRekan}>Ganti</button>
        </div>

        <label class="label-blok">
          Tanggal 2 (opsional — jika tukar 2 hari sekaligus)
          <input type="date" min={minTanggal} bind:value={t2} />
        </label>

        <label class="label-blok">
          Alasan (opsional)
          <input bind:value={alasan} maxlength="200" placeholder="Misal: keperluan keluarga" />
        </label>

        <button type="submit" class="tombol-kirim">Kirim permintaan</button>
      </form>
    {/if}
  </section>
{/if}

{#if galat}<p class="galat">{galat}</p>{/if}
{#if kabar}<p class="kabar">{kabar}</p>{/if}

<section>
  <h3>Pengajuan</h3>
  {#if daftar.length === 0}
    <p class="pesan">Belum ada pengajuan.</p>
  {:else}
    <ul class="daftar-pengajuan">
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
    display: grid;
    gap: 12px;
    max-width: 480px;
  }

  h3 {
    font-size: 14px;
    color: var(--muted);
    margin: 0;
  }

  /* Langkah 1: input tanggal */
  .label-blok {
    display: grid;
    gap: 4px;
    font-size: 13px;
    color: var(--muted);
  }

  input {
    padding: 8px;
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    font-size: 15px;
  }

  /* Langkah 2: daftar rekan */
  .pesan-kecil {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
  }

  .galat-kecil {
    color: var(--danger);
  }

  .daftar-rekan {
    display: grid;
    gap: 6px;
  }

  .label-rekan {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
  }

  .list-rekan {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 4px;
  }

  .tombol-rekan {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 10px 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-left: 3px solid var(--user-warna);
    border-radius: 3px;
    color: var(--ink);
    font-size: 14px;
    cursor: pointer;
    text-align: left;
    min-height: 44px;
  }

  .tombol-rekan:hover {
    background: var(--bg);
    border-color: var(--user-warna);
  }

  .nama-rekan {
    flex: 1;
    font-weight: 600;
  }

  /* Langkah 3: konfirmasi */
  .form-konfirmasi {
    display: grid;
    gap: 10px;
  }

  .ringkasan-tukar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 3px;
  }

  .tombol-ganti {
    margin-left: auto;
    min-height: 0;
    padding: 4px 10px;
    font-size: 12px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--control);
    border-radius: 3px;
    cursor: pointer;
  }

  .tombol-kirim {
    min-height: 44px;
    padding: 8px 16px;
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    border-radius: 3px;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  /* Chip shift: pagi/malam */
  .chip-shift {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 3px;
    letter-spacing: 0.03em;
    white-space: nowrap;
  }

  .chip-pagi {
    background: var(--pagi-bg);
    color: var(--pagi-ink);
  }

  .chip-malam {
    background: var(--malam-bg);
    color: var(--malam-ink);
  }

  .panah {
    color: var(--muted);
    font-size: 16px;
  }

  /* Daftar pengajuan */
  ul.daftar-pengajuan {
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

  .aksi button {
    min-height: 44px;
    padding: 8px 12px;
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    border-radius: 3px;
    cursor: pointer;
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

  @media (max-width: 640px) {
    .judul {
      padding: 12px 12px 4px;
    }

    section {
      padding: 12px;
      max-width: none;
    }

    input {
      width: 100%;
      box-sizing: border-box;
    }

    .aksi {
      width: 100%;
    }

    .aksi input[type='text'] {
      flex: 1 1 100%;
      min-width: 0;
    }
  }
</style>
