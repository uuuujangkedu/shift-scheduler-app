<script lang="ts">
  // Input sandi dengan tombol lihat/sembunyikan. Dipakai semua form sandi.
  import type { HTMLInputAttributes } from 'svelte/elements';

  type Props = HTMLInputAttributes & { nilai?: string };

  let { nilai = $bindable(''), ...sisa }: Props = $props();

  let terlihat = $state(false);
</script>

<span class="bungkus-sandi">
  <input {...sisa} bind:value={nilai} type={terlihat ? 'text' : 'password'} />
  <button
    class="lihat-sandi"
    type="button"
    aria-label={terlihat ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
    title={terlihat ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
    onclick={() => (terlihat = !terlihat)}
  >
    {#if terlihat}
      <svg viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle
          cx="12"
          cy="12"
          r="2.5"
        /><path d="m4 4 16 16" /></svg
      >
    {:else}
      <svg viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></svg
      >
    {/if}
  </button>
</span>

<style>
  .bungkus-sandi {
    position: relative;
    display: block;
  }

  /* Gaya input disimpan di sini karena CSS halaman tidak menembus komponen. */
  .bungkus-sandi input {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid var(--control);
    border-radius: 3px;
    background: var(--surface);
    color: var(--ink);
    padding: 8px 10px;
    padding-right: 42px;
    transition: border-color 150ms ease;
  }

  .bungkus-sandi input:focus {
    border-color: var(--accent);
  }

  .lihat-sandi {
    position: absolute;
    top: 50%;
    right: 4px;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 6px;
    background: none;
    border: 0;
    color: var(--muted);
  }

  .lihat-sandi:hover,
  .lihat-sandi:focus-visible {
    color: var(--ink);
  }

  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }
</style>