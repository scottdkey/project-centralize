import type { ProbeResult, ProbeStatus } from './uptime';

export type Sample = {
	t: number;
	latencyMs: number | null;
	status: ProbeStatus;
	httpStatus: number | null;
};

export const WINDOW_MS = 60 * 60 * 1000;
export const BUCKET_MS = 60 * 1000;
export const BUCKETS = WINDOW_MS / BUCKET_MS;

export type Bucket = {
	start: number;
	count: number;
	avgLatency: number | null;
	worst: ProbeStatus | null;
};

const STATUS_RANK: Record<ProbeStatus, number> = {
	up: 0,
	pending: 1,
	degraded: 2,
	down: 3
};

export class History {
	private samples = new Map<string, Sample[]>();

	seed(id: string, opts: { minutes?: number; baseLatency?: number; jitter?: number } = {}) {
		const minutes = opts.minutes ?? 30;
		const base = opts.baseLatency ?? 150;
		const jitter = opts.jitter ?? 80;
		const now = Date.now();
		const arr: Sample[] = [];
		for (let m = minutes; m >= 1; m--) {
			const t = now - m * BUCKET_MS + Math.floor(Math.random() * BUCKET_MS);
			const roll = Math.random();
			let status: ProbeStatus = 'up';
			let httpStatus: number | null = 200;
			let latencyMs: number | null = Math.max(20, Math.round(base + (Math.random() - 0.5) * 2 * jitter));
			if (roll > 0.97) {
				status = 'down';
				httpStatus = 503;
				latencyMs = null;
			} else if (roll > 0.9) {
				status = 'degraded';
				httpStatus = 429;
				latencyMs = Math.round(latencyMs! * 2.5);
			}
			arr.push({ t, latencyMs, status, httpStatus });
		}
		const existing = this.samples.get(id) ?? [];
		this.samples.set(id, [...arr, ...existing].sort((a, b) => a.t - b.t));
	}

	record(id: string, r: ProbeResult) {
		if (r.checkedAt == null) return;
		const arr = this.samples.get(id) ?? [];
		arr.push({
			t: r.checkedAt,
			latencyMs: r.latencyMs,
			status: r.status,
			httpStatus: r.httpStatus
		});
		const cutoff = Date.now() - WINDOW_MS;
		while (arr.length && arr[0].t < cutoff) arr.shift();
		this.samples.set(id, arr);
	}

	get(id: string): Sample[] {
		return this.samples.get(id) ?? [];
	}

	bucketize(id: string, now = Date.now()): Bucket[] {
		const start = now - WINDOW_MS;
		const buckets: Bucket[] = Array.from({ length: BUCKETS }, (_, i) => ({
			start: start + i * BUCKET_MS,
			count: 0,
			avgLatency: null,
			worst: null
		}));
		const latencySum = new Array(BUCKETS).fill(0);
		const latencyN = new Array(BUCKETS).fill(0);

		for (const s of this.get(id)) {
			const idx = Math.floor((s.t - start) / BUCKET_MS);
			if (idx < 0 || idx >= BUCKETS) continue;
			const b = buckets[idx];
			b.count++;
			if (s.latencyMs != null) {
				latencySum[idx] += s.latencyMs;
				latencyN[idx]++;
			}
			if (b.worst == null || STATUS_RANK[s.status] > STATUS_RANK[b.worst]) {
				b.worst = s.status;
			}
		}

		for (let i = 0; i < BUCKETS; i++) {
			if (latencyN[i] > 0) buckets[i].avgLatency = latencySum[i] / latencyN[i];
		}
		return buckets;
	}
}
