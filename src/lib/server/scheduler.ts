import type { Endpoint } from './types.js';
import { check } from './poller.js';
import { getOrCreate, ingest, remove } from './state.js';

type Slot = {
	endpoint: Endpoint;
	timer: NodeJS.Timeout;
	inFlight: boolean;
};

const slots = new Map<string, Slot>();

function startSlot(endpoint: Endpoint) {
	getOrCreate(endpoint);
	const jitter = Math.floor(Math.random() * Math.min(1000, endpoint.intervalMs));
	const slot: Slot = {
		endpoint,
		inFlight: false,
		timer: setTimeout(() => {
			tick(endpoint.id);
			slot.timer = setInterval(() => tick(endpoint.id), endpoint.intervalMs);
		}, jitter)
	};
	slots.set(endpoint.id, slot);
}

async function tick(id: string) {
	const slot = slots.get(id);
	if (!slot || slot.inFlight) return;
	slot.inFlight = true;
	try {
		const result = await check(slot.endpoint);
		ingest(id, result);
	} finally {
		slot.inFlight = false;
	}
}

function stopSlot(id: string) {
	const slot = slots.get(id);
	if (!slot) return;
	clearTimeout(slot.timer);
	clearInterval(slot.timer);
	slots.delete(id);
	remove(id);
}

export function reconcile(endpoints: Endpoint[]) {
	const desired = new Map(endpoints.map((e) => [e.id, e]));
	for (const id of slots.keys()) {
		if (!desired.has(id)) stopSlot(id);
	}
	for (const [id, endpoint] of desired) {
		const existing = slots.get(id);
		if (!existing) {
			startSlot(endpoint);
		} else if (existing.endpoint.intervalMs !== endpoint.intervalMs || existing.endpoint.url !== endpoint.url) {
			stopSlot(id);
			startSlot(endpoint);
		} else {
			existing.endpoint = endpoint;
			getOrCreate(endpoint);
		}
	}
}

export function stopAll() {
	for (const id of Array.from(slots.keys())) stopSlot(id);
}
