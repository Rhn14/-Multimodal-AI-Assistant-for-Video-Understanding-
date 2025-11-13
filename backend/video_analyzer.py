import os
import cv2
import json
import whisper
import pytesseract
import easyocr
import numpy as np
import tempfile
import subprocess
import time
import google.generativeai as genai
import concurrent.futures
import threading
from datetime import timedelta
from difflib import SequenceMatcher
from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.utils import secure_filename

# ========== CONFIGURATION ==========
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
UPLOAD_FOLDER = os.path.join(os.getcwd(), 'uploads')
ALLOWED_EXTENSIONS = {'mp4', 'avi', 'mov', 'mkv', 'webm', 'flv', 'wmv', 'm4v'}
MAX_FILE_SIZE = 500 * 1024 * 1024  # 500MB

# Create uploads directory if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_FILE_SIZE
CORS(app)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# ========== Shared Data ==========
class SharedData:
    def __init__(self):
        self.processed_timestamps = set()
        self.transcript_store = {}
        self.lock = threading.Lock()

shared_data = SharedData()

# ========== Gemini API ==========
gemini_model = None
try:
    if not GEMINI_API_KEY:
        print("Gemini API Key is missing. Set GEMINI_API_KEY environment variable.")
    else:
        genai.configure(api_key=GEMINI_API_KEY)
        gemini_model = genai.GenerativeModel('gemini-1.5-flash')
        print("Gemini API configured.")
except Exception as e:
    print(f"Error configuring Gemini API: {e}")

# ========== Initialize Models (Load once, reuse) ==========
whisper_model = None
easyocr_reader = None

def initialize_models():
    """Initialize Whisper and EasyOCR models once"""
    global whisper_model, easyocr_reader
    if whisper_model is None:
        print("Loading Whisper model (this may take a moment)...")
        try:
            whisper_model = whisper.load_model("base")
            print("Whisper model loaded.")
        except Exception as e:
            print(f" Error loading Whisper model: {e}")
    
    if easyocr_reader is None:
        print("Initializing EasyOCR reader (this may take a moment on first run)...")
        try:
            easyocr_reader = easyocr.Reader(['en'], gpu=False)
            print("EasyOCR reader initialized.")
        except Exception as e:
            print(f"Error initializing EasyOCR reader: {e}")

# Initialize models on startup
initialize_models()

# ========== Helper Functions ==========
def text_similarity(text1, text2):
    return SequenceMatcher(None, text1, text2).ratio()

def calculate_frame_difference(frame1, frame2, threshold=30):
    if frame1 is None or frame2 is None:
        return 0.0
    try:
        gray1 = cv2.cvtColor(frame1, cv2.COLOR_BGR2GRAY)
        gray2 = cv2.cvtColor(frame2, cv2.COLOR_BGR2GRAY)
        diff = cv2.absdiff(gray1, gray2)
        _, thresholded = cv2.threshold(diff, threshold, 255, cv2.THRESH_BINARY)
        changed_pixels = np.count_nonzero(thresholded)
        total_pixels = thresholded.size
        if total_pixels == 0:
            return 0.0
        return (changed_pixels / total_pixels) * 100
    except:
        return 0.0

# ========== Processing Functions ==========
def extract_audio_whisper(audio_path):
    if not os.path.exists(audio_path):
        print("Audio file not found.")
        return []
    try:
        global whisper_model
        if whisper_model is None:
            print("Whisper model not loaded, initializing...")
            initialize_models()
        
        print("Starting Whisper transcription...")
        result = whisper_model.transcribe(audio_path, fp16=False)
        output = []
        for seg in result.get("segments", []):
            start = timedelta(seconds=seg["start"])
            end = timedelta(seconds=seg["end"])
            text = seg["text"].strip()
            output.append({"start": str(start), "end": str(end), "text": text})
        print(f"Whisper transcription complete: {len(output)} segments")
        return output
    except Exception as e:
        print(f"Whisper transcription error: {e}")
        import traceback
        traceback.print_exc()
        return []

def optimized_ocr_extraction(video_url, frame_interval=30, diff_threshold=2.0, similarity_threshold=0.7, max_duration_sec=None):
    print(f"Opening video stream for OCR: {video_url}")
    cap = cv2.VideoCapture(video_url)
    if not cap.isOpened():
        print(f"Cannot open video stream: {video_url}")
        return []

    global easyocr_reader
    if easyocr_reader is None:
        print("EasyOCR reader not initialized, initializing...")
        initialize_models()
    
    if easyocr_reader is None:
        print("Failed to initialize EasyOCR reader")
        return []

    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    frame_count = 0
    previous_frame = None
    results = []
    processed_frames = 0

    print(f"Processing video for OCR (total frames: {total_frames}, processing every {frame_interval} frames)...")

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        frame_time = frame_count / fps
        if max_duration_sec and frame_time > max_duration_sec:
            print(f"Reached max duration limit ({max_duration_sec}s), stopping OCR extraction")
            break

        if frame_count % frame_interval == 0:
            if previous_frame is None or calculate_frame_difference(previous_frame, frame) > diff_threshold:
                processed_frames += 1
                if processed_frames % 10 == 0:
                    print(f"Processed {processed_frames} frames for OCR...")
                
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                try:
                    text_easyocr = " ".join(easyocr_reader.readtext(gray, detail=0, paragraph=True))
                    text_tesseract = pytesseract.image_to_string(gray)
                    combined_text = (text_easyocr + " " + text_tesseract).strip()

                    if combined_text:
                        results.append({
                            "timestamp": str(timedelta(seconds=frame_time)),
                            "ocr_text": combined_text
                        })
                except Exception as e:
                    print(f"OCR error on frame {frame_count}: {e}")
            previous_frame = frame
        frame_count += 1

    cap.release()
    print(f"OCR extraction complete: {len(results)} text entries found from {processed_frames} processed frames")
    return results

def extract_audio_from_video(video_path):
    """Extract audio from video file using ffmpeg"""
    tmp_dir = tempfile.mkdtemp()
    wav_output = os.path.join(tmp_dir, "audio.wav")
    
    try:
        print(f"Extracting audio from: {video_path}")
        # Use ffmpeg to extract audio as WAV
        result = subprocess.run(
            ['ffmpeg', '-i', video_path, '-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1', wav_output],
            check=True,
            capture_output=True
        )
        
        if not os.path.exists(wav_output):
            raise FileNotFoundError("Failed to extract audio from video")
        
        print(f"Audio extracted: {wav_output}")
        return wav_output, tmp_dir
    except subprocess.CalledProcessError as e:
        error_msg = e.stderr.decode('utf-8', errors='ignore') if e.stderr else str(e)
        print(f"FFmpeg error: {error_msg}")
        raise RuntimeError(f"Failed to extract audio: {error_msg}")
    except FileNotFoundError as e:
        if "ffmpeg" in str(e).lower():
            raise RuntimeError("FFmpeg not found. Please install FFmpeg: https://ffmpeg.org/download.html")
        raise

def process_video_file(video_path, max_duration_sec=None, frame_interval=30, diff_threshold=2.0, similarity_threshold=0.7):
    """Process an uploaded video file"""
    audio_tempfile = None
    tmp_dir = None
    try:
        print(f"Starting video processing for file: {video_path}")
        
        # Extract audio from video
        audio_tempfile, tmp_dir = extract_audio_from_video(video_path)
        print("Audio extracted and converted to WAV.")
        
        # Get video file name as title
        title = os.path.splitext(os.path.basename(video_path))[0]
        print(f"Video file ready: {title}")

        # Process in parallel
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
            future_transcript = executor.submit(extract_audio_whisper, audio_tempfile)
            future_ocr = executor.submit(optimized_ocr_extraction, video_path, frame_interval, diff_threshold, similarity_threshold, max_duration_sec)

            transcripts = future_transcript.result()
            ocr_text = future_ocr.result()

        print(f"Processing complete. Transcripts: {len(transcripts)}, OCR entries: {len(ocr_text)}")
        return {"transcripts": transcripts, "ocr_text": ocr_text, "title": title}
    except FileNotFoundError as e:
        error_msg = str(e)
        print(f"File not found error: {error_msg}")
        if "ffmpeg" in error_msg.lower():
            return {"error": "FFmpeg is required but not installed. Please install FFmpeg to continue."}
        return {"error": error_msg}
    except RuntimeError as e:
        error_msg = str(e)
        print(f"Runtime error: {error_msg}")
        return {"error": error_msg}
    except Exception as e:
        error_msg = str(e)
        print(f"Unexpected error processing video: {error_msg}")
        import traceback
        traceback.print_exc()
        return {"error": f"Unexpected error: {error_msg}"}
    finally:
        # Clean up temporary audio file and directory
        if audio_tempfile and os.path.exists(audio_tempfile):
            try:
                if tmp_dir and os.path.exists(tmp_dir):
                    for file in os.listdir(tmp_dir):
                        file_path = os.path.join(tmp_dir, file)
                        try:
                            os.remove(file_path)
                        except:
                            pass
                    os.rmdir(tmp_dir)
                print("Cleaned up temporary files.")
            except Exception as e:
                print(f"Could not clean up temp files: {e}")

def format_context_for_llm(transcripts, ocr_data):
    context = "--- Transcripts ---\n"
    for t in transcripts:
        context += f"[{t['start']} - {t['end']}] {t['text']}\n"
    context += "\n--- OCR Text ---\n"
    for o in ocr_data:
        context += f"[{o['timestamp']}] {o['ocr_text']}\n"
    return context

def ask_gemini(context, question):
    if not gemini_model:
        return "Gemini not configured."
    prompt = f"""Context:
{context}

Question: {question}
Answer:"""
    try:
        response = gemini_model.generate_content(prompt)
        return response.text
    except Exception as e:
        return f"Gemini error: {e}"

def generate_summary(context):
    if not gemini_model:
        return " Gemini not configured."
    prompt = f"""Context:
{context}

Please provide a comprehensive summary of the video content in about 3-4 paragraphs.
Focus on the main topics, key points, and important information.
Summary:"""
    try:
        response = gemini_model.generate_content(prompt)
        return response.text
    except Exception as e:
        return f"Gemini error: {e}"

# ========== API Routes ==========
@app.route('/api/upload-video', methods=['POST'])
def api_upload_video():
    """Upload and process a video file"""
    if 'file' not in request.files:
        return jsonify({"error": "No file provided"}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400
    
    if not allowed_file(file.filename):
        return jsonify({"error": f"File type not allowed. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}"}), 400
    
    try:
        # Save uploaded file
        filename = secure_filename(file.filename)
        timestamp = str(int(time.time() * 1000))  # Millisecond timestamp
        filename = f"{timestamp}_{filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        print(f"File saved: {filepath}")
        
        # Get processing parameters
        max_duration_sec = request.form.get('max_duration_sec')
        if max_duration_sec:
            max_duration_sec = float(max_duration_sec)
        frame_interval = int(request.form.get('frame_interval', 30))
        diff_threshold = float(request.form.get('diff_threshold', 2.0))
        similarity_threshold = float(request.form.get('similarity_threshold', 0.7))
        
        # Process video
        print(f" Starting video processing...")
        result = process_video_file(
            filepath,
            max_duration_sec=max_duration_sec,
            frame_interval=frame_interval,
            diff_threshold=diff_threshold,
            similarity_threshold=similarity_threshold
        )
        
        # Clean up uploaded file after processing
        try:
            os.remove(filepath)
            print(f" Deleted uploaded file: {filepath}")
        except Exception as e:
            print(f" Could not delete uploaded file: {e}")
        
        if "error" in result:
            print(f" Processing error: {result['error']}")
            return jsonify({"error": result["error"]}), 500
        
        print(f" Video processing complete. Returning result with {len(result.get('transcripts', []))} transcripts and {len(result.get('ocr_text', []))} OCR entries")
        return jsonify(result)
    except Exception as e:
        error_msg = str(e)
        print(f" Error uploading video: {error_msg}")
        # Clean up file if it exists
        if 'filepath' in locals() and os.path.exists(filepath):
            try:
                os.remove(filepath)
            except:
                pass
        return jsonify({"error": f"Upload error: {error_msg}"}), 500

@app.route('/api/generate-summary', methods=['POST'])
def api_generate_summary():
    data = request.json
    if not data or 'videoData' not in data:
        return jsonify({"error": "Video data is required"}), 400
    
    video_data = data['videoData']
    context = format_context_for_llm(video_data.get('transcripts', []), video_data.get('ocr_text', []))
    summary = generate_summary(context)
    
    return jsonify({"summary": summary})

@app.route('/api/chat', methods=['POST'])
def api_chat():
    data = request.json
    if not data or 'message' not in data or 'videoData' not in data:
        return jsonify({"error": "Message and video data are required"}), 400
    
    message = data['message']
    video_data = data['videoData']
    context = format_context_for_llm(video_data.get('transcripts', []), video_data.get('ocr_text', []))
    answer = ask_gemini(context, message)
    
    # Extract timestamp if present in the AI response
    timestamp = None
    import re
    timestamp_regex = r'\[(\d{2}:\d{2}:\d{2})\]'
    match = re.search(timestamp_regex, answer)
    if match:
        timestamp = match.group(1)
    
    return jsonify({"text": answer, "timestamp": timestamp})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host='0.0.0.0', port=port)
