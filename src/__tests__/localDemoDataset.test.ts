import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface DemoMovie {
  _id: string;
  poster: string;
}

const movies = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../docker/seed/sample-mflix-movies.json'),
    'utf8'
  )
) as DemoMovie[];

const hasPoster = (movie: DemoMovie): boolean =>
  typeof movie.poster === 'string' && movie.poster.startsWith('http');

describe('local Docker movie dataset', () => {
  it('contains 100 unique movies with poster URLs', () => {
    expect(movies).toHaveLength(100);
    expect(movies.every(hasPoster)).toBe(true);
    expect(new Set(movies.map((movie) => movie._id)).size).toBe(100);
  });
});
