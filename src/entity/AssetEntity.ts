import { Entity, Column, PrimaryColumn, BaseEntity, UpdateDateColumn } from 'typeorm';

@Entity('asset')
export class AssetEntity extends BaseEntity {
  @PrimaryColumn({ name: 'identifier_or_criteria' })
  identifierOrCriteria: string;

  @PrimaryColumn({ name: 'contract_address' })
  contractAddress: string;

  @Column({ name: 'collection_name' })
  collectionName: string;

  @Column({ name: 'owned_by' })
  ownedBy: string;

  @Column()
  cursor: string;

  @Column({ type: 'jsonb' })
  traits: Trait[];

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'last_price' })
  lastPrice: string;

  @Column({ name: 'last_price_currency' })
  lastPriceCurrency: string;

  @Column({ name: 'multiplier' })
  multiplier: number;

  // TODO: Consider adding the 'contract: string' field
  // TODO: Consider feed the imageUrl field
  // TODO: Consider add the last_update timestamp for sorting purpose
  // TODO: Consider add the list_price for sorting purpose
}

export type Trait = {
  type: string;
  value: string;
  traitCount: string;
};
