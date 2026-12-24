const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers")
const { expect } = require("chai")
const { ALL_COLLECTIONS, MEMES, GRADIENTS, USE_CASE, registryFixture } = require("../scripts/registryHelpers.js")
const { RegistryModel, AnyOf } = require("../scripts/registryModel.js")

// Repeat a run with: FUZZ_SEED=<seed> FUZZ_STEPS=<steps> npx hardhat test test/RegistryModel.test.js
const setting = (name, fallback) => {
  const value = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a whole number above 0`)
  return value
}
const SEED = setting("FUZZ_SEED", 1 + (Date.now() % 1e9))
const STEPS = setting("FUZZ_STEPS", 150)

const { ALL, MINTING, SUB_DELEGATION, CONSOLIDATION } = USE_CASE
const COLLECTIONS = [MEMES, GRADIENTS, ALL_COLLECTIONS]
const USE_CASES = [ALL, MINTING, SUB_DELEGATION, CONSOLIDATION]

// How often each function is called, relative to the others
const WEIGHTS = {
  registerDelegationAddress: 6,
  registerDelegationAddressUsingSubDelegation: 6,
  revokeDelegationAddress: 4,
  revokeDelegationAddressUsingSubdelegation: 4,
  updateDelegationAddress: 3,
  batchDelegations: 3,
  batchRevocations: 2,
  setGlobalLock: 2,
  setCollectionLock: 2,
  setCollectionUsecaseLock: 4,
  updateUseCaseCounter: 1,
}
const NAMES = Object.entries(WEIGHTS).flatMap(([name, weight]) => Array(weight).fill(name))

// Random numbers from a seed (mulberry32)
const randomFrom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}

// Makes random calls: { name, from, args } and the delegation the call is about. Many are invalid.
class CallGenerator {
  constructor(random, wallets, model) {
    Object.assign(this, { random, wallets, model, now: 0 })
  }

  next(now) {
    this.now = now
    const name = this.pick(NAMES)
    return { name, ...this[name]() }
  }

  chance(probability) {
    return this.random() < probability
  }

  integer(from, to) {
    return from + Math.floor(this.random() * (to - from + 1))
  }

  pick(list) {
    return list[this.integer(0, list.length - 1)]
  }

  delegation() {
    const { counter } = this.model
    return {
      delegator: this.pick(this.wallets),
      collection: this.pick(COLLECTIONS),
      to: this.pick(this.wallets),
      expiry: this.now + this.integer(-50, 500),
      useCase: this.pick(this.chance(0.9) ? USE_CASES : [0, counter, counter + 1]),
      allTokens: this.chance(0.5),
      tokenId: this.integer(0, 2),
    }
  }

  // Usually a delegation that exists, so that there is something to revoke or to read
  existing(wanted = {}) {
    const found = this.model.find(wanted)
    return found.length && this.chance(0.7) ? this.pick(found) : { ...this.delegation(), ...wanted }
  }

  // A lock that is set: the wallet, collection and use case that are refused
  lock() {
    const [to, collection, useCase] = this.pick([...this.model.locks]).split(",")
    return { to, collection, useCase: Number(useCase) }
  }

  hasLocks() {
    return this.model.locks.size > 0
  }

  // Parallel arrays for a batch call. One batch in ten has a last array that is too short.
  columns(rows, keys) {
    const columns = keys.map((key) => rows.map((row) => row[key]))
    if (this.chance(0.1)) columns.at(-1).pop()
    return columns
  }

  rows(make) {
    return Array.from({ length: this.integer(1, 6) }, make)
  }

  // One registration in four aims at a locked wallet
  registerDelegationAddress() {
    const about = this.delegation()
    if (this.hasLocks() && this.chance(0.25)) {
      const { to, useCase } = this.lock()
      Object.assign(about, { to, useCase })
    }
    const { delegator, collection, to, expiry, useCase, allTokens, tokenId } = about
    const args = [collection, to, expiry, useCase, allTokens, tokenId]
    return { from: delegator, args, about }
  }

  registerDelegationAddressUsingSubDelegation() {
    const { args, about } = this.registerDelegationAddress()
    const rights = this.existing({ useCase: SUB_DELEGATION })
    about.delegator = rights.delegator
    if (this.chance(0.5)) about.collection = args[0] = rights.collection
    return { from: rights.to, args: [about.delegator, ...args], about }
  }

  revokeDelegationAddress() {
    const about = this.existing()
    const { delegator, collection, to, useCase } = about
    return { from: delegator, args: [collection, to, useCase], about }
  }

  revokeDelegationAddressUsingSubdelegation() {
    const { delegator, collection, to } = this.existing({ useCase: SUB_DELEGATION })
    const about = this.existing({ delegator, collection })
    const args = [delegator, collection, about.to, about.useCase]
    return { from: to, args, about }
  }

  updateDelegationAddress() {
    const old = this.existing()
    const { to, expiry, allTokens, tokenId } = this.delegation()
    const terms = [expiry, old.useCase, allTokens, tokenId]
    const args = [old.collection, old.to, to, ...terms]
    return { from: old.delegator, args, about: { ...old, to } }
  }

  batchDelegations() {
    const delegator = this.pick(this.wallets)
    const rows = this.rows(() => ({ ...this.delegation(), delegator }))
    const keys = ["to", "expiry", "useCase", "allTokens", "tokenId"]
    const args = this.columns(rows, ["collection", ...keys])
    return { from: delegator, args, about: this.pick(rows) }
  }

  batchRevocations() {
    const delegator = this.pick(this.wallets)
    const rows = this.rows(() => this.existing({ delegator }))
    const args = this.columns(rows, ["collection", "to", "useCase"])
    return { from: delegator, args, about: this.pick(rows) }
  }

  // Unlocks more often than it locks, or soon every registration would be refused
  setCollectionUsecaseLock() {
    const about = this.delegation()
    const unlock = this.hasLocks() && this.chance(0.7)
    if (unlock) Object.assign(about, this.lock())
    return { from: about.to, args: [about.collection, about.useCase, !unlock], about }
  }

  setCollectionLock() {
    const about = this.delegation()
    return { from: about.to, args: [about.collection, this.chance(0.5)], about }
  }

  setGlobalLock() {
    const about = this.delegation()
    return { from: about.to, args: [this.chance(0.5)], about }
  }

  updateUseCaseCounter() {
    const about = this.delegation()
    return { from: about.delegator, args: [], about }
  }
}

// Contract results and model results in one form. The order of a list is not documented, so lists
// are sorted. Four parallel lists become one row per delegation.
const plain = (result) => {
  if (typeof result === "bigint") return Number(result)
  if (!Array.isArray(result)) return result
  const list = [...result]
  if (!Array.isArray(list[0])) return list.sort()
  const columns = list.map((column) => [...column])
  expect(new Set(columns.map(({ length }) => length)).size, "lists of different lengths").to.equal(1)
  return columns[0].map((_, row) => columns.map((column) => column[row]).join()).sort()
}

describe("Registry compared with a reference model", function () {
  this.timeout(0)

  it(`gives the same results for ${STEPS} random calls, FUZZ_SEED=${SEED}`, async function () {
    // No loadFixture() here, because the run sets the time of every block
    const { registry, ...signers } = await registryFixture()
    const signerOf = Object.fromEntries(Object.values(signers).map((signer) => [signer.address, signer]))
    const wallets = Object.keys(signerOf)
    const model = new RegistryModel()
    const generator = new CallGenerator(randomFrom(SEED), wallets, model)
    let now = await time.latest()

    const send = async ({ name, from, args }) => {
      await time.setNextBlockTimestamp(now)
      try {
        const sent = await registry.connect(signerOf[from])[name](...args)
        const { logs } = await sent.wait()
        const events = logs.map((log) => [log.fragment.name, ...log.args])
        return { refused: false, events: events.map((e) => e.map(plain)) }
      } catch (error) {
        if (!error.message.includes("reverted")) throw error
        return { refused: true, events: [] }
      }
    }

    const readFunctions = registry.interface.fragments.filter(
      ({ type, name }) => type === "function" && /^(retrieve|check|useCaseCounter)/.test(name)
    )

    // Compares every read function, called about one delegation on one date. Calls that are in
    // `done` are skipped.
    const compareReads = async (about, date, done = new Set()) => {
      const values = {
        _delegatorAddress: about.delegator,
        _walletAddress: about.delegator,
        _wallet1: about.delegator,
        _collectionAddress: about.collection,
        _delegationAddress: about.to,
        _wallet2: about.to,
        _useCase: about.useCase,
        _tokenId: about.tokenId,
        _date: date,
      }

      for (const { name, inputs } of readFunctions) {
        const args = inputs.map((input) => values[input.name])
        const label = `${name}(${args.join(", ")})`
        if (done.has(label)) continue
        done.add(label)

        const actual = plain(await registry[name](...args))
        const expected = model[name](...args)
        if (expected instanceof AnyOf) {
          expect(actual, label).to.be.oneOf(expected.values)
        } else {
          expect(actual, label).to.deep.equal(plain(expected))
        }
      }

      // More than one address can be the most recent, but the two functions must agree on one
      const { delegator, collection, to, useCase } = about
      const recent = await registry.retrieveMostRecentDelegation(delegator, collection, useCase)
      const status = await registry.retrieveStatusOfMostRecentDelegation(delegator, collection, to, useCase)
      expect(status, `${to} is the most recent delegation, not ${recent}`).to.equal(to === recent)
    }

    let progress
    try {
      for (let step = 1; step <= STEPS; step++) {
        now += generator.integer(1, 20)
        const { about, ...call } = generator.next(now)
        progress = `step ${step}, ${JSON.stringify(call)}`

        expect(await send(call)).to.deep.equal(model.execute(call, now))
        for (const delegation of [about, generator.existing()]) {
          const { expiry } = delegation
          const date = generator.pick([now, expiry - 1, expiry])
          await compareReads(delegation, date)
        }
      }

      progress = "after the last step"
      const done = new Set()
      for (const delegator of wallets) {
        for (const to of wallets) {
          for (const collection of COLLECTIONS) {
            for (const useCase of USE_CASES) {
              const about = { delegator, to, collection, useCase, tokenId: 1 }
              await compareReads(about, now, done)
            }
          }
        }
      }
    } catch (error) {
      error.message = `FUZZ_SEED=${SEED} FUZZ_STEPS=${STEPS}, ${progress}\n${error.message}`
      throw error
    }
  })
})
