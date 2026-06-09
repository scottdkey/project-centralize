# Free Movie/Entertainment APIs — No Auth Required

APIs that can be hit directly without any signup or key. Ideal for a v1 uptime tracker.

> **Future enhancement:** TMDB, OMDb, and Trakt offer free API keys with no payment but require signup. They're listed in the *Future* section below — wire them in once key-management is added.

---

## 1. No-Auth APIs (use these now)

### 1.1 TVMaze
- **Base URL:** `https://api.tvmaze.com`
- **Rate limit:** 20 req / 10s per IP
- **Endpoints:**
  - `GET /shows` — paginated list
  - `GET /shows/{id}` — show details
  - `GET /shows/{id}/episodes`
  - `GET /shows/{id}/cast`
  - `GET /search/shows?q=girls`
  - `GET /singlesearch/shows?q=girls`
  - `GET /search/people?q=lauren`
  - `GET /schedule?country=US&date=2026-06-09`
  - `GET /schedule/full`
- **Suggested probe:** `GET /shows/1`

### 1.2 Jikan (MyAnimeList)
- **Base URL:** `https://api.jikan.moe/v4`
- **Rate limit:** 3 req/s, 60 req/min
- **Endpoints:**
  - `GET /anime/{id}`
  - `GET /anime/{id}/full`
  - `GET /top/anime`
  - `GET /anime?q=naruto&limit=10`
  - `GET /seasons/now`
  - `GET /schedules`
  - `GET /genres/anime`
- **Suggested probe:** `GET /anime/1`

### 1.3 AniList (GraphQL)
- **Base URL:** `https://graphql.anilist.co`
- **Rate limit:** 90 req/min
- **Endpoint:** `POST /` with GraphQL body
- **Suggested probe:**
  ```bash
  curl -X POST https://graphql.anilist.co \
    -H "Content-Type: application/json" \
    -d '{"query":"{ Media(id:1, type:ANIME){ id } }"}'
  ```

### 1.4 Kitsu
- **Base URL:** `https://kitsu.io/api/edge`
- **Endpoints:**
  - `GET /anime`
  - `GET /anime/{id}`
  - `GET /anime?filter[text]=cowboy`
  - `GET /manga`
- **Suggested probe:** `GET /anime/1`

### 1.5 Studio Ghibli
- **Base URL:** `https://ghibliapi.vercel.app`
- **Endpoints:**
  - `GET /films`
  - `GET /films/{id}`
  - `GET /people`
  - `GET /locations`
  - `GET /species`
  - `GET /vehicles`
- **Suggested probe:** `GET /films`

### 1.6 SWAPI (Star Wars)
- **Base URL:** `https://swapi.dev/api`
- **Endpoints:**
  - `GET /films/`
  - `GET /films/{id}/` (1–6)
  - `GET /people/`, `/planets/`, `/starships/`, `/vehicles/`, `/species/`
- **Suggested probe:** `GET /films/1/`

### 1.7 SWAPI.tech (mirror)
- **Base URL:** `https://swapi.tech/api`
- **Endpoints:**
  - `GET /films`
  - `GET /films/{id}`
  - `GET /people`
- **Suggested probe:** `GET /films`

---

## 2. Status Endpoints (no auth)

| Service | Endpoint |
|---------|----------|
| TMDB platform status | `https://status.themoviedb.org/api/v2/status.json` |

---

## 3. Recommended v1 Set

Seven independent providers, zero secrets:

| # | API | Probe |
|---|-----|-------|
| 1 | TVMaze | `https://api.tvmaze.com/shows/1` |
| 2 | Jikan | `https://api.jikan.moe/v4/anime/1` |
| 3 | AniList | `POST https://graphql.anilist.co` |
| 4 | Kitsu | `https://kitsu.io/api/edge/anime/1` |
| 5 | Studio Ghibli | `https://ghibliapi.vercel.app/films` |
| 6 | SWAPI | `https://swapi.dev/api/films/1/` |
| 7 | SWAPI.tech | `https://swapi.tech/api/films` |

---

## 4. Sample Probes

```bash
curl -sS -o /dev/null -w "tvmaze=%{http_code}\n"     https://api.tvmaze.com/shows/1
curl -sS -o /dev/null -w "jikan=%{http_code}\n"      https://api.jikan.moe/v4/anime/1
curl -sS -o /dev/null -w "kitsu=%{http_code}\n"      https://kitsu.io/api/edge/anime/1
curl -sS -o /dev/null -w "ghibli=%{http_code}\n"     https://ghibliapi.vercel.app/films
curl -sS -o /dev/null -w "swapi=%{http_code}\n"      https://swapi.dev/api/films/1/
curl -sS -o /dev/null -w "swapi-tech=%{http_code}\n" https://swapi.tech/api/films
curl -sS -o /dev/null -w "anilist=%{http_code}\n" -X POST https://graphql.anilist.co \
  -H "Content-Type: application/json" \
  -d '{"query":"{ Media(id:1,type:ANIME){ id } }"}'
```

**HTTP interpretation:**
- `200` → up
- `429` → rate-limited but reachable; treat as up
- `5xx` / timeout / connection refused → down

---

## 5. Future Enhancement — APIs Behind Free Keys

Add once key-management is implemented. All offer free tiers with no payment.

| API | Base URL | Auth Mechanism | Signup |
|-----|----------|---------------|--------|
| TMDB | `https://api.themoviedb.org/3` | `?api_key=KEY` query param | <https://www.themoviedb.org/settings/api> |
| OMDb | `https://www.omdbapi.com` | `?apikey=KEY` query param | <https://www.omdbapi.com/apikey.aspx> |
| Trakt | `https://api.trakt.tv` | `trakt-api-key` + `trakt-api-version: 2` headers | <https://trakt.tv/oauth/applications> |
| RapidAPI (IMDb, Streaming, etc.) | `https://<host>.p.rapidapi.com` | `X-RapidAPI-Key` + `X-RapidAPI-Host` headers | <https://rapidapi.com/> |
