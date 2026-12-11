import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  Column,
  PrimaryColumn
} from 'typeorm';

export enum P2PApeStakingType {
  BAYCStaking = 0,
  MAYCStaking = 1,
  BAKCPairStaking = 2
}

export enum P2PApeStakingStatus {
  Ready = 0,
  Matched = 1,
  Cancelled = 2,
  Inactive = 3
}

@Entity('p2p_ape_staking_listing')
export class P2PApeStakingListingEntity extends BaseEntity {
  @PrimaryColumn({ name: 'listing_hash' })
  listingHash: string;

  @Column({ name: 'token' })
  token: string;

  @Column({ name: 'token_id' })
  tokenId: number;

  @Column({ name: 'staking_type' })
  stakingType: P2PApeStakingType;

  @Column({ name: 'share' })
  share: number;

  @Column({ name: 'offerer' })
  offerer: string;

  @Column({ name: 'status' })
  status: P2PApeStakingStatus;

  @Column({ name: 'v' })
  v: number;

  @Column({ name: 'r' })
  r: string;

  @Column({ name: 's' })
  s: string;

  @Column({ name: 'start_time' })
  startTime: number;

  @Column({ name: 'end_time' })
  endTime: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
