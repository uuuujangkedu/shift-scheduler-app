<script lang="ts">
  import { getContext, type Snippet } from 'svelte';

  let { isi }: { isi: Snippet } = $props();

  const pasang = getContext<((isi: Snippet | null) => void) | undefined>('ringkasan-mobile');

  $effect(() => {
    pasang?.(isi);
    return () => pasang?.(null);
  });
</script>
