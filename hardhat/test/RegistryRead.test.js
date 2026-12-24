const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers")
const { expect } = require("chai")
const { ethers } = require("hardhat")
const {
  ALL_COLLECTIONS,
  MEMES,
  GRADIENTS,
  USE_CASE,
  registryFixture,
  delegation,
  batch,
} = require("../scripts/registryHelpers.js")

const { ALL, MINTING, AIRDROPS, SUB_DELEGATION, CONSOLIDATION } = USE_CASE

const EXPIRY = 1682080764 // 21 April 2023, long past on the test network

describe("Registry read functions", function () {
  let registry, vault, hot, manager, other

  beforeEach(async function () {
    ;({ registry, vault, hot, manager, other } = await loadFixture(registryFixture))
  })

  const register = (to, overrides, from = vault) =>
    registry.connect(from).registerDelegationAddress(...delegation(to, overrides))

  context("retrieveDelegationAddresses() and retrieveDelegators()", () => {
    it("return empty lists when nothing is registered", async function () {
      expect(await registry.retrieveDelegationAddresses(vault, MEMES, MINTING)).to.deep.equal([])
      expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([])
    })

    it("list all delegation addresses of a delegator, active and inactive", async function () {
      await register(hot, { expiry: EXPIRY })
      await register(other)

      expect(await registry.retrieveDelegationAddresses(vault, MEMES, MINTING)).to.deep.equal([
        hot.address,
        other.address,
      ])
    })

    it("list all delegators of a delegation address, active and inactive", async function () {
      await register(hot, { expiry: EXPIRY })
      await register(hot, {}, other)

      expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([vault.address, other.address])
    })
  })

  context("Status of a delegation", () => {
    // [delegator side, delegation address side, both]
    const statuses = async () => [
      await registry.retrieveDelegatorStatusOfDelegation(vault, MEMES, MINTING),
      await registry.retrieveDelegationAddressStatusOfDelegation(hot, MEMES, MINTING),
      await registry.retrieveGlobalStatusOfDelegation(vault, MEMES, hot, MINTING),
    ]

    it("is true from registration until revocation", async function () {
      expect(await statuses()).to.deep.equal([false, false, false])
      await register(hot)
      expect(await statuses()).to.deep.equal([true, true, true])
      await registry.revokeDelegationAddress(MEMES, hot, MINTING)
      expect(await statuses()).to.deep.equal([false, false, false])
    })

    it("tells apart the delegator, the delegation address and the pair", async function () {
      await register(other)
      expect(await statuses()).to.deep.equal([true, false, false])
      await register(hot, {}, other)
      expect(await statuses()).to.deep.equal([true, true, false])
    })
  })

  context("Most recent delegation and delegator", () => {
    const mostRecent = () => registry.retrieveMostRecentDelegation(vault, MEMES, MINTING)

    it("are the zero address when nothing is registered", async function () {
      expect(await mostRecent()).to.equal(ethers.ZeroAddress)
      expect(await registry.retrieveMostRecentDelegator(hot, MEMES, MINTING)).to.equal(ethers.ZeroAddress)
    })

    it("retrieveMostRecentDelegation() returns the address registered last", async function () {
      await register(hot)
      await register(other)
      expect(await mostRecent()).to.equal(other.address)
      await register(hot)
      expect(await mostRecent()).to.equal(hot.address)
    })

    it("retrieveMostRecentDelegator() returns the delegator who registered last", async function () {
      await register(hot, {}, other)
      await register(hot, {}, vault)

      expect(await registry.retrieveMostRecentDelegator(hot, MEMES, MINTING)).to.equal(vault.address)
    })

    it("the last entry of a batch is the most recent", async function () {
      await registry.batchDelegations(...batch([delegation(hot), delegation(other)]))

      expect(await mostRecent()).to.equal(other.address)
    })

    it("revoking the most recent delegation brings back the one before", async function () {
      await register(hot)
      await register(other)
      await registry.revokeDelegationAddress(MEMES, other, MINTING)

      expect(await mostRecent()).to.equal(hot.address)
    })

    it("retrieveStatusOfMostRecentDelegation() is true for that address only", async function () {
      await register(hot)
      await register(other)

      const status = (to) => registry.retrieveStatusOfMostRecentDelegation(vault, MEMES, to, MINTING)
      expect(await status(other)).to.equal(true)
      expect(await status(hot)).to.equal(false)
    })

    it("retrieveStatusOfMostRecentDelegation() is true for the last entry of a batch only", async function () {
      await registry.batchDelegations(...batch([delegation(hot), delegation(other)]))

      const status = (to) => registry.retrieveStatusOfMostRecentDelegation(vault, MEMES, to, MINTING)
      expect(await status(other)).to.equal(true)
      expect(await status(hot)).to.equal(false)
    })
  })

  context("Active delegations and delegators on a date", () => {
    for (const [when, date, active] of [
      ["active one second before the expiry date", EXPIRY - 1, true],
      ["inactive at the expiry date", EXPIRY, false],
      ["inactive one second after the expiry date", EXPIRY + 1, false],
    ]) {
      it(`a delegation is ${when}`, async function () {
        await register(hot, { expiry: EXPIRY })

        expect(await registry.retrieveActiveDelegations(vault, MEMES, date, MINTING)).to.deep.equal([
          active ? hot.address : ethers.ZeroAddress,
        ])
        expect(await registry.retrieveActiveDelegators(hot, MEMES, date, MINTING)).to.deep.equal([
          active ? vault.address : ethers.ZeroAddress,
        ])
        expect(await registry.retrieveStatusOfActiveDelegator(vault, MEMES, hot, date, MINTING)).to.equal(active)
      })
    }

    it("the lists have one place per delegation: active addresses first, then zero addresses", async function () {
      await register(hot, { expiry: EXPIRY })
      await register(other)

      expect(await registry.retrieveActiveDelegations(vault, MEMES, EXPIRY, MINTING)).to.deep.equal([
        other.address,
        ethers.ZeroAddress,
      ])
    })

    it("retrieveStatusOfActiveDelegator() is false for a wallet that did not delegate", async function () {
      await register(hot)

      expect(await registry.retrieveStatusOfActiveDelegator(other, MEMES, hot, EXPIRY, MINTING)).to.equal(false)
    })
  })

  context("Token ids and expiry dates", () => {
    // Turns the four parallel arrays into one row per delegation
    const rows = ([addresses, ...others]) => {
      for (const { length } of others) expect(length).to.equal(addresses.length)
      return addresses.map((address, i) => [address, ...others.map((list) => list[i])])
    }

    it("retrieveDelegationAddressesTokensIDsandExpiredDates() returns every entry of a delegator", async function () {
      await register(hot, { expiry: 1, allTokens: false, tokenId: 42 })
      await register(hot, { expiry: 2, allTokens: false, tokenId: 43 })
      await register(other, { expiry: 3 })

      expect(
        rows(await registry.retrieveDelegationAddressesTokensIDsandExpiredDates(vault, MEMES, MINTING))
      ).to.deep.equal([
        [hot.address, 1n, false, 42n],
        [hot.address, 2n, false, 43n],
        [other.address, 3n, true, 0n],
      ])
    })

    it("retrieveDelegatorsTokensIDsandExpiredDates() returns every entry of a delegation address", async function () {
      await register(hot, { expiry: 1, allTokens: false, tokenId: 42 })
      await register(hot, { expiry: 2, allTokens: false, tokenId: 43 })
      await register(hot, { expiry: 3 }, other)

      expect(rows(await registry.retrieveDelegatorsTokensIDsandExpiredDates(hot, MEMES, MINTING))).to.deep.equal([
        [vault.address, 1n, false, 42n],
        [vault.address, 2n, false, 43n],
        [other.address, 3n, true, 0n],
      ])
    })

    it("both return four empty lists when nothing is registered", async function () {
      const empty = [[], [], [], []]

      expect(await registry.retrieveDelegationAddressesTokensIDsandExpiredDates(vault, MEMES, MINTING)).to.deep.equal(
        empty
      )
      expect(await registry.retrieveDelegatorsTokensIDsandExpiredDates(hot, MEMES, MINTING)).to.deep.equal(empty)
    })
  })

  context("retrieveSubDelegationStatus()", () => {
    it("is true for the delegator, collection and address of a sub-delegation", async function () {
      await register(manager, { useCase: SUB_DELEGATION })

      const status = (collection, to) => registry.retrieveSubDelegationStatus(vault, collection, to)
      expect(await status(MEMES, manager)).to.equal(true)
      expect(await status(GRADIENTS, manager)).to.equal(false)
      expect(await status(MEMES, hot)).to.equal(false)
    })
  })

  context("checkConsolidationStatus()", () => {
    const consolidate = (from, to, collection) => register(to, { collection, useCase: CONSOLIDATION }, from)
    const status = (collection = MEMES) => registry.checkConsolidationStatus(vault, hot, collection)

    for (const [first, second] of [
      [MEMES, MEMES],
      [MEMES, ALL_COLLECTIONS],
      [ALL_COLLECTIONS, MEMES],
      [ALL_COLLECTIONS, ALL_COLLECTIONS],
    ]) {
      const name = (collection) => (collection === MEMES ? "the collection" : "ALL_COLLECTIONS")

      it(`is true when one wallet registers on ${name(first)} and the other on ${name(second)}`, async function () {
        await consolidate(vault, hot, first)
        expect(await status()).to.equal(false)

        await consolidate(hot, vault, second)
        expect(await status()).to.equal(true)
      })
    }

    it("is false on a collection that only one wallet registered", async function () {
      await consolidate(vault, hot, MEMES)
      await consolidate(hot, vault, GRADIENTS)

      expect(await status(MEMES)).to.equal(false)
      expect(await status(GRADIENTS)).to.equal(false)
    })

    it("is false after either wallet revokes", async function () {
      await consolidate(vault, hot, MEMES)
      await consolidate(hot, vault, MEMES)
      await registry.connect(hot).revokeDelegationAddress(MEMES, vault, CONSOLIDATION)

      expect(await status()).to.equal(false)
    })
  })

  context("Hashes and public mappings", () => {
    it("retrieveLocalHash() is the key of delegatorHashes and delegationAddressHashes", async function () {
      await register(hot)
      const key = (wallet) => registry.retrieveLocalHash(wallet, MEMES, MINTING)

      expect(await key(vault)).to.equal(
        ethers.solidityPackedKeccak256(["address", "address", "uint256"], [vault.address, MEMES, MINTING])
      )
      expect(await registry.delegatorHashes(await key(vault), 0)).to.equal(hot.address)
      expect(await registry.delegationAddressHashes(await key(hot), 0)).to.equal(vault.address)
    })

    it("retrieveGlobalHash() packs delegator, collection, delegation address and use case", async function () {
      expect(await registry.retrieveGlobalHash(vault, MEMES, hot, MINTING)).to.equal(
        ethers.solidityPackedKeccak256(
          ["address", "address", "address", "uint256"],
          [vault.address, MEMES, hot.address, MINTING]
        )
      )
    })
  })

  // Issues #48, #49 and #50 discuss these results. The tests record what the deployed contract
  // returns, so that integrators know which function answers their question.
  context("What integrators get from the deployed contract", () => {
    context("#48: retrieveTokenStatus() covers single-token delegations only", () => {
      const tokenStatus = (tokenId) => registry.retrieveTokenStatus(vault, MEMES, hot, MINTING, tokenId)

      it("is true for the token id that was registered", async function () {
        await register(hot, { allTokens: false, tokenId: 41 })
        await register(hot, { allTokens: false, tokenId: 42 })

        expect(await tokenStatus(41)).to.equal(true)
        expect(await tokenStatus(42)).to.equal(true)
        expect(await tokenStatus(43)).to.equal(false)
      })

      it("is false for a delegation of all tokens; retrieveDelegatorsTokensIDsandExpiredDates() shows it", async function () {
        await register(hot, { allTokens: true })

        expect(await tokenStatus(0)).to.equal(false)
        expect(await tokenStatus(42)).to.equal(false)
        const [, , allTokens] = await registry.retrieveDelegatorsTokensIDsandExpiredDates(hot, MEMES, MINTING)
        expect(allTokens).to.deep.equal([true])
      })

      it("ignores expiry; retrieveDelegatorsTokensIDsandExpiredDates() returns the date", async function () {
        await register(hot, { expiry: EXPIRY, allTokens: false, tokenId: 42 })

        expect(await tokenStatus(42)).to.equal(true)
        const [, expiryDates] = await registry.retrieveDelegatorsTokensIDsandExpiredDates(hot, MEMES, MINTING)
        expect(expiryDates).to.deep.equal([BigInt(EXPIRY)])
      })
    })

    context("#49: reads answer for the exact collection and use case asked", () => {
      it("a delegation for ALL_COLLECTIONS shows only when asking for ALL_COLLECTIONS", async function () {
        await register(hot, { collection: ALL_COLLECTIONS })

        const status = (collection) => registry.retrieveGlobalStatusOfDelegation(vault, collection, hot, MINTING)
        expect(await status(MEMES)).to.equal(false)
        expect(await status(ALL_COLLECTIONS)).to.equal(true)
      })

      it("a delegation for use case 1 (All) shows only when asking for use case 1", async function () {
        await register(hot, { useCase: ALL })

        const status = (useCase) => registry.retrieveGlobalStatusOfDelegation(vault, MEMES, hot, useCase)
        expect(await status(MINTING)).to.equal(false)
        expect(await status(ALL)).to.equal(true)
      })

      it("a sub-delegation for ALL_COLLECTIONS shows only when asking for ALL_COLLECTIONS", async function () {
        await register(manager, {
          collection: ALL_COLLECTIONS,
          useCase: SUB_DELEGATION,
        })

        const status = (collection) => registry.retrieveSubDelegationStatus(vault, collection, manager)
        expect(await status(MEMES)).to.equal(false)
        expect(await status(ALL_COLLECTIONS)).to.equal(true)
      })
    })

    context("#50: only the functions that take a date check expiry", () => {
      it("retrieveGlobalStatusOfDelegation() ignores expiry; retrieveStatusOfActiveDelegator() checks it", async function () {
        await register(hot, { expiry: EXPIRY })

        expect(await registry.retrieveGlobalStatusOfDelegation(vault, MEMES, hot, MINTING)).to.equal(true)
        expect(await registry.retrieveStatusOfActiveDelegator(vault, MEMES, hot, EXPIRY, MINTING)).to.equal(false)
      })

      it("the most recent delegation can be an expired one; retrieveActiveDelegations() checks expiry", async function () {
        await register(other)
        await register(hot, { expiry: EXPIRY })

        expect(await registry.retrieveMostRecentDelegation(vault, MEMES, MINTING)).to.equal(hot.address)
        expect(await registry.retrieveActiveDelegations(vault, MEMES, EXPIRY, MINTING)).to.deep.equal([
          other.address,
          ethers.ZeroAddress,
        ])
      })

      it("checkConsolidationStatus() ignores expiry; retrieveStatusOfActiveDelegator() checks each side", async function () {
        const expired = { expiry: EXPIRY, useCase: CONSOLIDATION }
        await register(hot, expired, vault)
        await register(vault, expired, hot)

        expect(await registry.checkConsolidationStatus(vault, hot, MEMES)).to.equal(true)
        for (const [from, to] of [
          [vault, hot],
          [hot, vault],
        ]) {
          expect(await registry.retrieveStatusOfActiveDelegator(from, MEMES, to, EXPIRY, CONSOLIDATION)).to.equal(false)
        }
      })

      it("sub-delegation rights last until revoked; retrieveStatusOfActiveDelegator() checks their expiry", async function () {
        await register(manager, { expiry: EXPIRY, useCase: SUB_DELEGATION })
        const registerAsManager = () =>
          registry.connect(manager).registerDelegationAddressUsingSubDelegation(vault, ...delegation(hot))

        expect(await registry.retrieveStatusOfActiveDelegator(vault, MEMES, manager, EXPIRY, SUB_DELEGATION)).to.equal(
          false
        )
        expect(await registry.retrieveSubDelegationStatus(vault, MEMES, manager)).to.equal(true)
        await expect(registerAsManager()).to.emit(registry, "RegisterDelegationUsingSubDelegation")

        await registry.revokeDelegationAddress(MEMES, manager, SUB_DELEGATION)
        await expect(registerAsManager()).to.be.revertedWithoutReason()
      })
    })
  })
})
