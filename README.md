# Example-Movie-Review-Backend

A REST API built with **Express 5, TypeScript, MongoDB, and Mongoose**, providing user account management, JWT-based authentication with server-side session validation, movie search and administration, and comment management over the MFlix dataset.

The project includes request validation with Zod, password hashing with bcrypt, admin-only movie write operations, automated Jest and Supertest tests, and a development database reset utility.

## Features

- **User accounts:** Registration, login, logout, profile updates, password changes, and account deletion.
- **Authentication and authorization:** JWT bearer tokens validated against MongoDB session records, with separate admin membership checks for movie administration.
- **Movie API:** Paginated retrieval, text and array filters, numeric and date ranges, sorting, and admin-protected create, update, and delete operations.
- **Comment API:** Comment creation, retrieval, updates, and deletion, with author and admin permissions.
- **Request validation:** Zod schemas validate user input, movie documents, and movie query parameters.
- **Password security:** User passwords are hashed with bcrypt.
- **Automated testing:** Jest and Supertest cover routes, services, validation, authentication, authorization, and error handling.
- **Postman collection:** An importable collection containing user, movie, and comment requests, including success and error scenarios.
- **Development database reset:** A utility for restoring MFlix data into a disposable development or test database and creating a test administrator.

## Technology Stack

- TypeScript and Node.js
- Express 5
- MongoDB and Mongoose
- JSON Web Tokens (JWT) and bcrypt
- Zod
- Jest and Supertest
- Postman

## Requirements

- Node.js 20 or newer
- npm
- MongoDB, local or hosted, or Docker Desktop / Docker Engine for the local Docker setup
- An existing `sample_mflix` database for the Atlas reset workflow; Docker includes a 100-movie sample subset with poster URLs

## Run locally

Choose **one** of the following backend setups. Both run the API on port `5000`; don't start the Docker API and the local development server at the same time.

### Option A: Docker with local MongoDB

1. Install dependencies:

   ```bash
   npm install
   ```

2. Make sure Docker Desktop (Windows or macOS) or Docker Engine with the Compose plugin (Linux) is running.
3. Start the API and MongoDB:

   ```bash
   npm run docker:up
   ```

4. Run `docker compose ps` and wait for the `api` service to show as healthy. The API is available at `http://localhost:5000`; `GET /health` returns its status.

Compose loads 100 records from the MongoDB [sample MFlix dataset](https://www.mongodb.com/docs/atlas/sample-data/sample-mflix/), most with poster URLs, and populates the local `mflix_test` database. Poster artwork is hosted externally and requires an internet connection; failed images use the frontend's placeholder. The MongoDB port is not published to the host; the API reaches MongoDB over the private Compose network. This option uses Compose-provided settings and does not require or change `.env`. Do not also run `npm run dev` for the backend.

To stop the containers, run `npm run docker:down`. The database volume is preserved. To replace local movies, comments, and users with the bundled demo data, run `npm run docker:reset`; this discards changes in those collections. If you have an older Docker volume, run this reset once after updating so the old demo is replaced with the 100-movie fixture.

### Option B: MongoDB Atlas

1. Install dependencies:

   ```bash
   npm install
   ```

2. If you don't already have a `.env`, copy `.env.example` to `.env` in the project root (in PowerShell: `Copy-Item .env.example .env`).
3. In `.env`, set `MONGODB_URI` to your Atlas connection string **without a database name at the end**. Set `DATABASE_SELECTION=/mflix_test` and choose a development `JWT_SECRET`. Keep credentials out of source control.
4. In Atlas, allow connections from your development machine and give the database user the permissions needed for the collections and operations you use. Percent-encode reserved characters in the Atlas username or password.
5. Start the backend:

   ```bash
   npm run dev
   ```

The application appends `DATABASE_SELECTION` to `MONGODB_URI`; with the example settings it connects to the `mflix_test` database. `PORT` defaults to `5000`. Confirm the startup output says MongoDB connected and the API is listening at `http://localhost:5000`.

If you want the MFlix movies in Atlas, load the `sample_mflix` dataset into the same cluster, then send `POST /api/testreset/reset` to copy its movies, comments, and users into `mflix_test`. This replaces those collections in the target database; use it only when that data is disposable. The reset endpoint has no authentication and is intended for local development.

If the Docker API is running, stop it first with `npm run docker:down`; otherwise it may already be using port `5000`. Starting the local backend with `npm run dev` loads `.env` and uses its Atlas settings; it does not connect to the Docker MongoDB container.

### Connect the frontend

The frontend should use `http://localhost:5000` for either option. Leave `VITE_API_BASE_URL` blank in the frontend's `.env.local` to use its Vite development proxy. See the frontend README for the full frontend startup steps.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the TypeScript server with Nodemon and ts-node |
| `npm run docker:up` | Build and start the API with local MongoDB and demo data |
| `npm run docker:reset` | Restore the local demo data in `mflix_test` |
| `npm run docker:down` | Stop local Docker containers and keep their data |
| `npm test` | Run the Jest test suite with configured global coverage thresholds |
| `npm run test:watch` | Run Jest in watch mode |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm start` | Run the compiled server from `dist/index.js` |

## Testing and Coverage

The backend uses Jest and Supertest to test route handlers, services, database interactions, authentication, authorization, validation, and error handling.

The latest Jest coverage run passed all **373 tests across 11 test suites**.

| Coverage metric | Result |
| --- | ---: |
| Statements | 96.15% |
| Branches | 95.03% |
| Functions | 94.25% |
| Lines | 96.23% |
| Test suites passed | 11 / 11 |
| Tests passed | 373 / 373 |

The coverage report includes the local Docker database initializer, which is exercised against a running MongoDB by the Compose setup rather than by the Jest unit tests. Remaining unit-test coverage gaps are concentrated in route handlers and the server entry-point wrapper.

Run the complete test suite with:

```bash
npm test
```

## API Reference

All request and response bodies use JSON. Protected routes use a bearer token in the `Authorization` header:

```http
Authorization: Bearer <token>
```

### Health

| Method and path | Behaviour |
| --- | --- |
| `GET /health` | Returns `{ "status": "OK", "timestamp": "..." }` |

### Users

| Method and path | Behaviour and access |
| --- | --- |
| `GET /api/users?page=1&limit=20` | Returns paginated users without email addresses or passwords. Limit is capped at 100. |
| `POST /api/users` | Creates an account. Requires `name` (4–25 characters), `email`, and `password` (6–100 characters). |
| `POST /api/users/login` | Accepts `email` and `password`; returns a one-hour JWT and basic user details. |
| `POST /api/users/logout` | Deletes the session associated with the supplied bearer token. |
| `GET /api/users/:id` | Returns a user without their password. Email is included when a valid session token is supplied; otherwise, it is omitted. |
| `PUT /api/users/:id` | Updates the authenticated user's own `name` and/or `email`. Changes are synchronized to their comments. |
| `DELETE /api/users/:id` | Deletes the authenticated user's own account and session. |
| `POST /api/users/:id/change-password` | Changes the authenticated user's password using `oldPassword` and `newPassword`. |

User passwords are hashed with bcrypt. Session verification checks both the JWT and its corresponding MongoDB session record. Admin membership is stored separately in the `admins` collection and is required for movie write operations.

### Movies

| Method and path | Behaviour and access |
| --- | --- |
| `GET /api/movies` | Returns paginated movies and pagination metadata. Supports the filters below. |
| `GET /api/movies/genres` | Returns the distinct genres in alphabetical order. |
| `GET /api/movies/:id` | Returns one movie by MongoDB ObjectId. |
| `POST /api/movies` | Creates a movie; requires an admin bearer token and a valid movie document. |
| `PUT /api/movies/:id` | Updates allowed movie fields; requires an admin bearer token. |
| `DELETE /api/movies/:id` | Deletes a movie; requires an admin bearer token. |

Movie list query parameters include:

- **Pagination:** `page` (default `1`) and `limit` (default `20`, maximum `100`).
- **Text filters:** `search` matches titles, directors, and genres; `title`, `plot`, and `fullplot` also support case-insensitive partial matching.
- **Exact filters:** `rated` and `type`.
- **Array membership filters:** `cast`, `countries`, `directors`, `genres`, `languages`, and `writers`.
- **Numeric ranges:** Minimum and maximum values for awards wins (`awardsWinsMin`, `awardsWinsMax`), award nominations (`awardsNominationsMin`, `awardsNominationsMax`), IMDb rating (`imdbRatingMin`, `imdbRatingMax`), Metacritic (`metacriticMin`, `metacriticMax`), runtime (`runtimeMin`, `runtimeMax`), year (`yearMin`, `yearMax`), Rotten Tomatoes viewer meter (`tomatoesMeterMin`, `tomatoesMeterMax`), and viewer rating (`tomatoesRatingMin`, `tomatoesRatingMax`).
- **Release dates:** `releasedMin` and `releasedMax`.
- **Sorting:** `sort` supports `title`, `year`, `runtime`, `released`, `metacritic`, `imdbRating`, `tomatoesMeter`, and `tomatoesRating`. `order` is `asc` or `desc`; the defaults are `title` and `asc`.

Minimum range values must not exceed their corresponding maximum values.

Movie creation validates the MFlix document shape, including `awards`, `imdb`, `lastupdated`, `num_mflix_comments`, `title`, `type`, and `year`. Movie updates ignore fields outside the route's allowlist.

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

The importable collection is [Mflix Collection.postman_collection.json](Mflix%20Collection.postman_collection.json).

In Postman, choose **Import** and select the file. The collection contains request folders for users, movies, and comments, with success and error scenarios.

Requests target `http://localhost:5000`, so run the server on its default port or edit the collection URLs. Collection scripts use Postman environment variables to retain generated emails, IDs, and authentication tokens while requests run.

## Test Database Reset

`POST /api/testreset/reset` provides a development and testing utility for restoring the configured database from the MongoDB `sample_mflix` dataset. The reset function assumes that the basic MongoDB sample database named `sample_mflix` already exists on the same data cluster, so it can copy the source collections into the selected test database.

The route uses `MONGODB_URI` to connect to MongoDB and selects `sample_mflix` as the source database and the normalized `DATABASE_SELECTION` value as the target database. `DATABASE_SELECTION` defaults to `/mflix_test`. Both databases must be on the same MongoDB deployment, and the MongoDB account must have the necessary read and write permissions.

### Reset behaviour

For each of the `movies`, `comments`, and `users` collections, the route copies the source documents into the target collection, replacing its existing contents. It then creates a test administrator account:

- **Email:** `admin@test.local`
- **Password:** `admin123`

The administrator's password is hashed using bcrypt, and a corresponding record is created in the `admins` collection.

Other target collections, including `sessions`, are not reset. The source collections are copied as-is, so their contents and the target collection indexes must be compatible. If a source collection is missing or empty, its corresponding target collection will be emptied.

### Safety considerations

This endpoint is intended for disposable development and test databases, not production use.

- The route has no authentication and should not be exposed to untrusted clients.
- A basic safeguard refuses to reset a database unless its normalized name contains `test`, case-insensitively. This helps prevent accidental resets but is not a substitute for access control or proper database isolation.
- The reset is not transactional. If an operation fails partway through, the target database may be left partially reset.
- The seeded administrator credentials are fixed development credentials. Do not use them for production accounts.

The utility is most appropriate for an isolated test database containing the expected MFlix dataset, with no important data that needs to be preserved.

## Project Layout

```text
src/
  index.ts                 App setup, MongoDB connection, and mounted routes
  server.ts                Server entry-point wrapper
  models/                  Mongoose models for users, movies, comments, sessions, and admins
  routes/                  Express route handlers
  schemas/                 Zod request and query validation schemas
  services/                Database and application service functions
    queries/               Movie filter and sort construction
  testhelper/              Test database reset endpoint
  __tests__/               Jest route and service tests
```