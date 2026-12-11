import { ethers } from 'ethers';
import logger from '@/logger';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import {
  InstanceProviderData,
  ContractServiceJsonInstance,
  contractServiceJsonInstance1,
  contractServiceJsonInstance2
} from '@/instance';
import { BlockPollingRecordEntity } from '@/entity/BlockPollingRecordEntity';
import { env } from '@/config';
import { createPoller } from '@/utils/poller';
import { ParaAccountEntity } from '@/entity/ParaAccountEntity';

class ParaAccount {
  private para_account_id;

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
    this.para_account_id = override?.blockRecordKey || 'para_account';
  }

  private static generateParaAccountEntity(txHash: string, blockHeight: number, args: any) {
    const entity = new ParaAccountEntity();
    entity.paraAccount = args.accountAddress;
    entity.EOAAccount = args.owner;
    entity.salt = args.salt.toNumber();
    entity.status = true;

    entity.createdHash = txHash;
    entity.createdBlockHeight = blockHeight.toString();
    return entity;
  }

  private async getLastPersistEventBlockHeight() {
    try {
      const result = await BlockPollingRecordEntity.findOneBy({
        id: this.para_account_id
      });
      return result ? Number(result.blockHeight) : Number(env.PARA_ACCOUNT_START_BLOCK);
    } catch (error) {
      logger.error('Para accounts polling: get last processed block height failed', {
        error
      });
      await putMetricData(Metrics.ParaAccountPollingError, 1);
      throw new Error('Para accounts polling: get last processed block height failed');
    }
  }

  private async saveLastPersistEventBlockHeight(blockHeight: number) {
    try {
      const entity = new BlockPollingRecordEntity();
      entity.id = this.para_account_id;
      entity.blockHeight = blockHeight.toString();
      BlockPollingRecordEntity.save(entity);
    } catch (error) {
      logger.error('Para accounts polling: save last processed block height failed', {
        error
      });
      await putMetricData(Metrics.ParaAccountPollingError, 1);
    }
  }

  private async handleCreatedParaAccounts(startBlock: number, endBlock: number) {
    const { AAAccountContract } = this.instance;
    const accountCreatedFilter = AAAccountContract!.filters.AccountCreated();
    const events = await AAAccountContract!.queryFilter(accountCreatedFilter, startBlock, endBlock);
    const entities = await Promise.all(
      events.map(async (event: any) => {
        const { transactionHash: txHash, blockNumber: number } = event;
        const data = event.args;
        return ParaAccount.generateParaAccountEntity(txHash, number, data);
      })
    );
    return entities;
  }

  private async persistParaAccounts(startBlock: number, endBlock: number) {
    const createdParaAccounts = await this.handleCreatedParaAccounts(startBlock, endBlock);
    if (createdParaAccounts.length === 0) {
      logger.info(
        `Para accounts polling: there are no para accounts being created from block#${startBlock} to block#${endBlock}...`
      );
    } else {
      logger.info(`Para accounts polling: start inserting created para accounts to db...`, {
        createdParaAccounts
      });
      await ParaAccountEntity.save(createdParaAccounts);
      logger.info(`Para accounts polling: finish inserting created para accounts to db...`);
    }
  }

  public async saveParaAccounts() {
    try {
      logger.info('Para accounts polling: start to polling data....');
      const [currentBlockHeight, finalizedBlockHeight] = await Promise.all([
        this.getLastPersistEventBlockHeight(),
        this.provider.getBlockNumber()
      ]);
      const batchEndBlockHeight = Math.min(currentBlockHeight + 100 - 1, finalizedBlockHeight); // eth_getLogs and eth_newFilter are limited to a 10,000 blocks range
      logger.info(
        `Para accounts polling: get events from block#${currentBlockHeight} to block#${batchEndBlockHeight}....`
      );
      await this.persistParaAccounts(currentBlockHeight, batchEndBlockHeight);
      await this.saveLastPersistEventBlockHeight(batchEndBlockHeight);
    } catch (error) {
      logger.error(`Para accounts polling failed...`, { error });
      await putMetricData(Metrics.ParaAccountPollingError, 1);
    }
  }
}

const genParaAccountsPollingConfig = (
  contractServiceJsonInstance: ContractServiceJsonInstance,
  override?: {
    blockRecordKey: string;
  }
) => {
  const service = new ParaAccount(contractServiceJsonInstance, override);
  return {
    pollingFn: async () => {
      logger.info('Start storing created para accounts.');
      await service.saveParaAccounts();
      logger.info('Completed storing created para accounts.');
    },
    name: 'Store created para accounts',
    interval: 3 * 1000
  };
};

export const paraAccountsPolling1 = createPoller(
  genParaAccountsPollingConfig(contractServiceJsonInstance1, {
    blockRecordKey: 'para_account'
  })
);

export const paraAccountsPolling2 = createPoller(
  genParaAccountsPollingConfig(contractServiceJsonInstance2, {
    blockRecordKey: 'para_account_enhanced'
  })
);
