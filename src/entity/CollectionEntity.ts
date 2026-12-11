import { Entity, Column, PrimaryColumn, BaseEntity, UpdateDateColumn } from 'typeorm';

export type Fees = {
  paraspace_fees?: object;
  seller_fees?: object;
  creator_fees?: object;
};

export type PaymentToken = {
  address: string;
  symbol: string;
};

@Entity('collection')
export class CollectionEntity extends BaseEntity {
  @PrimaryColumn({ name: 'contract_address' })
  contractAddress: string;

  @Column()
  name: string;

  @Column()
  description: string;

  @Column()
  standard: string;

  @Column({ name: 'market_cap' })
  marketCap: number;

  @Column({ name: 'item_count' })
  itemCount: number;

  @Column({ name: 'image_url' })
  imageUrl: string;

  @Column()
  symbol: string;

  @Column()
  external: string;

  @Column({ name: 'floor_price' })
  floorPrice: number;

  @Column({ name: 'payment_tokens', type: 'jsonb' })
  paymentTokens: PaymentToken[];

  @Column({ name: 'fees', type: 'jsonb' })
  fees: Fees;

  @Column({ name: 'enable' })
  enable: boolean;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
