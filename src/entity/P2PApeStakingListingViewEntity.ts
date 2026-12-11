import { BaseEntity, ViewColumn, ViewEntity, PrimaryColumn } from 'typeorm';
import { P2PApeStakingType, P2PApeStakingStatus } from './P2PApeStakingListingEntity';

@ViewEntity('view_p2p_ape_staking_listing')
export class P2PApeStakingListingViewEntity extends BaseEntity {
  @PrimaryColumn({ name: 'listing_hash' })
  listingHash: string;

  @ViewColumn({ name: 'token' })
  token: string;

  @ViewColumn({ name: 'token_id' })
  tokenId: number;

  @ViewColumn({ name: 'staking_type' })
  stakingType: P2PApeStakingType;

  @ViewColumn({ name: 'share' })
  share: number;

  @ViewColumn({ name: 'offerer' })
  offerer: string;

  @ViewColumn({ name: 'status' })
  status: P2PApeStakingStatus;

  @ViewColumn({ name: 'v' })
  v: number;

  @ViewColumn({ name: 'r' })
  r: string;

  @ViewColumn({ name: 's' })
  s: string;

  @ViewColumn({ name: 'start_time' })
  startTime: number;

  @ViewColumn({ name: 'end_time' })
  endTime: number;

  @ViewColumn({ name: 'listing_rank' })
  listingRank: number;
}
