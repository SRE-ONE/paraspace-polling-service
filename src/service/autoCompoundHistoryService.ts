/* eslint-disable no-await-in-loop */
import { BlockWithTransactions, TransactionResponse } from '@ethersproject/abstract-provider';
import uniqBy from 'lodash/uniqBy';
import { DepositEvent } from 'paraspace-utilities-contract-helpers/dist/esm/ape-staking-contract/typechain/ApeCoinStaking';
import { AutoCompoundHistoryRecordEntity } from '@/entity/AutoCompoundHistoryRecordEntity';
import logger from '@/logger';
import { ethereumProvider as paraSpaceProvider } from '@/getParaSpaceProvider';
import { getSymbolByContractAddress } from '@/utils/contract';
import { env, CONTRACT_ADDRESS } from '@/config';
import { Metrics, putMetricData } from '@/aws/cloudwatch';
import { AutoCompoundHistoryEntity } from '@/entity/AutoCompoundHistoryEntity';
import { sleep } from '@/utils/poller';

const POOL_ADDRESS = CONTRACT_ADDRESS.PoolProxy;
const CAPE_ADDRESS = CONTRACT_ADDRESS.cAPE;
const APE_ADDRESS = CONTRACT_ADDRESS.APE;
const BAKC_ADDRESS = CONTRACT_ADDRESS.BAKC;

const NFT_POOL_COMPOUNDING_METHOD_SIGNATURE = '0x3a0eb9c7';
const APE_POOL_COMPOUNDING_METHOD_SIGNATURE = '0x2a4e051b';
const BAKC_POOL_COMPOUNDING_METHOD_SIGNATURE = '0xeef068a7';

const AUTO_COMPOUND_HISTORY_ID = 'auto-compound-history';
const AUTO_COMPOUND_HISTORY_EVENT_ID = 'auto-compound-history-event';

const getLastPersistBlockHeight = async (): Promise<number | null> => {
  try {
    const result = await AutoCompoundHistoryRecordEntity.findOneBy({
      id: AUTO_COMPOUND_HISTORY_ID
    });
    return result ? Number(result.blockHeight) : Number(env.AUTO_COMPOUND_START_BLOCK);
  } catch (error) {
    logger.error('Auto compound history polling: get last processed block height failed', {
      error
    });
    await putMetricData(Metrics.AutoCompoundHistoryHandlerError, 1);
    return null;
  }
};

const saveLastPersistBlockHeight = async (blockHeight: number) => {
  try {
    const entity = new AutoCompoundHistoryRecordEntity();
    entity.id = AUTO_COMPOUND_HISTORY_ID;
    entity.blockHeight = blockHeight.toString();
    AutoCompoundHistoryRecordEntity.save(entity);
  } catch (error) {
    logger.error('Auto compound history polling: save last processed block height failed', {
      error
    });
    await putMetricData(Metrics.AutoCompoundHistoryHandlerError, 1);
  }
};

const generateAutoCompoundHistoryEntity = (
  transaction: TransactionResponse,
  blockHeight: number,
  timestamp: number,
  txData: any
) => {
  const entity = new AutoCompoundHistoryEntity();
  entity.txHash = transaction.hash;
  entity.txFrom = transaction.from;
  entity.txTo = transaction.to ?? '';
  entity.blockHeight = blockHeight.toString();
  entity.blockTimestamp = new Date(timestamp * 1000);
  entity.nftPoolAddress = txData.nftAsset;
  entity.nftPoolSymbol = getSymbolByContractAddress(txData.nftAsset);
  // APE does not have users and tokenIds
  if (txData.nftAsset !== APE_ADDRESS) {
    entity.txDetail = {
      users: txData.users,
      tokenIds: txData.tokenIds
    };
  }
  return entity;
};

const filterClaimApeAndCompoundTx = (detail: BlockWithTransactions) => {
  const { number, timestamp, transactions } = detail;
  return transactions
    .filter(
      transaction =>
        transaction.to === POOL_ADDRESS &&
        transaction.data.startsWith(NFT_POOL_COMPOUNDING_METHOD_SIGNATURE)
    )
    .map(transaction => {
      const data = paraSpaceProvider.autoCompoundHistoryContract.interface.decodeFunctionData(
        'claimApeAndCompound',
        transaction.data
      );
      return generateAutoCompoundHistoryEntity(transaction, number, timestamp, data);
    });
};

const filterHarvestAndCompoundTx = (detail: BlockWithTransactions) => {
  const { number, timestamp, transactions } = detail;
  return transactions
    .filter(
      transaction =>
        transaction.to === CAPE_ADDRESS &&
        transaction.data.startsWith(APE_POOL_COMPOUNDING_METHOD_SIGNATURE)
    )
    .map(transaction => {
      return generateAutoCompoundHistoryEntity(transaction, number, timestamp, {
        nftAsset: APE_ADDRESS
      });
    });
};

const filterClaimPairedApeAndCompound = (detail: BlockWithTransactions) => {
  const { number, timestamp, transactions } = detail;
  return transactions
    .filter(
      transaction =>
        transaction.to === POOL_ADDRESS &&
        transaction.data.startsWith(BAKC_POOL_COMPOUNDING_METHOD_SIGNATURE)
    )
    .map(transaction => {
      const data = paraSpaceProvider.autoCompoundHistoryContract.interface.decodeFunctionData(
        'claimPairedApeAndCompound',
        transaction.data
      );
      return generateAutoCompoundHistoryEntity(transaction, number, timestamp, {
        ...data,
        nftAsset: BAKC_ADDRESS
      });
    });
};

const saveAutoCompoundHistory = async (detail: BlockWithTransactions) => {
  try {
    const { transactions } = detail;
    logger.info(
      `Auto compound history polling: start to process transactions, length of transactions is ${transactions.length}....`
    );

    const claimApeAndCompoundEntities = filterClaimApeAndCompoundTx(detail);
    logger.info(
      `Auto compound history polling: number of claimApeAndCompound transactions is ${claimApeAndCompoundEntities.length}....`
    );

    const harvestAndCompoundEntities = filterHarvestAndCompoundTx(detail);
    logger.info(
      `Auto compound history polling: number of harvestAndCompound transactions is ${harvestAndCompoundEntities.length}....`
    );

    const claimPairedApeAndCompoundEntities = filterClaimPairedApeAndCompound(detail);
    logger.info(
      `Auto compound history polling: number of ClaimPairedApeAndCompound transactions is ${claimPairedApeAndCompoundEntities.length}....`
    );
    const entities = [
      ...claimApeAndCompoundEntities,
      ...harvestAndCompoundEntities,
      ...claimPairedApeAndCompoundEntities
    ].filter(item => item.nftPoolAddress !== null);

    logger.info(`Auto compound history polling: saving entities, length is ${entities.length}...`);
    await AutoCompoundHistoryEntity.save(entities);
  } catch (error) {
    logger.error('Auto compound history polling: save auto compound history failed', { error });
    await putMetricData(Metrics.AutoCompoundHistoryHandlerError, 1);
  }
};

const BLOCK_INTERVAL = 5000;

export const getAutoCompoundHistory = async () => {
  logger.info('Auto compound history polling: start to polling data....');
  let [currentBlockHeight, finalizedBlockHeight] = await Promise.all([
    getLastPersistBlockHeight(),
    paraSpaceProvider.provider.getBlockNumber()
  ]);
  logger.info(
    `Auto compound history polling: currentBlockHeight is ${currentBlockHeight}, finalizedBlockHeight is ${finalizedBlockHeight}....`
  );
  while (true) {
    if (currentBlockHeight && currentBlockHeight <= finalizedBlockHeight) {
      logger.info(
        `Auto compound history polling: get block with transactions for block#${currentBlockHeight}....`
      );
      const detail = await paraSpaceProvider.provider.getBlockWithTransactions(currentBlockHeight);
      if (detail) {
        await saveAutoCompoundHistory(detail);
      }
      await saveLastPersistBlockHeight(currentBlockHeight);
      currentBlockHeight += 1;
    } else {
      await sleep(BLOCK_INTERVAL);
      finalizedBlockHeight = await paraSpaceProvider.provider.getBlockNumber();
    }
  }
};

const getEventsByBlockNumber = async (
  startBlock: number,
  endBlock: number
): Promise<DepositEvent[]> => {
  const apeCoinStaking = paraSpaceProvider.apeStakingContract;
  const filter = apeCoinStaking.filters.Deposit(CAPE_ADDRESS);

  const events = await apeCoinStaking.queryFilter(filter, startBlock, endBlock);
  return events;
};

const getLastPersistEventBlockHeight = async (): Promise<number | null> => {
  try {
    const result = await AutoCompoundHistoryRecordEntity.findOneBy({
      id: AUTO_COMPOUND_HISTORY_EVENT_ID
    });
    return result ? Number(result.blockHeight) : Number(env.AUTO_COMPOUND_START_BLOCK);
  } catch (error) {
    logger.error('Auto compound history events polling: get last processed block height failed', {
      error
    });
    await putMetricData(Metrics.AutoCompoundHistoryHandlerError, 1);
    return null;
  }
};

const saveLastPersistEventBlockHeight = async (blockHeight: number) => {
  try {
    const entity = new AutoCompoundHistoryRecordEntity();
    entity.id = AUTO_COMPOUND_HISTORY_EVENT_ID;
    entity.blockHeight = blockHeight.toString();
    AutoCompoundHistoryRecordEntity.save(entity);
  } catch (error) {
    logger.error('Auto compound history events polling: save last processed block height failed', {
      error
    });
    await putMetricData(Metrics.AutoCompoundHistoryHandlerError, 1);
  }
};

const mapEventsToEntities = async (events: DepositEvent[]) => {
  const transactions = await Promise.all(
    events.map(async item => {
      const transaction = await item.getTransaction();
      const block = await item.getBlock();
      return {
        transaction,
        block
      };
    })
  );

  let hasInvalidBlocks = false;
  const entities = transactions
    .filter(item => {
      const result = item.transaction && item.block;
      if (!result) {
        logger.warn(`Auto compound history events polling: invalid block found...`);
        hasInvalidBlocks = true;
      }
      return result;
    })
    .map(item => {
      const { transaction, block } = item;
      const { number, timestamp } = block;
      return generateAutoCompoundHistoryEntity(transaction, number, timestamp, {
        nftAsset: APE_ADDRESS
      });
    });

  return {
    entities: uniqBy(entities, item => [item.txHash, item.nftPoolAddress].join()),
    hasInvalidBlocks
  };
};

export const handleAutoCompoundHistoryEvents = async () => {
  logger.info('Auto compound history events polling: start to polling data....');
  let [currentBlockHeight, finalizedBlockHeight] = await Promise.all([
    getLastPersistEventBlockHeight(),
    paraSpaceProvider.provider.getBlockNumber()
  ]);
  logger.info(
    `Auto compound history events polling: currentBlockHeight is ${currentBlockHeight}, finalizedBlockHeight is ${finalizedBlockHeight}....`
  );
  while (true) {
    if (currentBlockHeight && currentBlockHeight < finalizedBlockHeight) {
      logger.info(
        `Auto compound history events polling: get events from block#${currentBlockHeight} to block#${finalizedBlockHeight}....`
      );
      const events = await getEventsByBlockNumber(currentBlockHeight, finalizedBlockHeight);
      const { entities, hasInvalidBlocks } = await mapEventsToEntities(events);

      logger.info(
        `Auto compound history events polling: saving entities, length is ${entities.length}...`
      );
      await AutoCompoundHistoryEntity.save(entities);
      if (hasInvalidBlocks) {
        await sleep(BLOCK_INTERVAL * 3);
        finalizedBlockHeight = await paraSpaceProvider.provider.getBlockNumber();
      } else {
        await saveLastPersistEventBlockHeight(finalizedBlockHeight);
        currentBlockHeight = finalizedBlockHeight;
      }
    } else {
      await sleep(BLOCK_INTERVAL);
      finalizedBlockHeight = await paraSpaceProvider.provider.getBlockNumber();
    }
  }
};
