<script lang="ts">
	type UserEndpoint = {
		id: string;
		name: string;
		url: string;
		method: 'GET' | 'HEAD';
		expectedStatus: number;
		intervalMs: number;
	};

	let { onAdded }: { onAdded?: (e: UserEndpoint) => void } = $props();

	let name = $state('');
	let url = $state('');
	let method = $state<'GET' | 'HEAD'>('GET');
	let expectedStatus = $state(200);
	let intervalMs = $state(5000);
	let submitting = $state(false);
	let error = $state<string | null>(null);

	const LS_KEY = 'user-endpoints';

	function cacheLocally(e: UserEndpoint) {
		try {
			const raw = localStorage.getItem(LS_KEY);
			const list: UserEndpoint[] = raw ? JSON.parse(raw) : [];
			list.push(e);
			localStorage.setItem(LS_KEY, JSON.stringify(list));
		} catch {}
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (submitting) return;
		error = null;
		submitting = true;
		try {
			const res = await fetch('/api/endpoints', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					name: name.trim() || undefined,
					url: url.trim(),
					method,
					expectedStatus,
					intervalMs
				})
			});
			if (!res.ok) {
				const body = await res.json().catch(() => ({}));
				error = body.message ?? `HTTP ${res.status}`;
				return;
			}
			const { endpoint } = await res.json();
			cacheLocally(endpoint);
			onAdded?.(endpoint);
			name = '';
			url = '';
			method = 'GET';
			expectedStatus = 200;
			intervalMs = 5000;
		} catch (err) {
			error = err instanceof Error ? err.message : String(err);
		} finally {
			submitting = false;
		}
	}
</script>

<form class="add-form" onsubmit={submit}>
	<div class="row">
		<label class="field grow">
			<span>Name</span>
			<input type="text" bind:value={name} placeholder="My API" />
		</label>
		<label class="field grow2">
			<span>URL</span>
			<input
				type="url"
				required
				bind:value={url}
				placeholder="https://example.com/health"
			/>
		</label>
	</div>

	<div class="row">
		<label class="field">
			<span>Method</span>
			<select bind:value={method}>
				<option>GET</option>
				<option>HEAD</option>
			</select>
		</label>
		<label class="field">
			<span>Expected status</span>
			<input type="number" min="100" max="599" bind:value={expectedStatus} />
		</label>
		<label class="field">
			<span>Interval (ms)</span>
			<input type="number" min="1000" step="500" bind:value={intervalMs} />
		</label>
		<button type="submit" disabled={submitting || !url.trim()}>
			{submitting ? 'Adding…' : 'Add'}
		</button>
	</div>

	{#if error}<div class="error">{error}</div>{/if}
	<div class="hint">
		Intervals below 5s against third-party hosts may get you rate-limited or blocked.
	</div>
</form>

<style>
	.add-form {
		background: #fff;
		border: 1px solid #e5e5e5;
		border-radius: 10px;
		padding: 1rem 1.25rem;
		margin-bottom: 1.25rem;
		display: grid;
		gap: 0.75rem;
	}

	.row {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
		align-items: flex-end;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.8rem;
		color: #555;
		min-width: 110px;
	}

	.field.grow { flex: 1 1 160px; }
	.field.grow2 { flex: 2 1 240px; }

	input,
	select {
		padding: 0.4rem 0.55rem;
		border: 1px solid #ccc;
		border-radius: 6px;
		font: inherit;
		background: #fff;
	}

	button {
		padding: 0.5rem 1.1rem;
		border: 1px solid #1a1a1a;
		background: #1a1a1a;
		color: #fff;
		border-radius: 6px;
		cursor: pointer;
		font-weight: 500;
	}
	button:disabled { opacity: 0.5; cursor: default; }

	.error {
		color: #8a1a1a;
		background: #fcd9d9;
		padding: 0.4rem 0.6rem;
		border-radius: 6px;
		font-size: 0.85rem;
	}

	.hint {
		color: #888;
		font-size: 0.75rem;
	}
</style>
