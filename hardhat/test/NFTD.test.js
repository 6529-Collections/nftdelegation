const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers")
const { expect } = require("chai")
const { ethers } = require("hardhat")
const fixturesDeployment = require("../scripts/fixturesDeployment.js")

const ALL = "0x8888888888888888888888888888888888888888"
const END = ethers.MaxUint256

async function fresh() {
  const { contracts, signers } = await loadFixture(fixturesDeployment)
  return {
    registry: contracts.hhDelegation,
    vault: signers.owner,
    hot: signers.addr1,
    second: signers.addr2,
    manager: signers.addr3,
  }
}

async function twoDelegates() {
  const state = await fresh()
  const { registry, hot, second } = state
  for (const wallet of [hot, second]) {
    await registry.registerDelegationAddress(ALL, wallet.address, END, 1, true, 0)
  }
  return state
}

describe("NFTDelegation", function () {
  it("deploys the registry with the initial use case range", async function () {
    const { registry } = await fresh()
    expect(await registry.getAddress()).not.to.equal(ethers.ZeroAddress)
    expect(await registry.useCaseCounter()).to.equal(999n)
  })

  it("registers and revokes a global delegation", async function () {
    const { registry, vault, hot } = await fresh()
    const status = () => registry.retrieveGlobalStatusOfDelegation(vault.address, ALL, hot.address, 1)
    expect(await status()).to.equal(false)
    await registry.registerDelegationAddress(ALL, hot.address, END, 1, true, 0)
    expect(await status()).to.equal(true)
    await registry.revokeDelegationAddress(ALL, hot.address, 1)
    expect(await status()).to.equal(false)
  })

  it("lists both delegates in registration order and identifies their shared vault", async function () {
    const { registry, vault, hot, second } = await twoDelegates()
    expect(await registry.retrieveDelegationAddresses(vault.address, ALL, 1))
      .to.deep.equal([hot.address, second.address])
    for (const wallet of [hot, second]) {
      expect(await registry.retrieveDelegators(wallet.address, ALL, 1)).to.deep.equal([vault.address])
    }
  })

  it("requires reciprocal consolidation records", async function () {
    const { registry, vault, hot } = await fresh()
    const linked = () => registry.checkConsolidationStatus(vault.address, hot.address, ALL)
    await registry.registerDelegationAddress(ALL, hot.address, END, 999, true, 0)
    expect(await linked()).to.equal(false)
    await registry.connect(hot).registerDelegationAddress(ALL, vault.address, END, 999, true, 0)
    expect(await linked()).to.equal(true)
  })

  it("lets the manager revoke one purpose without changing the other", async function () {
    const { registry, vault, hot, manager } = await fresh()
    const writer = registry.connect(manager)
    const status = (purpose) => registry.retrieveGlobalStatusOfDelegation(vault.address, ALL, hot.address, purpose)
    await registry.registerDelegationAddress(ALL, manager.address, END, 998, true, 0)
    for (const purpose of [2, 11]) {
      await writer.registerDelegationAddressUsingSubDelegation(vault.address, ALL, hot.address, END, purpose, true, 0)
      expect(await status(purpose)).to.equal(true)
    }
    await writer.revokeDelegationAddressUsingSubdelegation(vault.address, ALL, hot.address, 11)
    expect(await status(11)).to.equal(false)
    expect(await status(2)).to.equal(true)
  })

  it("replays pair counts from logs without counting an update twice", async function () {
    const { registry, vault, hot, second, manager } = await twoDelegates()
    await registry.registerDelegationAddress(ALL, manager.address, END, 998, true, 0)
    const writer = registry.connect(manager)
    await writer.registerDelegationAddressUsingSubDelegation(vault.address, ALL, hot.address, END, 1, false, 7)
    await writer.revokeDelegationAddressUsingSubdelegation(vault.address, ALL, second.address, 1)
    await registry.updateDelegationAddress(ALL, hot.address, second.address, END, 1, true, 0)

    // This fixture follows one vault, collection and purpose. Expiry is absent from the logs.
    const counts = new Map()
    const names = []
    for (const log of await registry.queryFilter("*")) {
      const { name, args } = registry.interface.parseLog(log)
      if (args.useCase !== 1n) continue
      expect(args.delegator ?? args.from).to.equal(vault.address)
      expect(args.collectionAddress).to.equal(ALL)
      names.push(name)
      const to = args.delegationAddress
      if (name.startsWith("Register")) counts.set(to, (counts.get(to) ?? 0) + 1)
      if (name.startsWith("Revoke")) counts.delete(to)
    }
    expect(names).to.deep.equal([
      "RegisterDelegation", "RegisterDelegation", "RegisterDelegationUsingSubDelegation",
      "RevokeDelegationUsingSubDelegation", "RevokeDelegation", "RegisterDelegation", "UpdateDelegation",
    ])
    expect([...counts]).to.deep.equal([[second.address, 1]])
    expect(await registry.retrieveDelegationAddresses(vault.address, ALL, 1)).to.deep.equal([...counts.keys()])
  })
})
