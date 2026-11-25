<script lang="ts">
  import type { Status } from '$lib/jadwal';

  let { status }: { status: Status } = $props();

  const teks: Record<Status, string> = {
    pagi: 'PAGI',
    malam: 'MALAM',
    off: 'OFF',
    cuti: 'CUTI',
    izin: 'IZIN',
    sakit: 'SAKIT'
  };

  const singkat: Record<Status, string> = {
    pagi: 'P',
    malam: 'M',
    off: 'O',
    cuti: 'C',
    izin: 'I',
    sakit: 'S'
  };
</script>

<span class="chip {status}" title={teks[status]}>
  <span class="penuh">{teks[status]}</span>
  <span class="singkat" aria-hidden="true">{singkat[status]}</span>
</span>

<style>
  .chip {
    display: inline-block;
    border: 1px solid transparent;
    border-radius: 3px;
    padding: 2px 6px;
    min-width: 2.2em;
    text-align: center;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .pagi {
    background: var(--pagi-bg);
    color: var(--pagi-ink);
  }

  .malam {
    background: var(--malam-bg);
    color: var(--malam-ink);
  }

  .off {
    background: var(--off-bg);
    color: var(--off-ink);
    border-color: var(--control);
  }

  .cuti,
  .izin,
  .sakit {
    background: var(--absen-bg);
    color: var(--absen-ink);
  }

  .singkat {
    display: none;
  }

  @media (max-width: 479px) {
    .penuh {
      display: none;
    }

    .singkat {
      display: inline;
    }
  }
</style>
