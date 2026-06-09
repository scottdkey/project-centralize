import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Endpoint, UserEndpointInput } from './types.js';
import { validateUrl } from './validate.js';

const DATA_DIR = resolve(process.cwd(), 'data');
const AGENT_FILE = resolve(DATA_DIR, 'agent-endpoints.json');
const USER_FILE = resolve(DATA_DIR, 'user-endpoints.json');

async function ensureDir() {
	if (!existsSync(DATA_DIR)) await mkdir(DATA_DIR, { recursive: true });
}

async function readJson<T>(path: string, fallback: T): Promise<T> {
	if (!existsSync(path)) return fallback;
	try {
		return JSON.parse(await readFile(path, 'utf8')) as T;
	} catch {
		return fallback;
	}
}

export async function loadAgentEndpoints(): Promise<Endpoint[]> {
	const raw = await readJson<Partial<Endpoint>[]>(AGENT_FILE, []);
	return raw.map((e) => ({
		id: e.id ?? randomUUID(),
		name: e.name ?? e.url ?? 'unnamed',
		url: e.url!,
		method: e.method ?? 'GET',
		expectedStatus: e.expectedStatus ?? 200,
		headers: e.headers,
		intervalMs: e.intervalMs ?? 1000,
		source: 'agent'
	}));
}

export async function loadUserEndpoints(): Promise<Endpoint[]> {
	return readJson<Endpoint[]>(USER_FILE, []);
}

async function writeUserEndpoints(list: Endpoint[]) {
	await ensureDir();
	await writeFile(USER_FILE, JSON.stringify(list, null, 2));
}

export async function addUserEndpoint(
	input: UserEndpointInput
): Promise<{ ok: true; endpoint: Endpoint } | { ok: false; error: string }> {
	const v = validateUrl(input.url);
	if (!v.ok) return { ok: false, error: v.error };
	const endpoint: Endpoint = {
		id: randomUUID(),
		name: input.name?.trim() || v.url,
		url: v.url,
		method: input.method ?? 'GET',
		expectedStatus: input.expectedStatus ?? 200,
		headers: input.headers,
		intervalMs: Math.max(1000, input.intervalMs ?? 5000),
		source: 'user'
	};
	const list = await loadUserEndpoints();
	list.push(endpoint);
	await writeUserEndpoints(list);
	return { ok: true, endpoint };
}

export async function removeUserEndpoint(id: string): Promise<boolean> {
	const list = await loadUserEndpoints();
	const next = list.filter((e) => e.id !== id);
	if (next.length === list.length) return false;
	await writeUserEndpoints(next);
	return true;
}

export async function loadAllEndpoints(): Promise<Endpoint[]> {
	const [agent, user] = await Promise.all([loadAgentEndpoints(), loadUserEndpoints()]);
	return [...agent, ...user];
}
