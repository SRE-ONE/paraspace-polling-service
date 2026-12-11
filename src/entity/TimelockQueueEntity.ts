import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  PrimaryColumn,
  Column
} from 'typeorm';

// Copied from contract to keep align with contract
enum TimeLockActionType {
  BORROW,
  WITHDRAW
}

export enum AssetType {
  ERC20,
  ERC721
}

export enum TimelockQueueStatus {
  Created,
  Claimed,
  Freezen
}

@Entity('timelock_queue')
export class TimelockQueueEntity extends BaseEntity {
  @PrimaryColumn({ name: 'agreement_id' })
  agreementId: number;

  @Column({ name: 'tx_hash' })
  txHash: string;

  @Column({ name: 'block_height' })
  blockHeight: string;

  @Column({ name: 'action_type' })
  actionType: TimeLockActionType;

  @Column({ name: 'asset_type' })
  assetType: AssetType;

  @Column({ name: 'address' })
  address: string;

  @Column({ name: 'token_ids_or_amounts', type: 'jsonb' })
  tokenIdsOrAmounts: string[];

  @Column()
  beneficiary: string;

  @Column({ name: 'time_added', type: 'timestamptz' })
  timeAdded: Date;

  @Column({ name: 'time_released', type: 'timestamptz' })
  timeReleased: Date;

  @Column()
  status: TimelockQueueStatus;

  @Column({ name: 'claimed_tx_hash' })
  claimedTxHash: string;

  @Column({ name: 'is_freezen' })
  isFreezen: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
