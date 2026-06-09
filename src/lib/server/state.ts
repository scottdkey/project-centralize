import { randomUUID } from 'node:crypto';
import type { Check, Endpoint, Incident, Status } from './types.js';
import { RingBuffer } from './ringBuffer.js';
import { notify } from './notify/index.js';

const HISTORY_CAPACITY = 3600;
const TRANSITION_THRESHOLD = 3;

export type EndpointState = {
	endpoint: Endpoint;
	current: Status;
	history: RingBuffer<Check>;
	consecutiveBad: number;
	consecutiveGood: number;
	openIncident: Incident | null;
};

const state = new Map<string, EndpointState>();

export function getOrCreate(endpoint: Endpoint): EndpointState {
	let s = state.get(endpoint.id);
	if (!s) {
		s = {
			endpoint,
			current: 'unknown',
			history: new RingBuffer<Check>(HISTORY_CAPACITY),
			consecutiveBad: 0,
			consecutiveGood: 0,
			openIncident: null
		};
		state.set(endpoint.id, s);
	} else {
		s.endpoint = endpoint;
	}
	return s;
}

export function remove(id: string) {
	state.delete(id);
}

export function all(): EndpointState[] {
	return Array.from(state.values());
}

export function get(id: string): EndpointState | undefined {
	return state.get(id);
}

export function ingest(endpointId: string, check: Check) {
	const s = state.get(endpointId);
	if (!s) return;
	s.history.push(check);

	const bad = check.status !== 'up';
	if (bad) {
		s.consecutiveBad++;
		s.consecutiveGood = 0;
	} else {
		s.consecutiveGood++;
		s.consecutiveBad = 0;
	}

	if (
		bad &&
		s.consecutiveBad >= TRANSITION_THRESHOLD &&
		(s.current === 'up' || s.current === 'unknown')
	) {
		s.current = check.status;
		s.openIncident = {
			id: randomUUID(),
			endpointId,
			startedAt: check.ts,
			endedAt: null,
			severity: check.status === 'down' ? 'down' : 'degraded'
		};
		notify({ kind: 'open', endpoint: s.endpoint, incident: s.openIncident });
	} else if (!bad && s.consecutiveGood >= TRANSITION_THRESHOLD && s.current !== 'up') {
		const incident = s.openIncident;
		s.current = 'up';
		s.openIncident = null;
		if (incident) {
			incident.endedAt = check.ts;
			notify({ kind: 'close', endpoint: s.endpoint, incident });
		}
	} else if (s.current === 'unknown' && !bad) {
		s.current = 'up';
	}
}

export function uptimePct(s: EndpointState, windowMs: number): number {
	const cutoff = Date.now() - windowMs;
	const recent = s.history.toArray().filter((c) => c.ts >= cutoff);
	if (recent.length === 0) return 0;
	const up = recent.filter((c) => c.status === 'up').length;
	return up / recent.length;
}
