# Backend Setup Guide

## Prerequisites

### 1. Install FFmpeg

FFmpeg is required for audio extraction from YouTube videos.

#### Windows:
1. Download FFmpeg from https://www.gyan.dev/ffmpeg/builds/
2. Extract the zip file
3. Add the `bin` folder to your system PATH:
   - Open System Properties → Environment Variables
   - Add the path to FFmpeg's `bin` folder to the PATH variable
4. Verify installation:
   ```bash
   ffmpeg -version
   ```

#### macOS:
```bash
brew install ffmpeg
```

#### Linux (Ubuntu/Debian):
```bash
sudo apt-get update
sudo apt-get install ffmpeg
```

### 2. Install Tesseract OCR

Required for OCR text extraction.

#### Windows:
1. Download from https://github.com/UB-Mannheim/tesseract/wiki
2. Install and add to PATH
3. Verify:
   ```bash
   tesseract --version
   ```

#### macOS:
```bash
brew install tesseract
```

#### Linux:
```bash
sudo apt-get install tesseract-ocr
```

### 3. Python Dependencies

1. Install Python 3.10 or higher
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

### 4. Update yt-dlp

The requirements.txt now uses the latest yt-dlp. To update:
```bash
pip install --upgrade yt-dlp
```

YouTube frequently changes their API, so keeping yt-dlp updated is important.

### 5. Set Environment Variables

Create a `.env` file or set environment variables:
```bash
export GEMINI_API_KEY=your_api_key_here
export PORT=5000
```

## Troubleshooting

### "FFmpeg not found" error
- Make sure FFmpeg is installed and in your PATH
- Restart your terminal/command prompt after installing
- Verify with `ffmpeg -version`

### "yt-dlp" download errors
- Update yt-dlp: `pip install --upgrade yt-dlp`
- Some videos may be private or region-restricted
- YouTube may block downloads temporarily (try again later)

### "Video unavailable" errors
- Ensure the video is public
- Check if the video has age restrictions
- Some videos may be blocked in your region

### Audio conversion issues
- Ensure FFmpeg is properly installed
- Check that you have write permissions in temp directories

## Running the Backend

```bash
python video_analyzer.py
```

Or with custom port:
```bash
PORT=5000 python video_analyzer.py
```


