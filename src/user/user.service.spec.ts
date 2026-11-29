import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

describe('UserService', () => {
  const user = { id: 'user-1', name: 'Ada', email: 'ada@example.com' };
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
    const result = await service.create({ name: user.name, email: user.email });
    expect(result).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/),
      name: user.name,
      email: user.email,
    });
    expect(repository.save).toHaveBeenCalledWith(result);
  });

  it('lists users', async () => {
    repository.findAll.mockResolvedValue([user]);
    await expect(service.findAll()).resolves.toEqual([user]);
  });

  it('finds a user by id', async () => {
    repository.findById.mockResolvedValue(user);
    await expect(service.findById(user.id)).resolves.toEqual(user);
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
    const input = { name: 'Grace', email: 'grace@example.com' };
    await expect(service.update(user.id, input)).resolves.toEqual({
      ...input,
      id: user.id,
    });
    expect(repository.update).toHaveBeenCalledWith({ ...input, id: user.id });
  });

  it('throws NotFoundException when updating an unknown id', async () => {
    repository.update.mockResolvedValue(undefined);
    await expect(
      service.update('missing', { name: user.name, email: user.email }),
    ).rejects.toBeInstanceOf(NotFoundException);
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
