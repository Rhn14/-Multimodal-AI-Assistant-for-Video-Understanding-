import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, Play, Upload, FileVideo } from "lucide-react"
import VideoSummary from "@/components/VideoSummary"
import ChatInterface from "@/components/ChatInterface"
import { api, type VideoData } from "@/services/api"

function App() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [videoFileUrl, setVideoFileUrl] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [videoData, setVideoData] = useState<VideoData | null>(null)
  const [error, setError] = useState("")
  const [videoTitle, setVideoTitle] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file type
      const validTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/mkv', 'video/webm', 'video/flv', 'video/wmv', 'video/m4v']
      if (!validTypes.includes(file.type)) {
        setError("Invalid file type. Please upload a video file (mp4, avi, mov, mkv, webm, etc.)")
        return
      }

      // Validate file size (500MB max)
      const maxSize = 500 * 1024 * 1024 // 500MB
      if (file.size > maxSize) {
        setError("File size exceeds 500MB limit")
        return
      }

      setSelectedFile(file)
      setError("")
      // Create object URL for preview
      const url = URL.createObjectURL(file)
      setVideoFileUrl(url)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) {
      setError("Please select a video file")
      return
    }

    setError("")
    setIsProcessing(true)
    setVideoData(null)
    setVideoTitle("")

    try {
      console.log("Uploading video file:", selectedFile.name, "Size:", (selectedFile.size / (1024 * 1024)).toFixed(2), "MB")
      const data = await api.uploadVideo(selectedFile)

      console.log("Received data:", data)
      console.log("Data type:", typeof data)
      console.log("Has transcripts:", !!data?.transcripts, "Count:", data?.transcripts?.length)
      console.log("Has ocr_text:", !!data?.ocr_text, "Count:", data?.ocr_text?.length)

      if (!data) {
        throw new Error("No data received from API")
      }

      if (data.error) {
        throw new Error(data.error)
      }

      // Handle case where transcripts or ocr_text might be empty arrays
      if (!data.transcripts) {
        console.warn("No transcripts in response, using empty array")
        data.transcripts = []
      }
      if (!data.ocr_text) {
        console.warn("No OCR text in response, using empty array")
        data.ocr_text = []
      }

      setVideoData(data)
      setVideoTitle(data.title || selectedFile?.name || "Video File")
      console.log("Video data set successfully")
      console.log("Video data structure:", {
        hasTranscripts: !!data.transcripts,
        transcriptCount: data.transcripts?.length || 0,
        hasOcrText: !!data.ocr_text,
        ocrTextCount: data.ocr_text?.length || 0,
        title: data.title
      })
    } catch (err: any) {
      console.error("Error processing video:", err)
      console.error("Error details:", {
        message: err.message,
        stack: err.stack,
        name: err.name
      })
      setError(`Error processing video: ${err.message || "Unknown error"}`)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <main className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold text-center mb-8">Video Analysis & Q&A</h1>

      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto mb-8">
        <div className="space-y-4">
          <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center">
            <FileVideo className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              className="hidden"
              disabled={isProcessing}
            />
            {selectedFile ? (
              <div className="space-y-2">
                <p className="font-medium">{selectedFile.name}</p>
                <p className="text-sm text-muted-foreground">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedFile(null)
                    setVideoFileUrl(null)
                    if (fileInputRef.current) fileInputRef.current.value = ""
                  }}
                  disabled={isProcessing}
                >
                  Remove
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-muted-foreground mb-4">
                  Select a video file to analyze
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessing}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Choose File
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  Supported formats: MP4, AVI, MOV, MKV, WebM, FLV, WMV (Max 500MB)
                </p>
              </div>
            )}
          </div>
          <Button type="submit" disabled={isProcessing || !selectedFile} className="w-full">
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing
              </>
            ) : (
              <>
                <Play className="mr-2 h-4 w-4" />
                Analyze Video
              </>
            )}
          </Button>
        </div>
      </form>

      {error && (
        <div className="max-w-2xl mx-auto mb-4">
          <p className="text-red-500 text-center bg-red-50 dark:bg-red-950 p-4 rounded-lg border border-red-200 dark:border-red-800">
            {error}
          </p>
        </div>
      )}

      {isProcessing && (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="h-12 w-12 animate-spin mb-4" />
          <p className="text-lg">Processing video... This may take a few minutes.</p>
          <p className="text-sm text-muted-foreground mt-2">
            We're extracting audio, transcribing content, and analyzing video frames.
          </p>
        </div>
      )}

      {videoData && !isProcessing && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          <div className="lg:col-span-2">
            <div className="mb-4">
              <h2 className="text-2xl font-bold">{videoTitle}</h2>
            </div>

            {videoFileUrl ? (
              <div className="w-full aspect-video">
                <video
                  src={videoFileUrl}
                  controls
                  className="w-full h-full rounded-lg"
                />
              </div>
            ) : (
              <div className="w-full aspect-video flex items-center justify-center bg-muted rounded-lg">
                <p className="text-muted-foreground">No video selected</p>
              </div>
            )}

            <Tabs defaultValue="summary" className="mt-6">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="summary">Video Summary</TabsTrigger>
                <TabsTrigger value="chat">Ask Questions</TabsTrigger>
              </TabsList>
              <TabsContent value="summary">
                <Card>
                  <CardHeader>
                    <CardTitle>Video Summary</CardTitle>
                    <CardDescription>Generated from video transcription and visual content</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <VideoSummary videoData={videoData} />
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="chat">
                <Card>
                  <CardHeader>
                    <CardTitle>Video Q&A</CardTitle>
                    <CardDescription>Ask questions about the video content</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ChatInterface videoData={videoData} videoUrl={videoFileUrl || ""} />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Extracted Data</CardTitle>
                <CardDescription>Raw data extracted from the video</CardDescription>
              </CardHeader>
              <CardContent className="max-h-[600px] overflow-y-auto">
                <div className="space-y-4">
                  <div>
                    <h3 className="font-medium mb-2">
                      Transcripts ({videoData.transcripts?.length || 0})
                    </h3>
                    <div className="bg-muted p-3 rounded-md text-sm">
                      {videoData.transcripts && videoData.transcripts.length > 0 ? (
                        videoData.transcripts.map((t, i) => (
                          <div key={i} className="mb-2">
                            <span className="text-xs text-muted-foreground">
                              [{t.start} - {t.end}]
                            </span>
                            <p>{t.text}</p>
                          </div>
                        ))
                      ) : (
                        <p className="text-muted-foreground text-xs">No transcripts found</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-medium mb-2">
                      OCR Text ({videoData.ocr_text?.length || 0})
                    </h3>
                    <div className="bg-muted p-3 rounded-md text-sm">
                      {videoData.ocr_text && videoData.ocr_text.length > 0 ? (
                        videoData.ocr_text.map((o, i) => (
                          <div key={i} className="mb-2">
                            <span className="text-xs text-muted-foreground">[{o.timestamp}]</span>
                            <p>{o.ocr_text}</p>
                          </div>
                        ))
                      ) : (
                        <p className="text-muted-foreground text-xs">No OCR text found</p>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </main>
  )
}

export default App

