# Changelog

All notable changes to this project will be documented in this file.

This project follows semantic versioning where practical.

## Unreleased

## 1.1.0 - 2026-12-10

- Added credits, inbound domains, batch submission, and rescheduling endpoints to the catalogue.
- Added removed recipient filter history and convenience access to credits and inbound domains.
- Added simulated API 1.16 compatibility tests while retaining the 1.12 default.
- Verified selected read-only calls against a live API 1.16 sandbox.
- Added an installable agent skill for using the SendPro/FlowMailer MCP server.

## 1.0.0 - 2026-05-20

- Declared the npm-installed MCP server stable for current read-only SendPro/FlowMailer use.
- Kept read-only mode enabled by default.
- Preserved current SendPro, Spotler SendPro, and legacy FlowMailer environment variable support.
- Merged safe Dependabot updates for GitHub Actions and Vitest.
- Grouped future Dependabot updates to reduce notification noise.

## 0.1.1 - 2026-05-20

- Prepared npm-first installation docs and npm badges.
- Added repository health documentation and OpenSSF Scorecard workflow.
- Fixed Scorecard publishing permissions.
- Updated package and MCP Registry metadata for npm publication.

## 0.1.0 - 2026-05-20

- Initial unofficial MCP server for Spotler SendPro / FlowMailer.
- Added OAuth2 client-credentials support.
- Added read-only mode that defaults to enabled.
- Added generic SendPro request tool and common convenience tools.
- Added MCP Registry metadata in `server.json`.
- Added GitHub Actions CI and repository health files.
- Added credential creation guidance with official SendPro API references.
