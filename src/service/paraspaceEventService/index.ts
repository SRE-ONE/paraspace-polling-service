import { Event } from 'ethers';
import { MoreThanOrEqual } from 'typeorm';
import { orderBy, flatten } from 'lodash';
import logger from '@/logger';
import { PROCESSED_RESULT_STATUS, PLATFORM } from '@/config';
import { CompletedEventEntity } from '@/entity/CompletedEventEntity';
import { ParaSpaceEventEntity } from '@/entity/ParaSpaceEventEntity';
import { Metrics, putMetricData } from '@/aws/cloudwatch';
import { ethereumProvider as paraSpaceProvider } from '@/getParaSpaceProvider';
import { convertToChecksumAddress } from '@/utils/contract';
import { pairStakingMatchedHandle, pairStakingBreakUpHandle } from '../p2pApeStakingService';
import {
  fulfillOrderByOrderId,
  fullfilListing,
  updateParaSpaceListingByAssets,
  updateParaSpaceListingByOrderHash
} from './orderBook';
import { updateAsset } from '@/service/assetService';
import {
  initAndSaveParaSpaceEvents,
  listenToParaSpaceEvent,
  paraSpaceEventFilter,
  saveParaSpaceEvents
} from './event';
import { saveEventProcess } from '../completedEventService';
import { EventName, getParaSpaceEvents } from './types';
import { sleep } from '@/utils/poller';

const SEARCH_INTERVAL = 2000;
const SEARCH_LIMIT = 10000;

const getBlockNumberByEventProcess = async (): Promise<number> => {
  const paraSpaceEventProcess = await CompletedEventEntity.findOneBy({
    platform: PLATFORM.PARASPACE
  });
  return paraSpaceEventProcess?.blockNumber || 0;
};

const getBlockNumberByParaSpaceEvent = async (): Promise<number> => {
  const paraSpaceEvent = await ParaSpaceEventEntity.findOne({
    where: {},
    order: { blockNumber: 'desc' }
  });
  return paraSpaceEvent?.blockNumber || 0;
};

const searchParaSpaceEvent = async (blockNumber: number, limit: number) => {
  const paraSpaceEvents = await ParaSpaceEventEntity.find({
    take: limit,
    where: {
      blockNumber: MoreThanOrEqual(blockNumber),
      processedResult: PROCESSED_RESULT_STATUS.UNPROCESSED
    },
    order: {
      blockNumber: {
        direction: 'ASC'
      }
    }
  });
  return paraSpaceEvents;
};

export const withdrawERC721EventHandle = async (event: Event) => {
  const tokenIds: string[] = Object.values(event?.args?.tokenIds);
  await tokenIds.reduce(async (withdrawPromise, identifierOrCriteria) => {
    await withdrawPromise.then(async () => {
      await updateParaSpaceListingByAssets(identifierOrCriteria, event?.args?.[0]);
    });
  }, Promise.resolve());
};

export const acceptBidWithCreditEventHandle = async (event: Event) => {
  if (event.args) {
    const {
      id: orderId,
      maker: newOwner,
      offer: {
        0: { token: contractAddress, identifierOrCriteria }
      }
    } = event.args.orderInfo;
    await fulfillOrderByOrderId({ orderId, newOwner, contractAddress, identifierOrCriteria });
    await updateParaSpaceListingByAssets(identifierOrCriteria, contractAddress);
  }
};

export const buyWithCreditEventHandle = async (event: Event) => {
  if (event.args) {
    const newOwner = event.args.taker;
    const { token: contractAddress, identifierOrCriteria } = event.args.orderInfo.offer[0];
    await fullfilListing(contractAddress, identifierOrCriteria, newOwner);
  }
};

export const liquidateERC721EventHandle = async (event: Event) => {
  if (event?.args) {
    const { collateralAsset, liquidatedCollateralTokenId, liquidator } = event.args;
    await updateParaSpaceListingByAssets(liquidatedCollateralTokenId, collateralAsset);
    await updateAsset(collateralAsset, liquidatedCollateralTokenId, {
      ownedBy: convertToChecksumAddress(liquidator)
    });
  }
};

export const handleByParaSpaceEvents = async (paraSpaceEvents: ParaSpaceEventEntity[]) => {
  await paraSpaceEvents.reduce(async (promise, paraSpaceEvent) => {
    await promise.then(async () => {
      const { eventData, processedTimes, eventId } = paraSpaceEvent;
      try {
        switch (eventData.event) {
          case EventName.WithdrawERC721:
            await withdrawERC721EventHandle(eventData);
            break;
          case EventName.OrderCancelled:
            await updateParaSpaceListingByOrderHash(eventData.data);
            break;
          case EventName.AcceptBidWithCredit:
            await acceptBidWithCreditEventHandle(eventData);
            break;
          case EventName.BuyWithCredit:
            await buyWithCreditEventHandle(eventData);
            break;
          case EventName.LiquidateERC721:
            await liquidateERC721EventHandle(eventData);
            break;
          case EventName.PairStakingMatched:
            await pairStakingMatchedHandle(eventData);
            break;
          case EventName.PairStakingBreakUp:
            await pairStakingBreakUpHandle(eventData);
            break;
          default:
            break;
        }

        await saveParaSpaceEvents([
          {
            ...paraSpaceEvent,
            processedResult: PROCESSED_RESULT_STATUS.SUCCESSFUL,
            processedTimes: processedTimes + 1
          }
        ]);
      } catch (error) {
        logger.error(`eventID: ${eventId},${eventData.event} event compensation failed.`, {
          error
        });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
        await saveParaSpaceEvents([
          {
            ...paraSpaceEvent,
            processedResult: PROCESSED_RESULT_STATUS.FAILED,
            processedTimes: processedTimes + 1
          }
        ]);
      }

      await saveEventProcess({
        platform: PLATFORM.PARASPACE,
        eventType: eventData.event ?? '',
        blockNumber: eventData.blockNumber
      });
    });
  }, Promise.resolve());
};

const getParaSpaceEventByBlockNumber = async (
  startBlockNumber: number,
  endBlockNumber: number
): Promise<Event[]> => {
  const paraSpaceEvents = getParaSpaceEvents();
  const filterResult = await Promise.all(
    (Object.keys(paraSpaceEvents) as EventName[])
      .filter(eventName => paraSpaceEvents[eventName].isSaveEvent)
      .map(eventName => paraSpaceEventFilter(eventName, startBlockNumber, endBlockNumber))
  );
  const formattedParaSpaceEvents = orderBy(flatten(filterResult), ['blockNumber'], ['asc']);
  return formattedParaSpaceEvents;
};

const saveCompensationEventsByBlockNumber = async (
  startBlockNumber: number,
  endBlockNumber: number
) => {
  logger.info(
    `Compensating for ParaSpace events between blockNumber${startBlockNumber} and blockNumber${endBlockNumber}.`
  );
  const paraSpaceEvents = await getParaSpaceEventByBlockNumber(startBlockNumber, endBlockNumber);
  if (paraSpaceEvents.length) {
    await initAndSaveParaSpaceEvents(paraSpaceEvents);
  }
};

export const compensateEventsByBlockNumber = async () => {
  try {
    logger.info('ParaSpace events compensation start.');

    const startBlockNumber = await getBlockNumberByParaSpaceEvent();
    let endBlockNumber = await paraSpaceProvider.provider.getBlockNumber();
    await saveCompensationEventsByBlockNumber(startBlockNumber, endBlockNumber);

    let nowBlockNumber = await paraSpaceProvider.provider.getBlockNumber();

    while (endBlockNumber !== nowBlockNumber) {
      // eslint-disable-next-line no-await-in-loop
      await saveCompensationEventsByBlockNumber(endBlockNumber, nowBlockNumber);
      endBlockNumber = nowBlockNumber;
      // eslint-disable-next-line no-await-in-loop
      nowBlockNumber = await paraSpaceProvider.provider.getBlockNumber();
    }

    logger.info('ParaSpace events compensation completed.');
  } catch (error) {
    logger.error('ParaSpace events compensation failed.', { error });
  }
};

export const handleParaSpaceEvent = async () => {
  logger.info('ParaSpace events handle start.');

  const startBlockNumber = await getBlockNumberByEventProcess();

  const paraSpaceEvents = await searchParaSpaceEvent(startBlockNumber, SEARCH_LIMIT);

  if (paraSpaceEvents.length) {
    try {
      await handleByParaSpaceEvents(paraSpaceEvents);

      logger.info(
        `paraSpaceEvents processing complete. currently processing blockNumber: ${startBlockNumber}.`
      );
    } catch (error) {
      logger.error(
        `currently processing blockNumber: ${startBlockNumber}. paraSpaceEvents processing failed: `,
        {
          error
        }
      );
    }
  } else {
    await sleep(SEARCH_INTERVAL);
    logger.info(
      `No paraSpaceEvents processing. currently processing blockNumber: ${startBlockNumber}.`
    );
  }

  handleParaSpaceEvent();
};

export const compensateAndListenParaSpaceEvent = async () => {
  await compensateEventsByBlockNumber();
  listenToParaSpaceEvent();
};
