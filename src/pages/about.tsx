import { LinkButton } from "@/components/app/link-button.tsx"
import { useState, type ReactNode } from "react"
import { Volume2Icon } from "lucide-react"
import { PageTitle } from "@/components/app/layout.tsx"
import { Spinner } from "@/components/app/states.tsx"
import { Button } from "@/components/ui/button"
import { t } from "@/i18n/en.ts"
import { playRecording, type Failure } from "@/lib/audio.ts"
import { FEEDBACK_URL } from "@/lib/links.ts"
import { VOICE_TEST } from "@shared/content.ts"

const Section = (p: { id: string; title: string; children: ReactNode }) => (
  <section id={p.id} className="flex flex-col gap-3">
    <h2 className="text-xl font-bold">{p.title}</h2>
    {p.children}
  </section>
)

export default function AboutPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-10 text-lg leading-relaxed">
      <div className="flex flex-col gap-4">
        <PageTitle>{t.about.title}</PageTitle>
        {t.about.story.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </div>
      <VoiceCheck />
      <Section id="privacy" title={t.about.privacyTitle}>
        {t.about.privacy.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </Section>
      <Section id="feedback" title={t.about.feedbackTitle}>
        <p>{t.about.feedbackText}</p>
        <LinkButton
          variant="outline"
          className="self-start"
          to={FEEDBACK_URL}
          target="_blank"
          rel="noreferrer"
        >
          {t.about.feedbackLink}
        </LinkButton>
      </Section>
      <Section id="credits" title={t.about.creditsTitle}>
        <p>{t.about.credits}</p>
      </Section>
    </div>
  )
}

type Check = "idle" | "running" | "playing" | "good" | "silent" | Failure

function VoiceCheck() {
  const [check, setCheck] = useState<Check>("idle")
  const test = async () => {
    setCheck("running")
    const result = await playRecording(VOICE_TEST)
    setCheck(result.ok ? "playing" : result.reason)
  }
  return (
    <Section id="voice" title={t.about.voiceTitle}>
      <p>{t.about.voiceText}</p>
      <Button
        className="self-start"
        disabled={check === "running"}
        onClick={() => void test()}
      >
        {check === "running" ? <Spinner /> : <Volume2Icon aria-hidden="true" />}
        {t.about.voiceTest}
      </Button>
      <div role="status" className="flex flex-col gap-3 empty:hidden">
        {check === "running" && <p>{t.about.voiceRunning}</p>}
        {check === "playing" && (
          <>
            <p className="font-medium">{t.about.voicePlaying}</p>
            <p className="font-medium" lang="de">
              „{VOICE_TEST}“
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setCheck("good")}>
                {t.about.voiceYes}
              </Button>
              <Button variant="outline" onClick={() => setCheck("silent")}>
                {t.about.voiceNo}
              </Button>
            </div>
          </>
        )}
        {check === "good" && (
          <p className="font-bold text-good">{t.about.voiceGood}</p>
        )}
        {check === "silent" && (
          <div>
            <p className="font-bold text-destructive">{t.about.voiceSilent}</p>
            <ul className="mt-2 list-disc pl-6">
              {t.about.voiceTips.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        {(check === "blocked" ||
          check === "load" ||
          check === "device" ||
          check === "no-voice") && (
          <p className="font-bold text-destructive">{t.sound.failed[check]}</p>
        )}
      </div>
    </Section>
  )
}
