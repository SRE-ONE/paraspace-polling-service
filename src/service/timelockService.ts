import { map, difference, filter, find, max, min, range, uniq, flatMap } from 'lodash';
import { MoreThanOrEqual } from 'typeorm';
import { ethers } from 'ethers';
import logger from '@/logger';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import {
  ContractServiceJsonInstance,
  InstanceProviderData,
  contractServiceJsonInstance1,
  contractServiceJsonInstance2
} from '@/instance';
import { BlockPollingRecordEntity } from '@/entity/BlockPollingRecordEntity';
import { env } from '@/config';
import { createPoller } from '@/utils/poller';
import { TimelockQueueEntity, TimelockQueueStatus } from '@/entity/TimelockQueueEntity';

class TimeLockService {
  private timelock_queue_id;

  private readonly MISSING_TIME_LOCK_CHECKING_ID = 'missing_timelock_queue_checking';

  private readonly instance: InstanceProviderData;

  private readonly provider: ethers.providers.JsonRpcProvider;

  constructor(
    contractServiceJsonInstance: ContractServiceJsonInstance,
    override?: {
      blockRecordKey: string;
    }
  ) {
    this.provider = contractServiceJsonInstance.provider;
    this.instance = contractServiceJsonInstance.getContractServiceMap();
    this.timelock_queue_id = override?.blockRecordKey || 'timelock_queue';
  }

  private async getLastPersistEventBlockHeight() {
    try {
      const result = await BlockPollingRecordEntity.findOneBy({
        id: this.timelock_queue_id
      });
      return result ? Number(result.blockHeight) : Number(env.TIMELOCK_QUEUE_START_BLOCK);
    } catch (error) {
      logger.error('Timelock queues polling: get last processed block height failed', {
        error
      });
      await putMetricData(Metrics.TimelockQueueError, 1);
      throw new Error('Timelock queues polling: get last processed block height failed');
    }
  }

  private async saveLastPersistEventBlockHeight(blockHeight: number) {
    try {
      const entity = new BlockPollingRecordEntity();
      entity.id = this.timelock_queue_id;
      entity.blockHeight = blockHeight.toString();
      BlockPollingRecordEntity.save(entity);
    } catch (error) {
      logger.error('Timelock queues polling: save last processed block height failed', {
        error
      });
      await putMetricData(Metrics.TimelockQueueError, 1);
    }
  }

  private async getLastCheckedAgreementId(): Promise<number> {
    try {
      const result = await BlockPollingRecordEntity.findOneBy({
        id: this.MISSING_TIME_LOCK_CHECKING_ID
      });
      return result ? Number(result.blockHeight) : 0;
    } catch (error) {
      logger.error(
        'Missing Timelock queues checking: get last processed agreement id height failed',
        {
          error
        }
      );
      await putMetricData(Metrics.TimelockQueueError, 1);
      throw new Error('Missing Timelock queues checking: get last processed agreement id failed');
    }
  }

  private async saveLastCheckedAgreementId(agreementId: number) {
    try {
      const entity = new BlockPollingRecordEntity();
      entity.id = this.MISSING_TIME_LOCK_CHECKING_ID;
      entity.blockHeight = agreementId.toString();
      BlockPollingRecordEntity.save(entity);
    } catch (error) {
      logger.error('Missing Timelock queues checking: save last checked agreement id failed', {
        error
      });
      await putMetricData(Metrics.TimelockQueueError, 1);
    }
  }

  private static generateTimelockQueueEntity(
    txHash: string,
    blockHeight: number,
    timestamp: number,
    args: any
  ) {
    const entity = new TimelockQueueEntity();
    entity.txHash = txHash;
    entity.blockHeight = blockHeight.toString();
    entity.timeAdded = new Date(timestamp * 1000);

    entity.agreementId = args.agreementId.toNumber();
    entity.assetType = args.assetType;
    entity.actionType = args.actionType;
    entity.address = args.asset;
    entity.tokenIdsOrAmounts = args.tokenIdsOrAmounts.map((item: any) => item.toString());
    entity.beneficiary = args.beneficiary;
    entity.timeReleased = new Date(args.releaseTime * 1000);
    entity.status = TimelockQueueStatus.Created;
    return entity;
  }

  private async handleCreatedAgreements(startBlock: number, endBlock: number) {
    const { timelockContract } = this.instance;
    const agreementCreatedFilter = timelockContract.filters.AgreementCreated();
    const events = await timelockContract.queryFilter(agreementCreatedFilter, startBlock, endBlock);
    const entities = await Promise.all(
      events.map(async (event: ethers.Event) => {
        const { transactionHash: txHash, blockNumber: number } = event;
        const { timestamp } = await this.provider.getBlock(number);
        const data = event.args;
        return TimeLockService.generateTimelockQueueEntity(txHash, number, timestamp, data);
      })
    );
    return entities;
  }

  private async handleClaimedAgreements(startBlock: number, endBlock: number) {
    const { timelockContract } = this.instance;
    const agreementClaimedFilter = timelockContract.filters.AgreementClaimed();
    const events = await timelockContract.queryFilter(agreementClaimedFilter, startBlock, endBlock);
    const entities = await Promise.all(
      events.map(async (event: any) => {
        const txHash = event.transactionHash;
        const data = event.args as any;
        return {
          agreementId: data.agreementId.toNumber(),
          claimedTxHash: txHash
        };
      })
    );
    return entities;
  }

  private async handleFrozenAgreements(startBlock: number, endBlock: number) {
    const { timelockContract } = this.instance;
    const agreementFrozenFilter = timelockContract.filters.AgreementFrozen();
    const events = await timelockContract.queryFilter(agreementFrozenFilter, startBlock, endBlock);
    const entities = await Promise.all(
      events.map(async event => {
        const data = event.args;
        return {
          agreementId: data.agreementId.toNumber(),
          isFreezen: data.value
        };
      })
    );
    return entities;
  }

  private async persistTimelocks(startBlock: number, endBlock: number) {
    const [createdAgreements, claimedAgreements, frozenAgreements] = await Promise.all([
      this.handleCreatedAgreements(startBlock, endBlock),
      this.handleClaimedAgreements(startBlock, endBlock),
      this.handleFrozenAgreements(startBlock, endBlock)
    ]);
    if (
      createdAgreements.length === 0 &&
      claimedAgreements.length === 0 &&
      frozenAgreements.length === 0
    ) {
      logger.info(
        `Timelock queues polling: there are no timelock queues from block#${startBlock} to block#${endBlock}...`
      );
    } else {
      logger.info(`Timelock queues polling: start inserting created agreements to db...`, {
        createdAgreements: map(createdAgreements, 'agreementId')
      });
      await TimelockQueueEntity.save(createdAgreements);

      logger.info(`Timelock queues polling: start updating claimed agreements to db...`, {
        claimedAgreements: map(claimedAgreements, 'agreementId')
      });
      await Promise.all(
        claimedAgreements.map(item => {
          return TimelockQueueEntity.update(
            { agreementId: item.agreementId },
            {
              status: TimelockQueueStatus.Claimed,
              claimedTxHash: item.claimedTxHash
            }
          );
        })
      );

      logger.info(`Timelock queues polling: start updating freezed agreements to db...`, {
        frozenAgreements: map(frozenAgreements, 'agreementId')
      });
      await Promise.all(
        frozenAgreements.map(item => {
          return TimelockQueueEntity.update(
            { agreementId: item.agreementId },
            {
              isFreezen: item.isFreezen
            }
          );
        })
      );
    }
    return createdAgreements;
  }

  public async saveTimelockQueues() {
    try {
      logger.info('Timelock queues polling: start to polling data....');
      const [currentBlockHeight, finalizedBlockHeight] = await Promise.all([
        this.getLastPersistEventBlockHeight(),
        this.provider.getBlockNumber()
      ]);
      const batchEndBlockHeight = Math.min(
        currentBlockHeight + env.MAX_BLOCK_RANGE - 1,
        finalizedBlockHeight
      );
      logger.info(
        `Timelock queues polling: get events from block#${currentBlockHeight} to block#${batchEndBlockHeight}....`
      );
      await this.persistTimelocks(currentBlockHeight, batchEndBlockHeight);
      await this.saveLastPersistEventBlockHeight(batchEndBlockHeight);
    } catch (error) {
      logger.error(`Timelock queue polling failed...`, { error });
      await putMetricData(Metrics.TimelockQueueError, 1);
    }
  }

  public async checkMissingTimelockQueues() {
    const startAgreementId = await this.getLastCheckedAgreementId();
    const allData = await TimelockQueueEntity.find({
      where: {
        agreementId: MoreThanOrEqual(startAgreementId)
      },
      order: {
        agreementId: 'asc'
      }
    });
    const agreementIdsInDB = map(allData, 'agreementId');
    const currentMinAgreementId = min(agreementIdsInDB) ?? startAgreementId;
    const currentMaxAgreementId = max(agreementIdsInDB) ?? startAgreementId;

    const expectedAgreementIds = range(currentMinAgreementId, currentMaxAgreementId + 1);
    const missingAgreementIds = difference(expectedAgreementIds, agreementIdsInDB);
    logger.info(
      `Checking missing timelock queues from ${currentMinAgreementId} to ${currentMaxAgreementId}`,
      { missingAgreementIds }
    );

    const actualReCreatedAgreementIds = await Promise.all(
      missingAgreementIds.map(agreementId => {
        const agreementIdLeft = max(filter(agreementIdsInDB, item => item < agreementId));
        const agreementIdRight = min(filter(agreementIdsInDB, item => item > agreementId));
        const leftData = find(allData, item => item.agreementId === agreementIdLeft);
        const rightData = find(allData, item => item.agreementId === agreementIdRight);
        if (leftData && rightData) {
          const startBlock = Number(leftData.blockHeight);
          const endBlock = Number(rightData.blockHeight);
          logger.info(
            `Checking missing timelock queues: starting saving missing data for agreement#${agreementId} from block#${startBlock} to block#${endBlock}`
          );
          return this.persistTimelocks(startBlock, endBlock);
        }
        return [];
      })
    );

    const realResult = difference(
      missingAgreementIds,
      uniq(flatMap(actualReCreatedAgreementIds, 'agreementId'))
    );
    if (realResult.length === 0) {
      await this.saveLastCheckedAgreementId(currentMaxAgreementId);
    } else {
      logger.info(`Checking missing timelock queues: there are some agreement ids still missing`, {
        missingAgreementIds,
        actualReCreatedAgreementIds
      });
    }
  }
}

const genCheckMissingTimelockQueuePollingConfig = (
  contractServiceJsonInstance: ContractServiceJsonInstance
) => {
  const timeLockService = new TimeLockService(contractServiceJsonInstance);
  return {
    pollingFn: async () => {
      logger.info('Start checking missing timelock queues.');
      await timeLockService.checkMissingTimelockQueues();
      logger.info('Completed checking missing timelock queues.');
    },
    name: 'Checking Timelock Queues',
    interval: 5 * 60 * 1000
  };
};

export const checkMissingTimelockQueuePolling = createPoller(
  genCheckMissingTimelockQueuePollingConfig(contractServiceJsonInstance1)
);

const genTimelockQueuesPollingConfig = (
  contractServiceJsonInstance: ContractServiceJsonInstance,
  override?: {
    blockRecordKey: string;
  }
) => {
  const timeLockService = new TimeLockService(contractServiceJsonInstance, override);
  return {
    pollingFn: async () => {
      logger.info('Start storing timelock queues.');
      await timeLockService.saveTimelockQueues();
      logger.info('Completed storing timelock queues.');
    },
    interval: 3 * 1000,
    name: 'Store Timelock Queues'
  };
};

export const timelockQueuesPolling1 = createPoller(
  genTimelockQueuesPollingConfig(contractServiceJsonInstance1, {
    blockRecordKey: 'timelock_queue'
  })
);
export const timelockQueuesPolling2 = createPoller(
  genTimelockQueuesPollingConfig(contractServiceJsonInstance2, {
    blockRecordKey: 'timelock_queue_enhanced'
  })
);
