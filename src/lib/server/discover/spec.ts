import type { Candidate, Normalized } from './types.js';
import { timedFetch } from './types.js';

const OPENAPI_PATHS = [
	'/openapi.json',
	'/openapi.yaml',
	'/swagger.json',
	'/swagger/v1/swagger.json',
	'/v1/openapi.json',
	'/v2/openapi.json',
	'/v3/openapi.json',
	'/api-docs',
	'/api/openapi.json',
	'/api/swagger.json',
	'/api/docs/openapi.json'
];

const GRAPHQL_PATHS = ['/graphql', '/api/graphql', '/v1/graphql', '/query'];

const HEALTH_KEYWORDS = /health|status|ping|live|ready|heartbeat/i;

export async function specDiscovery(n: Normalized): Promise<Candidate[]> {
	if (!n.origin) return [];
	const out: Candidate[] = [];
	const probes = await Promise.allSettled([
		...OPENAPI_PATHS.map((p) => probeOpenAPI(n.origin + p)),
		...GRAPHQL_PATHS.map((p) => probeGraphQL(n.origin + p))
	]);
	for (const r of probes) {
		if (r.status === 'fulfilled' && r.value) out.push(...r.value);
	}
	return out;
}

async function probeOpenAPI(url: string): Promise<Candidate[]> {
	const res = await timedFetch(url, { headers: { accept: 'application/json' } });
	if (!res || !res.ok) return [];
	const ct = res.headers.get('content-type') ?? '';
	if (!ct.includes('json')) return [];
	let doc: unknown;
	try {
		doc = await res.json();
	} catch {
		return [];
	}
	const spec = doc as {
		servers?: { url: string }[];
		paths?: Record<string, Record<string, { parameters?: { required?: boolean }[]; tags?: string[] }>>;
	};
	if (!spec.paths) return [];
	const origin = new URL(url).origin;
	const base = spec.servers?.[0]?.url
		? new URL(spec.servers[0].url, origin).toString().replace(/\/$/, '')
		: origin;

	const out: Candidate[] = [];
	for (const [path, methods] of Object.entries(spec.paths)) {
		const get = methods.get;
		if (!get) continue;
		const required = (get.parameters ?? []).some((p) => p.required);
		if (required) continue;
		const tagged = (get.tags ?? []).some((t) => HEALTH_KEYWORDS.test(t)) || HEALTH_KEYWORDS.test(path);
		const probeUrl = `${base}${path}`;
		out.push({
			url: probeUrl,
			method: 'GET',
			expectedStatus: 200,
			tier: 'spec',
			confidence: tagged ? 95 : 75,
			reason: tagged ? `OpenAPI op tagged health: ${path}` : `OpenAPI no-param GET: ${path}`,
			docs: url
		});
	}
	return out.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
}

async function probeGraphQL(url: string): Promise<Candidate[]> {
	const body = JSON.stringify({ query: '{ __typename }' });
	const res = await timedFetch(url, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body
	});
	if (!res || !res.ok) return [];
	const ct = res.headers.get('content-type') ?? '';
	if (!ct.includes('json')) return [];
	let doc: { data?: unknown; errors?: unknown };
	try {
		doc = await res.json();
	} catch {
		return [];
	}
	if (!doc.data && !doc.errors) return [];
	return [
		{
			url,
			method: 'POST',
			expectedStatus: 200,
			headers: { 'content-type': 'application/json' },
			body,
			tier: 'spec',
			confidence: 90,
			reason: 'GraphQL __typename introspection succeeded',
			docs: url
		}
	];
}
