import { exec } from 'node:child_process';
import type { Notifier } from './index.js';

function osascriptNotify(title: string, message: string) {
	const t = title.replace(/"/g, '\\"');
	const m = message.replace(/"/g, '\\"');
	exec(`osascript -e 'display notification "${m}" with title "${t}"'`, () => {});
}

export const localNotifier: Notifier = {
	name: 'local',
	enabled: process.platform === 'darwin',
	send(ev) {
		const verb = ev.kind === 'open' ? 'DOWN' : 'recovered';
		const title = `[${verb}] ${ev.endpoint.name}`;
		const msg =
			ev.kind === 'open'
				? `${ev.incident.severity} — ${ev.endpoint.url}`
				: `back up after ${Math.round(((ev.incident.endedAt ?? 0) - ev.incident.startedAt) / 1000)}s`;
		osascriptNotify(title, msg);
		console.log(`[notify] ${title}: ${msg}`);
	}
};
