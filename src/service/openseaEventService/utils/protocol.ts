export const PROTOCOL_VERSION_CONTRACT_LIST = [
  {
    contract: '0X00000000006C3852CBEF3E08E8DF289169EDE581',
    version: '1.1'
  },
  {
    contract: '0X00000000000001AD428E4906AE43D8F9852D0DD6',
    version: '1.4'
  },
  {
    contract: '0X00000000000000ADC04C56BF30AC9D3C0AAF14DC',
    version: '1.5'
  }
];

export const DEFAULT_PROTOCOL_CONTRACT = '0x00000000006c3852cbEf3e08E8dF289169EdE581';

export const getProtocolVersion = (contract: string) => {
  const protocolContract = PROTOCOL_VERSION_CONTRACT_LIST.find(
    item => item.contract === contract.toUpperCase()
  );
  return protocolContract ? protocolContract.version : '1.1';
};

export const getProtocolContract = (contract: string) => {
  if (contract.toUpperCase() === PROTOCOL_VERSION_CONTRACT_LIST[0].contract)
    return DEFAULT_PROTOCOL_CONTRACT;

  return contract;
};
