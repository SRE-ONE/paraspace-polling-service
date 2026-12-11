import { ethers } from 'ethers';
import _ from 'lodash';
import { ParaAccountEntity } from '@/entity/ParaAccountEntity';
import logger from '@/logger';
import { createPoller, eqAddr } from '@/utils';
import {
  ContractServiceJsonInstance,
  InstanceProviderData,
  contractServiceJsonInstance1
} from '@/instance';
import { Metrics, putMetricData } from '@/aws/cloudwatch';

class VerifyParaAccountStatus {
  private readonly instance: InstanceProviderData;

  private readonly provider: ethers.providers.JsonRpcProvider;

  constructor(contractServiceJsonInstance: ContractServiceJsonInstance) {
    this.provider = contractServiceJsonInstance.provider;
    this.instance = contractServiceJsonInstance.getContractServiceMap();
  }

  public async checkParaAccountsStatus() {
    try {
      const invalidParaAccounts = await ParaAccountEntity.findBy({
        status: false
      });

      if (!invalidParaAccounts) {
        logger.info('no invalid status para accounts in db.');
        return;
      }

      const nowTimestamp = new Date().getTime();
      invalidParaAccounts.forEach(async account => {
        const { status, account: verifiedAccount } = await this.verifyParaAccountStatus(account);
        if (status) {
          await ParaAccountEntity.save(verifiedAccount);
          return;
        }
        // send pager if status false for 10 min
        if (nowTimestamp > account.createdAt.getTime() + 10 * 60 * 1000) {
          await putMetricData(Metrics.VerifyParaAccountStatusError, 1);
        }
        logger.info(`check para account status polling failed... ${account.paraAccount}`);
      });
    } catch (error) {
      logger.error(`check para account status polling failed...`, { error });
    }
  }

  async verifyParaAccountStatus(
    account: ParaAccountEntity
  ): Promise<{ status: boolean; account: ParaAccountEntity }> {
    const verifiedAccount = _.cloneDeep(account);
    let status = false;
    try {
      const recipient = await this.provider.getTransactionReceipt(account.createdHash);
      const accountCreatedEvents = recipient.logs.filter(log =>
        eqAddr(log.address, this.instance.AAAccountContract?.address || '')
      );

      accountCreatedEvents.forEach(event => {
        const decodeEvent = this.instance.AAAccountContract?.interface.decodeEventLog(
          'AccountCreated',
          event.data
        );
        // get owner address from the second indexd data
        const owner = `0x${event.topics[1].slice(-40)}`;
        if (
          eqAddr(owner, account.EOAAccount) &&
          eqAddr(decodeEvent?.accountAddress, account.paraAccount)
        ) {
          status = true;
          verifiedAccount.status = true;
          verifiedAccount.salt = decodeEvent?.salt.toNumber();
          verifiedAccount.createdBlockHeight = event.blockNumber.toString();
        }
      });
    } catch (error) {
      logger.error(`failed to verify para account status for ${account.paraAccount}`, { error });
    }
    return {
      status,
      account: verifiedAccount
    };
  }
}

const genVerifyParaAccountPollerConfig = (
  contractServiceJsonInstance: ContractServiceJsonInstance
) => {
  const service = new VerifyParaAccountStatus(contractServiceJsonInstance);
  return {
    pollingFn: async () => {
      logger.info('Start verify para account status');
      await service.checkParaAccountsStatus();
      logger.info('Completed verify para account status');
    },
    name: 'Verify para account status',
    interval: 5 * 60 * 1000
  };
};

export const verifyParaAccountPoller1 = createPoller(
  genVerifyParaAccountPollerConfig(contractServiceJsonInstance1)
);
