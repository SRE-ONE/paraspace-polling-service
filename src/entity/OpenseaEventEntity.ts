import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  PrimaryGeneratedColumn,
  Column
} from 'typeorm';
import {
  ItemSoldEvent,
  ItemTransferredEvent,
  ItemListedEvent,
  ItemCancelledEvent
} from '@opensea/stream-js';

@Entity('opensea_event')
export class OpenseaEventEntity extends BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'event_type' })
  eventType: string;

  @Column({ name: 'identifier_or_criteria' })
  identifierOrCriteria: string;

  @Column({ name: 'contract_address' })
  contractAddress: string;

  @Column({ name: 'processed_result' })
  processedResult: string;

  @Column({ name: 'processed_times' })
  processedTimes: number;

  @Column({ name: 'event_data', type: 'jsonb' })
  eventData: EventData;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

// eslint-disable-next-line camelcase
export type NewItemCancelledEvent = ItemCancelledEvent & { payload: { order_hash: string } };
export type EventData =
  | ItemSoldEvent
  | ItemListedEvent
  | ItemTransferredEvent
  | NewItemCancelledEvent;
