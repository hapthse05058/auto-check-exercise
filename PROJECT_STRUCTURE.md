# Project Skeleton

This repository contains the browser extension front-end for the auto-check exercise tool.

## Top-level structure

- `README.md` - project overview and quick reference
- `package.json` - npm metadata and build scripts
- `vite.config.js` - Vite configuration for extension build
- `dist/` - built production outputs
- `extension/` - extension source code and assets

## `extension/` folder

- `manifest.json` - Chrome Extension manifest, permissions, OAuth2 config
- `background.js` - opens `popup.html` when the extension action is clicked
- `popup.html` - main extension UI entry point
- `popup.css` - shared styling for popup and form screens
- `popup.js` - extension logic including:
  - login / logout flow
  - teacher info lookup
  - class and lesson selection
  - menu actions
  - add class and add student screens
- `signup.html` - sign-up UI for teachers missing in the backend
- `signup.js` - sign-up form handling and backend submission
- `config.js` - shared deployment constants for backend URLs
- `assets/` - static resources used by the extension

## Key UI flows

- Login with Google SSO
- Check teacher existence via backend `/teacher-info`
- If teacher exists:
  - display class selector and lesson selector
  - allow document processing
- If teacher does not exist:
  - show missing-teacher screen
  - redirect to sign-up page
- Menu options:
  - Add new class
  - Add students into a class

## Backend integration

The extension calls backend endpoints via `DOMAIN_BE`:

- `GET /teacher-info`
- `GET /classes?teacherId=...`
- `GET /lessons?classType=...`
- `POST /classes`
- `POST /students`
- `POST /teacher-signup`

> The backend code is managed separately in the `auto-check-exercise-be/backend` repository.
