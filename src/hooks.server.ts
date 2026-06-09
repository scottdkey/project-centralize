import { loadAllEndpoints } from '$lib/server/endpoints.js';
import { reconcile, stopAll } from '$lib/server/scheduler.js';

let booted = false;

async function boot() {
	if (booted) return;
	booted = true;
	const endpoints = await loadAllEndpoints();
	reconcile(endpoints);
	console.log(`[daemon] started with ${endpoints.length} endpoints`);
	const shutdown = () => {
		console.log('[daemon] shutting down');
		stopAll();
		process.exit(0);
	};
	process.once('SIGTERM', shutdown);
	process.once('SIGINT', shutdown);
}

boot().catch((err) => {
	console.error('[daemon] boot failed', err);
});

export const handle = async ({ event, resolve }) => resolve(event);
