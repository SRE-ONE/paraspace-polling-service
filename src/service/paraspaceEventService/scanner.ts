import { ethers } from 'ethers';
import { map } from 'lodash';
import { Metrics, putMetricData } from '@/aws/cloudwatch';
import logger from '@/logger';
import { EventName, getParaSpaceEvents } from './types';
import { updateParaSpaceListingByOrderHash } from './orderBook';
import {
  handleNTokenTransferEvent,
  pairStakingBreakUpHandle,
  pairStakingMatchedHandle
} from '../p2pApeStakingService';
import { wssInstance, EthereumInstance } from '@/instance/wssInstance';
import { BlockPollingRecordEntity } from '@/entity/BlockPollingRecordEntity';
import { createPoller, PollerConfig, transformEventArgs } from '@/utils';
import { CONTRACT_ADDRESS, PROCESSED_RESULT_STATUS, ParaSpaceEvent, env } from '@/config';
import {
  withdrawERC721EventHandle,
  acceptBidWithCreditEventHandle,
  buyWithCreditEventHandle,
  liquidateERC721EventHandle
} from '.';
import { ParaSpaceEventEntity } from '@/entity/ParaSpaceEventEntity';

const PARASPACE_EVENT_ID = 'paraspace_event';

const getLastPersistEventBlockHeight = async (): Promise<number> => {
  try {
    const result = await BlockPollingRecordEntity.findOneBy({
      id: PARASPACE_EVENT_ID
    });
    return result ? Number(result.blockHeight) : Number(env.PARASPACE_EVENT_START_BLOCK);
  } catch (error) {
    logger.error('Paraspace events polling: get last processed block height failed', {
      error
    });
    await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
    throw new Error('Paraspace events polling: get last processed block height failed');
  }
};

const saveLastPersistBlockHeight = async (blockHeight: number) => {
  try {
    const entity = new BlockPollingRecordEntity();
    entity.id = PARASPACE_EVENT_ID;
    entity.blockHeight = blockHeight.toString();
    BlockPollingRecordEntity.save(entity);
  } catch (error) {
    logger.error('Paraspace events polling: save last processed block height failed', {
      error
    });
    await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
  }
};

const handleEventsByEventName = async (event: ethers.Event, key: EventName | string) => {
  const transformedEvent = { ...event, args: transformEventArgs(event.args) };
  const eventId = `${event.blockNumber}.${event.transactionIndex}.${event.logIndex}`;
  const rawEntity = {
    eventId,
    eventType: event.event,
    eventData: transformedEvent,
    blockNumber: event.blockNumber,
    processedResult: PROCESSED_RESULT_STATUS.UNPROCESSED,
    processedTimes: 0
  } as ParaSpaceEvent;
  logger.info(`Paraspace events polling: start saving paraspace event`, { eventId });
  const entity = ParaSpaceEventEntity.create<ParaSpaceEventEntity>(rawEntity);
  await ParaSpaceEventEntity.save(entity);
  logger.info(`Paraspace events polling: start handling ${key} event`, { eventId });
  try {
    switch (key) {
      case EventName.WithdrawERC721:
        await withdrawERC721EventHandle(transformedEvent);
        break;
      case EventName.OrderCancelled:
        await updateParaSpaceListingByOrderHash(transformedEvent.data);
        break;
      case EventName.AcceptBidWithCredit:
        await acceptBidWithCreditEventHandle(transformedEvent);
        break;
      case EventName.BuyWithCredit:
        await buyWithCreditEventHandle(transformedEvent);
        break;
      case EventName.LiquidateERC721:
        await liquidateERC721EventHandle(transformedEvent);
        break;
      case EventName.PairStakingMatched:
        await pairStakingMatchedHandle(transformedEvent);
        break;
      case EventName.PairStakingBreakUp:
        await pairStakingBreakUpHandle(transformedEvent);
        break;
      case EventName.NMAYCTransfer:
        await handleNTokenTransferEvent(event.args, CONTRACT_ADDRESS.MAYC);
        break;
      case EventName.NBAYCTransfer:
        await handleNTokenTransferEvent(event.args, CONTRACT_ADDRESS.BAYC);
        break;
      case EventName.NBAKCTransfer:
        await handleNTokenTransferEvent(event.args, CONTRACT_ADDRESS.BAKC);
        break;
      default:
        break;
    }

    logger.info(
      `Paraspace events polling: start updating paraspace ${key} event to be SUCCESSFUL`,
      { eventId }
    );
    await ParaSpaceEventEntity.update(eventId, {
      processedResult: PROCESSED_RESULT_STATUS.SUCCESSFUL,
      processedTimes: 1
    });
  } catch (error) {
    logger.info(`Paraspace events polling: start updating paraspace ${key} event to be FAILED`, {
      eventId
    });
    await ParaSpaceEventEntity.update(eventId, {
      processedResult: PROCESSED_RESULT_STATUS.FAILED,
      processedTimes: 1
    });
  }
};

const handleParaspaceEventsByBlock = async (startBlock: number, endBlock: number) => {
  const paraSpaceEvents = getParaSpaceEvents();
  const { poolContract } = wssInstance as EthereumInstance;

  const handleAllEvents = map(paraSpaceEvents, async (item, key) => {
    logger.info(`Paraspace events polling: start filtering ${key} events`);
    const events = await poolContract?.queryFilter(item.event, startBlock, endBlock);
    logger.info(
      `Paraspace events polling: there are ${events.length} ${key} events from ${startBlock} to ${endBlock}`
    );
    return events.reduce(async (accPromise, event) => {
      await accPromise.then(async () => {
        await handleEventsByEventName(event, key);
      });
    }, Promise.resolve());
  });
  await Promise.all(handleAllEvents);
};

export const handleParaspaceEvents = async () => {
  try {
    logger.info('Paraspace events polling: start to polling data....');
    const [currentBlockHeight, finalizedBlockHeight] = await Promise.all([
      getLastPersistEventBlockHeight(),
      wssInstance.webSocketProvider.getBlockNumber()
    ]);
    const batchEndBlockHeight = Math.min(
      currentBlockHeight + env.MAX_BLOCK_RANGE - 1,
      finalizedBlockHeight
    ); // eth_getLogs and eth_newFilter are limited to a 10,000 blocks range
    if (currentBlockHeight !== batchEndBlockHeight) {
      logger.info(
        `Paraspace events polling: get events from block#${currentBlockHeight} to block#${batchEndBlockHeight}....`
      );
      await handleParaspaceEventsByBlock(currentBlockHeight, batchEndBlockHeight);
      await saveLastPersistBlockHeight(batchEndBlockHeight);
    }
  } catch (error) {
    logger.error(`Paraspace events polling failed...`, { error });
    await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
  }
};

const paraspaceEventsHandlingConfig: PollerConfig<void> = {
  pollingFn: async () => {
    logger.info('Start handling paraspace events.');
    await handleParaspaceEvents();
    logger.info('Completed handling paraspace events.');
  },
  name: 'Handling paraspace events',
  interval: 10 * 1000
};

export const paraspaceEventsHandling = createPoller(paraspaceEventsHandlingConfig);
