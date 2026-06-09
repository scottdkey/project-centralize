import { error, json } from '@sveltejs/kit';
import {
	addUserEndpoint,
	loadAllEndpoints,
	loadUserEndpoints,
	removeUserEndpoint
} from '$lib/server/endpoints.js';
import { reconcile } from '$lib/server/scheduler.js';
import type { UserEndpointInput } from '$lib/server/types.js';

export const GET = async () => {
	const [all, user] = await Promise.all([loadAllEndpoints(), loadUserEndpoints()]);
	return json({ all, user });
};

export const POST = async ({ request }) => {
	const body = (await request.json()) as UserEndpointInput;
	if (!body?.url) throw error(400, 'url required');
	const result = await addUserEndpoint(body);
	if (!result.ok) throw error(400, result.error);
	const endpoints = await loadAllEndpoints();
	reconcile(endpoints);
	return json({ endpoint: result.endpoint }, { status: 201 });
};

export const DELETE = async ({ request }) => {
	const { id } = (await request.json()) as { id: string };
	if (!id) throw error(400, 'id required');
	const removed = await removeUserEndpoint(id);
	if (!removed) throw error(404, 'not found');
	const endpoints = await loadAllEndpoints();
	reconcile(endpoints);
	return json({ ok: true });
};
