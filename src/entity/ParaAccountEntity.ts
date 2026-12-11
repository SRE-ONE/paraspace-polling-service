import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  PrimaryColumn,
  Column
} from 'typeorm';

@Entity('para_account')
export class ParaAccountEntity extends BaseEntity {
  @PrimaryColumn({ name: 'para_account' })
  paraAccount: string;

  @Column({ name: 'eoa_account' })
  EOAAccount: string;

  @Column({ name: 'salt' })
  salt: number;

  @Column({ name: 'created_hash' })
  createdHash: string;

  @Column({ name: 'created_block_height' })
  createdBlockHeight: string;

  @Column({ name: 'status' })
  status: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
