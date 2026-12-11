import { VoidFn } from '@/utils/poller';
import { timelockQueuesPolling1, timelockQueuesPolling2 } from '@/service/timelockService';
import { paraAccountsPolling1, paraAccountsPolling2 } from '@/service/paraAccountService';
import { verifyParaAccountPoller1 } from '@/service/verifyParaAccountStatusService';

const startPollers: VoidFn = async () => {
  timelockQueuesPolling1();
  paraAccountsPolling1();

  // enhanced poller
  timelockQueuesPolling2();
  paraAccountsPolling2();

  verifyParaAccountPoller1();
};

export default startPollers;
