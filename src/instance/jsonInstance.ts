import { ethers } from 'ethers';
import {
  Pool,
  ApeStakingService,
  ERC721Service,
  ERC20Service,
  TimeLockService,
  P2PPairStakingService,
  AAacountFactory as AAAccountFactory,
  AAacount
} from 'paraspace-utilities-contract-helpers';

import { IERC721 } from 'paraspace-utilities-contract-helpers/dist/esm/erc721-contract/typechain/IERC721';
import { ApeCoinStaking } from 'paraspace-utilities-contract-helpers/dist/esm/ape-staking-contract/typechain/ApeCoinStaking';
import { TimeLock } from 'paraspace-utilities-contract-helpers/dist/esm/timeLockContract/typechain/TimeLock';
import { IPool } from 'paraspace-utilities-contract-helpers/dist/esm/pool-contract/typechain/IPool';
import { AccountFactory } from 'paraspace-utilities-contract-helpers/dist/esm/aa-account-factory/typechain/AccountFactory';
import { Account } from 'paraspace-utilities-contract-helpers/dist/esm/aa-account/typechain/Account';
import { env, CONTRACT_ADDRESS, NetworkName } from '@/config';
import { oracleAbi } from '@/service/tokenPriceService/contractAbis';

export type InstanceProviderData = {
  p2pStakingService?: P2PPairStakingService;
  cApeContract?: IERC721;
  apeStakingContract?: ApeCoinStaking;
  timelockContract: TimeLock;
  autoCompoundHistoryContract?: IPool;
  erc20Service?: ERC20Service;
  oracleContract?: ethers.Contract;
  AAAccountContract?: AccountFactory;
  AAAccount?: Account;
  p2pStakingContract?: ethers.Contract;
};

export class ContractServiceJsonInstance {
  public provider: ethers.providers.JsonRpcProvider;

  constructor(provider: ethers.providers.JsonRpcProvider) {
    this.provider = provider;
  }

  public getContractServiceMap() {
    let map: InstanceProviderData;
    const timelockContract = new TimeLockService(this.provider, CONTRACT_ADDRESS.TimeLock).instance;

    if ([NetworkName.Polygon, NetworkName.Moonbeam, NetworkName.Parallel].includes(env.NETWORK)) {
      map = {
        timelockContract
      };
      return map;
    }

    const AAAccountContract = new AAAccountFactory(this.provider, CONTRACT_ADDRESS.AAAcountFactory)
      .instance;

    if ([NetworkName.Zksync, NetworkName.Arbitrum].includes(env.NETWORK)) {
      map = {
        timelockContract,
        AAAccountContract
      };
      return map;
    }

    const erc20Service = new ERC20Service(this.provider);
    const oracleContract = new ethers.Contract(
      CONTRACT_ADDRESS.ParaSpaceOracle,
      oracleAbi,
      this.provider
    );

    if ([NetworkName.ParallelL3].includes(env.NETWORK)) {
      map = {
        // p2pStakingService,
        // cApeContract,
        // apeStakingContract,
        timelockContract,
        // autoCompoundHistoryContract,
        erc20Service,
        oracleContract,
        AAAccountContract
        // AAAccount,
        // p2pStakingContract: p2pStakingService.instance
      };

      return map;
    }

    const p2pStakingService = new P2PPairStakingService(
      this.provider,
      CONTRACT_ADDRESS.P2PPairStaking
    );

    const cApeContract = new ERC721Service(this.provider).getContractInstance(
      CONTRACT_ADDRESS.cAPE
    );
    const apeStakingContract = new ApeStakingService(this.provider, CONTRACT_ADDRESS.ApeCoinStaking)
      .instance;
    const autoCompoundHistoryContract = new Pool(this.provider, {
      POOL: CONTRACT_ADDRESS.PoolProxy
    }).getContractInstance(CONTRACT_ADDRESS.PoolProxy);

    const AAAccount = new AAacount(this.provider, CONTRACT_ADDRESS.AAAcountFactory).instance;
    map = {
      p2pStakingService,
      cApeContract,
      apeStakingContract,
      timelockContract,
      autoCompoundHistoryContract,
      erc20Service,
      oracleContract,
      AAAccountContract,
      AAAccount,
      p2pStakingContract: p2pStakingService.instance
    };

    return map;
  }
}
