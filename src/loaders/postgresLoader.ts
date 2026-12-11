import { DataSource, DataSourceOptions } from 'typeorm';
import { get } from 'lodash';
import { env, NetworkName } from '@/config';
import logger from '@/logger';
import { AssetEntity } from '@/entity/AssetEntity';
import { CollectionEntity } from '@/entity/CollectionEntity';
import { ListingEntity } from '@/entity/ListingEntity';
import { OrderBookEntity } from '@/entity/OrderBookEntity';
import { TokenPriceEntity } from '@/entity/TokenPriceEntity';
import { ListingViewEntity } from '@/entity/ListingViewEntity';
import { OpenseaEventEntity } from '@/entity/OpenseaEventEntity';
import { ParaSpaceEventEntity } from '@/entity/ParaSpaceEventEntity';
import { CompletedEventEntity } from '@/entity/CompletedEventEntity';
import { Metrics, putMetricData } from '@/aws/cloudwatch';
import { AutoCompoundHistoryEntity } from '@/entity/AutoCompoundHistoryEntity';
import { AutoCompoundHistoryRecordEntity } from '@/entity/AutoCompoundHistoryRecordEntity';
import { P2PApeStakingListingEntity } from '@/entity/P2PApeStakingListingEntity';
import { P2PApeStakingListingMatchedEntity } from '@/entity/P2PApeStakingListingMatchedEntity';
import { P2PApeStakingListingViewEntity } from '@/entity/P2PApeStakingListingViewEntity';
import { TimelockQueueEntity } from '@/entity/TimelockQueueEntity';
import { BlockPollingRecordEntity } from '@/entity/BlockPollingRecordEntity';
import { ParaAccountEntity } from '@/entity/ParaAccountEntity';

const POSTGRES_TYPE = 'postgres';
const ENTITIES_MAP: Record<NetworkName, DataSourceOptions['entities']> = {
  [NetworkName.Ethereum]: [
    AssetEntity,
    CollectionEntity,
    ListingEntity,
    OrderBookEntity,
    TokenPriceEntity,
    ListingViewEntity,
    OpenseaEventEntity,
    ParaSpaceEventEntity,
    CompletedEventEntity,
    AutoCompoundHistoryEntity,
    AutoCompoundHistoryRecordEntity,
    P2PApeStakingListingEntity,
    P2PApeStakingListingViewEntity,
    P2PApeStakingListingMatchedEntity,
    TimelockQueueEntity,
    BlockPollingRecordEntity,
    ParaAccountEntity
  ],
  [NetworkName.ParallelL3]: [
    AssetEntity,
    CollectionEntity,
    ListingEntity,
    OrderBookEntity,
    TokenPriceEntity,
    ListingViewEntity,
    OpenseaEventEntity,
    ParaSpaceEventEntity,
    CompletedEventEntity,
    AutoCompoundHistoryEntity,
    AutoCompoundHistoryRecordEntity,
    P2PApeStakingListingEntity,
    P2PApeStakingListingViewEntity,
    P2PApeStakingListingMatchedEntity,
    TimelockQueueEntity,
    BlockPollingRecordEntity,
    ParaAccountEntity
  ],
  [NetworkName.Arbitrum]: [TimelockQueueEntity, BlockPollingRecordEntity, ParaAccountEntity],
  [NetworkName.Polygon]: [TimelockQueueEntity, BlockPollingRecordEntity],
  [NetworkName.Moonbeam]: [TimelockQueueEntity, BlockPollingRecordEntity],
  [NetworkName.Zksync]: [TimelockQueueEntity, BlockPollingRecordEntity, ParaAccountEntity],
  [NetworkName.Parallel]: [TimelockQueueEntity, BlockPollingRecordEntity]
};

export const AppDataSource = new DataSource({
  type: POSTGRES_TYPE,
  host: env.POSTGRES_HOST,
  port: env.POSTGRES_PORT,
  username: env.POSTGRES_USERNAME,
  password: env.POSTGRES_PASSWORD,
  database: env.POSTGRES_DB,
  synchronize: false,
  logging: ['error'],
  entities: get(ENTITIES_MAP, env.NETWORK),
  extra: {
    // Is it really work? Can't find the pool setting for postgres from the docs
    max: 50
  }
});

export const initPostgres = async (): Promise<void> => {
  try {
    await AppDataSource.initialize();
    logger.info('Postgres connection successfully.');
  } catch (error) {
    await putMetricData(Metrics.PostgresError, 1);
    throw new Error(`Postgres connection failed, error: ${error}`);
  }
};
