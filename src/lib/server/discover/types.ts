export type Tier = 'spec' | 'well-known' | 'sitemap' | 'fallback';

export type Candidate = {
	url: string;
	method: 'GET' | 'HEAD' | 'POST';
	expectedStatus: number;
	headers?: Record<string, string>;
	body?: string;
	tier: Tier;
	confidence: number;
	reason: string;
	docs?: string;
	statusPage?: string;
};

export type Normalized = {
	input: string;
	origin: string;
	basePath: string;
	finalUrl: string;
	reachable: boolean;
};

export type DiscoverResult = {
	normalized: Normalized;
	candidates: Candidate[];
	stoppedAt: Tier | null;
};

export const CONFIDENCE_THRESHOLD = 70;
export const FETCH_TIMEOUT_MS = 4000;
export const TOTAL_BUDGET_MS = 8000;

export async function timedFetch(url: string, init?: RequestInit): Promise<Response | null> {
	const ctl = AbortSignal.timeout(FETCH_TIMEOUT_MS);
	try {
		return await fetch(url, { ...init, signal: ctl, redirect: 'follow' });
	} catch {
		return null;
	}
}
