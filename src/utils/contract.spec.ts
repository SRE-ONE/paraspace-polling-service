import { getSymbolByContractAddress } from './contract';

describe('contract.ts', () => {
  describe('getSymbolByContractAddress', () => {
    it('should return matched contract name when it is an existed address', () => {
      const contractName = getSymbolByContractAddress('0xB4FBF271143F4FBf7B91A5ded31805e42b2208d6');
      expect(contractName).toBe('WETH');
    });

    it('should return ETH when it is ADDRESS ZERO', () => {
      const contractName = getSymbolByContractAddress('0x0000000000000000000000000000000000000000');
      expect(contractName).toBe('ETH');
    });

    it('should return empty string when it is a non-existed address', () => {
      const contractName = getSymbolByContractAddress('0x77E4FF02AE57b45C99755C2Cd0787156e55d4F58');
      expect(contractName).toBe('');
    });
  });
});
