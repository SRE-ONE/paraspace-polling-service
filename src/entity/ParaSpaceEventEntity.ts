import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  PrimaryColumn,
  Column
} from 'typeorm';
import { Event } from 'ethers';

@Entity('para_space_event')
export class ParaSpaceEventEntity extends BaseEntity {
  @PrimaryColumn({ name: 'event_id' })
  eventId: string;

  @Column({ name: 'event_type' })
  eventType: string;

  @Column({ name: 'block_number' })
  blockNumber: number;

  @Column({ name: 'processed_result' })
  processedResult: string;

  @Column({ name: 'processed_times' })
  processedTimes: number;

  @Column({ name: 'event_data', type: 'jsonb' })
  eventData: Event;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
