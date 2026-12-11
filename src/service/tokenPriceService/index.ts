import { ethers } from 'ethers';
import { TokenPriceEntity } from '@/entity/TokenPriceEntity';
import { CONTRACT_ADDRESS } from '@/config';
import logger from '@/logger';
import { putMetricData, Metrics } from '@/aws/cloudwatch';
import { ERC20TokenSymbol } from '@/config/types';
import { PollerConfig, createPoller } from '@/utils';
import { ethereumProvider as paraSpaceProvider } from '@/getParaSpaceProvider';

const TokenList = [
  {
    symbol: ERC20TokenSymbol.APE,
    decimal: 18,
    address: CONTRACT_ADDRESS.APE
  },
  {
    symbol: ERC20TokenSymbol.WETH,
    decimal: 18,
    address: CONTRACT_ADDRESS.WETH
  },
  {
    symbol: ERC20TokenSymbol.DAI,
    decimal: 18,
    address: CONTRACT_ADDRESS.DAI
  },
  {
    symbol: ERC20TokenSymbol.USDC,
    decimal: 6,
    address: CONTRACT_ADDRESS.USDC
  },
  {
    symbol: ERC20TokenSymbol.USDT,
    decimal: 6,
    address: CONTRACT_ADDRESS.USDT
  }
];

const tokenPricePoller = async () => {
  logger.info('Start running token price poller!');

  const addresses = TokenList.map(token => token.address);
  const prices = await paraSpaceProvider.oracleContract.getAssetsPrices(addresses);

  logger.info(
    `Querying oracle ${CONTRACT_ADDRESS.ParaSpaceOracle} with parameters ${addresses} returned: ${prices}`
  );

  const tokenPriceEntities = [] as TokenPriceEntity[];

  prices.forEach((price: any, index: any) => {
    const token = TokenList[index];
    const tokenPrice = new TokenPriceEntity();
    tokenPrice.contractAddress = token.address;
    tokenPrice.symbol = token.symbol;
    tokenPrice.price = price.toString();
    tokenPrice.decimal = token.decimal;
    tokenPriceEntities.push(tokenPrice);
    if (token.symbol === 'WETH') {
      const ethPrice = new TokenPriceEntity();
      ethPrice.contractAddress = ethers.constants.AddressZero;
      ethPrice.symbol = 'ETH';
      ethPrice.price = price.toString();
      ethPrice.decimal = 18;
      tokenPriceEntities.push(ethPrice);
    }
  });

  TokenPriceEntity.save(tokenPriceEntities)
    .then(entities => {
      logger.info(`Successfully saved price data: ${JSON.stringify(entities)}`);
    })
    .catch(async error => {
      logger.error('Error while saving token prices: ', { error });
      await putMetricData(Metrics.PostgresError, 1);
    });
};

const tokenPricePollerConfig: PollerConfig<void> = {
  pollingFn: tokenPricePoller,
  name: 'Token Price Poller',
  interval: 60 * 1000
};

export default createPoller(tokenPricePollerConfig);
