import type { ApiProbe } from './apis';

export type ProbeStatus = 'up' | 'degraded' | 'down' | 'pending';

export type ProbeResult = {
	status: ProbeStatus;
	httpStatus: number | null;
	latencyMs: number | null;
	checkedAt: number | null;
	error?: string;
};

export function emptyResult(): ProbeResult {
	return {
		status: 'pending',
		httpStatus: null,
		latencyMs: null,
		checkedAt: null
	};
}

export async function probe(api: ApiProbe, timeoutMs = 8000): Promise<ProbeResult> {
	const start = performance.now();
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), timeoutMs);

	try {
		const res = await fetch(api.url, {
			method: api.method ?? 'GET',
			headers: api.headers,
			body: api.body,
			signal: ctrl.signal,
			mode: 'cors'
		});
		const latencyMs = Math.round(performance.now() - start);
		const code = res.status;
		let status: ProbeStatus;
		if (code >= 200 && code < 400) status = 'up';
		else if (code === 429) status = 'degraded';
		else if (code >= 500) status = 'down';
		else status = 'degraded';

		return {
			status,
			httpStatus: code,
			latencyMs,
			checkedAt: Date.now()
		};
	} catch (err) {
		return {
			status: 'down',
			httpStatus: null,
			latencyMs: Math.round(performance.now() - start),
			checkedAt: Date.now(),
			error: err instanceof Error ? err.message : String(err)
		};
	} finally {
		clearTimeout(timer);
	}
}
