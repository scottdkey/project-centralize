<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header class="site-header">
	<div class="brand">project-centralize</div>
</header>

<main class="content">
	{@render children()}
</main>

<style>
	:global(body) {
		margin: 0;
		font-family:
			-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
		background: #fafafa;
		color: #1a1a1a;
	}

	.site-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.75rem 1.5rem;
		background: #fff;
		border-bottom: 1px solid #e5e5e5;
	}

	.brand {
		font-weight: 600;
		font-size: 1.05rem;
	}

	.tabs {
		display: flex;
		gap: 0.25rem;
	}

	.tab {
		padding: 0.5rem 0.9rem;
		border-radius: 6px;
		text-decoration: none;
		color: #555;
		font-size: 0.95rem;
	}

	.tab:hover {
		background: #f0f0f0;
		color: #1a1a1a;
	}

	.tab.active {
		background: #1a1a1a;
		color: #fff;
	}

	.content {
		max-width: 1400px;
		margin: 0 auto;
		padding: 2rem 1.5rem;
	}

	@media (max-width: 600px) {
		.content {
			padding: 1rem 0.75rem;
		}
		.site-header {
			padding: 0.6rem 0.9rem;
		}
	}
</style>
