import type { ProbeStatus } from './uptime';

const PREF_KEY = 'project-centralize:notifications-enabled:v1';

export type NotifyPermission = 'default' | 'granted' | 'denied' | 'unsupported';

export function isSupported(): boolean {
	return typeof window !== 'undefined' && 'Notification' in window;
}

export function currentPermission(): NotifyPermission {
	if (!isSupported()) return 'unsupported';
	return Notification.permission;
}

export function loadEnabled(): boolean {
	if (typeof localStorage === 'undefined') return false;
	return localStorage.getItem(PREF_KEY) === '1';
}

export function saveEnabled(enabled: boolean): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.setItem(PREF_KEY, enabled ? '1' : '0');
}

export async function requestPermission(): Promise<NotifyPermission> {
	if (!isSupported()) return 'unsupported';
	if (Notification.permission === 'granted') return 'granted';
	if (Notification.permission === 'denied') return 'denied';
	const result = await Notification.requestPermission();
	return result as NotifyPermission;
}

export type DowntimeNotification = {
	name: string;
	status: Extract<ProbeStatus, 'down' | 'degraded'>;
	httpStatus?: number | null;
	primaryUrl?: string;
};

export type TestResult =
	| { ok: true }
	| { ok: false; reason: string };

export async function notifyTest(): Promise<TestResult> {
	if (!isSupported()) {
		return { ok: false, reason: 'Browser does not support the Notification API.' };
	}
	if (Notification.permission === 'denied') {
		return {
			ok: false,
			reason: 'Notifications are blocked. Unblock them in your browser site settings.'
		};
	}
	if (Notification.permission !== 'granted') {
		const result = await Notification.requestPermission();
		if (result !== 'granted') {
			return { ok: false, reason: `Permission not granted (${result}).` };
		}
	}
	try {
		const note = new Notification('🔔 Test notification', {
			body: 'Notifications are working. You will be alerted when a service goes down.',
			tag: 'test-notification'
		});
		note.onclick = () => {
			window.focus();
			note.close();
		};
		return { ok: true };
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		return {
			ok: false,
			reason: `Failed to fire notification: ${msg}. On macOS, also check System Settings → Notifications → your browser is allowed, and Focus/Do Not Disturb is off.`
		};
	}
}

export function notifyDowntime(n: DowntimeNotification): void {
	if (!isSupported() || Notification.permission !== 'granted') return;
	const title = n.status === 'down' ? `🔴 ${n.name} is DOWN` : `🟡 ${n.name} degraded`;
	const httpPart = n.httpStatus != null ? ` (HTTP ${n.httpStatus})` : '';
	const body = `${n.status === 'down' ? 'Service unreachable' : 'Slow or partial response'}${httpPart}. Click to open runbook.`;
	const note = new Notification(title, {
		body,
		tag: `downtime:${n.name}`
	});
	if (n.primaryUrl) {
		note.onclick = () => {
			window.focus();
			window.open(n.primaryUrl!, '_blank', 'noopener');
			note.close();
		};
	}
}
