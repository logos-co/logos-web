---
title: 'Testnet FAQs | Logos'
description: 'Frequently asked questions about the Logos Testnet — what it is, its purpose, and how to take part.'
heading: 'Logos Testnet v0.4 FAQs'
---

## What is Logos Testnet?

The Logos Testnet is an early, experimental development environment designed for early stage testing of the Logos technology stack. It brings together components including Logos Messaging, Logos Storage, and Logos Blockchain modules into a unified modular system. Logos Testnet v0.4 builds on the previous releases, introducing a transactional actor model for the Logos Execution Zone (LEZ), atomic deposits from the base layer into the LEZ, self-healing group chats, and Bitcoin and Zcash wallets and nodes in Basecamp, alongside continuous improvements across the modules.

The environment allows developers and node operators to run nodes, interact with the backend infrastructure, and experiment with how the different modules of the Logos tech stack operate together under real network conditions.

This release continues to focus primarily on backend functionality, architectural validation and module integration rather than polished UX or production-level stability.

## How do I get started?

Basecamp is one of the ways to run the Logos stack. It is open-source software providing a runtime environment in which the Logos modules run together on your own machine.

Basecamp is available at [logos.co/basecamp](/basecamp). The modules are also available individually in the Logos GitHub repositories and can be run from the command line or built from source.

If you want to run a node and contribute capacity to the network, refer to the [node operator guide](https://docs.logos.co/run-a-node).

## What is the purpose of this testnet?

Testnet v0.4 continues to focus on backend validation and module integration across the Logos tech stack. It is designed to stress-test infrastructure, expose APIs, and verify how the different protocols interact under real network conditions.

It allows developers and node operators to explore the stack's capabilities hands-on, including building applications using the new LEZ programming model and experimenting with public and private execution, decentralised messaging and storage.

## Is the Logos Testnet open source?

Yes, the software components used in the Logos tech stack are released under the MIT License and Apache License 2.0 which cover the use and distribution of the relevant software components. The source code is publicly available in the Logos GitHub repositories.

## Is this a real environment?

Yes. Testnet v0.4 runs a functioning experimental network where messages are routed between participants, files are processed through testnet storage components, and programs can execute.

Although improvements have been made to message recovery, group chat consistency and chat persistence, the environment remains experimental, with no guarantees regarding performance, persistence or reliability. Messages and other data may be delayed, lost or become unavailable.

The Logos Blockchain component runs strictly in a testnet environment.

## Is this blockchain?

No. The blockchain is only one component of the broader Logos modular stack. The stack consists of several modules:

- **Logos Blockchain** - a scalable layer for trustless agreements designed for sovereignty, modularity, and privacy-preserving infrastructure. Execution zones, including the Logos Execution Zone (LEZ) and Logos SQL, run on top of it.
- **Logos Storage** - a decentralised storage system designed to provide censorship resistance and durable data availability.
- **Logos Messaging** - a peer-to-peer communication layer enabling private and censorship-resistant interactions between network participants.
- **Logos Core** - the runtime environment and modular SDK for developers to build, integrate and run decentralised, peer-to-peer applications and modules locally.

## Is this mainnet?

No. It's not a production network, mainnet preview or launch. It doesn't represent final or long-term design, and components may change significantly during ongoing development.

The integration of wallets and nodes for external blockchain networks in Basecamp does not change the testnet status of Logos Blockchain.

## What are testnet tokens?

Testnet tokens exist only for testing blockchain-specific features (e.g., submitting transactions) within the Logos Blockchain testnet environment.

They have no value, aren't transferable outside the testnet, redeemable or convertible, and confer no rights to future benefits.

For further details see the [Logos Blockchain Testnet (v0.4) Terms & Conditions](/testnet-terms-and-conditions).

## How do I obtain testnet tokens?

Testnet tokens are obtained by performing computational work on the Logos Blockchain testnet. This can be done through Basecamp or by running a node from the command line.

A web-based faucet has been used to distribute testnet tokens in earlier releases and may be available from time to time.

Obtaining testnet tokens creates no entitlement, expectation or claim to anything of value, now or in the future, including where you have expended computational resources to obtain them.

## Do I need testnet tokens to participate?

No. You can explore most components without interacting with the Logos Blockchain testnet, though blockchain-specific testing will be limited without them.

If you choose to obtain or use testnet tokens, please refer to the [Logos Blockchain Testnet (v0.4) Terms & Conditions](/testnet-terms-and-conditions) which govern blockchain-specific testing activity.

## Is the testnet secure?

No. The Logos Testnet remains experimental and under active development. It may contain bugs, vulnerabilities or other defects and may be subject to malicious attacks or interference by third parties.

Such events may result in, among other things, excessive network or computational load, disruption, malfunction or damage to hardware, software or systems used in connection with participation.

Do not use sensitive data, real assets, anything of value or critical infrastructure when testing the Logos stack in this environment. Participation is at your own risk.

## Can I build on the testnet?

Yes, the testnet is designed to be built upon by developers interested in experimenting with the Logos modular stack.

Testnet v0.4 introduces a transactional actor model for the LEZ, enabling programs to compose atomically and exchange messages asynchronously across public and private execution. This is a breaking change, and programs written for Testnet v0.3 will need to be updated.

Logos SQL also allows developers to build database-backed applications using standard SQL.

Refer to the [official developer documentation](https://docs.logos.co/build-an-app) and the [LEZ documentation](https://docs.logos.co/lez) for guidance on getting started.

## Where can I report issues or bugs?

Issue reporting channels will be shared alongside the developer documentation. This will likely include the relevant GitHub repositories and community channels (e.g. Discord) where developers can report bugs, submit issues, and discuss technical questions.

## What about entitlements, expectations, rights or benefits for participating?

Participation creates no entitlements, expectations, rights to future tokens/benefits, or other claims.

The testnet is provided "as is" with no warranties and you use it at your own risk. It does not form any broader contractual obligations beyond applicable terms.

## Is any service provided with the Logos testnet?

No service is provided; the testnet consists of experimental open-source software that you run locally on your own hardware.

You're fully responsible for setup, operation, and risks in this developer-oriented environment.

Some testnet functionality depends on the infrastructure we operate for the purposes of the testnet, which may be modified, limited or withdrawn at any time.
