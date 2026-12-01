import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

describe('UserService', () => {
  const input = {
    name: 'Ada',
    email: 'ada@example.com',
    password: 'pikachu123',
    pokemons: [25, 1],
  };
  const user = { ...input, id: 'user-1' };
  const userWithNames = { ...user, pokemons: ['pikachu', 'bulbasaur'] };
  const repository = {
    save: vi.fn(),
    findAll: vi.fn(),
    findById: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  let service: UserService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: UserRepository, useValue: repository },
      ],
    }).compile();

    service = module.get(UserService);
  });

  it('creates a user with a generated UUID', async () => {
    repository.save.mockImplementation(async (value) => value);
    const result = await service.create(input);
    expect(result).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/),
      ...input,
    });
    expect(repository.save).toHaveBeenCalledWith(result);
  });

  it('lists users', async () => {
    repository.findAll.mockResolvedValue([userWithNames]);
    await expect(service.findAll()).resolves.toEqual([userWithNames]);
  });

  it('finds a user by id', async () => {
    repository.findById.mockResolvedValue(userWithNames);
    await expect(service.findById(user.id)).resolves.toEqual(userWithNames);
    expect(repository.findById).toHaveBeenCalledWith(user.id);
  });

  it('throws NotFoundException for an unknown id', async () => {
    repository.findById.mockResolvedValue(undefined);
    await expect(service.findById('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates a user, keeping the given id', async () => {
    repository.update.mockImplementation(async (value) => value);
    const replacement = { ...input, name: 'Grace', password: 'changed' };
    await expect(service.update(user.id, replacement)).resolves.toEqual({
      ...replacement,
      id: user.id,
    });
    expect(repository.update).toHaveBeenCalledWith({
      ...replacement,
      id: user.id,
    });
  });

  it('throws NotFoundException when updating an unknown id', async () => {
    repository.update.mockResolvedValue(undefined);
    await expect(service.update('missing', input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('deletes a user', async () => {
    repository.delete.mockResolvedValue(true);
    await expect(service.delete(user.id)).resolves.toBeUndefined();
    expect(repository.delete).toHaveBeenCalledWith(user.id);
  });

  it('throws NotFoundException when deleting an unknown id', async () => {
    repository.delete.mockResolvedValue(false);
    await expect(service.delete('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
