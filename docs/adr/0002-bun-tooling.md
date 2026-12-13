# ADR 0002 — JS tooling: Bun

Status: accepted
Date: 2026-12-13

## Context

The mobile/web app is React Native + react-native-web. We need a JS package manager and task runner.

## Decision

Use **Bun** as the package manager and script runner for the JS workspace. Node remains available for tooling that requires it (Expo/Metro).

## Reasons

- Fast installs, built-in test runner and bundler.
- Single toolchain for install + run + test.
- Workspace support aligns with the monorepo.

## Consequences

- Some Expo/Metro tooling may still expect Node; verify per SDK version and fall back to Node only where required.
- CI must install Bun.
