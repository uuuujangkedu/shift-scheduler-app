<script lang="ts">
  import { onMount } from 'svelte';
  import DialogKonfirmasi from '$lib/komponen/DialogKonfirmasi.svelte';
  import {
    muatKelola,
    simpanAturan,
    simpanPeriode,
    tambahGrup,
    tambahPola,
    tempatkanAnggota,
    ubahNamaGrup,
    type DataKelola,
    type Periode
  } from '$lib/kelola-grup';
  import { uraiPola } from '$lib/pola';
  import { hariIni } from '$lib/tanggal';

  const LABEL_ATURAN: Record<string, string> = {
    min_per_shift: 'Minimum orang per shift',
    malam_ke_pagi: 'Aturan malam ke pagi',
    maks_shift_berturut: 'Maks. shift berturut-turut',
    bukti_wajib_untuk: 'Bukti wajib untuk'
  };

  function labelAturan(kunci: string): string {
    return LABEL_ATURAN[kunci] ?? kunci.replaceAll('_', ' ');
  }

  const ini = hariIni();
  const aktif = (sampai: string | null) => sampai === null || sampai >= ini;

  let data = $state<DataKelola | null>(null);
  let memuat = $state(true);
  let galat = $state('');
  let kabar = $state('');
  let sibuk = $state(false);

  let nilaiAturan = $state<Record<string, string>>({});
  let namaGrup = $state<Record<number, string>>({});
  let periodeUbah = $state<
    Record<number, { pola_id: number; offset_hari: number; tanggal_acuan: string }>
  >({});
  let anggotaPilih = $state<Record<number, string>>({});

  let polaNama = $state('');
  let polaTeks = $state('');
  let grupNama = $state('');
  let grupPola = $state(0);
  let grupOffset = $state(0);
  let grupAcuan = $state(ini);

  function urutanPola(polaId: number, sumber = data?.pola ?? []): string[] {
    return sumber.find((po) => po.id === polaId)?.urutan ?? [];
  }

  function normOffset(offset: number, polaId: number, sumber = data?.pola ?? []): number {
    const len = urutanPola(polaId, sumber).length;
    if (len === 0) return 0;
    return ((offset % len) + len) % len;
  }

  function terapkan(d: DataKelola) {
    data = d;
    nilaiAturan = Object.fromEntries(d.aturan.map((a) => [a.kunci, a.nilai ?? '']));
    namaGrup = Object.fromEntries(d.grup.map((g) => [g.id, g.nama]));
    periodeUbah = Object.fromEntries(
      d.periode.map((p) => [
        p.id,
        {
          pola_id: p.pola_id,
          offset_hari: normOffset(p.offset_hari, p.pola_id, d.pola),
          tanggal_acuan: p.tanggal_acuan
        }
      ])
    );
    anggotaPilih = Object.fromEntries(d.grup.map((g) => [g.id, '']));
    if (!grupPola && d.pola.length) grupPola = d.pola[0].id;
    grupOffset = normOffset(grupOffset, grupPola, d.pola);
  }

  async function segarkan() {
    terapkan(await muatKelola());
  }

  async function muatAwal() {
    memuat = true;
    galat = '';
    try {
      await segarkan();
    } catch {
      data = null;
      galat = 'Gagal memuat data kelola. Coba lagi.';
    }
    memuat = false;
  }

  async function jalan(aksi: () => Promise<void>, pesan: string) {
    galat = '';
    kabar = '';
    sibuk = true;
    try {
      await aksi();
      kabar = pesan;
      await segarkan();
    } catch (err) {
      galat = err instanceof Error ? err.message : 'Gagal menyimpan. Coba lagi.';
    }
    sibuk = false;
  }

  function anggotaDi(grupId: number) {
    return (data?.anggota ?? []).filter((a) => a.grup_id === grupId && aktif(a.berlaku_sampai));
  }

  function periodeDi(grupId: number): Periode | undefined {
    return (data?.periode ?? [])
      .filter((p) => p.grup_id === grupId && aktif(p.berlaku_sampai))
      .sort((a, b) => b.berlaku_dari.localeCompare(a.berlaku_dari))[0];
  }

  const grupPer = $derived.by(() => {
    const m = new Map<string, number>();
    for (const a of data?.anggota ?? []) if (aktif(a.berlaku_sampai)) m.set(a.profile_id, a.grup_id);
    return m;
  });

  const namaGrupDari = (grupId: number) => data?.grup.find((g) => g.id === grupId)?.nama ?? '';

  function periodeBerubah(p: Periode): boolean {
    const u = periodeUbah[p.id];
    if (!u) return false;
    return (
      Number(u.pola_id) !== p.pola_id ||
      Number(u.offset_hari) !== normOffset(p.offset_hari, p.pola_id) ||
      u.tanggal_acuan !== p.tanggal_acuan
    );
  }

  const aturanBerubah = $derived(
    (data?.aturan ?? []).some((a) => (nilaiAturan[a.kunci] ?? '') !== (a.nilai ?? ''))
  );

  const simpanAturanSemua = () =>
    jalan(
      () => simpanAturan(Object.entries(nilaiAturan).map(([kunci, nilai]) => ({ kunci, nilai }))),
      'Aturan disimpan.'
    );

  const simpanNama = (id: number) => jalan(() => ubahNamaGrup(id, namaGrup[id]), 'Nama grup disimpan.');

  const simpanPeriodeGrup = (p: Periode) => {
    const u = periodeUbah[p.id];
    if (!u) return Promise.resolve();
    return jalan(
      () => simpanPeriode(p.id, u.pola_id, u.offset_hari, u.tanggal_acuan),
      'Periode disimpan.'
    );
  };

  const tambahAnggota = (grupId: number) => {
    const profileId = anggotaPilih[grupId];
    if (!profileId) {
      galat = 'Pilih orang lebih dulu.';
      return Promise.resolve();
    }
    return jalan(() => tempatkanAnggota(profileId, grupId, ini), 'Anggota ditambahkan.');
  };

  let targetKeluar: { profileId: string; nama: string; grupNama: string } | null = $state(null);

  const keluarkan = (profileId: string, nama: string, grupNama: string) => {
    targetKeluar = { profileId, nama, grupNama };
  };

  async function konfirmasiKeluarkan() {
    if (!targetKeluar) return;
    const t = targetKeluar;
    await jalan(() => tempatkanAnggota(t.profileId, null, ini), `${t.nama} dikeluarkan dari rotasi.`);
    targetKeluar = null;
  }

  async function kirimPola(e: SubmitEvent) {
    e.preventDefault();
    const urutan = uraiPola(polaTeks);
    if (!polaNama.trim() || !urutan) {
      galat = 'Nama pola wajib diisi; urutan minimal 2, hanya pagi/malam/off, dipisah koma.';
      return;
    }
    await jalan(() => tambahPola(polaNama, urutan), 'Pola ditambahkan.');
    if (!galat) {
      polaNama = '';
      polaTeks = '';
    }
  }

  async function kirimGrup(e: SubmitEvent) {
    e.preventDefault();
    if (!grupNama.trim() || !grupPola) {
      galat = 'Nama grup dan pola wajib diisi.';
      return;
    }
    await jalan(() => tambahGrup(grupNama, grupPola, grupOffset, grupAcuan, ini), 'Grup ditambahkan.');
    if (!galat) grupNama = '';
  }

  onMount(muatAwal);
</script>

<h2 class="judul">Kelola · Grup &amp; aturan</h2>

{#if memuat}
  <p class="pesan">Memuat...</p>
{:else if !data}
  <p class="pesan">
    {galat}
    <button onclick={muatAwal}>Coba lagi</button>
  </p>
{:else}
  {#if galat}<p class="galat">{galat}</p>{/if}
  {#if kabar}<p class="kabar">{kabar}</p>{/if}

  <section class="grup">
    <h3>Grup</h3>

    {#each data.grup as g (g.id)}
      {@const p = periodeDi(g.id)}
      {@const anggota = anggotaDi(g.id)}
      {@const tanpaGrup = data.orang.filter((o) => !grupPer.has(o.id))}
      {@const grupLain = data.orang.filter((o) => grupPer.has(o.id) && grupPer.get(o.id) !== g.id)}
      <div class="kartu">
        <div class="baris">
          <label>Nama
            <input bind:value={namaGrup[g.id]} />
          </label>
          <button
            onclick={() => simpanNama(g.id)}
            disabled={sibuk || !namaGrup[g.id]?.trim() || namaGrup[g.id].trim() === g.nama}
          >Simpan nama</button>
        </div>

        {#if p}
          {@const opsiMulai = urutanPola(periodeUbah[p.id].pola_id)}
          <div class="baris">
            <label>Pola
              <select
                bind:value={periodeUbah[p.id].pola_id}
                onchange={() => {
                  periodeUbah[p.id].offset_hari = normOffset(
                    periodeUbah[p.id].offset_hari,
                    periodeUbah[p.id].pola_id
                  );
                }}
              >
                {#each data.pola as po (po.id)}
                  <option value={po.id}>{po.nama}</option>
                {/each}
              </select>
            </label>
            <label>Mulai dari
              <select bind:value={periodeUbah[p.id].offset_hari}>
                {#each opsiMulai as s, i (i)}
                  <option value={i}>{i + 1} · {s.toUpperCase()}</option>
                {/each}
              </select>
            </label>
            <label>Tanggal acuan
              <input type="date" bind:value={periodeUbah[p.id].tanggal_acuan} />
            </label>
            <button onclick={() => simpanPeriodeGrup(p)} disabled={sibuk || !periodeBerubah(p)}>
              Simpan periode
            </button>
          </div>
        {:else}
          <p class="nada">Belum ada periode. Anggota grup ini tidak punya jadwal.</p>
        {/if}

        <p class="anggota">
          <strong>{anggota.length} anggota</strong>
          {#each anggota as a (a.id)}
            <span class="pil">
              {a.nama}
              <button
                class="x"
                onclick={() => keluarkan(a.profile_id, a.nama, g.nama)}
                aria-label={`Keluarkan ${a.nama}`}
                disabled={sibuk}>×</button
              >
            </span>
          {/each}
        </p>

        <div class="baris">
          <label>Tambahkan
            <select bind:value={anggotaPilih[g.id]}>
              <option value="">Pilih orang…</option>
              {#if tanpaGrup.length > 0}
                <optgroup label="Tersedia (belum punya grup)">
                  {#each tanpaGrup as o (o.id)}
                    <option value={o.id}>{o.nama}</option>
                  {/each}
                </optgroup>
              {/if}
              {#if grupLain.length > 0}
                <optgroup label="Pindahkan dari grup lain">
                  {#each grupLain as o (o.id)}
                    <option value={o.id}>{o.nama} · {namaGrupDari(grupPer.get(o.id)!)}</option>
                  {/each}
                </optgroup>
              {/if}
            </select>
          </label>
          <button onclick={() => tambahAnggota(g.id)} disabled={sibuk || !anggotaPilih[g.id]}>
            Tambahkan
          </button>
        </div>
      </div>
    {/each}

    <form class="kartu" onsubmit={kirimGrup}>
      <div class="baris">
        <label>Grup baru
          <input bind:value={grupNama} placeholder="Grup D" required />
        </label>
        <label>Pola
          <select
            bind:value={grupPola}
            onchange={() => {
              grupOffset = normOffset(grupOffset, grupPola);
            }}
          >
            {#each data.pola as po (po.id)}
              <option value={po.id}>{po.nama}</option>
            {/each}
          </select>
        </label>
        <label>Mulai dari
          <select bind:value={grupOffset}>
            {#each urutanPola(grupPola) as s, i (i)}
              <option value={i}>{i + 1} · {s.toUpperCase()}</option>
            {/each}
          </select>
        </label>
        <label>Tanggal acuan
          <input type="date" bind:value={grupAcuan} />
        </label>
        <button type="submit" disabled={sibuk || data.pola.length === 0}>Tambah grup</button>
      </div>
    </form>
  </section>

  <section>
    <h3>Pola rotasi</h3>
    <ul class="daftar">
      {#each data.pola as p (p.id)}
        <li class="baris-pola">
          <strong>{p.nama.replaceAll('_', ' ')}</strong>
          <span class="urutan-chip">
            {#each p.urutan as s, i (i)}
              <span class="chip chip-{s}">{s.toUpperCase()}</span>
            {/each}
          </span>
        </li>
      {/each}
    </ul>
    <form class="baris" onsubmit={kirimPola}>
      <label>Nama pola
        <input bind:value={polaNama} placeholder="Grup 3-2-1" required />
      </label>
      <label>Urutan, dipisah koma
        <input bind:value={polaTeks} placeholder="malam,malam,off,off,pagi,pagi" required />
      </label>
      <button type="submit" disabled={sibuk}>Tambah pola</button>
    </form>
  </section>

  <section>
    <h3>Aturan</h3>
    <div class="aturan">
      {#each data.aturan as a (a.kunci)}
        <label>
          <span class="judul-aturan">{labelAturan(a.kunci)}</span>
          <input bind:value={nilaiAturan[a.kunci]} placeholder="kosong" />
          <span class="ket">{a.keterangan ?? ''}</span>
        </label>
      {/each}
    </div>
    <button onclick={simpanAturanSemua} disabled={sibuk || !aturanBerubah}>Simpan aturan</button>
  </section>
{/if}

<DialogKonfirmasi
  buka={targetKeluar !== null}
  judul="Keluarkan anggota?"
  pesan={targetKeluar ? `${targetKeluar.nama} akan dikeluarkan dari ${targetKeluar.grupNama} dan tidak lagi mengikuti rotasi grup ini.` : ''}
  labelKonfirmasi="Keluarkan"
  bahaya={true}
  {sibuk}
  onkonfirmasi={konfirmasiKeluarkan}
  onbatal={() => (targetKeluar = null)}
/>

<style>
  .judul {
    margin: 0;
    padding: 16px 16px 0;
    font-size: 18px;
  }

  section {
    padding: 12px 16px;
  }

  h3 {
    margin: 0 0 8px;
    font-size: 14px;
    letter-spacing: 0.04em;
    color: var(--muted);
    font-weight: 600;
  }

  .kartu {
    border: 1px solid var(--line);
    border-radius: 3px;
    padding: 10px;
    margin-bottom: 10px;
    display: grid;
    gap: 10px;
  }

  .baris {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 8px 12px;
  }

  label {
    display: grid;
    gap: 2px;
    color: var(--muted);
    font-size: 13px;
  }

  input,
  select {
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    padding: 8px 10px;
    max-width: 14rem;
  }

  button {
    background: var(--accent);
    border: 1px solid var(--accent);
    border-radius: 3px;
    color: #fff;
    font-weight: 600;
    padding: 8px 12px;
  }

  .anggota {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 15px;
  }

  .pil {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border: 1px solid var(--line);
    border-radius: 3px;
    padding: 2px 4px 2px 8px;
  }

  .x {
    background: none;
    border: 0;
    color: var(--danger);
    font-size: 18px;
    line-height: 1;
    padding: 0 6px;
    min-height: 28px;
  }

  .daftar {
    list-style: none;
    margin: 0 0 10px;
    padding: 0;
  }

  .daftar li {
    padding: 8px 0;
    border-bottom: 1px solid var(--line);
  }

  .baris-pola {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .urutan-chip {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .chip {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 3px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  .chip-pagi {
    background: var(--pagi-bg);
    color: var(--pagi-ink);
  }

  .chip-malam {
    background: var(--malam-bg);
    color: var(--malam-ink);
  }

  .chip-off {
    background: var(--off-bg);
    color: var(--off-ink);
  }

  .judul-aturan {
    font-weight: 600;
    color: var(--ink);
  }

  .aturan {
    display: grid;
    gap: 10px;
    max-width: 420px;
    margin-bottom: 10px;
  }

  .ket {
    color: var(--muted);
    font-size: 12px;
  }

  .nada,
  .pesan {
    color: var(--muted);
  }

  .galat {
    color: var(--danger);
  }

  .kabar {
    color: var(--ink);
  }

  .pesan,
  .galat,
  .kabar {
    padding: 0 16px;
  }

  @media (max-width: 640px) {
    .judul {
      padding: 12px 12px 0;
    }

    section {
      padding: 12px;
    }

    .pesan,
    .galat,
    .kabar {
      padding: 0 12px;
    }

    .baris label {
      flex: 1 1 100%;
    }

    input,
    select {
      max-width: none;
      width: 100%;
      box-sizing: border-box;
    }

    .baris button {
      width: 100%;
    }
  }
</style>
