import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from '../index';
import { normaliseDbName, resetTestDatabase } from '../testhelper/testResetHandler';

const seedMarkerId = new mongoose.Types.ObjectId('650000000000000000000201');
const seedVersion = 2;
const collectionsToCheck = ['movies', 'comments', 'users'];

interface LocalDemoMovie {
  _id: string;
  title: string;
  poster: string;
  year: number;
  genres: string[];
  type: string;
  imdb: {
    id?: number;
    rating?: number;
    votes?: number;
  };
  num_mflix_comments: number;
  rated?: string;
  runtime?: number;
  cast?: string[];
  directors?: string[];
  countries?: string[];
  languages?: string[];
  metacritic?: number;
  tomatoes?: {
    viewer?: {
      rating?: number;
      numReviews?: number;
      meter?: number;
    };
    critic?: {
      rating?: number;
      numReviews?: number;
      meter?: number;
    };
  };
}

export async function seedLocalDatabase(): Promise<void> {
  try {
    await connectDB();

    const targetName = normaliseDbName(
      process.env.DATABASE_SELECTION || '/mflix_test'
    );
    if (!targetName) {
      throw new Error('DATABASE_SELECTION is missing or invalid');
    }

    const targetDb = mongoose.connection.useDb(targetName, {
      useCache: true,
    }).db;
    const sourceDb = mongoose.connection.useDb('sample_mflix', {
      useCache: true,
    }).db;

    if (!targetDb || !sourceDb) {
      throw new Error('Could not access the local demo databases');
    }

    const markerCollection = targetDb.collection('_localDemoSeed');
    const marker = await markerCollection.findOne({ _id: seedMarkerId });
    const forceSeed = process.env.FORCE_LOCAL_SEED === 'true';

    if (marker && !forceSeed) {
      if (marker.version !== seedVersion) {
        console.warn(
          'Local demo database needs a refresh. Run npm run docker:reset to load the current demo movies.'
        );
        return;
      }

      console.log('Local demo database is already initialized');
      return;
    }

    if (!marker && !forceSeed) {
      const targetCounts = await Promise.all(
        collectionsToCheck.map((name) =>
          targetDb.collection(name).countDocuments()
        )
      );
      if (targetCounts.some((count) => count > 0)) {
        throw new Error(
          'mflix_test already contains data and is not marked as a Docker demo database. Use npm run docker:reset only if you intend to replace its movies, comments, and users.'
        );
      }
    }

    const fixturePath = resolve(
      __dirname,
      '../../docker/seed/sample-mflix-movies.json'
    );
    const fixtureMovies = JSON.parse(
      readFileSync(fixturePath, 'utf8')
    ) as LocalDemoMovie[];
    const posterCount = fixtureMovies.filter(
      (movie) =>
        typeof movie.poster === 'string' && movie.poster.startsWith('http')
    ).length;

    if (fixtureMovies.length !== 100 || posterCount !== 100) {
      throw new Error(
        'The local MFlix fixture must contain 100 movies with poster URLs'
      );
    }

    const demoMovies = fixtureMovies.map(({ _id, ...movie }) => ({
      ...movie,
      _id: new mongoose.Types.ObjectId(_id),
    }));
    const sourceMovies = sourceDb.collection('movies');
    await sourceMovies.deleteMany({});
    await sourceMovies.insertMany(demoMovies);

    const sourceComments = sourceDb.collection('comments');
    await sourceComments.deleteMany({});
    await sourceComments.insertMany([
      {
        _id: new mongoose.Types.ObjectId('650000000000000000000101'),
        date: new Date('2024-01-05T12:00:00.000Z'),
        email: 'alex@example.test',
        movie_id: demoMovies[0]._id,
        name: 'Alex Demo',
        text: 'A great classic and a standout in the local demo collection.',
      },
      {
        _id: new mongoose.Types.ObjectId('650000000000000000000102'),
        date: new Date('2024-01-06T12:00:00.000Z'),
        email: 'jamie@example.test',
        movie_id: demoMovies[0]._id,
        name: 'Jamie Demo',
        text: 'A memorable pick from the sample catalogue.',
      },
      {
        _id: new mongoose.Types.ObjectId('650000000000000000000103'),
        date: new Date('2024-01-07T12:00:00.000Z'),
        email: 'alex@example.test',
        movie_id: demoMovies[0]._id,
        name: 'Alex Demo',
        text: 'The poster makes this one worth a closer look.',
      },
    ]);

    const results = await resetTestDatabase();
    await markerCollection.updateOne(
      { _id: seedMarkerId },
      {
        $set: {
          version: seedVersion,
          initializedAt: new Date(),
          copiedCollections: results,
        },
      },
      { upsert: true }
    );

    console.log('Local demo database initialized:', results);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

export async function executeSeedIfMain(
  mainFilename: string | undefined = require.main?.filename,
  currentFilename: string = __filename,
  seed: () => Promise<void> = seedLocalDatabase
): Promise<void> {
  if (mainFilename !== currentFilename) {
    return;
  }

  try {
    await seed();
  } catch (error: unknown) {
    console.error('Local demo database initialization failed:', error);
    process.exitCode = 1;
  }
}

void executeSeedIfMain();
