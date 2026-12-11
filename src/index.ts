import { get } from 'lodash';
import startEthereumPollers from './ethereum';
import startArbitrumPollers from './arbitrum';
import startPolygonPollers from './polygon';
import startMoonbeamPollers from './moonbeam';
import startZksyncPollers from './zksync';
import startParallelPollers from './parallel';
import startParallelL3Pollers from './parallelL3';
import { NetworkName, contractsConfig, env } from '@/config';
import { initPostgres } from './loaders/postgresLoader';
import logger from './logger';
import heartbeatPolling from '@/service/heartbeatService';
import { VoidFn } from './utils';
import { checkMissingTimelockQueuePolling } from './service/timelockService';

const networkToStartFunction: Record<NetworkName, VoidFn> = {
  [NetworkName.Ethereum]: startEthereumPollers,
  [NetworkName.Arbitrum]: startArbitrumPollers,
  [NetworkName.Polygon]: startPolygonPollers,
  [NetworkName.Moonbeam]: startMoonbeamPollers,
  [NetworkName.Zksync]: startZksyncPollers,
  [NetworkName.Parallel]: startParallelPollers,
  [NetworkName.ParallelL3]: startParallelL3Pollers
};

const main = async () => {
  logger.info(
    `generatedConfig.network.supportedNetworks: ${contractsConfig.network.supportedNetworks.toString()}`
  );

  logger.info(`Initializing postgres connection....`);
  await initPostgres();

  heartbeatPolling();
  logger.info('Create jsonProvider successfully!');

  checkMissingTimelockQueuePolling();
  get(networkToStartFunction, env.NETWORK)();
};

main()
  .then(() => {})
  .catch(error => {
    logger.error('Failed to start paraspace polling service', { error });
    process.exit(1);
  });

process.on('unhandledRejection', err =>
  logger.error(`Failed to start paraspace polling service - unhandledRejection`, {
    err
  })
);
