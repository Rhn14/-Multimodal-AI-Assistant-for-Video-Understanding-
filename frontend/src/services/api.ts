const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface ProcessVideoResponse {
  transcripts: Array<{
    start: string;
    end: string;
    text: string;
  }>;
  ocr_text: Array<{
    timestamp: string;
    ocr_text: string;
  }>;
  title: string;
  error?: string;
}

export interface VideoData {
  transcripts: Array<{
    start: string;
    end: string;
    text: string;
  }>;
  ocr_text: Array<{
    timestamp: string;
    ocr_text: string;
  }>;
  title?: string;
}

export interface GenerateSummaryResponse {
  summary: string;
  error?: string;
}

export interface ChatResponse {
  text: string;
  timestamp?: string;
  error?: string;
}

export const api = {
  async uploadVideo(file: File): Promise<ProcessVideoResponse> {
    const formData = new FormData();
    formData.append('file', file);

    console.log(`Making request to ${API_BASE_URL}/api/upload-video`);

    const response = await fetch(`${API_BASE_URL}/api/upload-video`, {
      method: 'POST',
      body: formData,
    });

    console.log(`Response status: ${response.status} ${response.statusText}`);
    console.log(`Response headers:`, Object.fromEntries(response.headers.entries()));

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Error response:", errorData);
      throw new Error(errorData.error || `Failed to upload video: ${response.status}`);
    }

    const data = await response.json().catch(async (err) => {
      console.error("Failed to parse JSON response:", err);
      const text = await response.text();
      console.error("Response text:", text);
      throw new Error("Invalid JSON response from server");
    });

    console.log("Parsed response data:", data);
    return data;
  },

  async generateSummary(videoData: VideoData): Promise<GenerateSummaryResponse> {
    const response = await fetch(`${API_BASE_URL}/api/generate-summary`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ videoData }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to generate summary: ${response.status}`);
    }

    return response.json();
  },

  async chat(message: string, videoData: VideoData): Promise<ChatResponse> {
    const response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message, videoData }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to get chat response: ${response.status}`);
    }

    return response.json();
  },
};

