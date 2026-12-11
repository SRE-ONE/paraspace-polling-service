import { Entity, Column, BaseEntity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('listing')
export class ListingEntity extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'identifier_or_criteria' })
  identifierOrCriteria: string;

  @Column({ name: 'contract_address' })
  contractAddress: string;

  @Column({ name: 'order_hash' })
  orderHash: string;

  @Column({ name: 'start_time' })
  startTime: Date;

  @Column({ name: 'end_time' })
  endTime: Date;

  @Column()
  price: string;

  @Column()
  currency: string;

  @Column()
  platform: string;

  @Column({ name: 'protocol_data', type: 'jsonb' })
  protocolData: ProtocolData;

  @Column({ name: 'listing_time', type: 'timestamp' })
  listingTime: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'protocol_version' })
  protocolVersion: string;

  @Column({ name: 'chain_id' })
  chainId: number;

  @Column({ name: 'protocol_contract' })
  protocolContract: string;
}

export type ProtocolData = {
  parameters: Parameters;
  signature: string;
};

// TODO(alannotnerd): use enum instead of number
// export enum ItemType {
//   Native = 0,
//   ERC20 = 1,
//   ERC721 = 2,
//   ERC1155 = 3,
//   ERC721_WITH_CRITERIA = 4,
//   ERC1155_WITH_CRITERIA = 5
// }

type Parameters = {
  offerer: string;
  offer: Consideration[];
  consideration: Consideration[];
  startTime: Date;
  endTime: Date;
  orderType: number;
  zone: string;
  zoneHash: string;
  salt: string;
  conduitKey: string;
  totalOriginalConsiderationItems: number;
  counter: string;
};

type Consideration = {
  itemType: number;
  token: string;
  identifierOrCriteria: string;
  startAmount: string;
  endAmount: string;
  recipient?: string;
};
