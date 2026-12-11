import { JsonRpcFallbackProvider } from '@/rpc';
import { ContractServiceJsonInstance, InstanceProviderData } from './jsonInstance';
import { env } from '@/config';

const genContractServiceJsonInstance = (urls: string[]) => {
  const jsonRpcProvider = new JsonRpcFallbackProvider(urls);
  return new ContractServiceJsonInstance(jsonRpcProvider);
};

const contractServiceJsonInstance1 = genContractServiceJsonInstance(env.JSON_RPC_URLS);
const contractServiceJsonInstance2 = genContractServiceJsonInstance(env.JSON_RPC_URLS_ENHANCED);

export {
  contractServiceJsonInstance1,
  contractServiceJsonInstance2,
  InstanceProviderData,
  ContractServiceJsonInstance
};
export { wssInstance } from './wssInstance';
