<script lang="ts">
  import { PILIHAN_TAMPILAN, type Tampilan } from '$lib/jadwal';

  let { nilai, onubah }: { nilai: Tampilan; onubah: (t: Tampilan) => void } = $props();
</script>

<div class="pilih" role="group" aria-label="Pilih tampilan">
  {#each PILIHAN_TAMPILAN as p (p.id)}
    <button
      type="button"
      class:aktif={nilai === p.id}
      aria-pressed={nilai === p.id}
      onclick={() => onubah(p.id)}
    >
      {p.teks}
    </button>
  {/each}
</div>

<style>
  .pilih {
    display: inline-flex;
    border: 1px solid var(--control);
    border-radius: 3px;
    overflow: hidden;
  }

  button {
    background: transparent;
    color: var(--ink);
    border: 0;
    border-radius: 0;
    padding: 6px 12px;
    font-size: 14px;
    min-height: 40px;
  }

  button + button {
    border-left: 1px solid var(--control);
  }

  button.aktif {
    background: var(--accent);
    color: #fff;
    font-weight: 600;
  }

  @media (prefers-color-scheme: dark) {
    button.aktif {
      color: var(--bg);
    }
  }
</style>