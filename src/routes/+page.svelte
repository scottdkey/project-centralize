<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { APIS, type ApiProbe } from '$lib/apis';
	import { emptyResult, probe, type ProbeResult } from '$lib/uptime';
	import { History, type Bucket } from '$lib/history';
	import Histogram from '$lib/Histogram.svelte';
	import {
		loadCustom,
		saveCustom,
		makeCustomEndpoint,
		type CustomEndpoint
	} from '$lib/customEndpoints';
	import {
		currentPermission,
		isSupported as notificationsSupported,
		loadEnabled as loadNotifyPref,
		notifyDowntime,
		notifyTest,
		requestPermission,
		saveEnabled as saveNotifyPref,
		type NotifyPermission
	} from '$lib/notifications';

	const REFRESH_MS = 60_000;

	const history = new History();

	let custom = $state<CustomEndpoint[]>([]);
	let allApis = $derived<ApiProbe[]>([...APIS, ...custom]);

	let results = $state<Record<string, ProbeResult>>(
		Object.fromEntries(APIS.map((a) => [a.id, emptyResult()]))
	);
	let buckets = $state<Record<string, Bucket[]>>(
		Object.fromEntries(APIS.map((a) => [a.id, history.bucketize(a.id)]))
	);
	let lastRun = $state<number | null>(null);
	let running = $state(false);
	let timer: ReturnType<typeof setInterval> | null = null;
	let tick = $state(0);

	let formName = $state('');
	let formUrl = $state('');
	let formMethod = $state<'GET' | 'POST'>('GET');
	let formError = $state<string | null>(null);
	let showForm = $state(false);

	let notifyEnabled = $state(false);
	let notifyPermission = $state<NotifyPermission>('default');
	let notifyMessage = $state<string | null>(null);

	async function runTestNotification() {
		const result = await notifyTest();
		notifyPermission = currentPermission();
		if (result.ok) {
			notifyMessage = '✅ Test notification fired. Check your OS notification tray.';
		} else {
			notifyMessage = `⚠️ ${result.reason}`;
		}
		setTimeout(() => {
			notifyMessage = null;
		}, 8000);
	}

	const prevStatus: Record<string, ProbeResult['status']> = {};

	function primaryRunbook(api: ApiProbe): string | undefined {
		return api.runbooks?.[0]?.url ?? api.docs ?? api.url;
	}

	async function toggleNotifications() {
		if (!notificationsSupported()) return;
		if (!notifyEnabled) {
			const p = await requestPermission();
			notifyPermission = p;
			if (p === 'granted') {
				notifyEnabled = true;
				saveNotifyPref(true);
			}
		} else {
			notifyEnabled = false;
			saveNotifyPref(false);
		}
	}

	function maybeNotify(api: ApiProbe, r: ProbeResult) {
		const prev = prevStatus[api.id];
		const next = r.status;
		prevStatus[api.id] = next;
		if (!notifyEnabled || notifyPermission !== 'granted') return;
		if (next === 'pending') return;
		const becameBad =
			(next === 'down' && prev !== 'down') ||
			(next === 'degraded' && prev !== 'degraded' && prev !== 'down');
		if (!becameBad) return;
		notifyDowntime({
			name: api.name,
			status: next,
			httpStatus: r.httpStatus,
			primaryUrl: primaryRunbook(api)
		});
	}

	function ensureSlots(api: ApiProbe) {
		if (!(api.id in results)) results[api.id] = emptyResult();
		if (!(api.id in buckets)) buckets[api.id] = history.bucketize(api.id);
	}

	async function runOne(api: ApiProbe) {
		results[api.id] = { ...(results[api.id] ?? emptyResult()), status: 'pending' };
		const r = await probe(api);
		results[api.id] = r;
		history.record(api.id, r);
		buckets[api.id] = history.bucketize(api.id);
		maybeNotify(api, r);
	}

	function addCustom() {
		formError = null;
		const r = makeCustomEndpoint({ name: formName, url: formUrl, method: formMethod });
		if (!r.ok) {
			formError = r.error;
			return;
		}
		if (custom.some((c) => c.url === r.endpoint.url)) {
			formError = 'That URL is already in your list';
			return;
		}
		custom = [...custom, r.endpoint];
		saveCustom(custom);
		ensureSlots(r.endpoint);
		formName = '';
		formUrl = '';
		formMethod = 'GET';
		showForm = false;
		runOne(r.endpoint);
	}

	function removeCustom(id: string) {
		custom = custom.filter((c) => c.id !== id);
		saveCustom(custom);
		delete results[id];
		delete buckets[id];
	}

	async function runAll() {
		if (running) return;
		running = true;
		await Promise.all(
			allApis.map(async (api) => {
				ensureSlots(api);
				await runOne(api);
			})
		);
		lastRun = Date.now();
		running = false;
	}

	function fmtAge(ts: number | null) {
		if (!ts) return '—';
		const s = Math.round((Date.now() - ts) / 1000);
		if (s < 60) return `${s}s ago`;
		return `${Math.round(s / 60)}m ago`;
	}

	const summary = $derived.by(() => {
		const counts = { up: 0, degraded: 0, down: 0, pending: 0 };
		for (const r of Object.values(results)) counts[r.status]++;
		return counts;
	});

	let rebucketTimer: ReturnType<typeof setInterval> | null = null;

	onMount(() => {
		custom = loadCustom();
		notifyPermission = currentPermission();
		notifyEnabled = loadNotifyPref() && notifyPermission === 'granted';
		for (const a of APIS) {
			history.seed(a.id, { minutes: 30, baseLatency: 120 + Math.random() * 200 });
			buckets[a.id] = history.bucketize(a.id);
		}
		for (const c of custom) ensureSlots(c);
		runAll();
		timer = setInterval(runAll, REFRESH_MS);
		rebucketTimer = setInterval(() => {
			for (const a of allApis) buckets[a.id] = history.bucketize(a.id);
			tick++;
		}, 30_000);
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
		if (rebucketTimer) clearInterval(rebucketTimer);
	});
</script>

<svelte:head>
	<title>Uptime — project-centralize</title>
</svelte:head>

<h1>API Uptime</h1>

<div class="summary">
	<span class="pill up">{summary.up} up</span>
	<span class="pill degraded">{summary.degraded} degraded</span>
	<span class="pill down">{summary.down} down</span>
	{#if summary.pending}<span class="pill pending">{summary.pending} checking</span>{/if}
	<button onclick={runAll} disabled={running}>
		{running ? 'Checking…' : 'Refresh now'}
	</button>
	<button onclick={() => (showForm = !showForm)}>
		{showForm ? 'Cancel' : '+ Add endpoint'}
	</button>
	{#if notifyPermission === 'unsupported'}
		<span class="notify-state" title="Browser does not support notifications">🔕 Unsupported</span>
	{:else if notifyPermission === 'denied'}
		<span class="notify-state" title="Notifications blocked in browser settings">
			🔕 Blocked
		</span>
	{:else}
		<button onclick={toggleNotifications} aria-pressed={notifyEnabled}>
			{notifyEnabled ? '🔔 Notifications on' : '🔕 Enable notifications'}
		</button>
		<button onclick={runTestNotification} title="Send a test notification">Test</button>
	{/if}
	{#if notifyMessage}
		<span class="notify-message">{notifyMessage}</span>
	{/if}
	<span class="age">Last: {fmtAge(lastRun)}</span>
</div>

{#if showForm}
	<form
		class="add-form"
		onsubmit={(e) => {
			e.preventDefault();
			addCustom();
		}}
	>
		<input
			type="text"
			placeholder="Name (optional)"
			bind:value={formName}
			aria-label="Endpoint name"
		/>
		<input
			type="url"
			placeholder="https://example.com/health"
			bind:value={formUrl}
			required
			aria-label="Endpoint URL"
		/>
		<select bind:value={formMethod} aria-label="HTTP method">
			<option value="GET">GET</option>
			<option value="POST">POST</option>
		</select>
		<button type="submit">Add</button>
		{#if formError}<span class="form-error">{formError}</span>{/if}
	</form>
{/if}

<div class="cards">
	{#each allApis as api (api.id)}
		{@const r = results[api.id]}
		<section class="card">
			<header class="card-head">
				<div class="title">
					<span class="dot {r.status}" title={r.status}></span>
					{#if api.docs}
						<a href={api.docs} target="_blank" rel="noopener">{api.name}</a>
					{:else}
						<span>{api.name}</span>
					{/if}
					{#if 'custom' in api && api.custom}
						<button
							class="remove"
							title="Remove endpoint"
							aria-label="Remove {api.name}"
							onclick={() => removeCustom(api.id)}>×</button
						>
					{/if}
				</div>
				<div class="metrics">
					<span class="metric">
						<span class="m-label">HTTP</span>
						<span class="m-value">{r.httpStatus ?? (r.status === 'pending' ? '…' : '—')}</span>
					</span>
					<span class="metric">
						<span class="m-label">Latency</span>
						<span class="m-value">{r.latencyMs != null ? `${r.latencyMs} ms` : '—'}</span>
					</span>
					<span class="metric">
						<span class="m-label">Checked</span>
						<span class="m-value">{fmtAge(r.checkedAt)}</span>
					</span>
				</div>
			</header>
			<Histogram buckets={buckets[api.id]} />
			{#if r.status === 'down' || r.status === 'degraded'}
				<div class="runbooks">
					<span class="runbooks-label">Fix:</span>
					{#if api.runbooks && api.runbooks.length}
						{#each api.runbooks as rb}
							<a href={rb.url} target="_blank" rel="noopener">{rb.label}</a>
						{/each}
					{:else if api.docs}
						<a href={api.docs} target="_blank" rel="noopener">Docs</a>
					{/if}
					<a href={api.url} target="_blank" rel="noopener">Open endpoint</a>
				</div>
			{/if}
			<div class="url">{api.url}</div>
		</section>
	{/each}
</div>

<p class="note">
	Probes run in your browser every {REFRESH_MS / 1000}s. CORS-blocked requests appear as
	<em>down</em> — these APIs all advertise CORS, but transient failures may surface as network
	errors.
</p>

<style>
	h1 {
		margin-bottom: 1rem;
	}

	.summary {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 1.25rem;
		flex-wrap: wrap;
	}

	.pill {
		padding: 0.25rem 0.6rem;
		border-radius: 999px;
		font-size: 0.85rem;
		font-weight: 500;
		background: #eee;
	}
	.pill.up { background: #d4f5dd; color: #08603a; }
	.pill.degraded { background: #fff3cd; color: #8a6500; }
	.pill.down { background: #fcd9d9; color: #8a1a1a; }
	.pill.pending { background: #e0e7ff; color: #2a3a8a; }

	button {
		padding: 0.4rem 0.9rem;
		border: 1px solid #ccc;
		background: #fff;
		border-radius: 6px;
		cursor: pointer;
	}
	button:disabled { opacity: 0.6; cursor: default; }

	.age {
		color: #777;
		font-size: 0.85rem;
		margin-left: auto;
	}

	.cards {
		display: grid;
		gap: 1rem;
	}

	.card {
		background: #fff;
		border: 1px solid #e5e5e5;
		border-radius: 10px;
		padding: 1rem 1.25rem;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
	}

	.card-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.75rem;
		flex-wrap: wrap;
	}

	.title {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		font-size: 1rem;
		font-weight: 600;
	}
	.title a { color: inherit; text-decoration: none; }
	.title a:hover { text-decoration: underline; }

	.metrics {
		display: flex;
		gap: 1.25rem;
	}

	.metric {
		display: flex;
		flex-direction: column;
		font-size: 0.8rem;
	}

	.m-label {
		color: #888;
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.m-value {
		font-weight: 600;
		color: #222;
	}

	.dot {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: #ccc;
	}
	.dot.up { background: #2cb673; }
	.dot.degraded { background: #e3b13a; }
	.dot.down { background: #d63b3b; }
	.dot.pending { background: #6b86d6; animation: pulse 1s infinite; }

	@keyframes pulse {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.35; }
	}

	.url {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.75rem;
		color: #888;
		margin-top: 0.6rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.runbooks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
		margin-top: 0.6rem;
		padding: 0.45rem 0.6rem;
		background: #fcf3f3;
		border: 1px solid #f3c2c2;
		border-radius: 6px;
		font-size: 0.8rem;
	}
	.runbooks-label {
		font-weight: 600;
		color: #8a1a1a;
	}
	.runbooks a {
		color: #8a1a1a;
		text-decoration: underline;
	}
	.runbooks a:hover {
		color: #5a0d0d;
	}

	.notify-state {
		font-size: 0.85rem;
		color: #777;
	}

	.notify-message {
		font-size: 0.8rem;
		color: #444;
		background: #f5f5f7;
		border: 1px solid #ddd;
		border-radius: 6px;
		padding: 0.3rem 0.55rem;
		max-width: 100%;
	}

	.note {
		margin-top: 1rem;
		color: #666;
		font-size: 0.85rem;
	}

	.add-form {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
		margin-bottom: 1rem;
		padding: 0.75rem;
		background: #f7f7f9;
		border: 1px solid #e5e5e5;
		border-radius: 8px;
	}
	.add-form input[type='text'],
	.add-form input[type='url'] {
		padding: 0.4rem 0.6rem;
		border: 1px solid #ccc;
		border-radius: 6px;
		font: inherit;
	}
	.add-form input[type='url'] {
		flex: 1;
		min-width: 240px;
	}
	.add-form select {
		padding: 0.4rem 0.6rem;
		border: 1px solid #ccc;
		border-radius: 6px;
		background: #fff;
	}
	.form-error {
		color: #8a1a1a;
		font-size: 0.85rem;
	}
	.remove {
		margin-left: 0.4rem;
		padding: 0 0.4rem;
		font-size: 1rem;
		line-height: 1;
		background: transparent;
		border: 1px solid transparent;
		color: #888;
		cursor: pointer;
		border-radius: 4px;
	}
	.remove:hover {
		color: #8a1a1a;
		border-color: #f3c2c2;
		background: #fff3f3;
	}

	@media (max-width: 720px) {
		.card-head {
			flex-direction: column;
			align-items: flex-start;
		}
		.metrics {
			gap: 1rem;
			width: 100%;
		}
		.metric {
			flex: 1;
		}
		.age {
			margin-left: 0;
		}
	}

	@media (max-width: 480px) {
		.card {
			padding: 0.85rem 0.9rem;
		}
		.metrics {
			gap: 0.6rem;
		}
		.metric {
			font-size: 0.75rem;
		}
		h1 {
			font-size: 1.4rem;
		}
	}
</style>
