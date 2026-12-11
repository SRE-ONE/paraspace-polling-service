import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  PrimaryColumn,
  Column
} from 'typeorm';

// FIXME(alannotnerd): Perhaps we could delete it?
@Entity('token_price')
export class TokenPriceEntity extends BaseEntity {
  @PrimaryColumn({ name: 'contract_address', type: 'varchar', length: 42, nullable: false })
  contractAddress: string;

  @Column({ name: 'symbol', type: 'varchar' })
  symbol: string;

  @Column({ name: 'price', type: 'varchar' })
  price: string;

  @Column({ name: 'decimal', type: 'int' })
  decimal: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
