import {
  BaseEntity,
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn
} from 'typeorm';

@Entity('auto_compound_history')
export class AutoCompoundHistoryEntity extends BaseEntity {
  @PrimaryColumn({ name: 'tx_hash' })
  txHash: string;

  @Column({ name: 'tx_from' })
  txFrom: string;

  @Column({ name: 'tx_to' })
  txTo: string;

  @Column({ name: 'block_height' })
  blockHeight: string;

  @Column({ name: 'block_timestamp', type: 'timestamptz' })
  blockTimestamp: Date;

  @PrimaryColumn({ name: 'nft_pool_address' })
  nftPoolAddress: string;

  @Column({ name: 'nft_pool_symbol' })
  nftPoolSymbol: string;

  @Column({ name: 'tx_detail', type: 'jsonb' })
  txDetail: Object;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
