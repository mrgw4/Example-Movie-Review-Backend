<div align="center">

# Mosaic API

### The movie data and account services behind Mosaic.

A REST API for the Mosaic React and Angular frontends, built around the MongoDB Sample MFlix dataset.

**Node.js · TypeScript · Express · MongoDB**

</div>

---

## What it does

| Discover | Accounts | Protect | Discuss |
| --- | --- | --- | --- |
| Search, filter, sort, and paginate the movie catalogue. | Register and manage user accounts and sessions. | Validate input, hash passwords, and authorize user and admin actions. | Create, retrieve, edit, and delete movie comments. |

### More than a catalogue

- **Authentication:** JWT bearer tokens are checked against server-side MongoDB sessions.
- **Movie administration:** Admin-only endpoints create, update, and delete movies.
- **Validation:** Zod schemas validate user input, movie documents, and movie queries.
- **Development tools:** A Docker demo database, a guarded test-database reset, and an importable Postman collection.
- **Automated tests:** Jest and Supertest cover routes, services, validation, authentication, authorization, and error handling.

## Technology

| Area | Stack |
| --- | --- |
| Runtime and language | Node.js, TypeScript |
| API | Express 5 |
| Database | MongoDB, Mongoose |
| Authentication and validation | JWT, bcrypt, Zod |
| Testing and API exploration | Jest, Supertest, Postman |

## Get started

### Requirements

- Node.js 20 or newer
- npm
- Docker Desktop / Docker Engine for the local Docker setup, or a MongoDB deployment for the Atlas setup
- An existing `sample_mflix` database for the Atlas reset workflow

The Docker setup includes a bundled 100-movie sample dataset, so a separate MFlix database is not required.

### Start the backend

Choose one of the following setups. Both run the API on port `5000`.

Do not run the Docker API and the local development server at the same time, as both use the same port.

#### Option A: Docker with local MongoDB

This is the recommended setup for getting the API running without configuring a separate database.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Make sure Docker Desktop (Windows or macOS) or Docker Engine with the Compose plugin (Linux) is running.

3. Start the API and MongoDB:

   ```bash
   npm run docker:up
   ```

4. Check the container status:

   ```bash
   docker compose ps
   ```

   Wait for the `api` service to report as healthy. The API is available at `http://localhost:5000`, and `GET /health` returns its status.

The Docker Compose setup starts MongoDB and the API, then populates the local `mflix_test` database with 100 records from the [MongoDB Sample MFlix dataset](https://www.mongodb.com/docs/atlas/sample-data/sample-mflix/). Most records include poster URLs.

Poster artwork is hosted externally and requires an internet connection. Failed image requests are handled by the frontend's placeholder artwork.

MongoDB is accessible to the API over the private Docker Compose network; its port is not published to the host. This setup uses Compose-provided configuration and does not require or modify a `.env` file.

**Do not also start the backend with `npm run dev` while the Docker API is running.**

To stop the containers:

```bash
npm run docker:down
```

The database volume is preserved when the containers stop.

To restore the bundled demo data:

```bash
npm run docker:reset
```

This replaces the `movies`, `comments`, and `users` collections with the bundled demo data, discarding changes made to those collections. If you have an older Docker volume, run this command once after updating to replace the previous demo dataset.

#### Option B: MongoDB Atlas

This option connects the locally running API to a MongoDB Atlas deployment.

1. Install dependencies:

   ```bash
   npm install
   ```

2. If you do not already have a `.env` file, copy `.env.example` to `.env` in the project root.

   PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Configure `.env`:

   | Variable | Purpose |
   | --- | --- |
   | `MONGODB_URI` | Atlas connection string, **without a database name at the end**. |
   | `DATABASE_SELECTION` | Target database path; the example uses `/mflix_test`. |
   | `JWT_SECRET` | Secret used to sign authentication tokens. Set a unique value for local development. |
   | `PORT` | API port; defaults to `5000`. |
   | `NODE_ENV` | Runtime environment; the example uses `development`. |

   Keep database credentials and secrets out of source control.

4. In Atlas, allow connections from your development machine and ensure the database user has the permissions required for the collections and operations used by the application. Reserved characters in the username or password must be percent-encoded in the connection string.

5. Start the backend:

   ```bash
   npm run dev
   ```

The application appends `DATABASE_SELECTION` to `MONGODB_URI`. With the example configuration, it connects to the `mflix_test` database.

Check the startup output to confirm that MongoDB has connected and the API is listening at `http://localhost:5000`.

##### Loading the MFlix dataset

To populate the Atlas database with MFlix data:

1. Load the MongoDB `sample_mflix` dataset into the same Atlas cluster.
2. Send a `POST` request to `/api/testreset/reset`.

The reset endpoint copies the source `movies`, `comments`, and `users` collections into `mflix_test`, replacing their existing contents. It also creates a test administrator account.

**Only use this endpoint with a disposable development or test database.** See [Test Database Reset](#test-database-reset) for details.

If the Docker API is running, stop it first with:

```bash
npm run docker:down
```

The local development server loads `.env` and uses its configured Atlas connection. It does not connect to the Docker MongoDB container.

## Connecting the Mosaic frontends

The API is available at:

```text
http://localhost:5000
```

The Mosaic React and Angular applications use this API for movie data, user accounts, authentication, and comments.

For local development, the frontends proxy API requests to the backend. Start the backend before launching a frontend so its API requests can be served.

For production, the simplest setup is to route API requests through the frontend host so the browser uses the same origin. This API does not currently register CORS middleware. If you need separate origins, add explicit CORS middleware with an allowlist of trusted frontend origins before deploying; do not rely on an unrestricted origin policy.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the TypeScript server with Nodemon and ts-node |
| `npm run docker:up` | Build and start the API with local MongoDB and demo data |
| `npm run docker:reset` | Restore the local demo data in `mflix_test` |
| `npm run docker:down` | Stop local Docker containers while preserving their data |
| `npm test` | Run the Jest test suite with configured coverage thresholds |
| `npm run test:watch` | Run Jest in watch mode |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm start` | Run the compiled server from `dist/index.js` |

## Tests and checks

### Unit and integration tests

The backend uses **Jest and Supertest** to test route handlers, services, database interactions, authentication, authorisation, validation, and error handling.

Run the complete test suite with:

```bash
npm test
```

Generate a coverage report with:

```bash
npm run test:coverage
```

The suite enforces a minimum of **95% branch coverage**.

The latest test run passed all **386 tests across 13 test suites**, with the following coverage:

| Coverage metric | Result |
| ---------------- | ------ |
| Statements | **100%** (986 / 986) |
| Branches | **98.47%** (646 / 656) |
| Functions | **98.87%** (88 / 89) |
| Lines | **100%** (978 / 978) |
| Test suites passed | **13 / 13** |
| Tests passed | **386 / 386** |

Statement and line coverage are 100%. The remaining 10 uncovered branches relate to defensive type checks for route parameters where the array case is not reachable through the application's routing configuration.

### Browser tests

Install Chromium once if it is not already available:

```bash
npx playwright install chromium
```

Run the end-to-end suite:

```bash
npm run test:e2e
```

Playwright starts the Angular development server automatically. The browser scenarios stub API responses, so they can run without the backend or MongoDB.

### Build

Build the application with:

```bash
npm run build
```

For a development build that rebuilds on file changes:

```bash
npm run watch
```



## API Reference

All request and response bodies use JSON.

Protected routes require a bearer token in the `Authorization` header:

```http
Authorization: Bearer <token>
```

### Health

| Method and path | Behaviour |
| --- | --- |
| `GET /health` | Returns the API status and timestamp. |

Example response:

```json
{
  "status": "OK",
  "timestamp": "..."
}
```

### Users

| Method and path | Behaviour and access |
| --- | --- |
| `GET /api/users?page=1&limit=20` | Returns paginated users without email addresses or passwords. Limit is capped at 100. |
| `POST /api/users` | Creates an account. Requires `name` (4–25 characters), `email`, and `password` (6–100 characters). |
| `POST /api/users/login` | Accepts `email` and `password`; returns a one-hour JWT and basic user details. |
| `POST /api/users/logout` | Deletes the session associated with the supplied bearer token. |
| `GET /api/users/:id` | Returns a user without their password. Email is included when a valid session token is supplied; otherwise, it is omitted. |
| `PUT /api/users/:id` | Updates the authenticated user's own `name` and/or `email`. Changes are synchronised to their comments. |
| `DELETE /api/users/:id` | Deletes the authenticated user's own account and session. |
| `POST /api/users/:id/change-password` | Changes the authenticated user's password using `oldPassword` and `newPassword`. |

User passwords are hashed with bcrypt. Session verification checks both the JWT and its corresponding MongoDB session record.

Administrator membership is stored separately in the `admins` collection and is required for movie write operations.

### Movies

| Method and path | Behaviour and access |
| --- | --- |
| `GET /api/movies` | Returns paginated movies and pagination metadata. Supports the filters below. |
| `GET /api/movies/genres` | Returns the distinct genres in alphabetical order. |
| `GET /api/movies/:id` | Returns one movie by MongoDB ObjectId. |
| `POST /api/movies` | Creates a movie; requires an admin bearer token and a valid movie document. |
| `PUT /api/movies/:id` | Updates allowed movie fields; requires an admin bearer token. |
| `DELETE /api/movies/:id` | Deletes a movie; requires an admin bearer token. |

#### Movie query parameters

The movie list endpoint supports the following query parameters:

- **Pagination:** `page` (default `1`) and `limit` (default `20`, maximum `100`).
- **Text filters:** `search` matches titles, directors, and genres. `title`, `plot`, and `fullplot` also support case-insensitive partial matching.
- **Exact filters:** `rated` and `type`.
- **Array membership filters:** `cast`, `countries`, `directors`, `genres`, `languages`, and `writers`.
- **Numeric ranges:**
  - Awards wins: `awardsWinsMin`, `awardsWinsMax`
  - Award nominations: `awardsNominationsMin`, `awardsNominationsMax`
  - IMDb rating: `imdbRatingMin`, `imdbRatingMax`
  - Metacritic score: `metacriticMin`, `metacriticMax`
  - Runtime: `runtimeMin`, `runtimeMax`
  - Release year: `yearMin`, `yearMax`
  - Rotten Tomatoes viewer meter: `tomatoesMeterMin`, `tomatoesMeterMax`
  - Rotten Tomatoes viewer rating: `tomatoesRatingMin`, `tomatoesRatingMax`
- **Release dates:** `releasedMin` and `releasedMax`.
- **Sorting:** `sort` supports `title`, `year`, `runtime`, `released`, `metacritic`, `imdbRating`, `tomatoesMeter`, and `tomatoesRating`. `order` accepts `asc` or `desc`. Defaults are `title` and `asc`.

Minimum range values must not exceed their corresponding maximum values.

Movie creation validates the MFlix document shape, including fields such as `awards`, `imdb`, `lastupdated`, `num_mflix_comments`, `title`, `type`, and `year`.

Movie updates ignore fields outside the route's allowlist.

Example request:

```bash
curl "http://localhost:5000/api/movies?page=1&limit=10"
```

List available genres:

```bash
curl "http://localhost:5000/api/movies/genres"
```

### Comments

The comment router is mounted at `/api/comments`.

| Method and path | Behaviour and access |
| --- | --- |
| `GET /api/comments?userId=<id>&movieId=<id>&page=1&limit=20` | Lists comments filtered by either or both IDs. At least one filter is required. Returns pagination metadata without author email addresses. |
| `GET /api/comments/:id` | Returns one comment by MongoDB ObjectId without the author's email address. |
| `POST /api/comments` | Creates a comment for the authenticated user. Requires a `movie_id` referencing an existing movie and `text`. Author details come from the account. |
| `PUT /api/comments/:id` | Updates a comment's `text`. Requires the comment author or an admin. |
| `DELETE /api/comments/:id` | Deletes a comment. Requires the comment author or an admin. |

Comment creation requests use `POST /api/comments` with `movie_id` and `text` in the JSON body.

## Postman Collection

The repository includes an importable [MFlix Postman Collection](Mflix%20Collection.postman_collection.json).

In Postman, select **Import** and choose the collection file. It contains request folders for users, movies, and comments, with both success and error scenarios.

Requests target `http://localhost:5000`, so run the server on its default port or edit the collection URLs. Collection scripts use Postman environment variables to retain generated emails, IDs, and authentication tokens while requests run.

## Test Database Reset

`POST /api/testreset/reset` is a development and testing utility for restoring the configured database from MongoDB's `sample_mflix` dataset.

The reset function expects the source database, `sample_mflix`, to already exist on the same MongoDB deployment. It copies the source collections into the configured target database.

The route uses `MONGODB_URI` to connect to MongoDB and selects `sample_mflix` as the source database. The normalised `DATABASE_SELECTION` value identifies the target database and defaults to `/mflix_test`.

Both databases must be on the same MongoDB deployment, and the MongoDB account must have the necessary read and write permissions.

### Reset behaviour

The route replaces the contents of the following target collections with documents from the source database:

- `movies`
- `comments`
- `users`

It then creates a test administrator account:

| Field | Value |
| --- | --- |
| Email | `admin@test.local` |
| Password | `admin123` |

The administrator's password is hashed using bcrypt, and a corresponding record is created in the `admins` collection.

Other target collections, including `sessions`, are not reset.

The source collections are copied as-is, so their contents and the target collection indexes must be compatible. If a source collection is missing or empty, its corresponding target collection will be emptied.

### Safety considerations

**This endpoint is intended for disposable development and test databases, not production use.**

- The route has no authentication and should not be exposed to untrusted clients.
- A safeguard refuses to reset a database unless its normalised name contains `test`, case-insensitively. **DO NOT name a production database with `test` in its name.**
- The reset is not transactional. If an operation fails partway through, the target database may be left partially reset.
- The seeded administrator credentials are fixed development credentials. Do not use them for production accounts.

The utility is most appropriate for an isolated test database containing the expected MFlix dataset, with no important data that needs to be preserved.

## Project Structure

```text
src/
├── index.ts             App setup, MongoDB connection, and mounted routes
├── server.ts            Server entry-point wrapper
├── models/              Mongoose models for users, movies, comments, sessions, and admins
├── routes/              Express route handlers
├── schemas/             Zod request and query validation schemas
├── services/            Database and application service functions
│   └── queries/         Movie filter and sort construction
├── scripts/             Local demo database seeding
├── testhelper/          Test database reset endpoint
└── __tests__/           Jest route, service, and integration tests
```
