# Quizzy

A quiz app built with React and Vite.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 20.19+ or 22.12+
- npm

### Installation

```bash
npm install
```

### Development

Start the dev server with hot module replacement:

```bash
npm run dev
```

The app runs at [http://localhost:5173](http://localhost:5173) by default.

### Building

Create a production build in `dist/`:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

### Linting

```bash
npm run lint
```

## Tech Stack

- [React 19](https://react.dev/)
- [Vite](https://vite.dev/) with [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react)
- [Oxlint](https://oxc.rs/docs/guide/usage/linter.html) for linting

## Project Structure

```
├── index.html          # Entry HTML file
├── public/             # Static assets served as-is
├── src/
│   ├── main.jsx        # Application entry point
│   ├── App.jsx         # Root component
│   └── assets/         # Bundled assets
└── vite.config.js      # Vite configuration
```
