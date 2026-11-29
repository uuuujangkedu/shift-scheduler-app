<script lang="ts">
  import { page } from '$app/state';

  let { children } = $props();

  const tautan = [
    { href: '/kelola/pengguna', teks: 'Pengguna' },
    { href: '/kelola/grup', teks: 'Grup & aturan' },
    { href: '/kelola/wewenang', teks: 'Wewenang' },
    { href: '/kelola/cadangan', teks: 'Cadangan' }
  ];
</script>

<nav class="sub" aria-label="Navigasi Kelola">
  {#each tautan as t (t.href)}
    {@const aktif = page.url.pathname.startsWith(t.href)}
    <a href={t.href} class:aktif aria-current={aktif ? 'page' : undefined}>{t.teks}</a>
  {/each}
</nav>

{@render children()}

<style>
  .sub {
    display: flex;
    flex-shrink: 0;
    gap: 4px;
    padding: 0 16px;
    border-bottom: 1px solid var(--line);
    background: var(--bg);
    position: sticky;
    /* Menempel di bawah bilah atas, bukan di baliknya. */
    top: var(--tinggi-atas, 0px);
    z-index: 10;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .sub::-webkit-scrollbar {
    display: none;
  }

  .sub a {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    min-height: 40px;
    padding: 0 12px;
    color: var(--muted);
    text-decoration: none;
    border-bottom: 2px solid transparent;
    white-space: nowrap;
  }

  @media (max-width: 640px) {
    .sub {
      padding: 0 8px;
    }

    .sub a {
      padding: 0 10px;
      font-size: 14px;
    }
  }

  .sub a.aktif {
    color: var(--ink);
    border-bottom-color: var(--accent);
    font-weight: 600;
  }
</style>
