<script lang="ts">
  import { onMount } from 'svelte';
  import { temaAktif, terapkanTema, type Tema } from '$lib/tema';

  let tema = $state<Tema>('terang');

  onMount(() => {
    tema = temaAktif();
  });

  function ganti() {
    const baru: Tema = tema === 'gelap' ? 'terang' : 'gelap';
    tema = baru;
    terapkanTema(baru);
  }
</script>

<button
  type="button"
  class="tombol-tema"
  onclick={ganti}
  aria-label={tema === 'gelap' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
>
  {#if tema === 'gelap'}
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
    <span>Terang</span>
  {:else}
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
    </svg>
    <span>Gelap</span>
  {/if}
</button>

<style>
  .tombol-tema {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 10px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--control);
    border-radius: var(--r-kecil);
    font-size: 14px;
    cursor: pointer;
    transition: border-color 150ms ease;
  }

  .tombol-tema:hover {
    border-color: var(--ink);
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    flex-shrink: 0;
  }
</style>
