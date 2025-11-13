import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Volume2, VolumeX, Loader2 } from "lucide-react"
import { api, type VideoData } from "@/services/api"

interface VideoSummaryProps {
  videoData: VideoData
}

export default function VideoSummary({ videoData }: VideoSummaryProps) {
  const [summary, setSummary] = useState<string>("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speechSynthesis, setSpeechSynthesis] = useState<SpeechSynthesis | null>(null)
  const [utterance, setUtterance] = useState<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    // Initialize speech synthesis
    if (typeof window !== "undefined") {
      setSpeechSynthesis(window.speechSynthesis)
    }
  }, [])

  useEffect(() => {
    const generateSummary = async () => {
      setIsLoading(true)
      try {
        console.log("Generating summary for video data:", videoData)
        console.log("Video data has transcripts:", videoData?.transcripts?.length || 0)
        console.log("Video data has OCR text:", videoData?.ocr_text?.length || 0)
        
        // Check if we have any data to summarize
        const hasData = (videoData?.transcripts && videoData.transcripts.length > 0) || 
                        (videoData?.ocr_text && videoData.ocr_text.length > 0)
        
        if (!hasData) {
          setSummary("No transcript or OCR data available to generate a summary. The video may not contain audio or text.")
          setIsLoading(false)
          return
        }

        const data = await api.generateSummary(videoData)
        console.log("Summary response:", data)

        if (!data || !data.summary) {
          throw new Error("Invalid summary data format")
        }

        setSummary(data.summary)
      } catch (err: any) {
        console.error("Error generating summary:", err)
        console.error("Error details:", {
          message: err.message,
          stack: err.stack
        })
        setSummary(`Failed to generate summary: ${err.message || "Unknown error"}. Please try again.`)
      } finally {
        setIsLoading(false)
      }
    }

    if (videoData) {
      generateSummary()
    }
  }, [videoData])

  const toggleSpeech = () => {
    if (!speechSynthesis) return

    if (isSpeaking) {
      speechSynthesis.cancel()
      setIsSpeaking(false)
      return
    }

    const newUtterance = new SpeechSynthesisUtterance(summary)
    setUtterance(newUtterance)

    newUtterance.onend = () => {
      setIsSpeaking(false)
    }

    speechSynthesis.speak(newUtterance)
    setIsSpeaking(true)
  }

  useEffect(() => {
    return () => {
      if (speechSynthesis && isSpeaking) {
        speechSynthesis.cancel()
      }
    }
  }, [speechSynthesis, isSpeaking])

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin mb-4" />
        <p>Generating summary...</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Summary</h3>
        <Button variant="outline" size="sm" onClick={toggleSpeech} disabled={!summary || summary.includes("Failed")}>
          {isSpeaking ? <VolumeX className="h-4 w-4 mr-2" /> : <Volume2 className="h-4 w-4 mr-2" />}
          {isSpeaking ? "Stop" : "Read Aloud"}
        </Button>
      </div>
      <div className="bg-muted p-4 rounded-lg">
        <p className="whitespace-pre-line">{summary}</p>
      </div>
    </div>
  )
}

