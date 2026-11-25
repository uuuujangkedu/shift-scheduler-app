<script lang="ts">
  import { onMount } from 'svelte';
  import { muatWewenang, tetapkanWewenang, type Wewenang } from '$lib/wewenang';

  let supervisor = $state<{ id: string; nama: string; username: string }[]>([]);
  let grup = $state<{ id: number; nama: string }[]>([]);
  let wewenang = $state<Wewenang[]>([]);
  let memuat = $state(true);
  let galat = $state('');
  let kabar = $state('');

  const punya = (s: string, g: number) => wewenang.some((w) => w.supervisor_id === s && w.grup_id === g);

  async function muat() {
    memuat = true;
    galat = '';
    try {
      const hasil = await muatWewenang();
      supervisor = hasil.supervisor;
      grup = hasil.grup;
      wewenang = hasil.wewenang;
    } catch {
      galat = 'Gagal memuat wewenang. Coba lagi.';
    }
    memuat = false;
  }

  async function ubah(s: string, g: number, aktif: boolean) {
    galat = '';
    kabar = '';
    const lama = wewenang;
    wewenang = aktif
      ? [...wewenang, { supervisor_id: s, grup_id: g }]
      : wewenang.filter((w) => !(w.supervisor_id === s && w.grup_id === g));
    try {
      await tetapkanWewenang(s, g, aktif);
      kabar = 'Wewenang disimpan.';
    } catch {
      wewenang = lama;
      galat = 'Gagal menyimpan wewenang. Coba lagi.';
    }
  }

  onMount(muat);
</script>

<h2 class="judul">Kelola · Wewenang supervisor</h2>
<p class="bantu">Centang grup yang boleh diproses oleh tiap supervisor. Admin selalu punya akses.</p>

{#if memuat}
  <p class="pesan">Memuat...</p>
{:else if galat && supervisor.length === 0}
  <p class="pesan">{galat} <button onclick={muat}>Coba lagi</button></p>
{:else}
  {#if galat}<p class="galat">{galat}</p>{/if}
  {#if kabar}<p class="kabar">{kabar}</p>{/if}
  {#if supervisor.length === 0}
    <p class="pesan">Belum ada supervisor aktif.</p>
  {:else if grup.length === 0}
    <p class="pesan">Belum ada grup rotasi.</p>
  {:else}
    <div class="gulir">
      <table>
        <thead>
          <tr>
            <th>Supervisor</th>
            {#each grup as g (g.id)}<th>{g.nama}</th>{/each}
          </tr>
        </thead>
        <tbody>
          {#each supervisor as s (s.id)}
            <tr>
              <th>{s.nama}<small>{s.username}</small></th>
              {#each grup as g (g.id)}
                <td>
                  <input
                    type="checkbox"
                    checked={punya(s.id, g.id)}
                    onchange={(e) => ubah(s.id, g.id, e.currentTarget.checked)}
                    aria-label={`${s.nama}: ${g.nama}`}
                  />
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{/if}

<style>
  .judul { margin: 0; padding: 16px 16px 0; font-size: 18px; }
  .bantu, .pesan, .galat, .kabar { margin: 8px 16px; color: var(--muted); }
  .galat { color: var(--danger); }
  .kabar { color: var(--ink); }
  .gulir { overflow-x: auto; padding: 8px 16px; }
  table { border-collapse: collapse; background: var(--surface); min-width: 32rem; }
  th, td { border: 1px solid var(--line); padding: 10px 12px; text-align: center; }
  thead th { color: var(--muted); font-size: 13px; }
  tbody th { text-align: left; }
  small { display: block; color: var(--muted); font-weight: 400; font-family: 'IBM Plex Mono', monospace; }
  input { width: 22px; height: 22px; }
</style>
