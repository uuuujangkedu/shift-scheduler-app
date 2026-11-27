<script lang="ts">
  let {
    buka,
    judul,
    pesan,
    labelKonfirmasi = 'Ya, lanjutkan',
    bahaya = false,
    sibuk = false,
    onkonfirmasi,
    onbatal
  }: {
    buka: boolean;
    judul: string;
    pesan: string;
    labelKonfirmasi?: string;
    bahaya?: boolean;
    sibuk?: boolean;
    onkonfirmasi: () => void | Promise<void>;
    onbatal: () => void;
  } = $props();
</script>

{#if buka}
  <div
    class="overlay"
    role="presentation"
    onclick={() => {
      if (!sibuk) onbatal();
    }}
  >
    <dialog open aria-labelledby="konfirmasi-judul" onclick={(e) => e.stopPropagation()}>
      <h3 id="konfirmasi-judul">{judul}</h3>
      <p class="pesan">{pesan}</p>
      <div class="tombol-baris">
        <button
          type="button"
          class={bahaya ? 'bahaya' : 'utama'}
          disabled={sibuk}
          onclick={onkonfirmasi}
        >
          {sibuk ? 'Memproses...' : labelKonfirmasi}
        </button>
        <button type="button" class="sekunder" disabled={sibuk} onclick={onbatal}>
          Batal
        </button>
      </div>
    </dialog>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    display: grid;
    place-items: center;
    padding: 16px;
    z-index: 60;
  }

  dialog {
    position: static;
    width: min(420px, 100%);
    max-width: calc(100vw - 32px);
    box-sizing: border-box;
    margin: 0;
    padding: 18px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--line);
    border-radius: 4px;
    display: grid;
    gap: 12px;
  }

  h3 {
    margin: 0;
    font-size: 16px;
  }

  .pesan {
    margin: 0;
    font-size: 14px;
    color: var(--muted);
    line-height: 1.5;
  }

  .tombol-baris {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }

  button {
    font: inherit;
    font-size: 14px;
    min-height: 44px;
    padding: 8px 14px;
    border-radius: 3px;
    border: 1px solid transparent;
  }

  .utama {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
    font-weight: 600;
  }

  .bahaya {
    background: var(--danger);
    border-color: var(--danger);
    color: #fff;
    font-weight: 600;
  }

  .sekunder {
    background: var(--surface);
    border-color: var(--control);
    color: var(--ink);
  }

  button:disabled {
    opacity: 0.65;
  }
</style>
