# Contributing to NFTDelegation

You can help by reporting a bug, improving the documentation or proposing a
change to [NFTDelegation](https://github.com/6529-Collections/nftdelegation).
Use your judgment when applying these guidelines.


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

Respect other contributors and follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Getting Started

Discuss your proposal in an issue before opening a pull request, especially
for changes to core functionality or compatibility. Report sensitive findings
through a confidential channel as described under [Issues](#issues).

Read the [quickstart](Documentation/Sample_Test_Cases.md) and run the [test suites](Documentation/Testing.md).
Keep the [rule map](Documentation/Architecture.md) in sync with Solidity tests. For a registry change,
review both source copies, interfaces, examples and compatibility snapshot together. Describe the
checks you ran and any gaps in the pull request. A source change cannot update a deployed instance.

## Issues

For a public bug report, include the network, contract address, block number,
call, expected result and observed result. Use a local example if the original
call contains sensitive information.

For sensitive findings, contact a [maintainer](#maintainers) privately to arrange
a reporting channel. Keep details out of public issues and pull requests.
Never share wallet secrets or provider credentials.

## Check the writing

Every pull request runs [6529 Writer v0.10.2](https://github.com/6529-Collections/6529-writer/tree/v0.10.2)
on all Markdown files. The [configuration](.6529-writer.json) assigns a voice
to each path. The default is technical.

With Python 3.12, pip and Git, run these commands from the repository root.

```sh
python -m pip install "git+https://github.com/6529-Collections/6529-writer@c4367d585cea663be630b97356a8654455a3b3ab"
6529-writer check --config .6529-writer.json
python tools/check_docs.py
```

Strict findings fail the writing check. Review each advisory in context.
Keep contract terms and names accurate. The last command checks links and
the mapping between documented rules and Solidity tests.

## Pull Requests

- Keep each pull request focused on one change.
- Add or update tests when you fix a bug or change behaviour.
- Submit unrelated formatting changes separately.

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

See the [integration guide](Documentation/Integrators.md) for independent applications.
