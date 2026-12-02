import { Injectable, NotFoundException } from '@nestjs/common';
import { MediaType } from '@prisma/client';
import { MediaRulesService } from '../common/media-rules.service';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { MoviesRepository } from './movies.repository';
import { CoverStorage } from 'src/uploads/cover-storage';

const NOT_FOUND = 'Filme não encontrado.';

@Injectable()
export class MoviesService {
  constructor(
    private readonly moviesRepository: MoviesRepository,
    private readonly rules: MediaRulesService,
    private readonly covers: CoverStorage,
  ) {}

  async create(dto: CreateMovieDto) {
    await this.rules.assertGenre(dto.genreId, MediaType.MOVIE);
    await this.rules.assertUnique({
      type: MediaType.MOVIE,
      title: dto.title,
      releaseYear: dto.releaseYear,
    });
    return this.moviesRepository.create(dto);
  }

  async findAll() {
    return this.moviesRepository.findAll();
  }

  async findOne(id: string) {
    const movie = await this.moviesRepository.findOne(id);
    if (!movie) throw new NotFoundException(NOT_FOUND);
    return movie;
  }

  // Vale também para item inativo: o painel edita antes de reativar.
  async update(id: string, dto: UpdateMovieDto) {
    const current = await this.moviesRepository.findAnyStatus(id);
    if (!current) throw new NotFoundException(NOT_FOUND);
    if (dto.genreId) await this.rules.assertGenre(dto.genreId, MediaType.MOVIE);
    if (dto.title !== undefined || dto.releaseYear !== undefined) {
      await this.rules.assertUnique(
        {
          type: MediaType.MOVIE,
          title: dto.title ?? current.title,
          releaseYear:
            dto.releaseYear !== undefined
              ? dto.releaseYear
              : current.releaseYear,
        },
        id,
      );
    }
    const updated = await this.moviesRepository.update(id, dto);
    await this.covers.replaced(current.image_path, updated.image_path);
    return updated;
  }

  async remove(id: string) {
    const current = await this.findOne(id);
    const deleted = await this.moviesRepository.delete(id);
    await this.covers.replaced(current.image_path, null);
    return deleted;
  }
}
