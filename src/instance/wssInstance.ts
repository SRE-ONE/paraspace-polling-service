import { ethers } from 'ethers';
import { ERC721Service, P2PPairStakingService } from 'paraspace-utilities-contract-helpers';

import { IERC721 } from 'paraspace-utilities-contract-helpers/dist/esm/erc721-contract/typechain/IERC721';
import { env, CONTRACT_ADDRESS, NetworkName } from '@/config';
import logger from '@/logger';
import { poolAbi, seaportAbi } from '@/service/tokenPriceService/contractAbis';
import { webSocketProvider } from '../rpc';

export type EthereumInstance = {
  poolContract: ethers.Contract;
  seaportContract: ethers.Contract;
  p2pStakingContract: ethers.Contract;
  nMAYCContract: IERC721;
  nBAYCContract: IERC721;
  nBAKCContract: IERC721;
};

type ArbitrumInstance = {};

class ContractMapSingleton {
  private static map: Partial<EthereumInstance & ArbitrumInstance> & {
    webSocketProvider: ethers.providers.WebSocketProvider;
  };

  private constructor() {
    logger.error('You can not call new ContractMapSingleton constructor directly!');
  }

  public static getInstance() {
    if (ContractMapSingleton.map) {
      return ContractMapSingleton.map;
    }

    if (env.NETWORK !== NetworkName.Ethereum) {
      ContractMapSingleton.map = {
        webSocketProvider
      };
      return ContractMapSingleton.map;
    }

    const poolContract = new ethers.Contract(
      CONTRACT_ADDRESS.PoolProxy,
      poolAbi,
      webSocketProvider
    );
    const seaportContract = new ethers.Contract(
      CONTRACT_ADDRESS.Seaport,
      seaportAbi,
      webSocketProvider
    );
    const p2pStakingService = new P2PPairStakingService(
      webSocketProvider,
      CONTRACT_ADDRESS.P2PPairStaking
    );
    const p2pStakingContract = p2pStakingService.instance;
    const nMAYCContract = new ERC721Service(webSocketProvider).getContractInstance(
      CONTRACT_ADDRESS.nMAYC
    );
    const nBAYCContract = new ERC721Service(webSocketProvider).getContractInstance(
      CONTRACT_ADDRESS.nBAYC
    );
    const nBAKCContract = new ERC721Service(webSocketProvider).getContractInstance(
      CONTRACT_ADDRESS.nBAKC
    );

    ContractMapSingleton.map = {
      webSocketProvider,
      poolContract,
      seaportContract,
      p2pStakingContract,
      nMAYCContract,
      nBAYCContract,
      nBAKCContract
    };

    return ContractMapSingleton.map;
  }
}

export const wssInstance = ContractMapSingleton.getInstance();
