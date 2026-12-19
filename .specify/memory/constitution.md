<!--
Sync Impact Report
- Version change: 1.0.0 -> 2.0.0
- Rationale: MAJOR bump — redefines backend stack (Python + FastAPI on AWS Lambda), agent architecture (custom Python orchestrator with Bedrock tool calling, not Bedrock Agents), infrastructure-as-code (AWS CDK in infrastructure/), and mandates following docs/architecture.md.
- Modified principles:
  - I. Simplicity First (preserved, aligned with P0 -> P1 -> P2 order)
  - II. Prototype as Visual Reference (preserved)
  - III. Mobile-First & Theme Parity (preserved)
  - IV. Security & No Secrets in Code (expanded with explicit booking confirmation & backend action validation)
  - V. Test Every Feature (preserved)
- Added sections:
  - VI. Architecture Fidelity (docs/architecture.md)
  - VII. Orchestrator Agent & Validated Tool Execution
- Removed sections: None
- Follow-up TODOs: None
-->

# TripMate Constitution

## Core Principles

### I. Simplicity First
All code, architecture, and infrastructure MUST prefer the simplest solution that satisfies the current requirement. Avoid premature abstractions, unnecessary dependencies, and over-engineering. Build features strictly in the priority order **P0 → P1 → P2** defined in `docs/architecture.md`.

### II. Prototype as Visual Reference
The plain HTML/CSS/JS prototype in `app/` (`Tripmate.html` and its extracted `css/` and `js/` files) MUST be treated as the authoritative visual design reference. New Next.js screens MUST preserve its overall look, Hero mascot, rotating globe, and animations. Screens MUST be rebuilt as Next.js components incrementally, and the prototype MUST NOT be deleted until its Next.js replacement is complete and verified working.

### III. Mobile-First & Theme Parity
Every UI screen and component MUST be designed mobile-first (targeting compact phone viewports before scaling up to desktop) and MUST support both light and dark modes with consistent contrast and CSS/Tailwind theming. Animations SHOULD respect `prefers-reduced-motion`.

### IV. Security & No Secrets in Code
API keys, AWS credentials, tokens, and environment-specific secrets MUST NEVER be hardcoded or committed to source control. All secrets and configuration MUST be injected via environment variables (local `.gitignore`d `.env` / `.env.local` files for development) or AWS-managed secret stores (AWS Secrets Manager / SSM Parameter Store) and validated at runtime. Backend endpoints MUST enforce authentication via Amazon Cognito where user data is accessed.

### V. Test Every Feature
Every implemented feature, frontend component, FastAPI endpoint, and agent tool MUST be tested before it is considered complete. Critical user flows (chat planning, tool execution, itinerary generation, error handling, and booking confirmation) MUST have automated tests or documented verification steps that pass prior to merge.

### VI. Architecture Fidelity (`docs/architecture.md`)
`docs/architecture.md` is the official TripMate architecture. Implementations MUST NOT replace its core technologies, repository structure, or API endpoints without an explicit constitution amendment. Features MUST be placed in their designated directories (`frontend/`, `backend/`, `infrastructure/`, `assets/`, `docs/`).

### VII. Orchestrator Agent & Validated Tool Execution
AI functionality MUST use a single custom Python orchestrator agent with specialized Amazon Bedrock tool calling (NOT Amazon Bedrock Agents). The backend MUST validate every action and parameter requested by the agent before execution. Any booking or payment action MUST require explicit user confirmation before proceeding.

## Technology Stack & Architecture Constraints

- **Frontend**: Next.js, TypeScript (strict mode), Tailwind CSS, shadcn/ui, Framer Motion; CesiumJS + Three.js for 3D geospatial visualization.
- **Backend**: Python with FastAPI (Pydantic, Boto3, HTTPX) deployed on **AWS Lambda** behind Amazon API Gateway.
- **Agentic AI**: Custom Python orchestrator agent using **Amazon Bedrock** tool calling and structured outputs (NOT Bedrock Agents).
- **Database & Storage**: **Amazon DynamoDB** and Amazon S3.
- **Infrastructure**: **AWS CDK** in `infrastructure/` (`cdk/`, `stacks/`).
- **Build Priority**: Implement features strictly in order: **P0** (trip planning UI, AI assistant, itinerary generation, destination maps) → **P1** (3D destination explorer, weather/attraction search, flight/hotel search) → **P2** (booking integrations, AI-generated 3D scenes).
- **Repository Structure**: Follow `docs/architecture.md` (`frontend/`, `backend/`, `infrastructure/`, `assets/`, `docs/`), keeping `app/` intact until replaced.

## Development Workflow & Quality Gates

- **Small Commits**: Work MUST be broken into small, focused, reviewable commits—one logical change per commit.
- **Feature Verification**: Each feature MUST be built, run, and tested individually before starting the next dependent feature.
- **Code Review Check**: Before finalizing any change, confirm:
  1. No secrets or credentials appear in the diff.
  2. Architecture, directory structure, and endpoints match `docs/architecture.md`.
  3. Agent actions are backend-validated and bookings require explicit confirmation.
  4. UI works on mobile viewport in both light and dark mode.
  5. Existing prototype files in `app/` remain intact unless explicitly replaced and verified.
  6. Tests for the new or modified behavior pass.

## Governance

This constitution supersedes ad-hoc practices for TripMate. All feature specifications, plans, tasks, and pull requests MUST align with these principles. Any deviation or added complexity MUST be explicitly documented and justified.

- **Amendment Procedure**: Propose changes in writing, update this file, and record the rationale in the Sync Impact Report comment during review.
- **Versioning Policy**: Semantic versioning (`MAJOR.MINOR.PATCH`):
  - `MAJOR`: Backward-incompatible governance or principle removals/redefinitions.
  - `MINOR`: New principle/section added or materially expanded guidance.
  - `PATCH`: Clarifications, wording fixes, and non-semantic refinements.
- **Compliance Review**: Every spec, plan, and code review SHOULD verify adherence to this constitution before proceeding to the next phase.

**Version**: 2.0.0 | **Ratified**: 2026-12-19 | **Last Amended**: 2026-12-19
