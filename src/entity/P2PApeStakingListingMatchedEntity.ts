import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  Column,
  PrimaryColumn
} from 'typeorm';
import { P2PApeStakingType, P2PApeStakingStatus } from './P2PApeStakingListingEntity';

@Entity('p2p_ape_staking_listing_matched')
export class P2PApeStakingListingMatchedEntity extends BaseEntity {
  @PrimaryColumn({ name: 'matched_hash' })
  matchedHash: string;

  @PrimaryColumn({ name: 'block_height' })
  blockHeight: string;

  @Column({ name: 'ape_listing_hash' })
  apeListingHash: string;

  @Column({ name: 'ape_coin_listing_hash' })
  apeCoinListingHash: string;

  @Column({ name: 'bakc_listing_hash' })
  bakcListingHash: string;

  @Column({ name: 'staking_type' })
  stakingType: P2PApeStakingType;

  @Column({ name: 'status' })
  status: P2PApeStakingStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
