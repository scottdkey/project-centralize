import type { Notifier } from './index.js';

export const slackNotifier: Notifier = {
	name: 'slack',
	enabled: false,
	send() {
		// TODO: implement webhook POST when SLACK_WEBHOOK_URL is configured
	}
};
