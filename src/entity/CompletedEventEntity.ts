import {
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity,
  Entity,
  PrimaryColumn,
  Column
} from 'typeorm';

@Entity('completed_event')
export class CompletedEventEntity extends BaseEntity {
  @PrimaryColumn({ name: 'platform' })
  platform: string;

  @Column({ name: 'event_type' })
  eventType: string;

  @Column({ name: 'block_number', type: 'int' })
  blockNumber: number;

  @Column({ name: 'event_id', type: 'int' })
  eventId: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
