import {
  PrimaryColumn,
  Entity,
  Column,
  BaseEntity,
  CreateDateColumn,
  UpdateDateColumn
} from 'typeorm';

import { ProtocolData } from './ListingEntity';

export enum OrderSide {
  Offer = 0,
  Consideration = 1
}

export enum OrderStatus {
  Ready = 'Ready',
  Cancelled = 'Cancelled',
  Finalized = 'Finalized',
  Invalid = 'Invalid'
}

export type CreditData = {
  amount: string;
  token: string;
  orderId: string;
  vrs: {
    r: string;
    v: string;
    s: string;
  };
};

export enum OrderType {
  FULL_OPEN = 0,
  FULL_RESTRICTED = 2
}

export enum OrderTarget {
  Collection = 'Collection',
  Token = 'Token'
}

@Entity('order_book')
export class OrderBookEntity extends BaseEntity {
  @PrimaryColumn({ name: 'order_hash', type: 'varchar', nullable: false })
  orderHash: string;

  @Column({ name: 'protocol_data', type: 'jsonb', nullable: false })
  protocolData: ProtocolData;

  @Column({ name: 'protocol_address', type: 'varchar', nullable: false })
  protocolAddress: string;

  @Column({ name: 'maker', type: 'varchar', nullable: false })
  maker: string;

  @Column({ name: 'taker', type: 'varchar' })
  taker: string;

  @Column({ name: 'side', type: 'int', nullable: false })
  side: OrderSide;

  @Column({ name: 'order_type', type: 'int', nullable: false })
  orderType: OrderType;

  @Column({ name: 'status', type: 'varchar', length: 50 })
  status: OrderStatus;

  @Column({ name: 'target', type: 'varchar', length: 50 })
  target: OrderTarget;

  @Column({ name: 'credit_data', type: 'jsonb' })
  creditData: CreditData;

  @Column({ name: 'amount', type: 'varchar' })
  amount: string;

  @Column({ name: 'currency', type: 'varchar' })
  currency: string;

  @Column({ name: 'currency_address', type: 'varchar' })
  currencyAddress: string;

  @Column({ name: 'contract_address', type: 'varchar' })
  contractAddress: string;

  @Column({ name: 'identifier_or_criteria', type: 'varchar' })
  identifierOrCriteria: string;

  @Column({ name: 'start_time', type: 'timestamptz', nullable: false })
  startTime: Date;

  @Column({ name: 'expiration_time', type: 'timestamptz', nullable: false })
  expirationTime: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @Column({ name: 'closed_at', type: 'timestamptz' })
  closedAt: Date;

  @Column({ name: 'protocol_version' })
  protocolVersion: string;

  @Column({ name: 'chain_id' })
  chainId: number;

  @Column({ name: 'protocol_contract' })
  protocolContract: string;
}
