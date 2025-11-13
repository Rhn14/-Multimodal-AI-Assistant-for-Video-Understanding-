# YouTube Analyzer - React Frontend

A React-based frontend for the YouTube Video Analyzer application. This frontend connects to the Flask backend to analyze YouTube videos, extract transcripts, perform OCR, generate summaries, and provide an AI-powered Q&A interface.

## Features

- 🎥 YouTube video analysis and processing
- 📝 Automatic transcription using Whisper
- 👁️ OCR text extraction from video frames
- 📄 AI-generated video summaries
- 💬 Interactive Q&A chat interface
- 🎨 Modern UI with shadcn/ui components

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn/pnpm
- Flask backend running on `http://localhost:5000` (or configure `VITE_API_URL`)

### Installation

1. Install dependencies:
```bash
npm install
# or
yarn install
# or
pnpm install
```

2. (Optional) Configure API URL:
Create a `.env` file in the frontend directory:
```
VITE_API_URL=http://localhost:5000
```

### Development

Run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

The app will be available at `http://localhost:3000`

### Build

Build for production:

```bash
npm run build
# or
yarn build
# or
pnpm build
```

The built files will be in the `dist` directory.

### Preview Production Build

```bash
npm run preview
# or
yarn preview
# or
pnpm preview
```

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── ui/          # shadcn/ui components
│   │   ├── VideoPlayer.tsx
│   │   ├── VideoSummary.tsx
│   │   └── ChatInterface.tsx
│   ├── services/
│   │   └── api.ts       # API service for Flask backend
│   ├── lib/
│   │   └── utils.ts     # Utility functions
│   ├── App.tsx          # Main application component
│   ├── main.tsx         # Application entry point
│   └── index.css        # Global styles
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
└── tailwind.config.js
```

## Tech Stack

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **shadcn/ui** - UI component library
- **Radix UI** - Accessible component primitives

## API Integration

The frontend connects to the Flask backend API endpoints:

- `POST /api/process-video` - Process a YouTube video
- `POST /api/generate-summary` - Generate video summary
- `POST /api/chat` - Chat with AI about video content

See `src/services/api.ts` for API implementation details.

