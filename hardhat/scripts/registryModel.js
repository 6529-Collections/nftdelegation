const { ethers } = require("hardhat")
const { ALL_COLLECTIONS, USE_CASE } = require("./registryHelpers.js")

const { ALL, SUB_DELEGATION, CONSOLIDATION } = USE_CASE

// Thrown where the contract reverts
class Refused extends Error {}

const must = (condition) => {
  if (!condition) throw new Refused()
}

// An expected answer that may be any of several values
class AnyOf {
  constructor(values) {
    this.values = values
  }
}

// A reference model of the registry: one list of delegations and one set of locks. Its methods have
// the names and arguments of the contract functions. It does not copy how the contract stores data,
// so it makes no promise about the order of a list.
class RegistryModel {
  constructor() {
    this.delegations = []
    this.locks = new Set()
    this.counter = 999
    this.events = []
  }

  // Runs one call. A refused call leaves the model as it was.
  execute({ name, from, args }, now) {
    const { delegations } = this
    this.events = []
    this.from = from
    this.now = now

    try {
      this[name](...args)
      return { refused: false, events: this.events }
    } catch (error) {
      if (!(error instanceof Refused)) throw error
      this.delegations = delegations
      return { refused: true, events: [] }
    }
  }

  emit(...event) {
    this.events.push(event)
  }

  find(wanted) {
    return this.delegations.filter((delegation) =>
      Object.entries(wanted).every(([key, value]) => delegation[key] === value)
    )
  }

  // Write functions

  add(delegator, collection, to, expiry, useCase, allTokens, tokenId) {
    must(useCase >= 1 && useCase <= this.counter)
    must(!this.retrieveGlobalLockStatus(to))
    must(!this.retrieveCollectionLockStatus(collection, to))
    must(!this.retrieveCollectionUseCaseLockStatusOneCall(collection, to, useCase))
    this.delegations = [
      ...this.delegations,
      {
        delegator,
        collection,
        to,
        expiry,
        useCase,
        allTokens,
        tokenId: allTokens ? 0 : tokenId,
        registered: this.now,
      },
    ]
  }

  // Returns false when the delegator has nothing on this collection and use case
  remove(delegator, collection, to, useCase) {
    if (!this.find({ delegator, collection, useCase }).length) return false

    const revoked = this.find({ delegator, collection, to, useCase })
    this.delegations = this.delegations.filter((d) => !revoked.includes(d))
    return true
  }

  requireSubDelegation(delegator, collection) {
    must(
      this.retrieveSubDelegationStatus(delegator, collection, this.from) ||
        this.retrieveSubDelegationStatus(delegator, ALL_COLLECTIONS, this.from)
    )
  }

  registerDelegationAddress(collection, to, expiry, useCase, allTokens, tokenId) {
    this.add(this.from, collection, to, expiry, useCase, allTokens, tokenId)
    this.emit("RegisterDelegation", this.from, collection, to, useCase, allTokens, tokenId)
  }

  registerDelegationAddressUsingSubDelegation(delegator, collection, to, expiry, useCase, allTokens, tokenId) {
    this.requireSubDelegation(delegator, collection)
    this.add(delegator, collection, to, expiry, useCase, allTokens, tokenId)
    this.emit("RegisterDelegationUsingSubDelegation", delegator, this.from, collection, to, useCase, allTokens, tokenId)
  }

  revokeDelegationAddress(collection, to, useCase) {
    if (this.remove(this.from, collection, to, useCase)) {
      this.emit("RevokeDelegation", this.from, collection, to, useCase)
    }
  }

  revokeDelegationAddressUsingSubdelegation(delegator, collection, to, useCase) {
    this.requireSubDelegation(delegator, collection)
    if (this.remove(delegator, collection, to, useCase)) {
      this.emit("RevokeDelegationUsingSubDelegation", delegator, this.from, collection, to, useCase)
    }
  }

  updateDelegationAddress(collection, oldAddress, newAddress, expiry, useCase, allTokens, tokenId) {
    const rest = [expiry, useCase, allTokens, tokenId]
    this.revokeDelegationAddress(collection, oldAddress, useCase)
    this.registerDelegationAddress(collection, newAddress, ...rest)
    this.emit("UpdateDelegation", this.from, collection, oldAddress, newAddress, useCase, allTokens, tokenId)
  }

  forEachRow(columns, call) {
    const [collections] = columns
    must(collections.length <= 5)
    must(columns.every((column) => column.length >= collections.length))
    collections.forEach((_, i) => call(...columns.map((column) => column[i])))
  }

  batchDelegations(...columns) {
    this.forEachRow(columns, (...row) => this.registerDelegationAddress(...row))
  }

  batchRevocations(...columns) {
    this.forEachRow(columns, (...row) => this.revokeDelegationAddress(...row))
  }

  // Every lock is a use case lock: use case 1 stands for the whole collection, and use case 1 on
  // ALL_COLLECTIONS for everything.
  setCollectionUsecaseLock(collection, useCase, status) {
    const lock = [this.from, collection, useCase].join()
    if (status) this.locks.add(lock)
    else this.locks.delete(lock)
  }

  setCollectionLock(collection, status) {
    this.setCollectionUsecaseLock(collection, ALL, status)
  }

  setGlobalLock(status) {
    this.setCollectionUsecaseLock(ALL_COLLECTIONS, ALL, status)
  }

  updateUseCaseCounter() {
    this.counter += 1
  }

  // Read functions

  useCaseCounter() {
    return this.counter
  }

  retrieveCollectionUseCaseLockStatus(collection, to, useCase) {
    return this.locks.has([to, collection, useCase].join())
  }

  retrieveCollectionLockStatus(collection, to) {
    return this.retrieveCollectionUseCaseLockStatus(collection, to, ALL)
  }

  retrieveGlobalLockStatus(to) {
    return this.retrieveCollectionLockStatus(ALL_COLLECTIONS, to)
  }

  retrieveCollectionUseCaseLockStatusOneCall(collection, to, useCase) {
    return (
      this.retrieveCollectionUseCaseLockStatus(collection, to, useCase) ||
      (useCase !== ALL && this.retrieveCollectionUseCaseLockStatus(ALL_COLLECTIONS, to, useCase))
    )
  }

  retrieveLocalHash(...args) {
    return ethers.solidityPackedKeccak256(["address", "address", "uint256"], args)
  }

  retrieveGlobalHash(...args) {
    return ethers.solidityPackedKeccak256(["address", "address", "address", "uint256"], args)
  }

  retrieveDelegationAddresses(delegator, collection, useCase) {
    return this.find({ delegator, collection, useCase }).map(({ to }) => to)
  }

  retrieveDelegators(to, collection, useCase) {
    return this.find({ to, collection, useCase }).map((d) => d.delegator)
  }

  retrieveDelegatorStatusOfDelegation(...args) {
    return this.retrieveDelegationAddresses(...args).length > 0
  }

  retrieveDelegationAddressStatusOfDelegation(...args) {
    return this.retrieveDelegators(...args).length > 0
  }

  retrieveGlobalStatusOfDelegation(delegator, collection, to, useCase) {
    return this.find({ delegator, collection, to, useCase }).length > 0
  }

  retrieveTokenStatus(delegator, collection, to, useCase, tokenId) {
    const wanted = { delegator, collection, to, useCase, tokenId }
    return this.find({ ...wanted, allTokens: false }).length > 0
  }

  retrieveSubDelegationStatus(delegator, collection, to) {
    return this.retrieveGlobalStatusOfDelegation(delegator, collection, to, SUB_DELEGATION)
  }

  checkConsolidationStatus(wallet1, wallet2, collection) {
    const registered = (from, to) =>
      [collection, ALL_COLLECTIONS].some((where) =>
        this.retrieveGlobalStatusOfDelegation(from, where, to, CONSOLIDATION)
      )
    return registered(wallet1, wallet2) && registered(wallet2, wallet1)
  }

  // Delegations of one batch have the same date, so there can be more than one most recent address
  mostRecent(delegations, side) {
    const last = Math.max(...delegations.map(({ registered }) => registered))
    const found = delegations.filter(({ registered }) => registered === last)
    return found.length ? found.map((d) => d[side]) : [ethers.ZeroAddress]
  }

  retrieveMostRecentDelegation(delegator, collection, useCase) {
    const delegations = this.find({ delegator, collection, useCase })
    return new AnyOf(this.mostRecent(delegations, "to"))
  }

  retrieveMostRecentDelegator(to, collection, useCase) {
    const delegations = this.find({ to, collection, useCase })
    return new AnyOf(this.mostRecent(delegations, "delegator"))
  }

  retrieveStatusOfMostRecentDelegation(delegator, collection, to, useCase) {
    const delegations = this.find({ delegator, collection, useCase })
    const recent = this.mostRecent(delegations, "to")
    return new AnyOf(recent.map((address) => address === to))
  }

  activeOn(date, delegations, side) {
    return delegations.map((d) => (d.expiry > date ? d[side] : ethers.ZeroAddress))
  }

  retrieveActiveDelegations(delegator, collection, date, useCase) {
    const delegations = this.find({ delegator, collection, useCase })
    return this.activeOn(date, delegations, "to")
  }

  retrieveActiveDelegators(to, collection, date, useCase) {
    const delegations = this.find({ to, collection, useCase })
    return this.activeOn(date, delegations, "delegator")
  }

  retrieveStatusOfActiveDelegator(delegator, collection, to, date, useCase) {
    return this.retrieveActiveDelegators(to, collection, date, useCase).includes(delegator)
  }

  columns(delegations, side) {
    return [
      delegations.map((d) => d[side]),
      delegations.map((d) => d.expiry),
      delegations.map((d) => d.allTokens),
      delegations.map((d) => d.tokenId),
    ]
  }

  retrieveDelegationAddressesTokensIDsandExpiredDates(delegator, collection, useCase) {
    return this.columns(this.find({ delegator, collection, useCase }), "to")
  }

  retrieveDelegatorsTokensIDsandExpiredDates(to, collection, useCase) {
    return this.columns(this.find({ to, collection, useCase }), "delegator")
  }
}

module.exports = { RegistryModel, AnyOf }
