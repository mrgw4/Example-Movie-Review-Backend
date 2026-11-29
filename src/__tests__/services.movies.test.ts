import {
    getAllMovies,
    getMoviesWithPagination,
    getTotalMovieCount,
    getMovie,
    getGenres,
    createMovie,
    deleteMovie,
    updateMovie,
} from '../services/movieServices';
import Movie from '../models/Movie';
import Comment from '../models/Comment';
import { MovieQuery } from '../schemas/movieQuerySchema';
import { buildMovieFilter, buildMovieSort } from '../services/queries/movieQuery';

jest.mock('../models/Movie', () => ({
    __esModule: true,
    default: {
        find: jest.fn(),
        aggregate: jest.fn(),
        distinct: jest.fn(),
        countDocuments: jest.fn(),
        findById: jest.fn(),
        create: jest.fn(),
        findByIdAndDelete: jest.fn(),
        findByIdAndUpdate: jest.fn(),
    },
}));

jest.mock('../models/Comment', () => ({
    __esModule: true,
    default: {
        deleteMany: jest.fn(),
    },
}));

const mockedMovie = Movie as unknown as {
    find: jest.Mock;
    aggregate: jest.Mock;
    distinct: jest.Mock;
    countDocuments: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    findByIdAndDelete: jest.Mock;
    findByIdAndUpdate: jest.Mock;
};
const mockedComment = Comment as unknown as {
    deleteMany: jest.Mock;
};

jest.mock('../services/queries/movieQuery', () => ({
    __esModule: true,
    buildMovieFilter: jest.fn(),
    buildMovieSort: jest.fn(),
}));

const mockedBuildMovieFilter = jest.mocked(buildMovieFilter);
const mockedBuildMovieSort = jest.mocked(buildMovieSort);

const mockQuery: MovieQuery = {
    page: 1,
    limit: 20,

    title: 'star',

    sort: 'title',
    order: 'asc'
};



describe('movieServices', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    // getAllMovies tests
    it('returns all movies sorted by title', async () => {
        const movies = [
            { _id: 'movie-1', title: 'A Movie' },
            { _id: 'movie-2', title: 'B Movie' },
        ];

        const query = {
            sort: jest.fn().mockResolvedValue(movies),
        };

        mockedMovie.find.mockReturnValue(query);

        const result = await getAllMovies();

        expect(mockedMovie.find).toHaveBeenCalled();
        expect(query.sort).toHaveBeenCalledWith({ title: 1 });
        expect(result).toEqual(movies);
    });

    it('returns distinct genres sorted alphabetically', async () => {
        mockedMovie.distinct.mockResolvedValue(['Western', 'Drama', 'Comedy']);

        const result = await getGenres();

        expect(mockedMovie.distinct).toHaveBeenCalledWith('genres');
        expect(result).toEqual(['Comedy', 'Drama', 'Western']);
    });

    it('returns paginated movies with essential fields using the query filter and sort', async () => {
        const movies = [
            {
                _id: 'movie-1',
                title: 'A Movie',
                year: 2000,
                type: 'movie',
            },
        ];

        mockedBuildMovieFilter.mockReturnValue({
            title: {
                $regex: 'movie',
                $options: 'i',
            },
        });

        mockedBuildMovieSort.mockReturnValue({ title: 1 });

        const query = {
            select: jest.fn().mockReturnThis(),
            skip: jest.fn().mockReturnThis(),
            limit: jest.fn().mockReturnThis(),
            sort: jest.fn().mockResolvedValue(movies),
        };

        mockedMovie.find.mockReturnValue(query);

        const result = await getMoviesWithPagination(10, 5, mockQuery);

        expect(mockedBuildMovieFilter).toHaveBeenCalledWith(mockQuery);
        expect(mockedBuildMovieSort).toHaveBeenCalledWith(mockQuery);

        expect(mockedMovie.find).toHaveBeenCalledWith({ title: { $regex: 'movie', $options: 'i' } });
        expect(query.select).toHaveBeenCalledWith(
            'title year type poster imdb.rating num_mflix_comments genres directors cast runtime plot fullplot released metacritic rated tomatoes'
        );
        expect(query.skip).toHaveBeenCalledWith(10);
        expect(query.limit).toHaveBeenCalledWith(5);
        expect(query.sort).toHaveBeenCalledWith({ title: 1 });

        expect(result).toEqual(movies);
    });

    it('sorts IMDb ratings numerically before paginating mixed numeric and string values', async () => {
        const movies = [{ _id: 'movie-1', imdb: { rating: 10 } }];
        mockedBuildMovieFilter.mockReturnValue({ type: 'movie' });
        mockedBuildMovieSort.mockReturnValue({ 'imdb.rating': -1 });
        mockedMovie.aggregate.mockResolvedValue(movies);

        const result = await getMoviesWithPagination(0, 30, {
            ...mockQuery,
            sort: 'imdbRating',
            order: 'desc',
        });

        expect(mockedMovie.aggregate).toHaveBeenCalledWith([
            { $match: { type: 'movie' } },
            {
                $set: {
                    'imdb.rating': {
                        $convert: {
                            input: '$imdb.rating',
                            to: 'double',
                            onError: 0,
                            onNull: 0,
                        },
                    },
                },
            },
            { $sort: { 'imdb.rating': -1 } },
            { $skip: 0 },
            { $limit: 30 },
            {
                $project: {
                    title: 1,
                    year: 1,
                    type: 1,
                    poster: 1,
                    'imdb.rating': 1,
                    num_mflix_comments: 1,
                    genres: 1,
                    directors: 1,
                    cast: 1,
                    runtime: 1,
                    plot: 1,
                    fullplot: 1,
                    released: 1,
                    metacritic: 1,
                    rated: 1,
                    tomatoes: 1,
                },
            },
        ]);
        expect(result).toEqual(movies);
    });

    // getTotalMovieCount tests
    it('returns the total movie count', async () => {
        mockedMovie.countDocuments.mockResolvedValue(42);

        const result = await getTotalMovieCount(mockQuery);

        expect(mockedMovie.countDocuments).toHaveBeenCalled();
        expect(result).toBe(42);
    });

    // getMovie tests
    it('returns a movie by ID', async () => {
        const movie = {
            _id: 'movie-1',
            title: 'A Movie',
        };

        mockedMovie.findById.mockResolvedValue(movie);

        const result = await getMovie('movie-1');

        expect(mockedMovie.findById).toHaveBeenCalledWith('movie-1');
        expect(result).toEqual(movie);
    });

    it('returns null when a movie is not found by ID', async () => {
        mockedMovie.findById.mockResolvedValue(null);

        await expect(getMovie('nonexistent-id')).rejects.toThrow('Movie not found');

        expect(mockedMovie.findById).toHaveBeenCalledWith('nonexistent-id');
    });

    // createMovie tests
    it('creates a new movie', async () => {
        const movieData = {
            title: 'New Movie',
            type: 'movie',
            year: 2026,
        };

        const createdMovie = {
            _id: 'movie-1',
            ...movieData,
        };

        mockedMovie.create.mockResolvedValue(createdMovie);

        const result = await createMovie(movieData);

        expect(mockedMovie.create).toHaveBeenCalledWith(movieData);
        expect(result).toEqual(createdMovie);
    });

    // deleteMovie tests
    it('deletes a movie by ID', async () => {
        const movie = {
            _id: 'movie-1',
            title: 'A Movie',
        };

        mockedMovie.findByIdAndDelete.mockResolvedValue(movie);
        mockedComment.deleteMany.mockResolvedValue({ deletedCount: 2 });

        const result = await deleteMovie('movie-1');

        expect(mockedMovie.findByIdAndDelete).toHaveBeenCalledWith('movie-1');
        expect(mockedComment.deleteMany).toHaveBeenCalledWith({ movie_id: movie._id });
        expect(result).toEqual(movie);
    });

    it('returns null when deleting a movie that does not exist', async () => {
        mockedMovie.findByIdAndDelete.mockResolvedValue(null);

        await expect(deleteMovie('nonexistent-id')).rejects.toThrow('Movie not found');

        expect(mockedMovie.findByIdAndDelete).toHaveBeenCalledWith('nonexistent-id');
        expect(mockedComment.deleteMany).not.toHaveBeenCalled();
    });

    // updateMovie tests
    it('updates a movie by ID and returns the updated movie', async () => {
        const updateData = {
            title: 'Updated Movie',
        };

        const updatedMovie = {
            _id: 'movie-1',
            title: 'Updated Movie',
        };

        mockedMovie.findByIdAndUpdate.mockResolvedValue(updatedMovie);

        const result = await updateMovie('movie-1', updateData);

        expect(mockedMovie.findByIdAndUpdate).toHaveBeenCalledWith(
            'movie-1',
            updateData,
            { new: true }
        );
        expect(result).toEqual(updatedMovie);
    });

    it('returns null when updating a movie that does not exist', async () => {
        mockedMovie.findByIdAndUpdate.mockResolvedValue(null);

        await expect(updateMovie('nonexistent-id', { title: 'Updated Movie' })).rejects.toThrow('Movie not found');

        expect(mockedMovie.findByIdAndUpdate).toHaveBeenCalledWith(
            'nonexistent-id',
            { title: 'Updated Movie' },
            { new: true }
        );
    });
});
