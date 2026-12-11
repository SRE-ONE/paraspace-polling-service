import { EventType, Network, OpenSeaStreamClient } from '@opensea/stream-js';
import { WebSocket } from 'ws';
import { MoreThan, UpdateResult } from 'typeorm';
import { env, isProduction, OpenseaEvent, PROCESSED_RESULT_STATUS } from '@/config';
import { EventData, OpenseaEventEntity } from '@/entity/OpenseaEventEntity';
import logger from '@/logger';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import { EventResult } from './types';
import { COLLECTION_SLUG_LIST, getCollectionAddressBySlug } from './constants';

const testnetClient = new OpenSeaStreamClient({
  network: Network.TESTNET,
  token: '',
  connectOptions: {
    transport: WebSocket,
    logger: (_: any, message: any, data: any) => {
      logger.info('Opensea stream socket message:', { message, data });
    }
  },
  onError: e => {
    logger.error('Opensea client caught the error:', { e });
    putMetricData(Metrics.OpenSeaEventHandlerError, 1);
  }
});

const mainnetClient = new OpenSeaStreamClient({
  token: env.OPENSEA_API_KEY,
  connectOptions: {
    transport: WebSocket,
    logger: (_: any, message: any, data: any) => {
      logger.info('Opensea stream socket message:', { message, data });
    }
  },
  onError: e => {
    logger.error('Opensea client caught the error:', { e });
    putMetricData(Metrics.OpenSeaEventHandlerError, 1);
  }
});

const saveOpenseaEvent = async (openseaEvent: OpenseaEvent): Promise<OpenseaEventEntity | null> => {
  logger.info('saveOpenseaEvent', openseaEvent);
  try {
    const result = await OpenseaEventEntity.save(
      OpenseaEventEntity.create<OpenseaEventEntity>(openseaEvent)
    );
    return result;
  } catch (error) {
    logger.error('Error while saving Opensea event', { error });
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};

export const updateOpenseaEventByAssets = async ({
  id,
  processedResult,
  processedTimes
}: EventResult): Promise<UpdateResult | null> => {
  try {
    logger.info('updateOpenseaEventByAssets', { id, processedTimes, processedResult });
    return OpenseaEventEntity.update(id, { processedResult, processedTimes });
  } catch (error) {
    logger.error('Error while updating Opensea event by assets', { error });
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};

export const listenToOpenSeaStream = () => {
  COLLECTION_SLUG_LIST.forEach(slug => {
    const client = isProduction ? mainnetClient : testnetClient;
    client.onEvents(
      slug ?? '',
      [
        EventType.ITEM_LISTED,
        EventType.ITEM_SOLD,
        EventType.ITEM_CANCELLED,
        EventType.ITEM_TRANSFERRED
      ],
      async event => {
        try {
          const eventType = event.event_type;

          const [, , identifierOrCriteria] = (
            (event as EventData).payload.item?.nft_id || ''
          ).split('/');
          const contractAddress = getCollectionAddressBySlug(slug ?? '');
          await saveOpenseaEvent({
            eventType,
            contractAddress: contractAddress ?? '',
            identifierOrCriteria,
            eventData: event as EventData,
            processedResult: PROCESSED_RESULT_STATUS.UNPROCESSED,
            processedTimes: 0
          });
        } catch (error) {
          logger.error('Opensea event receive failed.', { error });
          await putMetricData(Metrics.OpenSeaEventHandlerError, 1);
        }
      }
    );
  });
};

export const searchOpenseaEvent = async (id: number, limit: number) => {
  const openseaEvents = await OpenseaEventEntity.find({
    take: limit,
    where: {
      id: MoreThan(id),
      processedResult: PROCESSED_RESULT_STATUS.UNPROCESSED
    },
    order: {
      id: {
        direction: 'ASC'
      }
    }
  });
  return openseaEvents;
};
