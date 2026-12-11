import {
  EventType,
  ItemSoldEvent,
  ItemTransferredEvent,
  ItemListedEvent
} from '@opensea/stream-js';
import { groupBy, chunk } from 'lodash';
import { UpdateResult } from 'typeorm';
import { OpenseaEventEntity, EventData, NewItemCancelledEvent } from '@/entity/OpenseaEventEntity';
import { ListingEntity } from '@/entity/ListingEntity';
import logger from '@/logger';
import { convertToChecksumAddress } from '@/utils/contract';
import { PROCESSED_RESULT_STATUS, PLATFORM } from '@/config';
import { Metrics, putMetricData } from '@/aws/cloudwatch';
import { COUNT_PER_REQUEST } from './constants';
import {
  deleteOpenseaListingsByAssets,
  deleteOpenseaListingsByOrderHash,
  getListingsResultByAsset,
  updateListingsInDB
} from './listing';
import { searchOpenseaEvent, updateOpenseaEventByAssets } from './event';
import { updateAsset } from '../assetService';
import { getOpenseaEventProcess, saveEventProcess } from '../completedEventService';
import { sleep } from '@/utils/poller';

export { listenToOpenSeaStream } from './event';
export { default as openseaCollectionPolling } from './collection';

class EventEntityProps<T extends EventData> extends OpenseaEventEntity {
  eventData: T;
}
type ListedEventProps = EventEntityProps<ItemListedEvent>;
type SoldEventProps = EventEntityProps<ItemSoldEvent>;
type TransferEventProps = EventEntityProps<ItemTransferredEvent>;
type CancelEventProps = EventEntityProps<NewItemCancelledEvent>;

const REQUEST_INTERVAL = 1000;
const SEARCH_INTERVAL = 2000;
const SEARCH_LIMIT = 10000;

const saveOpenseaEventProcess = async (eventId: number, eventType: string) => {
  await saveEventProcess({
    eventType,
    eventId,
    platform: PLATFORM.OPENSEA
  });
};

const updateListingAndOpenseaEvent = async (
  contractAddress: string,
  openseaEventGroups: ListedEventProps[]
): Promise<ListingEntity[]> => {
  try {
    const requestWaitTime = (interval: number) => sleep(interval);
    await requestWaitTime(REQUEST_INTERVAL);

    const assetIds = openseaEventGroups.map(asset => asset.identifierOrCriteria);
    const listing = await getListingsResultByAsset(contractAddress, assetIds);

    openseaEventGroups.reduce(
      (promise: Promise<UpdateResult | null>, { id: eventID, processedTimes }) =>
        promise.then(() =>
          updateOpenseaEventByAssets({
            id: eventID,
            processedResult: PROCESSED_RESULT_STATUS.SUCCESSFUL,
            processedTimes: processedTimes + 1
          })
        ),
      Promise.resolve({}) as Promise<UpdateResult>
    );

    return updateListingsInDB(listing);
  } catch (e) {
    openseaEventGroups.reduce(
      (promise: Promise<UpdateResult | null>, { id: eventID, processedTimes }) =>
        promise.then(() =>
          updateOpenseaEventByAssets({
            id: eventID,
            processedResult: PROCESSED_RESULT_STATUS.FAILED_REQUEST_ERR,
            processedTimes: processedTimes + 1
          })
        ),
      Promise.resolve({}) as Promise<UpdateResult>
    );

    return [];
  }
};

const listedEventHandle = async (listedEvents: ListedEventProps[]) => {
  const assetsGroups = chunk(listedEvents, COUNT_PER_REQUEST).map(listedEventGroups =>
    groupBy(listedEventGroups, 'contractAddress')
  );

  await assetsGroups.reduce(
    (promise: Promise<ListingEntity[]>, assetsGroup) =>
      promise.then(() =>
        Object.keys(assetsGroup).reduce(
          (listPromise: Promise<ListingEntity[]>, contractAddress) =>
            listPromise.then(() =>
              updateListingAndOpenseaEvent(contractAddress, assetsGroup[contractAddress])
            ),
          Promise.resolve([])
        )
      ),
    Promise.resolve([])
  );
};

const transferEventhandle = async ({
  id: eventID,
  eventType,
  eventData,
  contractAddress,
  identifierOrCriteria,
  processedTimes
}: TransferEventProps) => {
  try {
    const newOwner = eventData.payload.to_account?.address;
    await updateAsset(contractAddress, identifierOrCriteria, {
      ownedBy: convertToChecksumAddress(newOwner)
    });
    await deleteOpenseaListingsByAssets({
      contractAddress,
      tokenIds: [identifierOrCriteria]
    });

    updateOpenseaEventByAssets({
      id: eventID,
      processedResult: PROCESSED_RESULT_STATUS.SUCCESSFUL,
      processedTimes: processedTimes + 1
    });
  } catch (e) {
    updateOpenseaEventByAssets({
      id: eventID,
      processedResult: PROCESSED_RESULT_STATUS.FAILED,
      processedTimes: processedTimes + 1
    });
  }

  await saveOpenseaEventProcess(eventID, eventType);
};

const soldEventHandle = async ({
  id: eventID,
  eventType,
  eventData,
  contractAddress,
  identifierOrCriteria,
  processedTimes
}: SoldEventProps) => {
  try {
    const ownedBy = eventData.payload.taker?.address;
    const lastPrice = eventData.payload?.sale_price;
    const lastPriceCurrency = eventData.payload.payment_token?.symbol;

    await updateAsset(contractAddress, identifierOrCriteria, {
      ownedBy: convertToChecksumAddress(ownedBy),
      lastPrice,
      lastPriceCurrency
    });
    await deleteOpenseaListingsByAssets({
      contractAddress,
      tokenIds: [identifierOrCriteria]
    });

    updateOpenseaEventByAssets({
      id: eventID,
      processedResult: PROCESSED_RESULT_STATUS.SUCCESSFUL,
      processedTimes: processedTimes + 1
    });
  } catch (e) {
    updateOpenseaEventByAssets({
      id: eventID,
      processedResult: PROCESSED_RESULT_STATUS.FAILED,
      processedTimes: processedTimes + 1
    });
  }

  await saveOpenseaEventProcess(eventID, eventType);
};

const cancelEventHandle = async ({
  id: eventID,
  eventData,
  eventType,
  processedTimes
}: CancelEventProps) => {
  try {
    const orderHash = eventData.payload?.order_hash;
    await deleteOpenseaListingsByOrderHash(orderHash);

    updateOpenseaEventByAssets({
      id: eventID,
      processedResult: PROCESSED_RESULT_STATUS.SUCCESSFUL,
      processedTimes: processedTimes + 1
    });
  } catch (e) {
    updateOpenseaEventByAssets({
      id: eventID,
      processedResult: PROCESSED_RESULT_STATUS.FAILED,
      processedTimes: processedTimes + 1
    });
  }

  await saveOpenseaEventProcess(eventID, eventType);
};

const afterEventClassify = async (listedEvents: ListedEventProps[]) => {
  // Centralize processing of listed events
  await listedEventHandle(listedEvents);
};

export const openseaEventHandle = async () => {
  const startEventId = await getOpenseaEventProcess();
  const openseaEvents = await searchOpenseaEvent(startEventId, SEARCH_LIMIT);

  if (openseaEvents.length) {
    try {
      const listedEvents: ListedEventProps[] = [];

      await openseaEvents.reduce(async (promise: Promise<void>, event) => {
        await promise;

        switch (event.eventType) {
          case EventType.ITEM_LISTED:
            listedEvents.push(event as ListedEventProps);
            break;
          case EventType.ITEM_TRANSFERRED:
            await transferEventhandle(event as TransferEventProps);
            break;
          case EventType.ITEM_CANCELLED:
            await cancelEventHandle(event as CancelEventProps);
            break;
          case EventType.ITEM_SOLD:
            await soldEventHandle(event as SoldEventProps);
            break;
          default:
            break;
        }
      }, Promise.resolve());

      await afterEventClassify(listedEvents);

      logger.info(`Opensea event processing complete. current eventId: ${startEventId}`);
    } catch (error) {
      logger.error(`Opensea event processing failed. current eventId: ${startEventId}`, { error });
      await putMetricData(Metrics.OpenSeaEventHandlerError, 1);
    }
  } else {
    const noEventWaitTime = (interval: number) => sleep(interval);
    await noEventWaitTime(SEARCH_INTERVAL);

    logger.info(`No Opensea event processing. current eventId: ${startEventId}`);
  }

  openseaEventHandle();
};
