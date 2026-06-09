import type { Normalized } from './types.js';
import { timedFetch } from './types.js';

export async function normalize(input: string): Promise<Normalized> {
	const raw = input.trim();
	const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

	let parsed: URL;
	try {
		parsed = new URL(withScheme);
	} catch {
		return {
			input: raw,
			origin: '',
			basePath: '/',
			finalUrl: withScheme,
			reachable: false
		};
	}

	const origin = parsed.origin;
	const basePath = parsed.pathname.endsWith('/') ? parsed.pathname : `${parsed.pathname}/`;

	const res = await timedFetch(parsed.toString(), { method: 'GET' });
	if (res) {
		const finalUrl = new URL(res.url);
		return {
			input: raw,
			origin: finalUrl.origin,
			basePath: finalUrl.pathname.endsWith('/') ? finalUrl.pathname : `${finalUrl.pathname}/`,
			finalUrl: res.url,
			reachable: res.status < 500
		};
	}

	const httpUrl = withScheme.replace(/^https:/i, 'http:');
	const fallback = await timedFetch(httpUrl);
	if (fallback) {
		const f = new URL(fallback.url);
		return {
			input: raw,
			origin: f.origin,
			basePath: f.pathname.endsWith('/') ? f.pathname : `${f.pathname}/`,
			finalUrl: fallback.url,
			reachable: fallback.status < 500
		};
	}

	return { input: raw, origin, basePath, finalUrl: parsed.toString(), reachable: false };
}
