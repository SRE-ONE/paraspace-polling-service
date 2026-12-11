import { ethers } from 'ethers';
import { Metrics, putMetricData } from '@/aws/cloudwatch';
import { PROCESSED_RESULT_STATUS, ParaSpaceEvent } from '@/config/types';
import { ParaSpaceEventEntity } from '@/entity/ParaSpaceEventEntity';
import { ethereumProvider as paraSpaceProvider } from '@/getParaSpaceProvider';
import logger from '@/logger';
import { transformEventArgs } from '@/utils/ethersEvent';
import { EventName, getParaSpaceEvents } from './types';
import { CONTRACT_ADDRESS } from '@/config';
import { getKeyValue } from '@/utils';
import { handleNTokenTransferEvent } from '../p2pApeStakingService';

export const saveParaSpaceEvents = async (
  paraSpaceEvents: ParaSpaceEvent[]
): Promise<ParaSpaceEventEntity[] | null> => {
  logger.info('saveParaSpaceEvents', paraSpaceEvents);
  try {
    const events = paraSpaceEvents.flatMap(event =>
      ParaSpaceEventEntity.create<ParaSpaceEventEntity>(event)
    );
    await ParaSpaceEventEntity.save(events);
    return events;
  } catch (e) {
    logger.error('error while saving ParaSpace events', e);
    await putMetricData(Metrics.PostgresError, 1);
    return null;
  }
};

export const initAndSaveParaSpaceEvents = async (eventDatas: ethers.Event[]) => {
  const events = eventDatas.map(eventData => ({
    eventId: `${eventData.blockNumber}.${eventData.transactionIndex}.${eventData.logIndex}`,
    eventType: eventData.event,
    eventData: {
      ...eventData,
      args: transformEventArgs(eventData.args)
    },
    blockNumber: eventData.blockNumber,
    processedResult: PROCESSED_RESULT_STATUS.UNPROCESSED,
    processedTimes: 0
  })) as ParaSpaceEvent[];
  await saveParaSpaceEvents(events);
};

export const listenToParaSpaceEvent = async () => {
  logger.info('Start listen to ParaSpace event.');
  const paraSpaceEvents = getParaSpaceEvents();

  try {
    logger.info(`poolContract: ${paraSpaceProvider.poolContract.address}`);
    logger.info(`seaportContract: ${paraSpaceProvider.seaportContract.address}`);

    paraSpaceProvider.poolContract.on(paraSpaceEvents.SupplyERC721.event, async (...args) => {
      try {
        logger.info('SupplyERC721 event received: ', { args });
        const eventData: ethers.Event = args[6];
        initAndSaveParaSpaceEvents([eventData]);
      } catch (error) {
        logger.error('SupplyERC721 event failed: ', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.poolContract.on(paraSpaceEvents.WithdrawERC721.event, async (...args) => {
      try {
        logger.info('WithdrawERC721 event received: ', { args });
        const eventData: ethers.Event = args[4];
        initAndSaveParaSpaceEvents([eventData]);
      } catch (error) {
        logger.error('WithdrawERC721 event failed: ', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.seaportContract.on(paraSpaceEvents.OrderCancelled.event, async (...args) => {
      try {
        logger.info('OrderCancelled event received: ', { args });
        const eventData: ethers.Event = args[3];
        initAndSaveParaSpaceEvents([eventData]);
      } catch (error) {
        logger.error('OrderCancelled event failed: ', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.poolContract.on(paraSpaceEvents.BuyWithCredit.event, async (...args) => {
      try {
        logger.info('BuyWithCredit event received: ', { args });
        const eventData: ethers.Event = args[3];
        initAndSaveParaSpaceEvents([eventData]);
      } catch (error) {
        logger.error('BuyWithCredit event failed: ', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.poolContract.on(
      paraSpaceEvents.AcceptBidWithCredit.event,
      async (...args) => {
        try {
          logger.info('AcceptBidWithCredit event received: ', { args });
          const eventData: ethers.Event = args[3];
          initAndSaveParaSpaceEvents([eventData]);
        } catch (error) {
          logger.error('AcceptBidWithCredit event failed: ', { error });
          await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
        }
      }
    );
    paraSpaceProvider.poolContract.on(paraSpaceEvents.LiquidateERC721.event, async (...args) => {
      try {
        logger.info('LiquidateERC721 event received: ', { args });
        const eventData: ethers.Event = args[7];
        initAndSaveParaSpaceEvents([eventData]);
      } catch (error) {
        logger.error('LiquidateERC721 event failed: ', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.nMAYCContract.on(paraSpaceEvents.NMAYCTransfer.event, async (...args) => {
      try {
        logger.info('nToken transfer event: nMAYC transfer event received.', { args });
        await handleNTokenTransferEvent(args, CONTRACT_ADDRESS.MAYC);
      } catch (error) {
        logger.error('nToken transfer event: nMAYC transfer event failed.', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.nBAYCContract.on(paraSpaceEvents.NBAYCTransfer.event, async (...args) => {
      try {
        logger.info('nToken transfer event: nBAYC transfer event received.', { args });
        await handleNTokenTransferEvent(args, CONTRACT_ADDRESS.BAYC);
      } catch (error) {
        logger.error('nToken transfer event: nBAYC transfer event failed.', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.nBAKCContract.on(paraSpaceEvents.NBAKCTransfer.event, async (...args) => {
      try {
        logger.info('nToken transfer event: nBAKC transfer event received.', { args });
        await handleNTokenTransferEvent(args, CONTRACT_ADDRESS.BAKC);
      } catch (error) {
        logger.error('nToken transfer event: nBAKC transfer event failed.', { error });
        await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
      }
    });
    paraSpaceProvider.p2pStakingContract.on(
      paraSpaceEvents.PairStakingMatched.event,
      async (...args) => {
        try {
          logger.info('PairStakingMatched event received: ', { args });
          const eventData: ethers.Event = args[1];
          initAndSaveParaSpaceEvents([eventData]);
        } catch (error) {
          logger.error('PairStakingMatched event failed: ', { error });
          await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
        }
      }
    );
    paraSpaceProvider.p2pStakingContract.on(
      paraSpaceEvents.PairStakingBreakUp.event,
      async (...args) => {
        try {
          logger.info('PairStakingBreakUp event received: ', { args });
          const eventData: ethers.Event = args[1];
          initAndSaveParaSpaceEvents([eventData]);
        } catch (error) {
          logger.error('PairStakingBreakUp event failed: ', { error });
          await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
        }
      }
    );
    logger.info('Listen to ParaSpace event completed.');
  } catch (error) {
    logger.error('Listen to ParaSpace event failed: ', { error });
    await putMetricData(Metrics.ParaSpaceEventHandlerError, 1);
  }
};

export const paraSpaceEventFilter = async (
  eventName: EventName,
  startBlock: number,
  endBlock?: number
) => {
  const paraSpaceEvents = getParaSpaceEvents();
  const { contract, event } = getKeyValue(paraSpaceEvents, eventName as keyof typeof EventName);
  const data = await contract?.queryFilter(event, startBlock, endBlock);
  logger.info(
    `Query ${eventName} event data between blockNumber ${startBlock} and blockNumber ${endBlock}.`
  );
  return data || [];
};
