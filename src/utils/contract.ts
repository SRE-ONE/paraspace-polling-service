import { findKey, omit } from 'lodash';
import { ethers } from 'ethers';
import logger from '@/logger';
import { CONTRACT_ADDRESS } from '@/config';

export const convertToChecksumAddress = (address: string) => {
  try {
    return ethers.utils.getAddress(address?.toLowerCase());
  } catch (e: unknown) {
    logger.warning('Error while convertToChecksumAddress, unchanged address has been returned', {
      address
    });
    return address;
  }
};

export const getSymbolByContractAddress = (address: string) => {
  if (address === ethers.constants.AddressZero) {
    return 'ETH';
  }
  const result = findKey(
    omit(CONTRACT_ADDRESS, ['ConduitKey']),
    contractAddr => convertToChecksumAddress(contractAddr) === convertToChecksumAddress(address)
  );

  return result || '';
};
