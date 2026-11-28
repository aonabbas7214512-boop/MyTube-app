# MyTube — Technical Learning & Video Study Platform

> A learning-focused video platform concept that combines structured study tracks, lesson progress, personal notes, roadmaps, and mobile-oriented learning workflows.

<p align="center">
  <strong>Next.js 16 · React 19 · TypeScript · Capacitor 8 · Tailwind CSS 4</strong>
</p>

<p align="center">
  <a href="https://github.com/aonabbas7214512-boop/MyTube-app">Repository</a>
  ·
  <a href="https://nextjs.org/docs">Next.js Docs</a>
  ·
  <a href="https://capacitorjs.com/docs">Capacitor Docs</a>
</p>

---

## Overview

MyTube is designed around a simple idea: watching technical videos should be part of a structured learning experience, not an isolated activity. The project brings together technical learning topics, lesson organization, progress tracking, and study tools in one interface.

The codebase is built with Next.js and React, with TypeScript for application code and Capacitor dependencies for Android-oriented capabilities.

## Product Direction

The platform is organized around technical learning areas such as:

- Web development
- Programming fundamentals and data structures
- Artificial intelligence
- Robotics and hardware-oriented AI

The goal is to help learners move from browsing content to following a learning path and keeping track of what they have studied.

## Features & Learning Workflows

The repository includes implementation for the following product areas:

- **Learning tracks:** topic-based paths for organizing technical study.
- **Video lessons and playlists:** structured lesson browsing and playback-oriented screens.
- **Learning progress:** progress-oriented lesson and track workflows.
- **Personal study notes:** note-taking alongside learning content.
- **Roadmaps:** guided paths for progressing through technical subjects.
- **Offline learning direction:** a local learning vault and download-related workflows using Capacitor filesystem support.
- **Mobile integration:** Capacitor Android project and native bridge dependencies.
- **Interactive code practice:** editor-oriented workflows with language configuration for HTML/CSS/JavaScript, JavaScript, TypeScript, Python, C++, and PHP.

### Code execution notes

The repository's code-runner configuration distinguishes between local browser execution and remote execution. HTML/JavaScript-oriented snippets are configured for local execution, while TypeScript, Python, C++, and PHP are configured through remote execution paths. A configured language option should not be interpreted as proof of a secure, production-ready execution service.

## Technology Stack

| Technology | Role |
|---|---|
| Next.js 16 | React application framework |
| React 19 | User interface |
| TypeScript | Application type safety |
| Tailwind CSS 4 | Styling |
| Capacitor 8 | Android and device integration |
| Capacitor Filesystem | Local file workflows |
| Capacitor Preferences | Device-side preferences |
| Capacitor Network | Network status integration |
| Lucide React | Interface icons |

## Architecture at a Glance

The repository follows a Next.js application structure, with application code under `src/`, static resources under `public/`, and Android integration under `android/`.

```text
MyTube-app/
├── android/                 # Capacitor Android project
├── public/                  # Static assets
├── src/                     # Next.js application source
├── capacitor.config.ts      # Capacitor configuration
├── next.config.ts            # Next.js configuration
├── package.json
└── README.md
```

## Getting Started

### Requirements

- Node.js (use a current LTS release)
- npm
- Android Studio and Android SDK for native Android work
- Java / Android build tooling compatible with the installed Android Gradle project

### 1. Clone the repository

```bash
git clone https://github.com/aonabbas7214512-boop/MyTube-app.git
cd MyTube-app
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Create a production build

```bash
npm run build
```

### 5. Android / Capacitor workflow

The repository defines these scripts:

```bash
npm run cap:add:android
npm run cap:sync
npm run build:mobile
```

Open the Android project in Android Studio to inspect and build the native application. Native build success and device behavior should be verified in the target Android environment.

## Available npm Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run cap:add:android` | Add the Capacitor Android platform |
| `npm run cap:sync` | Sync the web project with Android |
| `npm run build:mobile` | Build the web app and sync Capacitor |

## Configuration & Security

- Keep secrets and private service credentials out of source control.
- Store environment-specific values in local environment files where required.
- Treat remote code execution as an isolated service: never execute untrusted code on the application server without sandboxing, resource limits, and strict network controls.
- Review Android permissions and local file access before distributing a production build.

## Project Status

**Status: In development.**

This README documents the repository's product direction, visible technology choices, and implemented code areas. It does not claim that every workflow has been independently tested, that a public deployment exists, or that remote code execution is production-secure.

## Roadmap

- [ ] Add current application screenshots and a short product walkthrough
- [ ] Document environment variables and external service setup
- [ ] Document the lesson, playlist, and progress data flow
- [ ] Verify Android installation and offline behavior on physical devices
- [ ] Add automated tests for core learning workflows
- [ ] Document and harden the remote code execution service
- [ ] Add CI checks for linting and production builds

## Contributing

Focused improvements are welcome. Before opening a pull request:

1. Keep changes scoped to one feature or fix.
2. Run the relevant lint and build commands.
3. Describe the user-facing behavior changed.
4. Never include credentials, private media, or generated build artifacts.

## License

No explicit project license is identified in this README. Until a license is added to the repository, all rights remain with the copyright holder; do not assume the project is open for reuse.

## Author

**Aon Abbas** · [GitHub Profile](https://github.com/aonabbas7214512-boop)
