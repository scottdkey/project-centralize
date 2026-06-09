export type Status = 'up' | 'degraded' | 'down' | 'unknown';

export type Endpoint = {
	id: string;
	name: string;
	url: string;
	method: 'GET' | 'HEAD';
	expectedStatus: number;
	headers?: Record<string, string>;
	intervalMs: number;
	source: 'agent' | 'user';
};

export type Check = {
	ts: number;
	status: Exclude<Status, 'unknown'>;
	latencyMs: number;
	httpCode: number | null;
	error: string | null;
};

export type Incident = {
	id: string;
	endpointId: string;
	startedAt: number;
	endedAt: number | null;
	severity: 'degraded' | 'down';
};

export type UserEndpointInput = {
	name: string;
	url: string;
	method?: 'GET' | 'HEAD';
	expectedStatus?: number;
	headers?: Record<string, string>;
	intervalMs?: number;
};
