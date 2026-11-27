<script lang="ts">
  import { onMount } from 'svelte';
  import { DAFTAR_STATUS, type Status } from '$lib/jadwal';
  import { tampilTanggal } from '$lib/tanggal';

  let {
    nama,
    tanggal,
    awal,
    adaOverride,
    onsimpan,
    onkembalikan,
    ontutup
  }: {
    nama: string;
    tanggal: string;
    awal: Status | null;
    adaOverride: boolean;
    onsimpan: (status: Status, catatan: string) => Promise<void>;
    onkembalikan: () => Promise<void>;
    ontutup: () => void;
  } = $props();

  let el = $state<HTMLDialogElement>();
  let status = $state<Status>('off');
  let catatan = $state('');
  let sibuk = $state(false);
  let galat = $state('');

  onMount(() => {
    // Nilai awal diambil saat dibuka; komponen dibuat ulang tiap dialog dibuka.
    status = awal ?? 'off';
    el?.showModal();
  });

  function tutup() {
    el?.close();
  }

  async function kirim(aksi: () => Promise<void>) {
    sibuk = true;
    galat = '';
    try {
      await aksi();
      tutup();
    } catch (err) {
      galat = err instanceof Error ? err.message : 'Gagal menyimpan. Coba lagi.';
      sibuk = false;
    }
  }
</script>

<dialog bind:this={el} onclose={ontutup} aria-labelledby="judul-ubah">
  <form
    onsubmit={(e) => {
      e.preventDefault();
      kirim(() => onsimpan(status, catatan));
    }}
  >
    <h2 id="judul-ubah">Ubah jadwal</h2>
    <p class="subjek">{nama} · {tampilTanggal(tanggal)}</p>

    <label>
      <span>Status</span>
      <select bind:value={status}>
        {#each DAFTAR_STATUS as s (s.id)}
          <option value={s.id}>{s.teks}</option>
        {/each}
      </select>
    </label>

    <label>
      <span>Catatan (opsional)</span>
      <input bind:value={catatan} maxlength="200" />
    </label>

    {#if galat}
      <p class="galat">{galat}</p>
    {/if}

    <div class="aksi">
      <button type="submit" class="utama" disabled={sibuk}>Simpan</button>
      {#if adaOverride}
        <button type="button" disabled={sibuk} onclick={() => kirim(onkembalikan)}>
          Kembalikan ke rotasi
        </button>
      {/if}
      <button type="button" class="batal" onclick={tutup}>Batal</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(24rem, calc(100vw - 32px));
    border: 1px solid var(--control);
    border-radius: 4px;
    padding: 16px;
    background: var(--surface);
    color: var(--ink);
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 0.4);
  }

  h2 {
    margin: 0 0 4px;
    font-size: 17px;
  }

  .subjek {
    margin: 0 0 12px;
    color: var(--muted);
  }

  form {
    display: grid;
    gap: 12px;
  }

  label {
    display: grid;
    gap: 2px;
    font-size: 13px;
    color: var(--muted);
  }

  select,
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

  .aksi {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }

  .aksi button {
    min-height: 44px;
  }

  .utama {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }

  .batal {
    margin-left: auto;
  }
</style>
