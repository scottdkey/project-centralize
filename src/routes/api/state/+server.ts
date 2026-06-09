import { json } from '@sveltejs/kit';
import { all, uptimePct } from '$lib/server/state.js';

export const GET = async () => {
	const states = all().map((s) => ({
		id: s.endpoint.id,
		name: s.endpoint.name,
		url: s.endpoint.url,
		source: s.endpoint.source,
		intervalMs: s.endpoint.intervalMs,
		current: s.current,
		latest: s.history.latest() ?? null,
		uptime: {
			'1m': uptimePct(s, 60_000),
			'5m': uptimePct(s, 5 * 60_000),
			'1h': uptimePct(s, 60 * 60_000)
		},
		openIncident: s.openIncident
	}));
	return json({ endpoints: states, ts: Date.now() });
};
