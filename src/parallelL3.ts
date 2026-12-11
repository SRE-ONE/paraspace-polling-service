import { VoidFn } from '@/utils/poller';

import { timelockQueuesPolling1 } from '@/service/timelockService';
import { paraAccountsPolling1 } from '@/service/paraAccountService';
import { verifyParaAccountPoller1 } from '@/service/verifyParaAccountStatusService';

const startParallelL3Pollers: VoidFn = async () => {
  timelockQueuesPolling1();
  paraAccountsPolling1();

  verifyParaAccountPoller1();
};

export default startParallelL3Pollers;
