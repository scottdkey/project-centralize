const PRIVATE_HOSTS = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|::1|fc00:|fd00:)/i;
const PRIVATE_172 = /^172\.(1[6-9]|2[0-9]|3[0-1])\./;

export function validateUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
	let u: URL;
	try {
		u = new URL(raw);
	} catch {
		return { ok: false, error: 'invalid URL' };
	}
	if (u.protocol !== 'http:' && u.protocol !== 'https:') {
		return { ok: false, error: 'only http(s) allowed' };
	}
	const host = u.hostname;
	if (PRIVATE_HOSTS.test(host) || PRIVATE_172.test(host)) {
		return { ok: false, error: 'private/loopback hosts not allowed' };
	}
	return { ok: true, url: u.toString() };
}
