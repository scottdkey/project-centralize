import type { ApiProbe } from './apis';

const STORAGE_KEY = 'project-centralize:custom-endpoints:v1';

export type CustomEndpoint = ApiProbe & { custom: true };

export function loadCustom(): CustomEndpoint[] {
	if (typeof localStorage === 'undefined') return [];
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw) as CustomEndpoint[];
		return Array.isArray(parsed) ? parsed.filter(isValidStored) : [];
	} catch {
		return [];
	}
}

function isValidStored(e: unknown): e is CustomEndpoint {
	return (
		!!e &&
		typeof e === 'object' &&
		typeof (e as CustomEndpoint).id === 'string' &&
		typeof (e as CustomEndpoint).name === 'string' &&
		typeof (e as CustomEndpoint).url === 'string'
	);
}

export function saveCustom(list: CustomEndpoint[]): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export type ValidationResult = { ok: true; url: string } | { ok: false; error: string };

export function validateCustomUrl(raw: string): ValidationResult {
	const trimmed = raw.trim();
	if (!trimmed) return { ok: false, error: 'URL is required' };
	let u: URL;
	try {
		u = new URL(trimmed);
	} catch {
		return { ok: false, error: 'Not a valid URL' };
	}
	if (u.protocol !== 'http:' && u.protocol !== 'https:') {
		return { ok: false, error: 'Only http(s) URLs are supported' };
	}
	if (u.username || u.password) {
		return { ok: false, error: 'URL credentials are not allowed' };
	}
	return { ok: true, url: u.toString() };
}

export type MakeResult =
	| { ok: true; endpoint: CustomEndpoint }
	| { ok: false; error: string };

export function makeCustomEndpoint(input: {
	name: string;
	url: string;
	method?: 'GET' | 'POST';
}): MakeResult {
	const v = validateCustomUrl(input.url);
	if (!v.ok) return { ok: false, error: v.error };
	const name = input.name.trim() || new URL(v.url).hostname;
	const endpoint: CustomEndpoint = {
		id: `custom-${crypto.randomUUID()}`,
		name,
		url: v.url,
		method: input.method ?? 'GET',
		custom: true
	};
	return { ok: true, endpoint };
}
