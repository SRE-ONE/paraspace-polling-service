import { filter, values, zipObject } from 'lodash';
import {
  isProduction,
  CONTRACT_ADDRESS,
  NFT_DETAILS,
  ERC721Symbol,
  Version,
  env,
  ServerEnv
} from '@/config';
import { getSymbolByContractAddress, convertToChecksumAddress } from '@/utils/contract';
import { getKeyValue } from '@/utils';

enum CHAIN_NAME_LIST {
  ethereum = 'ethereum',
  goerli = 'goerli'
}

const SERIAL = 1;
const MAX_LIST_COUNT = 50;
const COUNT_PER_REQUEST = 30;
const REQUEST_WAIT_TIME = 1000;
const PLATFORM_OPENSEA = 'opensea';
const BASE_SYMBOL = 'ETH';

const OPENSEA_PROD_BASE_URL_V1 = 'https://api.opensea.io/api/v1';
const OPENSEA_PROD_BASE_URL_V2 = 'https://api.opensea.io/v2';
const OPENSEA_TESTNET_BASE_URL_V1 = 'https://testnets-api.opensea.io/api/v1';
const OPENSEA_TESTNET_BASE_URL_V2 = 'https://testnets-api.opensea.io/v2';
const OPENSEA_BASE_URL_V1 = isProduction ? OPENSEA_PROD_BASE_URL_V1 : OPENSEA_TESTNET_BASE_URL_V1;
const OPENSEA_BASE_URL_V2 = isProduction ? OPENSEA_PROD_BASE_URL_V2 : OPENSEA_TESTNET_BASE_URL_V2;
const CHAIN_NAME = isProduction ? CHAIN_NAME_LIST.ethereum : CHAIN_NAME_LIST.goerli;

const DEFAULT_FULFILLER_ADDRESS = '0xc5AbAe14c07D3abCcBEF6463bFFc40cFa3044e32';

export enum CollectionName {
  MAYC = 'Mutant Ape Yacht Club',
  BAYC = 'Bored Ape Yacht Club',
  BAKC = 'Bored Ape Kennel Club',
  WPUNKS = 'Wrapped Cryptopunks',
  DOODLE = 'Doodles',
  MOONBIRD = 'Moonbirds',
  MEEBITS = 'Meebits',
  AZUKI = 'Azuki',
  OTHR = 'Otherdeed',
  CLONEX = 'CloneX',
  UNISWAP_LP = 'Uniswap v3 LP',
  PPG = 'Pudgy Penguins',
  SEWER = 'Sewer Pass',
  SF_VLDR = 'stakefish validator',
  BEANZ = 'BEANZ Official',
  BLOCKS = 'Chromie Squiggle by Snowfro',
  EXP = 'Otherdeed Expanded',
  VSL = 'Otherside Vessels',
  KODA = 'Otherside Koda',
  DEGODS = 'DeGods',
  HV_MTL = 'HV-MTL',
  ELEM = 'Azuki Elementals',
  MBEAN = 'Azuki Elemental Beans',
  GHOST = 'The Weirdo Ghost Gang'
}

export type CollectionConfig = {
  name: string;
  prodSlug: string;
  slug: string;
  startId: number;
  maxTokenId: number; // The assets' count is different from collection
  contractAddress: string;
  wrappedContractAddress?: string;
};

const COLLECTIONS = NFT_DETAILS?.collection;

const PARASPACE_V1_COLLECTIONS_CONFIG: Partial<Record<CollectionName, Partial<CollectionConfig>>> =
  {
    [CollectionName.BAYC]: {
      prodSlug: 'boredapeyachtclub',
      slug: COLLECTIONS?.[ERC721Symbol.BAYC]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.BAYC,
      name: CollectionName.BAYC,
      startId: 0,
      maxTokenId: 10000
    },
    [CollectionName.WPUNKS]: {
      prodSlug: 'wrapped-cryptopunks',
      slug: COLLECTIONS?.[ERC721Symbol.CRYPTOPUNKS]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.WPUNKS,
      wrappedContractAddress: CONTRACT_ADDRESS.WPUNKS,
      name: CollectionName.WPUNKS,
      startId: 0,
      maxTokenId: 10000
    },
    [CollectionName.DOODLE]: {
      prodSlug: 'doodles-official',
      slug: COLLECTIONS?.[ERC721Symbol.DOODLE]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.DOODLE,
      name: CollectionName.DOODLE,
      startId: 0,
      maxTokenId: 10000
    },
    [CollectionName.MAYC]: {
      prodSlug: 'mutant-ape-yacht-club',
      slug: COLLECTIONS?.[ERC721Symbol.MAYC]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.MAYC,
      name: CollectionName.MAYC,
      startId: 0,
      maxTokenId: 31000
    },
    [CollectionName.BAKC]: {
      prodSlug: 'bored-ape-kennel-club',
      slug: COLLECTIONS?.[ERC721Symbol.BAKC]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.BAKC,
      name: CollectionName.BAKC,
      startId: 0,
      maxTokenId: 9602
    },
    [CollectionName.MOONBIRD]: {
      prodSlug: 'proof-moonbirds',
      slug: COLLECTIONS?.[ERC721Symbol.MOONBIRD]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.MOONBIRD,
      name: CollectionName.MOONBIRD,
      startId: 0,
      maxTokenId: 10000
    },
    [CollectionName.MEEBITS]: {
      prodSlug: 'meebits',
      slug: COLLECTIONS?.[ERC721Symbol.MEEBITS]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.MEEBITS,
      name: CollectionName.MEEBITS,
      startId: 1,
      maxTokenId: 20000
    },
    [CollectionName.AZUKI]: {
      prodSlug: 'azuki',
      slug: COLLECTIONS?.[ERC721Symbol.AZUKI]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.AZUKI,
      name: CollectionName.AZUKI,
      startId: 0,
      maxTokenId: 10000
    },
    [CollectionName.OTHR]: {
      prodSlug: 'otherdeed',
      slug: COLLECTIONS?.[ERC721Symbol.OTHERDEED]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.OTHR,
      name: CollectionName.OTHR,
      startId: 0,
      maxTokenId: 100000
    },
    [CollectionName.CLONEX]: {
      prodSlug: 'clonex',
      slug: COLLECTIONS?.[ERC721Symbol.CLONEX]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.CLONEX,
      name: CollectionName.CLONEX,
      startId: 1,
      maxTokenId: 21000
    },
    [CollectionName.UNISWAP_LP]: {
      prodSlug: 'uniswap-v3-positions-nft-v1',
      slug: COLLECTIONS?.[ERC721Symbol.UNISWAP_LP]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS['UNI-V3-POS'],
      name: CollectionName.UNISWAP_LP,
      startId: 0,
      maxTokenId: 0
    },
    [CollectionName.PPG]: {
      prodSlug: 'pudgypenguins',
      slug: COLLECTIONS?.[ERC721Symbol.PPG]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.PPG,
      name: CollectionName.PPG,
      startId: 0,
      maxTokenId: 8888
    },
    [CollectionName.SEWER]: {
      prodSlug: 'sewerpass',
      slug: COLLECTIONS?.[ERC721Symbol.SEWER]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS.SEWER,
      name: CollectionName.SEWER,
      startId: 0,
      maxTokenId: 30000
    },
    [CollectionName.SF_VLDR]: {
      prodSlug: 'stakefish-validator',
      slug: COLLECTIONS?.[ERC721Symbol.SF_VLDR]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.SF_VLDR],
      name: CollectionName.SF_VLDR,
      startId: 0,
      maxTokenId: 0
    },
    [CollectionName.BEANZ]: {
      prodSlug: 'beanzofficial',
      slug: COLLECTIONS?.[ERC721Symbol.BEANZ]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.BEANZ],
      name: CollectionName.BEANZ,
      startId: 0,
      maxTokenId: 19950
    },
    [CollectionName.BLOCKS]: {
      prodSlug: 'chromie-squiggle-by-snowfro',
      slug: COLLECTIONS?.[ERC721Symbol.BLOCKS]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.BLOCKS],
      name: CollectionName.BLOCKS,
      startId: 0,
      maxTokenId: 9764
    },
    [CollectionName.EXP]: {
      prodSlug: 'otherdeed-expanded',
      slug: COLLECTIONS?.[ERC721Symbol.EXP]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.EXP],
      name: CollectionName.EXP,
      startId: 0,
      maxTokenId: 100000
    },
    [CollectionName.VSL]: {
      prodSlug: 'otherside-vessels',
      slug: COLLECTIONS?.[ERC721Symbol.VSL]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.VSL],
      name: CollectionName.VSL,
      startId: 0,
      maxTokenId: 100000
    },
    [CollectionName.KODA]: {
      prodSlug: 'otherside-koda',
      slug: COLLECTIONS?.[ERC721Symbol.KODA]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.KODA],
      name: CollectionName.KODA,
      startId: 0,
      maxTokenId: 100000
    },
    [CollectionName.DEGODS]: {
      prodSlug: 'degods',
      slug: COLLECTIONS?.[ERC721Symbol.DEGODS]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.DEGODS],
      name: CollectionName.DEGODS,
      startId: 0,
      maxTokenId: 11000
    },
    [CollectionName.HV_MTL]: {
      prodSlug: 'hv-mtl',
      slug: COLLECTIONS?.[ERC721Symbol.HV_MTL]?.openseaSlug,
      contractAddress: CONTRACT_ADDRESS[ERC721Symbol.HV_MTL],
      name: CollectionName.HV_MTL,
      startId: 0,
      maxTokenId: 30000
    }
  };

const PARAX_COLLECTIONS_CONFIG: Partial<Record<CollectionName, Partial<CollectionConfig>>> = {
  ...PARASPACE_V1_COLLECTIONS_CONFIG,
  [CollectionName.ELEM]: {
    prodSlug: 'azukielementals',
    slug: 'azukielementals',
    contractAddress: CONTRACT_ADDRESS[ERC721Symbol.ELEM],
    name: CollectionName.ELEM,
    startId: 0,
    maxTokenId: 30000
  },
  [CollectionName.MBEAN]: {
    prodSlug: 'azukielementalbeans',
    slug: 'azukielementalbeans',
    contractAddress: CONTRACT_ADDRESS[ERC721Symbol.MBEAN],
    name: CollectionName.MBEAN,
    startId: 0,
    maxTokenId: 30000
  },
  [CollectionName.GHOST]: {
    prodSlug: 'the-weirdo-ghost-gang',
    slug: 'the-weirdo-ghost-gang',
    contractAddress: CONTRACT_ADDRESS[ERC721Symbol.GHOST],
    name: CollectionName.GHOST,
    startId: 0,
    maxTokenId: 5555
  }
};

const COLLECTIONS_CONFIG =
  env.VERSION === Version.Version1 ? PARASPACE_V1_COLLECTIONS_CONFIG : PARAX_COLLECTIONS_CONFIG;

export const TESTNET_CONTRACT_ADDR_REPLACE_MAP: Record<string, string> = isProduction
  ? {}
  : {
      // WETH
      [convertToChecksumAddress('0xB4FBF271143F4FBf7B91A5ded31805e42b2208d6')]:
        CONTRACT_ADDRESS.WETH
    };

const RECIPIENT_MAP: Record<Version, Record<ServerEnv, string>> = {
  [Version.Version1]: {
    [ServerEnv.Development]: '0x03D10cda221C2faA9F5CA22087654011ceE1802D',
    [ServerEnv.Staging]: '0x03D10cda221C2faA9F5CA22087654011ceE1802D',
    [ServerEnv.Production]: '0xe965198731CDdB2f06e91DD0CDff74b71e4b3714'
  },
  [Version.Version2]: {
    [ServerEnv.Development]: '0x19293FBec52F94165f903708a74513Dd6dFedd0a',
    [ServerEnv.Staging]: '0x19293FBec52F94165f903708a74513Dd6dFedd0a',
    [ServerEnv.Production]: '0x19293FBec52F94165f903708a74513Dd6dFedd0a'
  }
};

export const PROTOCOL_FEES_ADDRESS = RECIPIENT_MAP[env.VERSION][env.SERVER_ENV];
export const PROTOCOL_FEES_PERCENTAGE = 50;
export const PROTOCOL_FEES = {
  paraspace_fees: {
    [PROTOCOL_FEES_ADDRESS]: PROTOCOL_FEES_PERCENTAGE
  }
};

const LISTING_ENDPOINT = isProduction
  ? `${OPENSEA_BASE_URL_V2}/orders/ethereum/seaport/listings`
  : `${OPENSEA_TESTNET_BASE_URL_V2}/orders/goerli/seaport/listings`;

const COLLECTION_SLUG_LIST: string[] = filter(
  values(COLLECTIONS_CONFIG).map(config => config.slug)
) as string[];
const COLLECTION_MAIN_SLUG_LIST: string[] = filter(
  values(COLLECTIONS_CONFIG).map(config => config.prodSlug)
) as string[];
const COLLECTION_ADDRESS_LIST = filter(
  values(COLLECTIONS_CONFIG).map(config => config.contractAddress)
) as string[];

const getCollectionAddressBySlug = (slug: string) =>
  values(COLLECTIONS_CONFIG).find(config => config.slug === slug)?.contractAddress;
const getSymbolBySlug = (slug: string) => {
  const contract = getCollectionAddressBySlug(slug);
  return getSymbolByContractAddress(contract ?? '');
};

const getRealCollectionByAddress = (collectionAddress: string) => {
  const collectionName = values(COLLECTIONS_CONFIG)
    .filter(collectionConfig => collectionConfig.contractAddress === collectionAddress)
    .map(collectionConfig => collectionConfig.name)[0];
  if (collectionName) {
    return getKeyValue(COLLECTIONS_CONFIG, collectionName as CollectionName);
  }
  return { contractAddress: collectionAddress };
};

const COLLECTION_NAMES = values(CollectionName);
const TESTNET_TO_PROD_SLUG_MAP = zipObject(
  COLLECTION_NAMES.map(name => COLLECTIONS_CONFIG[name]?.slug ?? ''),
  COLLECTION_NAMES.map(name => COLLECTIONS_CONFIG[name]?.prodSlug)
);

export {
  COUNT_PER_REQUEST,
  SERIAL,
  MAX_LIST_COUNT,
  COLLECTION_ADDRESS_LIST,
  PLATFORM_OPENSEA,
  OPENSEA_BASE_URL_V1,
  OPENSEA_BASE_URL_V2,
  OPENSEA_PROD_BASE_URL_V1,
  LISTING_ENDPOINT,
  COLLECTIONS_CONFIG,
  COLLECTION_SLUG_LIST,
  BASE_SYMBOL,
  TESTNET_TO_PROD_SLUG_MAP,
  COLLECTION_MAIN_SLUG_LIST,
  getCollectionAddressBySlug,
  getRealCollectionByAddress,
  CHAIN_NAME,
  DEFAULT_FULFILLER_ADDRESS,
  REQUEST_WAIT_TIME,
  getSymbolBySlug
};
