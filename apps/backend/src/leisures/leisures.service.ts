import { Injectable, NotFoundException } from '@nestjs/common';
import { LeisureRepository } from './leisures.repository';
import { CreateLeisureDto } from './dto/create-leisure.dto';
import { UpdateLeisureDto } from './dto/update-leisure.dto';
import { AdminLeisureQueryDto } from './dto/admin-leisure-query.dto';
import { rethrowUnique } from 'common/prisma/rethrow-unique';
import { CoverStorage } from 'src/uploads/cover-storage';

const DUPLICATE_NAME = 'Já existe uma atividade com este nome.';
const NOT_FOUND = 'Atividade de lazer não encontrada.';

@Injectable()
export class LeisuresService {
  constructor(
    private readonly repository: LeisureRepository,
    private readonly covers: CoverStorage,
  ) {}

  async create(dto: CreateLeisureDto) {
    return this.repository
      .create(dto)
      .catch((e) => rethrowUnique(e, DUPLICATE_NAME));
  }

  async findAll() {
    return this.repository.findAll();
  }

  async findOne(id: string) {
    const leisure = await this.repository.findOne(id);
    if (!leisure) {
      throw new NotFoundException(NOT_FOUND);
    }
    return leisure;
  }

  async findAnyStatus(id: string) {
    const leisure = await this.repository.findAnyStatus(id);
    if (!leisure) throw new NotFoundException(NOT_FOUND);
    return leisure;
  }

  async findAdmin(query: AdminLeisureQueryDto) {
    return this.repository.findAdmin(query);
  }

  async reactivate(id: string) {
    await this.findAnyStatus(id);
    return this.repository.reactivate(id);
  }

  // Vale também para item inativo: o painel edita antes de reativar.
  async update(id: string, dto: UpdateLeisureDto) {
    const current = await this.findAnyStatus(id);
    const updated = await this.repository
      .update(id, dto)
      .catch((e) => rethrowUnique(e, DUPLICATE_NAME));
    await this.covers.replaced(current.image_path, updated.image_path);
    return updated;
  }

  async remove(id: string) {
    const current = await this.findOne(id);
    const deleted = await this.repository.delete(id);
    await this.covers.replaced(current.image_path, null);
    return deleted;
  }
}
