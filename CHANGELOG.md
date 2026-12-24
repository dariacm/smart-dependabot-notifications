# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-24

### Changed
- Fail when neither `reviewers` nor `team-reviewers` is provided
- Post the comment even when reviewers are already requested
- `reviewers-added` only counts reviewers that were successfully requested

### Fixed
- One invalid reviewer no longer prevents the others from being requested or the comment from being posted
- Check all pull request comments for duplicates, not just the first 30

## [1.0.1] - 2026-12-23

### Security
- Upgrade `@actions/core` and `@actions/github` to resolve vulnerabilities in `undici` and `@fastify/busboy`

### Changed
- Document that `team-reviewers` requires a bot token

## [1.0.0] - 2026-01-30

### Added
- Initial release of Smart Dependabot Notifications
- Automatic reviewer assignment when dependabot PRs fail checks
- Support for both individual reviewers and team reviewers
- Customizable comment message
- Duplicate prevention for both reviewers and comments
- Comprehensive README with examples and usage instructions
