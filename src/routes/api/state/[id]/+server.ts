import { error, json } from '@sveltejs/kit';
import { get, uptimePct } from '$lib/server/state.js';

export const GET = async ({ params }) => {
	const s = get(params.id);
	if (!s) throw error(404, 'unknown endpoint');
	return json({
		endpoint: s.endpoint,
		current: s.current,
		history: s.history.toArray(),
		uptime: {
			'1m': uptimePct(s, 60_000),
			'5m': uptimePct(s, 5 * 60_000),
			'1h': uptimePct(s, 60 * 60_000)
		},
		openIncident: s.openIncident
	});
};
