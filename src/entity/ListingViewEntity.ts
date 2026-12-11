import { BaseEntity, ViewColumn, ViewEntity, PrimaryColumn } from 'typeorm';
import { ProtocolData } from './ListingEntity';

@ViewEntity('view_listing')
export class ListingViewEntity extends BaseEntity {
  @PrimaryColumn({ name: 'order_hash' })
  orderHash: string;

  @ViewColumn({ name: 'protocol_data' })
  protocolData: ProtocolData;

  @ViewColumn({ name: 'amount' })
  amount: string;

  @ViewColumn({ name: 'currency' })
  currency: string;

  @ViewColumn({ name: 'currency_address' })
  currencyAddress: string;

  @ViewColumn({ name: 'maker' })
  maker: string;

  @ViewColumn({ name: 'start_time' })
  startTime: Date;

  @ViewColumn({ name: 'expiration_time' })
  expirationTime: Date;

  @ViewColumn({ name: 'created_at' })
  createdAt!: Date;

  @ViewColumn({ name: 'contract_address' })
  contractAddress: string;

  @ViewColumn({ name: 'identifier_or_criteria' })
  identifierOrCriteria!: string;

  @ViewColumn({ name: 'listing_value' })
  listingValue: string;

  @ViewColumn({ name: 'listing_rank' })
  listingRank: number;

  @ViewColumn({ name: 'protocol_version' })
  protocolVersion: string;

  @ViewColumn({ name: 'chain_id' })
  chainId: number;

  @ViewColumn({ name: 'protocol_contract' })
  protocolContract: string;
}
