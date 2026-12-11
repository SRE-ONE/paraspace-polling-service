import { ethers } from 'ethers';
import {
  Pool,
  ApeStakingService,
  ERC721Service,
  ERC20Service,
  TimeLockService,
  P2PPairStakingService
} from 'paraspace-utilities-contract-helpers';
import { IERC721 } from 'paraspace-utilities-contract-helpers/dist/esm/erc721-contract/typechain/IERC721';
import { ApeCoinStaking } from 'paraspace-utilities-contract-helpers/dist/esm/ape-staking-contract/typechain/ApeCoinStaking';
import { TimeLock } from 'paraspace-utilities-contract-helpers/dist/esm/timeLockContract/typechain/TimeLock';
import { IPool } from 'paraspace-utilities-contract-helpers/dist/esm/pool-contract/typechain/IPool';
import logger from '@/logger';
import { env, CONTRACT_ADDRESS, currentChain, NetworkName } from '@/config';
import { oracleAbi, poolAbi, seaportAbi } from '@/service/tokenPriceService/contractAbis';

type ParaSpaceProviderData = {
  provider: ethers.providers.WebSocketProvider;
  poolContract: ethers.Contract;
  seaportContract: ethers.Contract;
  p2pStakingService: P2PPairStakingService;
  p2pStakingContract: ethers.Contract;
  nMAYCContract: IERC721;
  nBAYCContract: IERC721;
  nBAKCContract: IERC721;
  cApeContract: IERC721;
  apeStakingContract: ApeCoinStaking;
  timelockContract: TimeLock;
  autoCompoundHistoryContract: IPool;
  erc20Service: ERC20Service;
  oracleContract: ethers.Contract;
};

type ParaSpaceProviderDataForArbitrum = {
  provider: ethers.providers.WebSocketProvider;
  timelockContract: TimeLock;
};

const EXPECTED_PONG_BACK = 7500;
const KEEP_ALIVE_CHECK_INTERVAL = 15000 * 60;

const createParaSpaceProvider = (): ParaSpaceProviderData | ParaSpaceProviderDataForArbitrum => {
  logger.info(`Creating Paraspace WebSocket Provider with ...`, {
    currentChain,
    RPC_WSS_URL: env.RPC_WSS_URL
  });
  const provider = new ethers.providers.WebSocketProvider(env.RPC_WSS_URL);
  const timelockContract = new TimeLockService(provider, CONTRACT_ADDRESS.TimeLock).instance;

  if (env.NETWORK !== NetworkName.Ethereum) {
    return {
      provider,
      timelockContract
    };
  }

  const poolContract = new ethers.Contract(CONTRACT_ADDRESS.PoolProxy, poolAbi, provider);
  const seaportContract = new ethers.Contract(CONTRACT_ADDRESS.Seaport, seaportAbi, provider);
  const p2pStakingService = new P2PPairStakingService(provider, CONTRACT_ADDRESS.P2PPairStaking);
  const p2pStakingContract = p2pStakingService.instance;
  const nMAYCContract = new ERC721Service(provider).getContractInstance(CONTRACT_ADDRESS.nMAYC);
  const nBAYCContract = new ERC721Service(provider).getContractInstance(CONTRACT_ADDRESS.nBAYC);
  const nBAKCContract = new ERC721Service(provider).getContractInstance(CONTRACT_ADDRESS.nBAKC);
  const cApeContract = new ERC721Service(provider).getContractInstance(CONTRACT_ADDRESS.cAPE);
  const apeStakingContract = new ApeStakingService(provider, CONTRACT_ADDRESS.ApeCoinStaking)
    .instance;
  const autoCompoundHistoryContract = new Pool(provider, {
    POOL: CONTRACT_ADDRESS.PoolProxy
  }).getContractInstance(CONTRACT_ADDRESS.PoolProxy);
  const erc20Service = new ERC20Service(provider);
  const oracleContract = new ethers.Contract(CONTRACT_ADDRESS.ParaSpaceOracle, oracleAbi, provider);

  return {
    provider,
    poolContract,
    seaportContract,
    p2pStakingService,
    p2pStakingContract,
    nMAYCContract,
    nBAYCContract,
    nBAKCContract,
    cApeContract,
    apeStakingContract,
    timelockContract,
    autoCompoundHistoryContract,
    erc20Service,
    oracleContract
  };
};

let sharedParaSpaceProvider: ParaSpaceProviderData | ParaSpaceProviderDataForArbitrum | null = null;
export const createParaspaceProviderWithWebsocketPingPongCheck = () => {
  sharedParaSpaceProvider = createParaSpaceProvider();
  const connectWebsocketProvider = () => {
    let pingTimeout: any = null;
    let keepAliveInterval: any = null;

    logger.info('start connecting Provider websocket.');
    try {
      sharedParaSpaceProvider = createParaSpaceProvider();
      // eslint-disable-next-line no-underscore-dangle
      const websocket = sharedParaSpaceProvider.provider._websocket;
      logger.info('Provider websocket', { websocket });
      websocket.on('open', () => {
        logger.info('Provider websocket connection was connected.');

        keepAliveInterval = setInterval(() => {
          logger.info('Checking if Provider websocket connection is alive, sending a ping');
          websocket.ping();

          pingTimeout = setTimeout(() => {
            logger.info('Receive pong timeout, reconnect Provider websocket.');
            websocket.terminate();
          }, EXPECTED_PONG_BACK);
        }, KEEP_ALIVE_CHECK_INTERVAL);
      });

      websocket.on('close', () => {
        logger.info('Provider websocket connection was closed.');
        clearInterval(keepAliveInterval);
        clearTimeout(pingTimeout);
        logger.info('Reconnecting Provider websocket.');
        connectWebsocketProvider();
      });

      websocket.on('pong', () => {
        logger.info('Received pong, provider websocket connection is alive.');
        clearTimeout(pingTimeout);
      });

      websocket.on('error', (error: any) => {
        logger.error('Provider websocket connection was error:', { error });
        websocket.terminate();
      });
    } catch (error) {
      logger.error('Provider websocket connection was failed:', { error });
      logger.error('Provider websocket:', { provider: sharedParaSpaceProvider?.provider });
    }
  };

  connectWebsocketProvider();
  return sharedParaSpaceProvider;
};

export const getSharedParaSpaceProvider = () => {
  if (sharedParaSpaceProvider) {
    return sharedParaSpaceProvider;
  }
  sharedParaSpaceProvider = createParaspaceProviderWithWebsocketPingPongCheck();
  return sharedParaSpaceProvider;
};

export const ethereumProvider = getSharedParaSpaceProvider() as ParaSpaceProviderData;
