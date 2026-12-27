const { ethers } = require("hardhat")
const fixturesDeployment = require("./fixturesDeployment.js")

const ALL_COLLECTIONS = "0x8888888888888888888888888888888888888888"
const MEMES = "0x33FD426905F149f8376e227d0C9D3340AaD17aF1"
const GRADIENTS = "0x0C58Ef43fF3032005e472cB5709f8908aCb00205"

const USE_CASE = {
  ALL: 1,
  MINTING: 2,
  AIRDROPS: 3,
  SUB_DELEGATION: 998,
  CONSOLIDATION: 999,
}

const NEVER = ethers.MaxUint256

// The vault (cold wallet) delegates to the hot wallet. The manager gets sub-delegation rights.
const registryFixture = async () => {
  const { signers, contracts } = await fixturesDeployment()

  return {
    registry: contracts.hhDelegation,
    vault: signers.owner,
    hot: signers.addr1,
    manager: signers.addr2,
    other: signers.addr3,
  }
}

// Arguments of registerDelegationAddress(). Tests name only the values that matter to them.
const delegation = (
  to,
  { collection = MEMES, expiry = NEVER, useCase = USE_CASE.MINTING, allTokens = true, tokenId = 0 } = {}
) => [collection, to.address, expiry, useCase, allTokens, tokenId]

// Turns a list of delegations into the parallel arrays that batchDelegations() takes.
const batch = (delegations) => [0, 1, 2, 3, 4, 5].map((column) => delegations.map((row) => row[column]))

module.exports = {
  ALL_COLLECTIONS,
  MEMES,
  GRADIENTS,
  USE_CASE,
  registryFixture,
  delegation,
  batch,
}
