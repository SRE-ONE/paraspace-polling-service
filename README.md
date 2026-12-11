# paraspace-polling-service

This is a always online service that polls data from chain or third party services

## Documents

- [Troubleshooting](./docs/MONITORING.md)

## Pre-requisites

- Node
- Redis
- Postgres

## Development

### Start the Server With docker

- Run `yarn start`

### Lint

```
yarn lint
```

### Test

```
yarn test
```

### Run a postgresql locally

1. Run `docker-compose run -p 5432:5432 postgres`.
   It will spin the PostgreSQL 14, expose port to host at 5432.

### Run a redis locally

1. Run `docker-compose run -p 6379:6379 redis`. It will spin the Redis and expose 6379 port.

## Deployment

### Environment

- Nodejs: ^v14
- Yarn

### DB Migration

- [Dev Migration Deployment](https://github.com/parallel-finance/paraspace-service/actions/workflows/migration-dev.yml)
- [Staging Migration Deployment](https://github.com/parallel-finance/paraspace-service/actions/workflows/migration-staging.yml)
- [Production Migration Deployment](https://github.com/parallel-finance/paraspace-service/actions/workflows/migration-prod.yml)

### Deployment

???

## Usage

> > > > > > > 2a1d1bc (OM-2440: init polling service)
