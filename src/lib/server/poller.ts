import type { Check, Endpoint } from './types.js';

const TIMEOUT_MS = 800;
const DEGRADED_LATENCY_MS = 500;

export async function check(endpoint: Endpoint): Promise<Check> {
	const ts = Date.now();
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	const start = performance.now();
	try {
		const res = await fetch(endpoint.url, {
			method: endpoint.method,
			headers: endpoint.headers,
			signal: controller.signal
		});
		const latencyMs = Math.round(performance.now() - start);
		const ok = res.status === endpoint.expectedStatus;
		return {
			ts,
			status: !ok ? 'down' : latencyMs > DEGRADED_LATENCY_MS ? 'degraded' : 'up',
			latencyMs,
			httpCode: res.status,
			error: ok ? null : `unexpected status ${res.status}`
		};
	} catch (e) {
		const latencyMs = Math.round(performance.now() - start);
		const err = e instanceof Error ? e.message : String(e);
		return {
			ts,
			status: 'down',
			latencyMs,
			httpCode: null,
			error: controller.signal.aborted ? 'timeout' : err
		};
	} finally {
		clearTimeout(timer);
	}
}
