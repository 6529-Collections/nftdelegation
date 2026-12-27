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
} = require("../scripts/registryHelpers.js")

const { ALL, MINTING, AIRDROPS, SUB_DELEGATION } = USE_CASE

// A wallet locks itself, so that nobody can register it as a delegation address.
describe("Registry locks", function () {
  let registry, vault, hot, manager, other

  beforeEach(async function () {
    ;({ registry, vault, hot, manager, other } = await loadFixture(registryFixture))
  })

  const register = (overrides, to = hot) => registry.registerDelegationAddress(...delegation(to, overrides))

  const expectRefused = (overrides) => expect(register(overrides)).to.be.revertedWithoutReason()

  const expectAccepted = (overrides, to) => expect(register(overrides, to)).to.emit(registry, "RegisterDelegation")

  context("setGlobalLock()", () => {
    it("refuses the wallet on every collection and use case", async function () {
      await registry.connect(hot).setGlobalLock(true)

      await expectRefused()
      await expectRefused({ collection: GRADIENTS, useCase: AIRDROPS })
      await expectRefused({ collection: ALL_COLLECTIONS, useCase: ALL })
    })

    it("locks the caller only", async function () {
      await registry.connect(hot).setGlobalLock(true)

      await expectAccepted({}, other)
    })

    it("accepts registrations again after unlocking", async function () {
      await registry.connect(hot).setGlobalLock(true)
      await registry.connect(hot).setGlobalLock(false)

      await expectAccepted()
    })

    it("keeps earlier delegations, which can still be revoked", async function () {
      const status = () => registry.retrieveGlobalStatusOfDelegation(vault, MEMES, hot, MINTING)
      await register()
      await registry.connect(hot).setGlobalLock(true)
      expect(await status()).to.equal(true)

      await registry.revokeDelegationAddress(MEMES, hot, MINTING)
      expect(await status()).to.equal(false)
    })
  })

  context("setCollectionLock()", () => {
    it("refuses the wallet for every use case on that collection", async function () {
      await registry.connect(hot).setCollectionLock(MEMES, true)

      await expectRefused({ useCase: ALL })
      await expectRefused({ useCase: MINTING })
    })

    it("leaves registrations on other collections open", async function () {
      await registry.connect(hot).setCollectionLock(MEMES, true)

      await expectAccepted({ collection: GRADIENTS })
    })

    it("locks the caller only", async function () {
      await registry.connect(hot).setCollectionLock(MEMES, true)

      await expectAccepted({}, other)
    })

    it("accepts registrations again after unlocking", async function () {
      await registry.connect(hot).setCollectionLock(MEMES, true)
      await registry.connect(hot).setCollectionLock(MEMES, false)

      await expectAccepted()
    })

    it("sets the global lock when the collection is ALL_COLLECTIONS", async function () {
      await registry.connect(hot).setCollectionLock(ALL_COLLECTIONS, true)

      expect(await registry.retrieveGlobalLockStatus(hot)).to.equal(true)
    })
  })

  context("setCollectionUsecaseLock()", () => {
    it("refuses the wallet for that use case on that collection", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(MEMES, MINTING, true)

      await expectRefused()
    })

    it("leaves other use cases and other collections open", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(MEMES, MINTING, true)

      await expectAccepted({ useCase: AIRDROPS })
      await expectAccepted({ collection: GRADIENTS })
    })

    it("refuses the use case on every collection when set for ALL_COLLECTIONS", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(ALL_COLLECTIONS, MINTING, true)

      await expectRefused({ collection: MEMES })
      await expectRefused({ collection: ALL_COLLECTIONS })
      await expectAccepted({ useCase: AIRDROPS })
    })

    it("accepts registrations again after unlocking", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(MEMES, MINTING, true)
      await registry.connect(hot).setCollectionUsecaseLock(MEMES, MINTING, false)

      await expectAccepted()
    })

    it("sets the collection lock for use case 1", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(MEMES, ALL, true)

      expect(await registry.retrieveCollectionLockStatus(MEMES, hot)).to.equal(true)
    })

    it("sets the global lock for use case 1 on ALL_COLLECTIONS", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(ALL_COLLECTIONS, ALL, true)

      expect(await registry.retrieveGlobalLockStatus(hot)).to.equal(true)
    })
  })

  context("registerDelegationAddressUsingSubDelegation()", () => {
    for (const [name, lock] of [
      ["global", (wallet) => wallet.setGlobalLock(true)],
      ["collection", (wallet) => wallet.setCollectionLock(MEMES, true)],
      ["use case", (wallet) => wallet.setCollectionUsecaseLock(MEMES, MINTING, true)],
      ["ALL_COLLECTIONS use case", (wallet) => wallet.setCollectionUsecaseLock(ALL_COLLECTIONS, MINTING, true)],
    ]) {
      it(`respects the ${name} lock of the delegation address`, async function () {
        await register({ useCase: SUB_DELEGATION }, manager)
        await lock(registry.connect(hot))

        await expect(
          registry.connect(manager).registerDelegationAddressUsingSubDelegation(vault, ...delegation(hot))
        ).to.be.revertedWithoutReason()
      })
    }
  })

  context("Lock status functions", () => {
    // What each function returns for the minting use case on The Memes
    const statuses = async () => {
      const collectionKey = ethers.solidityPackedKeccak256(["address", "address"], [MEMES, hot.address])
      const useCaseKey = ethers.solidityPackedKeccak256(
        ["address", "address", "uint256"],
        [MEMES, hot.address, MINTING]
      )
      const global = await registry.retrieveGlobalLockStatus(hot)
      const collection = await registry.retrieveCollectionLockStatus(MEMES, hot)
      const useCase = await registry.retrieveCollectionUseCaseLockStatus(MEMES, hot, MINTING)
      expect(await registry.globalLock(hot)).to.equal(global)
      expect(await registry.collectionLock(collectionKey)).to.equal(collection)
      expect(await registry.collectionUsecaseLock(useCaseKey)).to.equal(useCase)
      const oneCall = await registry.retrieveCollectionUseCaseLockStatusOneCall(MEMES, hot, MINTING)
      return { global, collection, useCase, oneCall }
    }
    const none = {
      global: false,
      collection: false,
      useCase: false,
      oneCall: false,
    }

    it("all return false for a wallet that set no lock", async function () {
      expect(await statuses()).to.deep.equal(none)
    })

    it("a global lock shows in retrieveGlobalLockStatus() only", async function () {
      await registry.connect(hot).setGlobalLock(true)

      expect(await statuses()).to.deep.equal({ ...none, global: true })
    })

    it("a collection lock shows in retrieveCollectionLockStatus() only", async function () {
      await registry.connect(hot).setCollectionLock(MEMES, true)

      expect(await statuses()).to.deep.equal({ ...none, collection: true })
    })

    it("a use case lock shows in both use case functions", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(MEMES, MINTING, true)

      expect(await statuses()).to.deep.equal({
        ...none,
        useCase: true,
        oneCall: true,
      })
    })

    it("a use case lock on ALL_COLLECTIONS shows in the OneCall function only", async function () {
      await registry.connect(hot).setCollectionUsecaseLock(ALL_COLLECTIONS, MINTING, true)

      expect(await statuses()).to.deep.equal({ ...none, oneCall: true })
    })

    it("asking about ALL_COLLECTIONS or use case 1 reads the wider lock", async function () {
      await registry.connect(hot).setGlobalLock(true)
      await registry.connect(hot).setCollectionLock(MEMES, true)

      expect(await registry.retrieveCollectionLockStatus(ALL_COLLECTIONS, hot)).to.equal(true)
      for (const collection of [ALL_COLLECTIONS, MEMES]) {
        expect(await registry.retrieveCollectionUseCaseLockStatus(collection, hot, ALL)).to.equal(true)
        expect(await registry.retrieveCollectionUseCaseLockStatusOneCall(collection, hot, ALL)).to.equal(true)
      }
    })
  })
})
