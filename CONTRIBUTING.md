# Contributing to NFTDelegation

:+1::tada: Welcome! and thanks for taking the time to contribute! :tada::+1:

The following is a set of guidelines for contributing to the project, hosted at [NFTDelegation](https://github.com/6529-Collections/nftdelegation). These are mostly guidelines, not rules. Use your best judgment, and feel free to propose changes using pull requests.


## Contributing inference

Discuss the change in an issue first. Start with
[`Documentation/Sample_Test_Cases.md`](Documentation/Sample_Test_Cases.md).

### Trace an expiring delegation in the tests

Pick one documented delegation and find the closest case in [the contract
tests](hardhat/test/NFTD.test.js). Use fictional parties and a local clock. Record the
result before, at and after expiry. Repeat with the same scope and an earlier
revocation.

For each case, cite the source of the expected result. Where the description is
ambiguous, show the two readings and which one the test exercises. Keep real wallets,
transactions and deployments out of the exercise.

You can give an AI agent this starting prompt.

> Check whether a delegation has the documented effect at the expiry boundary. Identify
> the relevant source and one counterexample to try. Give me a plan, the expected result
> and what remains unverified. Use only public material. Do not post, push or take any
> live action.

Check each suggestion yourself. Share one reproducible example with the revision you
checked and what you ruled out. Combine duplicate findings before submitting a report.
Keep private data and security concerns out of public reports.

## Code of Conduct

Let's respect everyone participating to this project and promote a harassment-free experience for everyone. NFTDelegation is governed by the following [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## Getting Started

When contributing to the nftdelegation repository, please first discuss the change you wish to make via an issue.

## Issues

Issues should be used to report bugs, suggest a fix, propose a new feature, or to discuss potential changes.

## Pull Requests

In general, each PR should:

- Address a single concern in the least number of changed lines as possible
- Add or update tests for fixed or changed functionality
- Address whitespace/style issues in standalone PRs, not combined with other changes

For changes that address core functionality, or would require breaking changes, it's best to open an issue to discuss your proposal first.

## Maintainers

Maintainers actively support the project, have admin access to the repo, and review issues and pull requests.

- [skyn3t2030](https://github.com/skyn3t2030)

## Contributors

- [brookr](https://github.com/brookr)
- [rookmate](https://github.com/rookmate)
- [omnus](https://github.com/omnus)
- [CookedCookee](https://github.com/CookedCookee)
- [0xwurdig](https://github.com/0xwurdig)
- [skyn3t2030](https://github.com/skyn3t2030)

## Consumers
Placeholder for other users who are building off the project to create their own project(s)
