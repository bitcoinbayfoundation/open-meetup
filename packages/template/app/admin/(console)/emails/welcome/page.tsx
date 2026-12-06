import { render } from '@react-email/render'
import { WelcomeEmail } from '@/emails/welcome'
import { EmailFrame } from '../email-frame'

export default async function WelcomePreviewPage() {
  const html = await render(<WelcomeEmail name="Satoshi" />)
  return (
    <EmailFrame
      file="welcome"
      props='props: { name: "Satoshi" }'
      html={html}
      height={900}
      title="Welcome Email Preview"
    />
  )
}
