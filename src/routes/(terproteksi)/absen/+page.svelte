<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { RealtimeChannel } from '@supabase/supabase-js';
  import DialogKonfirmasi from '$lib/komponen/DialogKonfirmasi.svelte';
  import { supabase } from '$lib/supabase';
  import {
    ajukanAbsen,
    buatUrlBukti,
    muatAbsen,
    prosesAbsen,
    saranPengganti,
    type Absen,
    type Pengganti
  } from '$lib/absen';
  import { tampilTanggal } from '$lib/tanggal';
  import { warnaUser } from '$lib/warna-user';

  let memuat = $state(true);
  let peran = $state('');
  let saya = $state('');
  let daftar = $state<Absen[]>([]);
  let profilMap = $state<Record<string, string>>({});
  let profilPeranMap = $state<Record<string, string>>({});
  let karyawanAktif = $state<{ id: string; nama: string }[]>([]);

  let jenis = $state('cuti');
  let mulai = $state('');
  let selesai = $state('');
  let alasan = $state('');
  let bukti = $state<File | null>(null);
  let mengirim = $state(false);

  let saranPerBaris = $state<Record<number, Pengganti[]>>({});
  let penggantiPilihan = $state<Record<number, string>>({});
  let catatanPilihan = $state<Record<number, string>>({});
  let memprosesId = $state<number | null>(null);
  let targetKonfirmasi: { absen: Absen; setuju: boolean } | null = $state(null);

  let galat = $state('');
  let kabar = $state('');

  const pengelola = $derived(peran === 'admin' || peran === 'supervisor');
  const wajibBukti = $derived(jenis === 'sakit' || jenis === 'izin');

  async function muat() {
    galat = '';
    memuat = true;
    try {
      const u = await supabase.auth.getUser();
      saya = u.data.user?.id ?? '';

      const [profilSaya, semuaProfil, dataAbsen] = await Promise.all([
        supabase.from('profiles').select('peran').eq('id', saya).single(),
        supabase.from('profiles').select('id, nama, peran, aktif').order('nama'),
        muatAbsen()
      ]);

      if (profilSaya.error) throw new Error('Gagal memuat peran pengguna.');
      peran = profilSaya.data?.peran ?? '';

      const peta: Record<string, string> = {};
      const petaPeran: Record<string, string> = {};
      const daftarKaryawan: { id: string; nama: string }[] = [];
      for (const p of semuaProfil.data ?? []) {
        peta[p.id] = p.nama;
        petaPeran[p.id] = p.peran;
        if (p.aktif && p.peran === 'karyawan') {
          daftarKaryawan.push({ id: p.id, nama: p.nama });
        }
      }
      profilMap = peta;
      profilPeranMap = petaPeran;
      karyawanAktif = daftarKaryawan;
      daftar = dataAbsen;
    } catch (e) {
      galat = e instanceof Error ? e.message : 'Gagal memuat data absen.';
    } finally {
      memuat = false;
    }
  }

  async function kirim(e: SubmitEvent) {
    e.preventDefault();
    galat = '';
    kabar = '';
    mengirim = true;
    let path: string | null = null;
    try {
      if (wajibBukti && !bukti) {
        throw new Error('Bukti wajib diunggah untuk izin atau sakit.');
      }
      if (bukti && bukti.size > 5 * 1024 * 1024) {
        throw new Error('Ukuran bukti maksimal 5 MB.');
      }
      if (bukti) {
        path = `${saya}/${crypto.randomUUID()}-${bukti.name}`;
        const u = await supabase.storage.from('bukti').upload(path, bukti);
        if (u.error) throw u.error;
      }
      try {
        await ajukanAbsen(jenis, mulai, selesai, alasan, path);
      } catch (err) {
        if (path) await supabase.storage.from('bukti').remove([path]);
        throw err;
      }
      kabar = 'Pengajuan dikirim.';
      mulai = '';
      selesai = '';
      alasan = '';
      bukti = null;
      daftar = await muatAbsen();
    } catch (e) {
      galat = e instanceof Error ? e.message : 'Gagal mengirim pengajuan.';
    } finally {
      mengirim = false;
    }
  }

  async function muatSaran(absen: Absen) {
    galat = '';
    try {
      const hasil = await saranPengganti(absen.tanggal_mulai);
      saranPerBaris = { ...saranPerBaris, [absen.id]: hasil };
      if (hasil.length > 0 && !penggantiPilihan[absen.id]) {
        penggantiPilihan = { ...penggantiPilihan, [absen.id]: hasil[0].profile_id };
      }
    } catch (e) {
      galat = e instanceof Error ? e.message : 'Gagal memuat saran pengganti.';
    }
  }

  async function bukaBukti(path: string) {
    galat = '';
    try {
      const url = await buatUrlBukti(path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      galat = e instanceof Error ? e.message : 'Gagal membuka bukti.';
    }
  }

  async function proses(id: number, ok: boolean) {
    galat = '';
    kabar = '';
    memprosesId = id;
    try {
      const penggantiId = ok ? penggantiPilihan[id] || null : null;
      const catatan = catatanPilihan[id] ?? '';
      await prosesAbsen(id, ok, penggantiId, catatan);
      kabar = ok ? 'Pengajuan disetujui.' : 'Pengajuan ditolak.';
      daftar = await muatAbsen();
    } catch (e) {
      galat = e instanceof Error ? e.message : 'Gagal memproses pengajuan.';
    } finally {
      memprosesId = null;
    }
  }

  function mintaProses(absen: Absen, setuju: boolean) {
    targetKonfirmasi = { absen, setuju };
  }

  async function konfirmasiProses() {
    if (!targetKonfirmasi) return;
    const { absen, setuju } = targetKonfirmasi;
    await proses(absen.id, setuju);
    targetKonfirmasi = null;
  }

  function pesanKonfirmasiAbsen(): string {
    if (!targetKonfirmasi) return '';
    const { absen, setuju } = targetKonfirmasi;
    const nama = profilMap[absen.profile_id] ?? 'Karyawan';
    const rentang = `${tampilTanggal(absen.tanggal_mulai)}–${tampilTanggal(absen.tanggal_selesai)}`;
    if (!setuju) {
      return `Pengajuan ${absen.jenis} oleh ${nama} (${rentang}) akan ditolak.`;
    }
    const penggantiId = penggantiPilihan[absen.id];
    const penggantiTeks = penggantiId ? ` Pengganti: ${profilMap[penggantiId] ?? penggantiId}.` : ' Tanpa pengganti.';
    return `Pengajuan ${absen.jenis} oleh ${nama} (${rentang}) akan disetujui dan jadwal langsung diperbarui.${penggantiTeks}`;
  }

  let saluran: RealtimeChannel | undefined;
  let tundaSegar: ReturnType<typeof setTimeout> | undefined;

  async function segarkan() {
    try {
      daftar = await muatAbsen();
    } catch {
      // Abaikan galat sementara saat sinkronisasi latar belakang.
    }
  }

  onMount(async () => {
    await muat();
    saluran = supabase
      .channel('absen-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pengajuan_absen' },
        () => {
          clearTimeout(tundaSegar);
          tundaSegar = setTimeout(() => void segarkan(), 250);
        }
      )
      .subscribe();
  });

  onDestroy(() => {
    clearTimeout(tundaSegar);
    saluran?.unsubscribe();
  });
</script>

<svelte:head><title>Absen — Jadwal Shift</title></svelte:head>

<div class="halaman">
  <h2>Absen</h2>

  {#if peran === 'karyawan'}
    <section class="blok">
      <h3>Ajukan cuti, izin, atau sakit</h3>
      <form onsubmit={kirim} class="form-ajukan">
        <label>
          Jenis
          <select bind:value={jenis}>
            <option value="cuti">Cuti</option>
            <option value="izin">Izin</option>
            <option value="sakit">Sakit</option>
          </select>
        </label>
        <label>
          Mulai
          <input type="date" bind:value={mulai} required />
        </label>
        <label>
          Selesai
          <input type="date" bind:value={selesai} required />
        </label>
        <label class="lebar">
          Alasan
          <textarea bind:value={alasan} maxlength="500" rows="2"></textarea>
        </label>
        <label>
          Bukti {wajibBukti ? '(wajib)' : '(opsional)'}
          <input
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            required={wajibBukti}
            onchange={(e) => (bukti = e.currentTarget.files?.[0] ?? null)}
          />
        </label>
        <button type="submit" disabled={mengirim}>{mengirim ? 'Mengirim…' : 'Ajukan'}</button>
      </form>
    </section>
  {/if}

  {#if galat}
    <p class="galat">{galat} <button class="sekunder" onclick={muat}>Coba lagi</button></p>
  {/if}
  {#if kabar}<p class="kabar">{kabar}</p>{/if}

  <section class="blok">
    <h3>Daftar pengajuan</h3>
    {#if memuat}
      <p class="pesan">Memuat…</p>
    {:else if daftar.length === 0}
      <p class="pesan">Belum ada pengajuan.</p>
    {:else}
      <ul class="daftar">
        {#each daftar as d (d.id)}
          {@const warna = warnaUser(d.profile_id)}
          <li
            class="item"
            class:milik-saya={d.profile_id === saya}
            style="border-left-color: {warna};"
          >
            <div class="baris-atas">
              <span class="user-chip" style="--user-warna: {warna};">
                <span class="user-titik" aria-hidden="true"></span>
                <strong>{profilMap[d.profile_id] ?? 'Karyawan'}</strong>
              </span>
              {#if d.profile_id === saya}
                <span class="tag-saya">Anda</span>
              {/if}
              <span>{tampilTanggal(d.tanggal_mulai)}–{tampilTanggal(d.tanggal_selesai)}</span>
              <span class="tag">{d.jenis}</span>
              <span class="status status-{d.status}">{d.status}</span>
            </div>

            {#if d.alasan}
              <p class="ket">Alasan: {d.alasan}</p>
            {/if}
            {#if d.pengganti_id}
              <p class="ket">Pengganti: {profilMap[d.pengganti_id] ?? d.pengganti_id}</p>
            {/if}
            {#if d.diproses_oleh}
              <p class="ket">
                {d.status === 'ditolak'
                  ? 'Ditolak'
                  : d.status === 'dibatalkan'
                    ? 'Dibatalkan'
                    : 'Disetujui'} oleh: {profilMap[d.diproses_oleh] ?? d.diproses_oleh}{profilPeranMap[d.diproses_oleh]
                  ? ` (${profilPeranMap[d.diproses_oleh][0].toUpperCase() + profilPeranMap[d.diproses_oleh].slice(1)})`
                  : ''}
              </p>
            {/if}
            {#if d.catatan_proses}
              <p class="ket">Catatan: {d.catatan_proses}</p>
            {/if}

            <div class="aksi">
              {#if d.bukti_path}
                <button type="button" class="sekunder" onclick={() => bukaBukti(d.bukti_path!)}>
                  Lihat bukti
                </button>
              {/if}

              {#if pengelola && d.status === 'menunggu'}
                <button type="button" class="sekunder" onclick={() => muatSaran(d)}>
                  Saran pengganti
                </button>

                <label class="inline-label">
                  Pengganti
                  <select
                    value={penggantiPilihan[d.id] ?? ''}
                    onchange={(e) =>
                      (penggantiPilihan = { ...penggantiPilihan, [d.id]: e.currentTarget.value })}
                  >
                    <option value="">Tanpa pengganti</option>
                    {#if (saranPerBaris[d.id] ?? []).length > 0}
                      <optgroup label="Saran (sedang off)">
                        {#each saranPerBaris[d.id] as s (s.profile_id)}
                          <option value={s.profile_id}>{s.nama}</option>
                        {/each}
                      </optgroup>
                    {/if}
                    {#if peran === 'admin'}
                      <optgroup label="Semua karyawan aktif">
                        {#each karyawanAktif.filter((k) => k.id !== d.profile_id) as k (k.id)}
                          <option value={k.id}>{k.nama}</option>
                        {/each}
                      </optgroup>
                    {/if}
                  </select>
                </label>

                <input
                  type="text"
                  placeholder="Catatan (opsional)"
                  maxlength="500"
                  value={catatanPilihan[d.id] ?? ''}
                  oninput={(e) =>
                    (catatanPilihan = { ...catatanPilihan, [d.id]: e.currentTarget.value })}
                />

                <button
                  type="button"
                  disabled={memprosesId === d.id}
                  onclick={() => mintaProses(d, true)}
                >
                  Setujui
                </button>
                <button
                  type="button"
                  class="bahaya"
                  disabled={memprosesId === d.id}
                  onclick={() => mintaProses(d, false)}
                >
                  Tolak
                </button>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</div>

<DialogKonfirmasi
  buka={targetKonfirmasi !== null}
  judul={targetKonfirmasi?.setuju ? 'Setujui pengajuan absen?' : 'Tolak pengajuan absen?'}
  pesan={pesanKonfirmasiAbsen()}
  labelKonfirmasi={targetKonfirmasi?.setuju ? 'Setujui' : 'Tolak'}
  bahaya={targetKonfirmasi ? !targetKonfirmasi.setuju : false}
  sibuk={targetKonfirmasi !== null && memprosesId === targetKonfirmasi.absen.id}
  onkonfirmasi={konfirmasiProses}
  onbatal={() => (targetKonfirmasi = null)}
/>

<style>
  .halaman {
    max-width: 900px;
    padding: 16px;
  }

  h2 {
    margin: 0 0 12px;
    font-size: 18px;
  }

  h3 {
    margin: 0 0 10px;
    font-size: 14px;
    color: var(--muted);
  }

  .blok {
    margin-bottom: 20px;
  }

  .form-ajukan {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: end;
  }

  label {
    display: grid;
    gap: 4px;
    font-size: 13px;
    color: var(--muted);
  }

  .lebar {
    min-width: 220px;
    flex: 1 1 220px;
  }

  .inline-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  input,
  select,
  textarea {
    font: inherit;
    font-size: 16px;
    padding: 8px;
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    max-width: 100%;
    box-sizing: border-box;
  }

  button {
    min-height: 44px;
    padding: 8px 14px;
    background: var(--accent);
    color: #fff;
    border: 1px solid var(--accent);
    border-radius: 3px;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  button.sekunder {
    background: var(--surface);
    color: var(--ink);
    border-color: var(--control);
  }

  button.bahaya {
    background: var(--danger);
    border-color: var(--danger);
  }

  .galat {
    color: var(--danger);
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .kabar {
    color: var(--accent);
  }

  .pesan {
    color: var(--muted);
  }

  .daftar {
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .item {
    padding: 12px 12px 12px 12px;
    border-bottom: 1px solid var(--line);
    border-left: 4px solid var(--line);
    border-radius: 3px;
    display: grid;
    gap: 6px;
  }

  .item.milik-saya {
    background: var(--ini-bg);
  }

  .user-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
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

  .baris-atas {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .tag,
  .status {
    font-size: 12px;
    padding: 2px 6px;
    border: 1px solid var(--line);
    border-radius: 3px;
    text-transform: uppercase;
  }

  .status-disetujui {
    border-color: var(--accent);
    color: var(--accent);
  }

  .status-ditolak {
    border-color: var(--danger);
    color: var(--danger);
  }

  .status-dibatalkan {
    border-color: var(--line);
    color: var(--muted);
  }

  .ket {
    margin: 0;
    font-size: 14px;
    color: var(--muted);
  }

  .aksi {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-top: 4px;
  }

  @media (max-width: 640px) {
    .halaman {
      padding: 12px;
      width: 100%;
      box-sizing: border-box;
    }

    .form-ajukan {
      display: grid;
      grid-template-columns: 1fr;
    }

    .lebar {
      min-width: 0;
    }

    .form-ajukan input,
    .form-ajukan select,
    .form-ajukan textarea,
    .form-ajukan button {
      width: 100%;
    }

    .inline-label {
      width: 100%;
      justify-content: space-between;
    }

    .inline-label select {
      flex: 1;
      min-width: 0;
    }

    .aksi input[type='text'] {
      flex: 1 1 100%;
      min-width: 0;
    }
  }
</style>
