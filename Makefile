RPC_URL ?= http://localhost:8545
# Anvil's first default account: a publicly known key for local nodes only. Never use it on a real
# network; for Sepolia, pass your own key (or use `forge script --account`).
DEPLOYER_KEY ?= 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

.PHONY: help build test test-unit test-integration test-invariant fmt lint \
        anvil deploy demo clean web web-build gen-contracts verify

help:
	@echo "Raisonné Foundation"
	@echo
	@echo "  make build              compile the contracts"
	@echo "  make test               run every suite"
	@echo "  make test-unit          run the unit suites only"
	@echo "  make test-integration   run the integration suite only"
	@echo "  make test-invariant     run the invariant suite only"
	@echo "  make fmt                format the sources"
	@echo "  make lint               check formatting without writing"
	@echo
	@echo "  make anvil              start a local node"
	@echo "  make deploy             deploy the system to \$$RPC_URL"
	@echo "  make demo               deploy and run the full lifecycle locally"
	@echo "  make clean              remove build artifacts"
	@echo
	@echo "  make web                run the website locally"
	@echo "  make web-build          build the website for production"
	@echo "  make gen-contracts      regenerate the website's contract bindings"
	@echo "  make verify             re-check every proposal from the command line"

build:
	forge build

test:
	forge test

test-unit:
	forge test --match-path "test/unit/*"

test-integration:
	forge test --match-path "test/integration/*"

test-invariant:
	forge test --match-path "test/invariant/*"

fmt:
	forge fmt

lint:
	forge fmt --check

anvil:
	anvil

# Settings for deploy and demo. .env.demo holds working values for Anvil.
ENV_FILE ?= .env.demo

deploy:
	set -a && . ./$(ENV_FILE) && set +a && \
	forge script script/Deploy.s.sol \
		--rpc-url $(RPC_URL) \
		--broadcast \
		--private-key $(DEPLOYER_KEY)

demo:
	ENV_FILE=$(ENV_FILE) ./script/local/demo.sh

clean:
	forge clean

# The website (frontend/): run `npm ci` there once first.
web:
	cd frontend && npm run dev

web-build:
	cd frontend && npm run build

gen-contracts:
	cd frontend && npm run gen:contracts

verify:
	cd frontend && npm run verify
