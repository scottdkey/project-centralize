<script lang="ts">
	import type { Bucket } from './history';
	import { BUCKETS } from './history';

	type Props = {
		buckets: Bucket[];
		height?: number;
	};

	let { buckets, height = 110 }: Props = $props();

	let hoverIdx = $state<number | null>(null);
	let svgEl: SVGSVGElement | undefined = $state();
	let wrapEl: HTMLDivElement | undefined = $state();
	let width = $state(600);

	$effect(() => {
		if (!wrapEl) return;
		const ro = new ResizeObserver((entries) => {
			for (const e of entries) {
				const w = Math.round(e.contentRect.width);
				if (w > 0) width = w;
			}
		});
		ro.observe(wrapEl);
		width = Math.round(wrapEl.clientWidth) || width;
		return () => ro.disconnect();
	});

	const barW = $derived(width / BUCKETS);

	const maxLatency = $derived.by(() => {
		let m = 0;
		for (const b of buckets) if (b.avgLatency != null && b.avgLatency > m) m = b.avgLatency;
		return m || 1;
	});

	function color(b: Bucket): string {
		if (b.count === 0) return '#ececec';
		switch (b.worst) {
			case 'up': return '#2cb673';
			case 'degraded': return '#e3b13a';
			case 'down': return '#d63b3b';
			default: return '#bbb';
		}
	}

	function barHeight(b: Bucket): number {
		if (b.count === 0) return 3;
		if (b.avgLatency == null) return height * 0.4;
		return Math.max(4, (b.avgLatency / maxLatency) * (height - 4));
	}

	function onMove(e: MouseEvent) {
		if (!svgEl) return;
		const rect = svgEl.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const i = Math.floor((x / rect.width) * BUCKETS);
		hoverIdx = i >= 0 && i < BUCKETS ? i : null;
	}

	function onLeave() {
		hoverIdx = null;
	}

	function fmtTime(ts: number) {
		return new Date(ts).toLocaleTimeString([], {
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	const hovered = $derived(hoverIdx != null ? buckets[hoverIdx] : null);
	const TOOLTIP_W = 170;
	const tooltipX = $derived(
		hoverIdx != null
			? Math.min(Math.max(0, width - TOOLTIP_W), Math.max(0, hoverIdx * barW - TOOLTIP_W / 2 + barW / 2))
			: 0
	);
</script>

<div class="wrap" bind:this={wrapEl}>
	<svg
		bind:this={svgEl}
		{width}
		{height}
		class="histogram"
		onmousemove={onMove}
		onmouseleave={onLeave}
		role="img"
		aria-label="last hour activity"
	>
		{#each buckets as b, i (i)}
			<rect
				x={i * barW}
				y={height - barHeight(b)}
				width={Math.max(1, barW - 1)}
				height={barHeight(b)}
				fill={color(b)}
				opacity={hoverIdx == null || hoverIdx === i ? 1 : 0.55}
			/>
		{/each}
		{#if hoverIdx != null}
			<line
				x1={hoverIdx * barW + barW / 2}
				x2={hoverIdx * barW + barW / 2}
				y1="0"
				y2={height}
				stroke="#333"
				stroke-width="1"
				stroke-dasharray="2 2"
				opacity="0.5"
			/>
		{/if}
	</svg>

	<div class="axis">
		<span>60m ago</span>
		<span>30m</span>
		<span>now</span>
	</div>

	{#if hovered}
		<div class="tooltip" style="left: {tooltipX}px">
			<div class="t-time">{fmtTime(hovered.start)} – {fmtTime(hovered.start + 60_000)}</div>
			{#if hovered.count === 0}
				<div class="t-row muted">no data</div>
			{:else}
				<div class="t-row">
					<span class="dot {hovered.worst}"></span>
					<strong>{hovered.worst}</strong>
				</div>
				<div class="t-row">
					latency:
					<strong>{hovered.avgLatency != null ? `${Math.round(hovered.avgLatency)} ms` : '—'}</strong>
				</div>
				<div class="t-row muted">
					{hovered.count} probe{hovered.count > 1 ? 's' : ''}
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.wrap {
		position: relative;
		width: 100%;
	}

	.histogram {
		display: block;
		width: 100%;
		background: #fafafa;
		border-radius: 6px;
		border: 1px solid #ececec;
	}

	.tooltip {
		width: 170px;
	}

	.axis {
		display: flex;
		justify-content: space-between;
		font-size: 0.7rem;
		color: #888;
		padding: 2px 2px 0;
	}

	.tooltip {
		position: absolute;
		top: -8px;
		transform: translateY(-100%);
		background: #1a1a1a;
		color: #fff;
		padding: 0.5rem 0.7rem;
		border-radius: 6px;
		font-size: 0.78rem;
		line-height: 1.35;
		pointer-events: none;
		white-space: nowrap;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
		min-width: 150px;
	}

	.t-time {
		font-weight: 600;
		margin-bottom: 0.25rem;
		font-size: 0.75rem;
		color: #bbb;
	}

	.t-row {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}

	.t-row.muted {
		color: #999;
		font-size: 0.72rem;
	}

	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		display: inline-block;
	}
	.dot.up { background: #2cb673; }
	.dot.degraded { background: #e3b13a; }
	.dot.down { background: #d63b3b; }
</style>
