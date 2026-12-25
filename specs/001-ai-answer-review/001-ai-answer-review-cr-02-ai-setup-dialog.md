# Change Request CR-02: Show Managers How to Add an AI Key

**Changes feature**: [001-ai-answer-review](spec.md)

**Created**: 2026-12-25

**Status**: Agreed (2026-12-25)

**Input**: User description: "As i said earlier, we still let it run when no key provided. Add a dialog that allow manager to see add key"

## What Changes in the Original

The original was updated when this change request was agreed.

| Part of the original | Now | After this change |
|----------------------|-----|-------------------|
| FR-024 | Questions are accepted when no key is configured | Also when no provider, or an unknown one, is configured. The application always starts, and new settings work without a restart |
| FR-026 | The pop-up appears when a manager generates again | It also appears when a manager opens the application and the AI is not set up. It lists the settings for each provider |

There is still no screen for entering a key, and the key is still never shown (FR-027).

## Acceptance Scenarios

1. **Given** the provider and key are empty, **When** the application starts, **Then** it runs, and members can ask questions.
2. **Given** the AI is not set up, **When** a manager signs in or reloads the page, **Then** a pop-up shows the settings to add for each provider. Once closed, it does not return while they move between screens.
3. **Given** the application is running, **When** the settings are added, **Then** they are used for the next question without a restart.
4. **Given** the AI is not set up, **When** a member signs in, **Then** they are told nothing about it.

## Limits

A key that is present but wrong is found only when it is used, so opening the application does not report it.
