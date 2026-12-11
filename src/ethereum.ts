import { VoidFn } from '@/utils/poller';
import tokenPricePolling from '@/service/tokenPriceService';
import {
  compensateAndListenParaSpaceEvent,
  handleParaSpaceEvent
} from '@/service/paraspaceEventService';
import {
  getAutoCompoundHistory,
  handleAutoCompoundHistoryEvents
} from './service/autoCompoundHistoryService';

import { timelockQueuesPolling1, timelockQueuesPolling2 } from '@/service/timelockService';
import { paraAccountsPolling1, paraAccountsPolling2 } from '@/service/paraAccountService';
import suppliedTokensPolling from '@/service/suppliedTokensService';
import {
  listenToOpenSeaStream,
  openseaEventHandle,
  openseaCollectionPolling
} from './service/openseaEventService';
import {
  inactiveApeListingPolling,
  invalidApeCoinListingPolling,
  readyApeCoinListingPolling,
  readyApeListingPolling
} from './service/p2pApeStakingService';
import { invalidShopListingsPolling } from '@/service/shop';
import { paraspaceEventsHandling } from '@/service/paraspaceEventService/scanner';
import { ServerEnv, env } from './config';
import { verifyParaAccountPoller1 } from '@/service/verifyParaAccountStatusService';

const startPollers: VoidFn = async () => {
  tokenPricePolling();
  openseaCollectionPolling();
  timelockQueuesPolling1();
  suppliedTokensPolling();
  paraAccountsPolling1();

  readyApeListingPolling();
  inactiveApeListingPolling();
  readyApeCoinListingPolling();
  invalidApeCoinListingPolling();
  invalidShopListingsPolling();

  getAutoCompoundHistory();
  handleAutoCompoundHistoryEvents();

  listenToOpenSeaStream();
  openseaEventHandle();

  verifyParaAccountPoller1();

  // enhanced poller
  paraAccountsPolling2();
  timelockQueuesPolling2();

  // Temporarily
  if (env.SERVER_ENV === ServerEnv.Production) {
    compensateAndListenParaSpaceEvent();
    handleParaSpaceEvent();
  } else {
    paraspaceEventsHandling();
  }
};

export default startPollers;
