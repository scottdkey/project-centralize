export type Runbook = { label: string; url: string };

export type ApiProbe = {
	id: string;
	name: string;
	url: string;
	method?: 'GET' | 'POST';
	body?: string;
	headers?: Record<string, string>;
	docs?: string;
	runbooks?: Runbook[];
};

export const APIS: ApiProbe[] = [
	{
		id: 'tvmaze',
		name: 'TVMaze',
		url: 'https://api.tvmaze.com/shows/1',
		docs: 'https://www.tvmaze.com/api',
		runbooks: [
			{ label: 'API docs', url: 'https://www.tvmaze.com/api' },
			{ label: 'Status', url: 'https://downforeveryoneorjustme.com/api.tvmaze.com' }
		]
	},
	{
		id: 'jikan',
		name: 'Jikan (MyAnimeList)',
		url: 'https://api.jikan.moe/v4/anime/1',
		docs: 'https://docs.api.jikan.moe/',
		runbooks: [
			{ label: 'API docs', url: 'https://docs.api.jikan.moe/' },
			{ label: 'GitHub issues', url: 'https://github.com/jikan-me/jikan-rest/issues' }
		]
	},
	{
		id: 'anilist',
		name: 'AniList',
		url: 'https://graphql.anilist.co',
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ query: '{ Media(id:1,type:ANIME){ id } }' }),
		docs: 'https://docs.anilist.co/',
		runbooks: [
			{ label: 'API docs', url: 'https://docs.anilist.co/' },
			{ label: 'Status', url: 'https://anilist.co/forum/recent' }
		]
	},
	{
		id: 'kitsu',
		name: 'Kitsu',
		url: 'https://kitsu.io/api/edge/anime/1',
		docs: 'https://kitsu.docs.apiary.io/',
		runbooks: [{ label: 'API docs', url: 'https://kitsu.docs.apiary.io/' }]
	},
	{
		id: 'ghibli',
		name: 'Studio Ghibli',
		url: 'https://ghibliapi.vercel.app/films',
		docs: 'https://ghibliapi.vercel.app/',
		runbooks: [
			{ label: 'API docs', url: 'https://ghibliapi.vercel.app/' },
			{ label: 'Vercel status', url: 'https://www.vercel-status.com/' }
		]
	},
	{
		id: 'swapi',
		name: 'SWAPI',
		url: 'https://swapi.dev/api/films/1/',
		docs: 'https://swapi.dev/documentation',
		runbooks: [{ label: 'API docs', url: 'https://swapi.dev/documentation' }]
	},
	{
		id: 'swapi-tech',
		name: 'SWAPI.tech',
		url: 'https://swapi.tech/api/films',
		docs: 'https://swapi.tech/documentation',
		runbooks: [{ label: 'API docs', url: 'https://swapi.tech/documentation' }]
	}
];
