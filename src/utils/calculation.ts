import BigNumberJs from 'bignumber.js';

const CAPE_BALANCE_ROUND_UP_THRESHOLD = 0.001;
export const tryRoundUpCapeBalance = (balance: BigNumberJs) => {
  const roundUpValue = new BigNumberJs(balance.toFixed(0, BigNumberJs.ROUND_UP));
  return roundUpValue.minus(balance).lt(CAPE_BALANCE_ROUND_UP_THRESHOLD) ? roundUpValue : balance;
};
