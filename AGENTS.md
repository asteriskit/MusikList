# MusikList — Agent Guidelines

## Project
MusikList is a lightweight web application for composing repertoire messages and sharing them through WhatsApp.

## MVP scope
- Create an event/repertoire with a title and event date.
- Add, edit, remove, and reorder songs.
- Each song has a title, optional artist/composer, optional notes, and a resource URL.
- Generate WhatsApp-compatible plain text using asterisks for bold and preserve line breaks.
- Copy the generated message and open WhatsApp with the message prefilled.
- Keep a local history of saved repertoires and allow checking whether a song appeared in previous events.
- Detect exact title matches case-insensitively; show possible similar titles as suggestions only.

## Explicitly out of scope for the MVP
- Formal music cataloguing or archival standards.
- User accounts, backend, database, cloud synchronization, and multi-user collaboration.
- Automatic fuzzy matching that merges or changes song records.
- Direct sending of WhatsApp messages. The app only opens WhatsApp with a prefilled message.

## Architecture
- Static web application: semantic HTML, CSS, and vanilla JavaScript (ES modules).
- No build step and no backend.
- Persist data in localStorage behind a dedicated storage adapter.
- Separate domain logic, persistence, WhatsApp message formatting, and UI rendering.
- Prefer small modules with one clear responsibility.
- Use factories for creating domain entities when they improve consistency.
- Define clear contracts with JSDoc typedefs for domain objects and service boundaries.
- Avoid unnecessary dependencies and custom CSS. Prefer accessible native HTML controls and a small set of reusable styles.
- Do not introduce Bootstrap unless a concrete requirement justifies it.

## Code quality
- Follow Clean Code principles.
- Use meaningful, descriptive names; avoid unexplained abbreviations.
- Keep functions focused on one responsibility.
- Avoid duplicated logic; extract shared behavior when it is genuinely reused.
- Validate and normalize user input at application boundaries.
- Handle missing, malformed, or unavailable localStorage data safely.
- Use textContent for user-provided text; do not inject user content through innerHTML.
- Keep rendering accessible: labels, keyboard support, visible focus, and semantic elements.
- Do not silently discard user data.
- Keep generated WhatsApp text deterministic and covered by tests where practical.

## Workflow
- Inspect the existing repository before changing files.
- Keep changes scoped to the current MVP.
- Update README when setup, behavior, or project scope changes.
- Do not add secrets, credentials, or personal data to the repository.
- Prefer small, descriptive commits.
