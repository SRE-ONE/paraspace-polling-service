import { VoidFn } from '@/utils/poller';
import { timelockQueuesPolling1 } from '@/service/timelockService';

const startPollers: VoidFn = async () => {
  timelockQueuesPolling1();
};

export default startPollers;
