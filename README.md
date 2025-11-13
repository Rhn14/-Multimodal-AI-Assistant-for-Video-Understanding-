# YouTube Video Analysis & Q&A

This application allows users to analyze YouTube videos, get summaries, and ask questions about the content.

## Features

- YouTube video player
- Background processing of video content
- Video summary display
- Text-to-speech for the summary
- Interactive chatbot for video-specific questions with timestamps

## Setup

### Prerequisites

- Docker and Docker Compose
- Gemini API Key

### Environment Variables

Create a `.env` file in the root directory with the following:

\`\`\`
GEMINI_API_KEY=your_gemini_api_key_here
\`\`\`

### Running the Application

1. Build and start the containers:

\`\`\`bash
docker-compose up --build
\`\`\`

2. Access the application at http://localhost:3000

## Architecture

- **Frontend**: Next.js application with React components
- **Backend**: Python Flask API with video processing capabilities
- **Communication**: REST API between frontend and backend

## Dependencies

### Frontend
- Next.js
- React
- shadcn/ui components

### Backend
- Flask
- OpenCV
- Whisper
- EasyOCR
- pytesseract
- yt-dlp
- Google Generative AI (Gemini)
