const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers")
const { PANIC_CODES } = require("@nomicfoundation/hardhat-chai-matchers/panic")
const { expect } = require("chai")
const {
  ALL_COLLECTIONS,
  MEMES,
  GRADIENTS,
  USE_CASE,
  registryFixture,
  delegation,
  batch,
} = require("../scripts/registryHelpers.js")

const { MINTING, AIRDROPS, SUB_DELEGATION, CONSOLIDATION } = USE_CASE

describe("Registry write functions", function () {
  let registry, vault, hot, manager, other

  beforeEach(async function () {
    ;({ registry, vault, hot, manager, other } = await loadFixture(registryFixture))
  })

  const isDelegated = (to, { collection = MEMES, useCase = MINTING } = {}) =>
    registry.retrieveGlobalStatusOfDelegation(vault, collection, to, useCase)

  const delegationsOf = (delegator, collection = MEMES, useCase = MINTING) =>
    registry.retrieveDelegationAddresses(delegator, collection, useCase)

  context("registerDelegationAddress()", () => {
    it("stores the delegator, delegation address, dates and token id", async function () {
      await registry.registerDelegationAddress(
        ...delegation(hot, {
          expiry: 1682080764,
          allTokens: false,
          tokenId: 42,
        })
      )

      const hash = await registry.retrieveGlobalHash(vault, MEMES, hot, MINTING)
      expect(await registry.globalDelegationHashes(hash, 0)).to.deep.equal([
        vault.address,
        hot.address,
        await time.latest(),
        1682080764,
        false,
        42,
      ])
    })

    it("stores token id 0 for all tokens, whatever _tokenId says", async function () {
      await registry.registerDelegationAddress(...delegation(hot, { allTokens: true, tokenId: 42 }))

      const hash = await registry.retrieveGlobalHash(vault, MEMES, hot, MINTING)
      const stored = await registry.globalDelegationHashes(hash, 0)
      expect([stored.allTokens, stored.tokens]).to.deep.equal([true, 0n])
    })

    it("emits RegisterDelegation with the arguments of the call", async function () {
      await expect(registry.registerDelegationAddress(...delegation(hot, { allTokens: false, tokenId: 42 })))
        .to.emit(registry, "RegisterDelegation")
        .withArgs(vault.address, MEMES, hot.address, MINTING, false, 42)
    })

    it("applies to the given collection and use case only", async function () {
      await registry.registerDelegationAddress(...delegation(hot))

      expect(await isDelegated(hot)).to.equal(true)
      expect(await isDelegated(hot, { collection: GRADIENTS })).to.equal(false)
      expect(await isDelegated(hot, { useCase: AIRDROPS })).to.equal(false)
    })

    it("keeps one entry per call when an address is registered again", async function () {
      for (const tokenId of [1, 2]) {
        await registry.registerDelegationAddress(...delegation(hot, { allTokens: false, tokenId }))
      }

      expect(await delegationsOf(vault)).to.deep.equal([hot.address, hot.address])
    })

    for (const useCase of [1, 50, 999]) {
      it(`accepts use case ${useCase}`, async function () {
        await registry.registerDelegationAddress(...delegation(hot, { useCase }))
        expect(await isDelegated(hot, { useCase })).to.equal(true)
      })
    }

    for (const useCase of [0, 1000]) {
      it(`reverts for use case ${useCase}, outside 1 to useCaseCounter`, async function () {
        await expect(registry.registerDelegationAddress(...delegation(hot, { useCase }))).to.be.revertedWithoutReason()
      })
    }
  })

  // The vault gives the manager sub-delegation rights
  const appoint = (collection = MEMES) =>
    registry.registerDelegationAddress(...delegation(manager, { collection, useCase: SUB_DELEGATION }))

  context("registerDelegationAddressUsingSubDelegation()", () => {
    const registerAsManager = (overrides) =>
      registry.connect(manager).registerDelegationAddressUsingSubDelegation(vault, ...delegation(hot, overrides))

    it("registers the delegation in the name of the delegator", async function () {
      await appoint()
      await registerAsManager()

      expect(await delegationsOf(vault)).to.deep.equal([hot.address])
      expect(await delegationsOf(manager)).to.deep.equal([])
      expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([vault.address])
    })

    it("stores the dates and token id", async function () {
      await appoint()
      await registerAsManager({
        expiry: 1682080764,
        allTokens: false,
        tokenId: 42,
      })

      const hash = await registry.retrieveGlobalHash(vault, MEMES, hot, MINTING)
      expect(await registry.globalDelegationHashes(hash, 0)).to.deep.equal([
        vault.address,
        hot.address,
        await time.latest(),
        1682080764,
        false,
        42,
      ])
    })

    it("emits RegisterDelegationUsingSubDelegation with delegator and caller", async function () {
      await appoint()

      await expect(registerAsManager({ allTokens: false, tokenId: 42 }))
        .to.emit(registry, "RegisterDelegationUsingSubDelegation")
        .withArgs(vault.address, manager.address, MEMES, hot.address, MINTING, false, 42)
    })

    it("accepts rights given for all collections", async function () {
      await appoint(ALL_COLLECTIONS)
      await registerAsManager()

      expect(await isDelegated(hot)).to.equal(true)
    })

    it("reverts without sub-delegation rights", async function () {
      await expect(registerAsManager()).to.be.revertedWithoutReason()
    })

    it("reverts for a delegator who did not give the rights", async function () {
      await registry.connect(other).registerDelegationAddress(...delegation(manager, { useCase: SUB_DELEGATION }))

      await expect(registerAsManager()).to.be.revertedWithoutReason()
    })

    for (const [name, collection] of [
      ["another collection", GRADIENTS],
      ["all collections", ALL_COLLECTIONS],
    ]) {
      it(`reverts for ${name} when the rights are for one collection`, async function () {
        await appoint(MEMES)

        await expect(registerAsManager({ collection })).to.be.revertedWithoutReason()
      })
    }

    it("reverts after the delegator revokes the rights", async function () {
      await appoint()
      await registry.revokeDelegationAddress(MEMES, manager, SUB_DELEGATION)

      await expect(registerAsManager()).to.be.revertedWithoutReason()
    })

    for (const useCase of [0, 1000]) {
      it(`reverts for use case ${useCase}, outside 1 to useCaseCounter`, async function () {
        await appoint()

        await expect(registerAsManager({ useCase })).to.be.revertedWithoutReason()
      })
    }
  })

  context("revokeDelegationAddress()", () => {
    it("removes the delegation from every record", async function () {
      await registry.registerDelegationAddress(...delegation(hot))
      await registry.revokeDelegationAddress(MEMES, hot, MINTING)

      expect(await isDelegated(hot)).to.equal(false)
      expect(await delegationsOf(vault)).to.deep.equal([])
      expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([])
    })

    it("removes all entries of the address, for all tokens and for single tokens", async function () {
      await registry.registerDelegationAddress(...delegation(hot))
      await registry.registerDelegationAddress(...delegation(other))
      await registry.registerDelegationAddress(...delegation(hot, { allTokens: false, tokenId: 42 }))

      await registry.revokeDelegationAddress(MEMES, hot, MINTING)

      expect(await delegationsOf(vault)).to.deep.equal([other.address])
      expect(await isDelegated(hot)).to.equal(false)
    })

    it("leaves other collections, use cases and delegators as they are", async function () {
      await registry.registerDelegationAddress(...delegation(hot))
      await registry.registerDelegationAddress(...delegation(hot, { collection: GRADIENTS }))
      await registry.registerDelegationAddress(...delegation(hot, { useCase: AIRDROPS }))
      await registry.connect(other).registerDelegationAddress(...delegation(hot))

      await registry.revokeDelegationAddress(MEMES, hot, MINTING)

      expect(await isDelegated(hot, { collection: GRADIENTS })).to.equal(true)
      expect(await isDelegated(hot, { useCase: AIRDROPS })).to.equal(true)
      expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([other.address])
    })

    it("emits RevokeDelegation", async function () {
      await registry.registerDelegationAddress(...delegation(hot))

      await expect(registry.revokeDelegationAddress(MEMES, hot, MINTING))
        .to.emit(registry, "RevokeDelegation")
        .withArgs(vault.address, MEMES, hot.address, MINTING)
    })

    it("does nothing and emits nothing when the caller has no delegation there", async function () {
      await registry.connect(other).registerDelegationAddress(...delegation(hot))

      await expect(registry.revokeDelegationAddress(MEMES, hot, MINTING)).to.not.emit(registry, "RevokeDelegation")

      expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([other.address])
    })

    it("emits RevokeDelegation for an address that was never registered if the caller has another delegation there", async function () {
      await registry.registerDelegationAddress(...delegation(hot))

      await expect(registry.revokeDelegationAddress(MEMES, other, MINTING))
        .to.emit(registry, "RevokeDelegation")
        .withArgs(vault.address, MEMES, other.address, MINTING)

      expect(await delegationsOf(vault)).to.deep.equal([hot.address])
    })
  })

  context("revokeDelegationAddressUsingSubdelegation()", () => {
    const revokeAsManager = () =>
      registry.connect(manager).revokeDelegationAddressUsingSubdelegation(vault, MEMES, hot, MINTING)

    for (const [name, collection] of [
      ["the collection", MEMES],
      ["all collections", ALL_COLLECTIONS],
    ]) {
      it(`removes the delegation from every record with rights for ${name}`, async function () {
        await appoint(collection)
        await registry.registerDelegationAddress(...delegation(hot))
        await revokeAsManager()

        expect(await isDelegated(hot)).to.equal(false)
        expect(await delegationsOf(vault)).to.deep.equal([])
        expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([])
      })
    }

    it("leaves other delegation addresses and other delegators as they are", async function () {
      await appoint()
      await registry.registerDelegationAddress(...delegation(hot))
      await registry.registerDelegationAddress(...delegation(other))
      await registry.connect(other).registerDelegationAddress(...delegation(hot))
      await revokeAsManager()

      expect(await delegationsOf(vault)).to.deep.equal([other.address])
      expect(await registry.retrieveDelegators(hot, MEMES, MINTING)).to.deep.equal([other.address])
    })

    it("emits RevokeDelegationUsingSubDelegation with delegator and caller", async function () {
      await appoint()
      await registry.registerDelegationAddress(...delegation(hot))

      await expect(revokeAsManager())
        .to.emit(registry, "RevokeDelegationUsingSubDelegation")
        .withArgs(vault.address, manager.address, MEMES, hot.address, MINTING)
    })

    it("emits nothing when the delegator has no delegation there", async function () {
      await appoint()

      await expect(revokeAsManager()).to.not.emit(registry, "RevokeDelegationUsingSubDelegation")
    })

    it("reverts without sub-delegation rights", async function () {
      await registry.registerDelegationAddress(...delegation(hot))

      await expect(revokeAsManager()).to.be.revertedWithoutReason()
    })

    it("reverts when the rights are for another collection", async function () {
      await appoint(GRADIENTS)
      await registry.registerDelegationAddress(...delegation(hot))

      await expect(revokeAsManager()).to.be.revertedWithoutReason()
    })
  })

  context("updateDelegationAddress()", () => {
    const update = (from, to, overrides) => {
      const [collection, ...rest] = delegation(to, overrides)
      return registry.updateDelegationAddress(collection, from, ...rest)
    }

    it("replaces the old address with the new one", async function () {
      await registry.registerDelegationAddress(...delegation(hot))
      await update(hot, other)

      expect(await delegationsOf(vault)).to.deep.equal([other.address])
      expect(await isDelegated(hot)).to.equal(false)
    })

    it("changes the expiry date when both addresses are the same", async function () {
      await registry.registerDelegationAddress(...delegation(hot, { expiry: 1 }))
      await update(hot, hot, { expiry: 2 })

      const [, expiryDates] = await registry.retrieveDelegationAddressesTokensIDsandExpiredDates(vault, MEMES, MINTING)
      expect(expiryDates).to.deep.equal([2n])
    })

    it("emits RevokeDelegation, RegisterDelegation and UpdateDelegation", async function () {
      await registry.registerDelegationAddress(...delegation(hot))
      const updated = update(hot, other, { allTokens: false, tokenId: 42 })

      await expect(updated).to.emit(registry, "RevokeDelegation").withArgs(vault.address, MEMES, hot.address, MINTING)
      await expect(updated)
        .to.emit(registry, "RegisterDelegation")
        .withArgs(vault.address, MEMES, other.address, MINTING, false, 42)
      await expect(updated)
        .to.emit(registry, "UpdateDelegation")
        .withArgs(vault.address, MEMES, hot.address, other.address, MINTING, false, 42)
    })

    it("keeps the old delegation when the new one is refused", async function () {
      await registry.registerDelegationAddress(...delegation(hot))
      await registry.connect(other).setGlobalLock(true)

      await expect(update(hot, other)).to.be.revertedWithoutReason()
      expect(await delegationsOf(vault)).to.deep.equal([hot.address])
    })

    it("registers the new address even if the old one was never registered", async function () {
      await update(hot, other)

      expect(await delegationsOf(vault)).to.deep.equal([other.address])
    })
  })

  context("batchDelegations()", () => {
    const five = () => [
      delegation(hot),
      delegation(hot, { collection: GRADIENTS, expiry: 1682080764 }),
      delegation(hot, { useCase: AIRDROPS, allTokens: false, tokenId: 42 }),
      delegation(other, { collection: ALL_COLLECTIONS }),
      delegation(other, { useCase: CONSOLIDATION }),
    ]

    it("registers five delegations with one event each", async function () {
      const transaction = await registry.batchDelegations(...batch(five()))
      const { logs } = await transaction.wait()

      expect(logs.map(({ args }) => [...args])).to.deep.equal(
        five().map(([collection, to, , useCase, allTokens, tokenId]) => [
          vault.address,
          collection,
          to,
          BigInt(useCase),
          allTokens,
          BigInt(tokenId),
        ])
      )
      for (const [collection, to, , useCase] of five()) {
        expect(await isDelegated(to, { collection, useCase })).to.equal(true)
      }
    })

    it("reverts for six delegations", async function () {
      await expect(registry.batchDelegations(...batch([...five(), delegation(manager)]))).to.be.revertedWithoutReason()
    })

    it("registers nothing when one entry is refused", async function () {
      await expect(
        registry.batchDelegations(...batch([delegation(hot), delegation(hot, { useCase: 0 })]))
      ).to.be.revertedWithoutReason()

      expect(await isDelegated(hot)).to.equal(false)
    })

    it("reverts when there are more collections than other values", async function () {
      const [collections, ...rest] = batch([delegation(hot)])

      await expect(registry.batchDelegations([...collections, GRADIENTS], ...rest)).to.be.revertedWithPanic(
        PANIC_CODES.ARRAY_ACCESS_OUT_OF_BOUNDS
      )
    })

    it("registers one delegation per collection and ignores longer arrays", async function () {
      const [, ...rest] = batch([delegation(hot), delegation(other)])
      await registry.batchDelegations([MEMES], ...rest)

      expect(await delegationsOf(vault)).to.deep.equal([hot.address])
    })
  })

  context("batchRevocations()", () => {
    const useCases = [1, 2, 3, 4, 5]

    // Revokes the hot wallet on The Memes for each of the given use cases
    const revokeFor = (cases) =>
      registry.batchRevocations(
        cases.map(() => MEMES),
        cases.map(() => hot),
        cases
      )

    beforeEach(async function () {
      await registry.batchDelegations(...batch(useCases.map((useCase) => delegation(hot, { useCase }))))
    })

    it("revokes five delegations with one event each", async function () {
      const revoked = revokeFor(useCases)

      for (const useCase of useCases) {
        await expect(revoked).to.emit(registry, "RevokeDelegation").withArgs(vault.address, MEMES, hot.address, useCase)
        expect(await isDelegated(hot, { useCase })).to.equal(false)
      }
    })

    it("reverts for six delegations", async function () {
      await expect(revokeFor([...useCases, 6])).to.be.revertedWithoutReason()
    })

    it("revokes nothing when there are more collections than other values", async function () {
      await expect(registry.batchRevocations([MEMES, MEMES], [hot], [1, 2])).to.be.revertedWithPanic(
        PANIC_CODES.ARRAY_ACCESS_OUT_OF_BOUNDS
      )

      expect(await isDelegated(hot, { useCase: 1 })).to.equal(true)
    })
  })

  context("updateUseCaseCounter()", () => {
    it("starts at 999 and lets any wallet open the next use case", async function () {
      expect(await registry.useCaseCounter()).to.equal(999)

      await registry.connect(other).updateUseCaseCounter()

      expect(await registry.useCaseCounter()).to.equal(1000)
      await registry.registerDelegationAddress(...delegation(hot, { useCase: 1000 }))
      expect(await isDelegated(hot, { useCase: 1000 })).to.equal(true)
    })
  })
})
