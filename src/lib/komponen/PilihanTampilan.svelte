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
    gap: 2px;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: var(--r-pil);
    background: var(--bg);
  }

  button {
    background: transparent;
    color: var(--muted);
    border: 0;
    border-radius: var(--r-pil);
    padding: 6px 14px;
    font-size: 14px;
    min-height: 38px;
  }

  button.aktif {
    background: var(--accent-solid);
    color: #fff;
    font-weight: 600;
  }

  button:not(.aktif):hover {
    color: var(--ink);
  }
</style>