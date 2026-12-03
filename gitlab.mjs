export function gitlab(rawUrl, token) {
    if (!rawUrl || !token?.trim()) throw Error('Set GITLAB_URL and GITLAB_TOKEN in your shell.');
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
        throw Error('Use an HTTPS GitLab URL without credentials or query parameters.');
    }
    const base = url.href.replace(/\/+$/, '') + '/api/v4/';

    async function request(path, params, allowed = []) {
        const endpoint = new URL(path, base);
        endpoint.search = new URLSearchParams(params);
        let response;
        try {
            response = await fetch(endpoint, {
                headers: {'PRIVATE-TOKEN': token, Accept: 'application/json'},
                redirect: 'manual', signal: AbortSignal.timeout(30_000)
            });
        } catch (error) {
            throw Error('Connection failed. Check VPN, DNS and your corporate CA. '
                + (error.cause?.code ?? error.name));
        }
        if (allowed.includes(response.status)) return {data: null, headers: response.headers};
        if (!response.ok) throw Error('GitLab API ' + path + ' → HTTP ' + response.status
            + (response.status === 429 ? '. Retry after the rate limit resets.' : ''));
        if (!response.headers.get('content-type')?.includes('application/json')) {
            throw Error('GitLab API ' + path + ' returned an unexpected response. Check the base URL.');
        }
        return {data: await response.json(), headers: response.headers};
    }

    return {
        async get(path, allowed) {
            return (await request(path, {}, allowed)).data;
        },
        async list(path, params) {
            const rows = [];
            const ids = new Set();
            for (let page = 1; ; page++) {
                const {data, headers} = await request(path, {...params, page, per_page: 100});
                if (!Array.isArray(data)) throw Error('Expected a list from GitLab API ' + path);
                for (const row of data) {
                    if (ids.has(row.id)) continue;
                    ids.add(row.id);
                    rows.push(row);
                }
                const next = headers.get('x-next-page');
                if ((next === null && data.length < 100) || next === '') return rows;
                if (next !== null && Number(next) !== page + 1) throw Error('Unexpected GitLab pagination.');
            }
        },
    };
}
