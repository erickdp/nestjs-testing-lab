import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('users')
export class UserEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('text')
  name: string;

  @Column('text')
  email: string;

  @Column('text')
  password: string;

  @Column('integer', { array: true })
  pokemons: number[];

  @Column('timestamptz', {
    name: 'created_at',
    default: () => 'now()',
    select: false,
  })
  createdAt: Date;
}
