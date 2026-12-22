# Changelog

All notable changes to this project will be documented in this file. Releases are managed by [release-please](https://github.com/googleapis/release-please) from Conventional Commit messages.

## [0.14.2](https://github.com/Scetrov/frontier-flow/compare/v0.14.1...v0.14.2) (2026-12-22)


### Bug Fixes

* **deps:** patch Vite security vulnerability ([#184](https://github.com/Scetrov/frontier-flow/issues/184)) ([caa9421](https://github.com/Scetrov/frontier-flow/commit/caa9421893d8adce6055a23c18f88904194debd8))

## [0.14.1](https://github.com/Scetrov/frontier-flow/compare/v0.14.0...v0.14.1) (2026-12-16)


### Bug Fixes

* **deps:** patch semver ReDoS vulnerability ([#182](https://github.com/Scetrov/frontier-flow/issues/182)) ([64a3098](https://github.com/Scetrov/frontier-flow/commit/64a30982f16213aca953d10d0c1aa9757e1f9d60))

## [0.14.0](https://github.com/Scetrov/frontier-flow/compare/v0.13.6...v0.14.0) (2026-12-09)


### Features

* **ui:** switch Disket Mono typography to Confinium Mono ([#178](https://github.com/Scetrov/frontier-flow/issues/178)) ([6c0d6cc](https://github.com/Scetrov/frontier-flow/commit/6c0d6ccd94038626d623f65cc4c608fe2846c621))

## [0.13.6](https://github.com/Scetrov/frontier-flow/compare/v0.13.5...v0.13.6) (2026-12-07)


### Bug Fixes

* verify World references against the final v0 manifest ([#175](https://github.com/Scetrov/frontier-flow/issues/175)) ([b9ccdac](https://github.com/Scetrov/frontier-flow/commit/b9ccdac92051fd29ff76cd89da497b40310897aa))

## [0.13.5](https://github.com/Scetrov/frontier-flow/compare/v0.13.4...v0.13.5) (2026-11-25)


### Bug Fixes

* **ci:** authenticate real WASM dependency fetches ([#164](https://github.com/Scetrov/frontier-flow/issues/164)) ([ab4c2d9](https://github.com/Scetrov/frontier-flow/commit/ab4c2d9552c81270b794233e0339e63fb506e695))

## [0.13.4](https://github.com/Scetrov/frontier-flow/compare/v0.13.3...v0.13.4) (2026-10-26)


### Bug Fixes

* **deps:** remediate seven OSV vulnerabilities ([#149](https://github.com/Scetrov/frontier-flow/issues/149)) ([b77a438](https://github.com/Scetrov/frontier-flow/commit/b77a43864fb6db23103f6da0ae43463fa24f6f54))

## [0.13.3](https://github.com/Scetrov/frontier-flow/compare/v0.13.2...v0.13.3) (2026-10-21)


### Bug Fixes

* **deps:** bump vite override to 8.1.6 to patch launch-editor vulns ([#147](https://github.com/Scetrov/frontier-flow/issues/147)) ([d3ae62e](https://github.com/Scetrov/frontier-flow/commit/d3ae62e7437d73236ccabd1e0d44d388a50d83ef))

## [0.13.2](https://github.com/Scetrov/frontier-flow/compare/v0.13.1...v0.13.2) (2026-10-20)


### Bug Fixes

* **world-api:** request complete tribe and ship collections ([#143](https://github.com/Scetrov/frontier-flow/issues/143)) ([763a53a](https://github.com/Scetrov/frontier-flow/commit/763a53ac90f0cb0ff20d2ee74769d458e478bdbe))

## [0.13.1](https://github.com/Scetrov/frontier-flow/compare/v0.13.0...v0.13.1) (2026-10-18)


### Bug Fixes

* **world-package:** repin stillness and utopia to the live lineages ([#141](https://github.com/Scetrov/frontier-flow/issues/141)) ([ec824fe](https://github.com/Scetrov/frontier-flow/commit/ec824fe37b44a5865f37376e1bfa535585710b9f)), closes [#136](https://github.com/Scetrov/frontier-flow/issues/136)

## [0.13.0](https://github.com/Scetrov/frontier-flow/compare/v0.12.2...v0.13.0) (2026-10-18)


### Features

* **onboarding:** adopt a shared extension from a link ([#137](https://github.com/Scetrov/frontier-flow/issues/137)) ([605f88d](https://github.com/Scetrov/frontier-flow/commit/605f88dce6aba0d8d0896cba7af1cfc347d390a8))

## [0.12.2](https://github.com/Scetrov/frontier-flow/compare/v0.12.1...v0.12.2) (2026-10-14)


### Bug Fixes

* **github-auth:** enforce callback origin allowlist ([#131](https://github.com/Scetrov/frontier-flow/issues/131)) ([9664e0b](https://github.com/Scetrov/frontier-flow/commit/9664e0bfa6fcf47cf2d9ad2c5c2fe6a939e9d0e1))

## [0.12.1](https://github.com/Scetrov/frontier-flow/compare/v0.12.0...v0.12.1) (2026-10-14)


### Bug Fixes

* **deploy-cache:** repair synthetic root package resolution ([#127](https://github.com/Scetrov/frontier-flow/issues/127)) ([f866277](https://github.com/Scetrov/frontier-flow/commit/f8662770f9ead2a4a8275177d6e105df576f93e9))

## [0.12.0](https://github.com/Scetrov/frontier-flow/compare/v0.11.16...v0.12.0) (2026-10-07)


### Features

* **sui:** migrate maintained JSON-RPC operations to gRPC ([#120](https://github.com/Scetrov/frontier-flow/issues/120)) ([20df70a](https://github.com/Scetrov/frontier-flow/commit/20df70a1054f0085bcd39be62e2f3a502327f1db))


### Bug Fixes

* restore World API connectivity and recoverable lookups ([#124](https://github.com/Scetrov/frontier-flow/issues/124)) ([6f1bacd](https://github.com/Scetrov/frontier-flow/commit/6f1bacd10789f99d976fc1adda75677b8efe9b58))
* **security:** remediate reviewed main Semgrep findings ([#123](https://github.com/Scetrov/frontier-flow/issues/123)) ([e8536f9](https://github.com/Scetrov/frontier-flow/commit/e8536f945fdb3619ff7e3cc2ffdd693fa169eaf6))
* **security:** remediate source-map-js advisory ([#122](https://github.com/Scetrov/frontier-flow/issues/122)) ([30c9435](https://github.com/Scetrov/frontier-flow/commit/30c9435007ae47a9ecaa9ee819678037f557e211))

## [0.11.16](https://github.com/Scetrov/frontier-flow/compare/v0.11.15...v0.11.16) (2026-09-30)


### Bug Fixes

* **deps:** remediate fast-uri OSV advisories ([#116](https://github.com/Scetrov/frontier-flow/issues/116)) ([a1a838b](https://github.com/Scetrov/frontier-flow/commit/a1a838b7a1d148ae55df9570bb926354c61d3ca2))

## [0.11.15](https://github.com/Scetrov/frontier-flow/compare/v0.11.14...v0.11.15) (2026-09-09)


### Bug Fixes

* **deps:** update js-yaml for GHSA-2883 ([#109](https://github.com/Scetrov/frontier-flow/issues/109)) ([441f2ea](https://github.com/Scetrov/frontier-flow/commit/441f2eadc433019f036aece23e4be8c2ff017e50))

## [0.11.14](https://github.com/Scetrov/frontier-flow/compare/v0.11.13...v0.11.14) (2026-09-07)


### Bug Fixes

* **deps:** patch fast-uri vulnerabilities ([#102](https://github.com/Scetrov/frontier-flow/issues/102)) ([9e7b3a4](https://github.com/Scetrov/frontier-flow/commit/9e7b3a42a641359d290d5dcad5a12ba80067c392))

## [0.11.13](https://github.com/Scetrov/frontier-flow/compare/v0.11.12...v0.11.13) (2026-09-01)


### Bug Fixes

* **deps:** update nanoid ([#97](https://github.com/Scetrov/frontier-flow/issues/97)) ([5d29222](https://github.com/Scetrov/frontier-flow/commit/5d292229f8edcbb97fa24b8acbc41a2b1ac90859))

## [0.11.12](https://github.com/Scetrov/frontier-flow/compare/v0.11.11...v0.11.12) (2026-09-01)


### Bug Fixes

* **deps:** consolidate Dependabot updates ([#95](https://github.com/Scetrov/frontier-flow/issues/95)) ([b80dae6](https://github.com/Scetrov/frontier-flow/commit/b80dae60f924d2adcbe3e48069f0cd5d6fc6e14b))

## [0.11.11](https://github.com/Scetrov/frontier-flow/compare/v0.11.10...v0.11.11) (2026-08-09)


### Bug Fixes

* **deps:** remediate OSV vulnerabilities ([#85](https://github.com/Scetrov/frontier-flow/issues/85)) ([e6f13c2](https://github.com/Scetrov/frontier-flow/commit/e6f13c26a86a0feb359061480dd176e141a115a9))

## [0.11.10](https://github.com/Scetrov/frontier-flow/compare/v0.11.9...v0.11.10) (2026-08-08)


### Bug Fixes

* **deps:** upgrade fast-uri to 3.1.5 ([#83](https://github.com/Scetrov/frontier-flow/issues/83)) ([c52265e](https://github.com/Scetrov/frontier-flow/commit/c52265ef2785d292a7538b0eb54fbc9d2320b252))

## [0.11.9](https://github.com/Scetrov/frontier-flow/compare/v0.11.8...v0.11.9) (2026-07-29)


### Bug Fixes

* **deps:** patch reported vulnerabilities ([#78](https://github.com/Scetrov/frontier-flow/issues/78)) ([db1b1b8](https://github.com/Scetrov/frontier-flow/commit/db1b1b88c1e970d1cdb234563902f6f14b9de08d))

## [0.11.8](https://github.com/Scetrov/frontier-flow/compare/v0.11.7...v0.11.8) (2026-07-26)


### Bug Fixes

* harden world package references ([#71](https://github.com/Scetrov/frontier-flow/issues/71)) ([eb098e8](https://github.com/Scetrov/frontier-flow/commit/eb098e87b016abbd40f0874fd26e9f684a7c7fe1))

## [0.11.7](https://github.com/Scetrov/frontier-flow/compare/v0.11.6...v0.11.7) (2026-07-25)


### Bug Fixes

* **openssf:** complete Passing badge proposal ([#67](https://github.com/Scetrov/frontier-flow/issues/67)) ([154b8b9](https://github.com/Scetrov/frontier-flow/commit/154b8b9bc5daaf4bd8042c0334ff39dfc4f8bf93))

## [0.11.6](https://github.com/Scetrov/frontier-flow/compare/v0.11.5...v0.11.6) (2026-07-25)


### Bug Fixes

* **security:** harden dependency controls ([#64](https://github.com/Scetrov/frontier-flow/issues/64)) ([105b7d5](https://github.com/Scetrov/frontier-flow/commit/105b7d5313f6abbae4f5e20d5da3bb3e6bf7fcb4))

## [0.11.5](https://github.com/Scetrov/frontier-flow/compare/v0.11.4...v0.11.5) (2026-07-22)


### Bug Fixes

* **deps:** retain Dependabot Bun updates ([#57](https://github.com/Scetrov/frontier-flow/issues/57)) ([942df14](https://github.com/Scetrov/frontier-flow/commit/942df141a04d58e834ce243b2b451e451d9c3dc7))

## [0.11.4](https://github.com/Scetrov/frontier-flow/compare/v0.11.3...v0.11.4) (2026-07-22)


### Bug Fixes

* **security:** harden repository controls ([#55](https://github.com/Scetrov/frontier-flow/issues/55)) ([1afd25e](https://github.com/Scetrov/frontier-flow/commit/1afd25e84688f317b94857144da5c57d8db000a4))

## [0.11.3](https://github.com/Scetrov/frontier-flow/compare/v0.11.2...v0.11.3) (2026-07-22)


### Bug Fixes

* **ci:** scope scorecard permissions ([#53](https://github.com/Scetrov/frontier-flow/issues/53)) ([c58e4d8](https://github.com/Scetrov/frontier-flow/commit/c58e4d887125a51d348ccc9469cb91adc8348741))

## [0.11.2](https://github.com/Scetrov/frontier-flow/compare/v0.11.1...v0.11.2) (2026-05-09)


### Bug Fixes

* **ci:** skip frozen-lockfile for dependabot PRs and auto-commit lockfile ([#40](https://github.com/Scetrov/frontier-flow/issues/40)) ([9e37989](https://github.com/Scetrov/frontier-flow/commit/9e379899f966fef4d850f6c3b8d052f8a17f9f3c))

## [0.11.1](https://github.com/Scetrov/frontier-flow/compare/v0.11.0...v0.11.1) (2026-04-29)


### Bug Fixes

* **canvas:** finish add-to-queue cleanup ([#37](https://github.com/Scetrov/frontier-flow/issues/37)) ([5e0ff53](https://github.com/Scetrov/frontier-flow/commit/5e0ff536c20b9b711b45aef767f0acb307240e47))

## [0.11.0](https://github.com/Scetrov/frontier-flow/compare/v0.10.0...v0.11.0) (2026-04-27)


### Features

* **github-auth:** add GitHub OAuth sign-in flow ([#33](https://github.com/Scetrov/frontier-flow/issues/33)) ([5aa7ff6](https://github.com/Scetrov/frontier-flow/commit/5aa7ff6a67696cd40207dbe781f195e8b6857bcd))

## [0.10.0](https://github.com/Scetrov/frontier-flow/compare/v0.9.10...v0.10.0) (2026-04-25)


### Features

* lower right CTA update ([#31](https://github.com/Scetrov/frontier-flow/issues/31)) ([4eecb2d](https://github.com/Scetrov/frontier-flow/commit/4eecb2d248fb38a1f35a5832d0945875e042eaad))

## [0.9.10](https://github.com/Scetrov/frontier-flow/compare/v0.9.9...v0.9.10) (2026-04-02)


### Bug Fixes

* harden deploy-grade publishing and snapshot tooling ([#27](https://github.com/Scetrov/frontier-flow/issues/27)) ([c2f71a6](https://github.com/Scetrov/frontier-flow/commit/c2f71a66e2041d36915829610822b3f7a5d644af))

## [0.9.9](https://github.com/Scetrov/frontier-flow/compare/v0.9.8...v0.9.9) (2026-04-02)


### Bug Fixes

* refresh deploy-grade dependency cache ([#25](https://github.com/Scetrov/frontier-flow/issues/25)) ([712b090](https://github.com/Scetrov/frontier-flow/commit/712b090a49ffad16e2575ac1be19e0cc8217ef6f))

### [0.9.8](https://github.com/Scetrov/frontier-flow/compare/v0.9.7...v0.9.8) (2026-03-31)

### [0.9.7](https://github.com/Scetrov/frontier-flow/compare/v0.9.6...v0.9.7) (2026-03-31)

### [0.9.6](https://github.com/Scetrov/frontier-flow/compare/v0.9.5...v0.9.6) (2026-03-30)

### [0.9.5](https://github.com/Scetrov/frontier-flow/compare/v0.9.4...v0.9.5) (2026-03-30)

### [0.9.4](https://github.com/Scetrov/frontier-flow/compare/v0.9.2...v0.9.4) (2026-03-30)


### Features

* **simulation:** add turret simulation workflow and supporting fixes ([#22](https://github.com/Scetrov/frontier-flow/issues/22)) ([3affa2b](https://github.com/Scetrov/frontier-flow/commit/3affa2b4e507388e9e22b09cb029b404691189a9))

### [0.9.3](https://github.com/Scetrov/frontier-flow/compare/v0.9.2...v0.9.3) (2026-03-30)


### Features

* **simulation:** add turret simulation workflow and supporting fixes ([#22](https://github.com/Scetrov/frontier-flow/issues/22)) ([3affa2b](https://github.com/Scetrov/frontier-flow/commit/3affa2b4e507388e9e22b09cb029b404691189a9))

### [0.9.2](https://github.com/Scetrov/frontier-flow/compare/v0.9.1...v0.9.2) (2026-03-29)

### [0.9.1](https://github.com/Scetrov/frontier-flow/compare/v0.9.0...v0.9.1) (2026-03-29)

## [0.9.0](https://github.com/Scetrov/frontier-flow/compare/v0.7.0...v0.9.0) (2026-03-29)

> [!NOTE]
> Hackathon Feature Complete: This release includes the full implementation the end to end build - deploy - authorize loop. Remaining work is focused on polish, testing, and documentation.

### 0.9.0. Features

- add visual designer tutorial ([#18](https://github.com/Scetrov/frontier-flow/issues/18)) ([9ba44ae](https://github.com/Scetrov/frontier-flow/commit/9ba44ae6c85ec0d591ce846b6bbc77c8c59357eb))

## [0.8.0](https://github.com/Scetrov/frontier-flow/compare/v0.7.0...v0.8.0) (2026-03-29)

### 0.8.0. Features

- add visual designer tutorial ([#18](https://github.com/Scetrov/frontier-flow/issues/18)) ([9ba44ae](https://github.com/Scetrov/frontier-flow/commit/9ba44ae6c85ec0d591ce846b6bbc77c8c59357eb))

## [0.7.0](https://github.com/Scetrov/frontier-flow/compare/v0.5.1...v0.7.0) (2026-03-28)

### 0.7.0. Features

- add deploy-grade dependency resolution ([#15](https://github.com/Scetrov/frontier-flow/issues/15)) ([ef6296f](https://github.com/Scetrov/frontier-flow/commit/ef6296f90d223f1d4e72873b6fa2fb784a379e54))

### 0.7.0. Bug Fixes

- clamp UI to fix Grim issue ([be57540](https://github.com/Scetrov/frontier-flow/commit/be5754046a7c62049b91bcf2093ef28dc41e3969))
- text for warnings ([807d484](https://github.com/Scetrov/frontier-flow/commit/807d484638209d4717e08f82b7e9cb0d90ceb4ba))

## [0.6.0](https://github.com/Scetrov/frontier-flow/compare/v0.5.1...v0.6.0) (2026-03-27)

### 0.6.0. Features

- add deploy-grade dependency resolution ([#15](https://github.com/Scetrov/frontier-flow/issues/15)) ([ef6296f](https://github.com/Scetrov/frontier-flow/commit/ef6296f90d223f1d4e72873b6fa2fb784a379e54))

### 0.6.0. Bug Fixes

- text for warnings ([807d484](https://github.com/Scetrov/frontier-flow/commit/807d484638209d4717e08f82b7e9cb0d90ceb4ba))

### [0.5.1](https://github.com/Scetrov/frontier-flow/compare/v0.5.0...v0.5.1) (2026-03-22)

### 0.5.1. Bug Fixes

- switch port to deconflict with efctl ([f712f89](https://github.com/Scetrov/frontier-flow/commit/f712f8926b9abe11c3d3d7c29a44bc3672c5d5c8))

## [0.5.0](https://github.com/Scetrov/frontier-flow/compare/v0.4.1...v0.5.0) (2026-03-22)

### 0.5.0. Bug Fixes

- NODE 24 ([7dbab66](https://github.com/Scetrov/frontier-flow/commit/7dbab66b2ae24b05a207eb565df03af70ae6dcc9))
- security e-mail ([2cd7b55](https://github.com/Scetrov/frontier-flow/commit/2cd7b5587c408601af4d562edd22709af6b5ee9d))

### [0.4.1](https://github.com/Scetrov/frontier-flow/compare/v0.3.0...v0.4.1) (2026-03-21)

## [0.4.0](https://github.com/Scetrov/frontier-flow/compare/v0.3.0...v0.4.0) (2026-03-21)

## [0.3.0](https://github.com/Scetrov/frontier-flow/compare/v0.2.0...v0.3.0) (2026-03-20)

### 0.3.0. Features

- implement graph editor QoL improvements ([#8](https://github.com/Scetrov/frontier-flow/issues/8)) ([00df708](https://github.com/Scetrov/frontier-flow/commit/00df708b84eee29407629ae34c0ae3061936a2f7))

## 0.2.0 (2026-03-19)

### 0.2.0. Features

- add contract-aligned node palette and kitchen sink preview ([#1](https://github.com/Scetrov/frontier-flow/issues/1)) ([a1b5299](https://github.com/Scetrov/frontier-flow/commit/a1b5299c701b1874cba138991d2bf225c4a021d7))
- add WASM compile pipeline UI and docs ([#5](https://github.com/Scetrov/frontier-flow/issues/5)) ([416e790](https://github.com/Scetrov/frontier-flow/commit/416e7907d2dc6b6394d3137b757de754df8a1dc5))
- **specs/004:** implement ReactFlow canvas nodes, socket types, node components, and tests ([88c3845](https://github.com/Scetrov/frontier-flow/commit/88c38450b43e4b7fd3fd06cdae49c9326e05b72a))

### 0.2.0. Bug Fixes

- base url ([706b7cd](https://github.com/Scetrov/frontier-flow/commit/706b7cd851a09592ccf05c4b3326c15cef6b3218))
- tidy up persistence ([f7ccb24](https://github.com/Scetrov/frontier-flow/commit/f7ccb243de25a6e9ff08cc9894d5f7a5a1e057ed))

## 0.1.0 (2026-03-19)

### 0.1.0. Features

- add contract-aligned node palette and kitchen sink preview ([#1](https://github.com/Scetrov/frontier-flow/issues/1)) ([a1b5299](https://github.com/Scetrov/frontier-flow/commit/a1b5299c701b1874cba138991d2bf225c4a021d7))
- add WASM compile pipeline UI and docs ([#5](https://github.com/Scetrov/frontier-flow/issues/5)) ([416e790](https://github.com/Scetrov/frontier-flow/commit/416e7907d2dc6b6394d3137b757de754df8a1dc5))
- **specs/004:** implement ReactFlow canvas nodes, socket types, node components, and tests ([88c3845](https://github.com/Scetrov/frontier-flow/commit/88c38450b43e4b7fd3fd06cdae49c9326e05b72a))

### 0.1.0. Bug Fixes

- base url ([706b7cd](https://github.com/Scetrov/frontier-flow/commit/706b7cd851a09592ccf05c4b3326c15cef6b3218))
- tidy up persistence ([f7ccb24](https://github.com/Scetrov/frontier-flow/commit/f7ccb243de25a6e9ff08cc9894d5f7a5a1e057ed))

## 0.0.0 (2026-03-19)

### 0.0.0. Features

- add contract-aligned node palette and kitchen sink preview ([#1](https://github.com/Scetrov/frontier-flow/issues/1)) ([a1b5299](https://github.com/Scetrov/frontier-flow/commit/a1b5299c701b1874cba138991d2bf225c4a021d7))
- add WASM compile pipeline UI and docs ([#5](https://github.com/Scetrov/frontier-flow/issues/5)) ([416e790](https://github.com/Scetrov/frontier-flow/commit/416e7907d2dc6b6394d3137b757de754df8a1dc5))
- **specs/004:** implement ReactFlow canvas nodes, socket types, node components, and tests ([88c3845](https://github.com/Scetrov/frontier-flow/commit/88c38450b43e4b7fd3fd06cdae49c9326e05b72a))

### 0.0.0. Bug Fixes

- base url ([706b7cd](https://github.com/Scetrov/frontier-flow/commit/706b7cd851a09592ccf05c4b3326c15cef6b3218))
