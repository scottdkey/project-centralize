import type { Endpoint, Incident } from '../types.js';
import { localNotifier } from './local.js';
import { slackNotifier } from './slack.js';

export type NotifyEvent = {
	kind: 'open' | 'close';
	endpoint: Endpoint;
	incident: Incident;
};

export interface Notifier {
	name: string;
	enabled: boolean;
	send(ev: NotifyEvent): Promise<void> | void;
}

const notifiers: Notifier[] = [localNotifier, slackNotifier];

export function notify(ev: NotifyEvent) {
	for (const n of notifiers) {
		if (!n.enabled) continue;
		Promise.resolve(n.send(ev)).catch((err) => {
			console.error(`[notify:${n.name}]`, err);
		});
	}
}
