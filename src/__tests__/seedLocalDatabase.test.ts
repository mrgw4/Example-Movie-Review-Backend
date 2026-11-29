import mongoose from 'mongoose';
import { readFileSync } from 'node:fs';
import { connectDB } from '../index';
import { resetTestDatabase } from '../testhelper/testResetHandler';
import {
  executeSeedIfMain,
  seedLocalDatabase,
} from '../scripts/seedLocalDatabase';

jest.mock('node:fs', () => {
  const actual = jest.requireActual<typeof import('node:fs')>('node:fs');
  return {
    ...actual,
    readFileSync: jest.fn(actual.readFileSync),
  };
});

jest.mock('../index', () => ({
  connectDB: jest.fn(),
}));

jest.mock('../testhelper/testResetHandler', () => ({
  ...jest.requireActual('../testhelper/testResetHandler'),
  resetTestDatabase: jest.fn(),
}));

const mockedConnectDB = connectDB as jest.MockedFunction<typeof connectDB>;
const mockedResetTestDatabase = resetTestDatabase as jest.MockedFunction<
  typeof resetTestDatabase
>;
const mockedReadFileSync = readFileSync as jest.MockedFunction<typeof readFileSync>;
const actualReadFileSync = jest.requireActual<typeof import('node:fs')>('node:fs').readFileSync;

type MockCollection = {
  findOne: jest.Mock;
  countDocuments: jest.Mock;
  deleteMany: jest.Mock;
  insertMany: jest.Mock;
  updateOne: jest.Mock;
};

function createCollection(): MockCollection {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    countDocuments: jest.fn().mockResolvedValue(0),
    deleteMany: jest.fn().mockResolvedValue({}),
    insertMany: jest.fn().mockResolvedValue({}),
    updateOne: jest.fn().mockResolvedValue({}),
  };
}

describe('local demo seed entry point', () => {
  it('does not seed when the script is imported', async () => {
    const seed = jest.fn<Promise<void>, []>().mockResolvedValue(undefined);

    await executeSeedIfMain('main-file', 'seed-file', seed);

    expect(seed).not.toHaveBeenCalled();
  });

  it('seeds when the script is executed directly', async () => {
    const seed = jest.fn<Promise<void>, []>().mockResolvedValue(undefined);

    await executeSeedIfMain('seed-file', 'seed-file', seed);

    expect(seed).toHaveBeenCalledTimes(1);
  });

  it('logs seed failures and sets a failing process exit code', async () => {
    const originalExitCode = process.exitCode;
    const error = new Error('seed failed');
    const seed = jest.fn<Promise<void>, []>().mockRejectedValue(error);
    const logError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      await executeSeedIfMain('seed-file', 'seed-file', seed);

      expect(logError).toHaveBeenCalledWith(
        'Local demo database initialization failed:',
        error,
      );
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = originalExitCode;
      logError.mockRestore();
    }
  });
});

describe('local demo database seeding', () => {
  let markerCollection: MockCollection;
  let targetCollections: Map<string, MockCollection>;
  let sourceCollections: Map<string, MockCollection>;
  let targetDb: { collection: jest.Mock } | null;
  let sourceDb: { collection: jest.Mock };
  let useDbSpy: jest.SpyInstance;
  let originalReadyStateDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    jest.clearAllMocks();
    mockedReadFileSync.mockImplementation(actualReadFileSync);
    delete process.env.DATABASE_SELECTION;
    delete process.env.FORCE_LOCAL_SEED;
    originalReadyStateDescriptor = Object.getOwnPropertyDescriptor(
      mongoose.connection,
      'readyState',
    );
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      value: 0,
    });
    markerCollection = createCollection();
    targetCollections = new Map();
    sourceCollections = new Map();
    targetDb = {
      collection: jest.fn((name: string) => {
        if (name === '_localDemoSeed') return markerCollection;
        if (!targetCollections.has(name)) targetCollections.set(name, createCollection());
        return targetCollections.get(name);
      }),
    };
    sourceDb = {
      collection: jest.fn((name: string) => {
        if (!sourceCollections.has(name)) sourceCollections.set(name, createCollection());
        return sourceCollections.get(name);
      }),
    };
    useDbSpy = jest.spyOn(mongoose.connection, 'useDb').mockImplementation(((name: string) => ({
      db: name === 'sample_mflix' ? sourceDb : targetDb,
    })) as never);
    mockedConnectDB.mockResolvedValue();
    mockedResetTestDatabase.mockResolvedValue({ movies: 100, comments: 3, users: 0 });
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    if (originalReadyStateDescriptor) {
      Object.defineProperty(mongoose.connection, 'readyState', originalReadyStateDescriptor);
    } else {
      Reflect.deleteProperty(mongoose.connection, 'readyState');
    }
    jest.restoreAllMocks();
    delete process.env.DATABASE_SELECTION;
    delete process.env.FORCE_LOCAL_SEED;
  });

  it('seeds an empty default database and records the result', async () => {
    await seedLocalDatabase();

    expect(mockedConnectDB).toHaveBeenCalledTimes(1);
    expect(useDbSpy).toHaveBeenCalledWith('mflix_test', { useCache: true });
    expect(useDbSpy).toHaveBeenCalledWith('sample_mflix', { useCache: true });
    expect(sourceCollections.get('movies')?.deleteMany).toHaveBeenCalledWith({});
    expect(sourceCollections.get('movies')?.insertMany).toHaveBeenCalledTimes(1);
    expect(sourceCollections.get('comments')?.insertMany).toHaveBeenCalledTimes(1);
    expect(mockedResetTestDatabase).toHaveBeenCalledTimes(1);
    expect(markerCollection.updateOne).toHaveBeenCalledWith(
      { _id: expect.any(mongoose.Types.ObjectId) },
      expect.objectContaining({
        $set: expect.objectContaining({
          version: 2,
          copiedCollections: { movies: 100, comments: 3, users: 0 },
        }),
      }),
      { upsert: true },
    );
  });

  it('skips seeding when the marker has the current version', async () => {
    markerCollection.findOne.mockResolvedValue({ version: 2 });

    await seedLocalDatabase();

    expect(mockedResetTestDatabase).not.toHaveBeenCalled();
    expect(sourceDb.collection).not.toHaveBeenCalled();
    expect(markerCollection.updateOne).not.toHaveBeenCalled();
  });

  it('warns and skips when the marker has an outdated version', async () => {
    markerCollection.findOne.mockResolvedValue({ version: 1 });
    const warn = jest.spyOn(console, 'warn');

    await seedLocalDatabase();

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('needs a refresh'));
    expect(mockedResetTestDatabase).not.toHaveBeenCalled();
  });

  it('refuses to seed an unmarked database that already contains data', async () => {
    targetDb?.collection('movies').countDocuments.mockResolvedValue(1);

    await expect(seedLocalDatabase()).rejects.toThrow('already contains data');

    expect(sourceDb.collection).not.toHaveBeenCalled();
    expect(mockedResetTestDatabase).not.toHaveBeenCalled();
  });

  it('rejects an empty normalized database selection', async () => {
    process.env.DATABASE_SELECTION = '///';

    await expect(seedLocalDatabase()).rejects.toThrow('missing or invalid');

    expect(useDbSpy).not.toHaveBeenCalled();
  });

  it('rejects when either local database is unavailable', async () => {
    targetDb = null;

    await expect(seedLocalDatabase()).rejects.toThrow('Could not access');

    expect(sourceDb.collection).not.toHaveBeenCalled();
  });

  it('rejects fixture data without 100 poster URLs', async () => {
    const fixture = Array.from({ length: 100 }, (_, index) => ({
      _id: `650000000000000000000${String(index).padStart(3, '0')}`,
      poster: index === 0 ? 123 : index === 1 ? 'poster.jpg' : 'https://example.test/poster.jpg',
    }));
    mockedReadFileSync.mockReturnValue(JSON.stringify(fixture));

    await expect(seedLocalDatabase()).rejects.toThrow('must contain 100 movies with poster URLs');

    expect(mockedResetTestDatabase).not.toHaveBeenCalled();
  });

  it('allows forced seeding when a marker already exists', async () => {
    process.env.FORCE_LOCAL_SEED = 'true';
    markerCollection.findOne.mockResolvedValue({ version: 2 });

    await seedLocalDatabase();

    expect(sourceCollections.get('movies')?.deleteMany).toHaveBeenCalledWith({});
    expect(mockedResetTestDatabase).toHaveBeenCalledTimes(1);
  });

  it('disconnects after seeding when a connection is open', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      value: 1,
    });
    const disconnect = jest.spyOn(mongoose, 'disconnect').mockResolvedValue(undefined);

    await seedLocalDatabase();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
