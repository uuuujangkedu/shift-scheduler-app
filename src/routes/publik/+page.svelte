<script lang="ts">
  import { onMount } from 'svelte';
  import { muatJadwalPublik, type JadwalPublik } from '$lib/jadwal-publik';
  import { tampilTanggal } from '$lib/tanggal';
  let jadwal = $state<JadwalPublik[]>([]);
  let galat = $state('');
  let memuat = $state(true);
  const hari = (tanggal: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(new Date(`${tanggal}T12:00:00`));
  async function muat() { try { jadwal = await muatJadwalPublik(); } catch { galat = 'Jadwal belum dapat dimuat.'; } finally { memuat = false; } }
  onMount(muat);
</script>

<svelte:head><title>Jadwal Minggu Ini</title></svelte:head>
<main class="publik">
  <header><h1>Jadwal Shift</h1><a class="login" href="/masuk">Masuk</a></header>
  <p class="subjudul">Jadwal minggu ini · Senin–Minggu</p>
  {#if memuat}<p>Memuat jadwal…</p>{:else if galat}<p class="galat">{galat} <button onclick={muat}>Coba lagi</button></p>{:else if jadwal.length === 0}<p>Belum ada jadwal.</p>{:else}
    <div class="hari">{#each [...new Set(jadwal.map((j) => j.tanggal))] as tanggal (tanggal)}<section><h2>{hari(tanggal)} <small>{tampilTanggal(tanggal)}</small></h2><ul>{#each jadwal.filter((j) => j.tanggal === tanggal) as j (j.nama)}<li><span>{j.nama}</span><strong class={j.status}>{j.status.toUpperCase()}</strong></li>{/each}</ul></section>{/each}</div>
  {/if}
</main>
<style>
  .publik{max-width:760px;margin:0 auto;padding:24px 16px;color:var(--ink)}header{display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:8px}h1{font-size:24px;margin:0}.subjudul{color:var(--muted);margin:0 0 16px}.login{display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;background:var(--accent);color:#fff;text-decoration:none;border:1px solid var(--accent);border-radius:3px;font-weight:600}.hari{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}section{border:1px solid var(--line);background:var(--surface);border-radius:3px;padding:12px}h2{font-size:16px;margin:0 0 8px;text-transform:capitalize}small{display:block;color:var(--muted);font-weight:400;font-size:12px}ul{list-style:none;padding:0;margin:0}li{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid var(--line)}strong{font-size:12px}.pagi{color:var(--pagi-ink)}.malam{color:var(--malam-ink)}.off{color:var(--off-ink)}.cuti,.izin,.sakit{color:var(--danger)}.galat{color:var(--danger)}button,.masuk{min-height:44px;padding:8px 12px}.masuk{display:inline-flex;align-items:center;margin-top:18px;color:var(--accent)}
  @media(max-width:600px){.publik{padding:16px 12px}.hari{grid-template-columns:1fr}h1{font-size:21px}section{padding:10px}}
</style>
