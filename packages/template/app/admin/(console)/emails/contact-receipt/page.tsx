import { render } from '@react-email/render'
import { ContactReceiptEmail } from '@/emails/contact-receipt'
import config from '@/site.config'
import { EmailFrame } from '../email-frame'

const sampleMessage = `Hi ${config.org.shortName},

I've been wanting to get more involved in the local Bitcoin community. I run a small business and I'm interested in learning more about accepting Bitcoin as payment.

Are there any upcoming workshops or resources you'd recommend for someone just getting started?

Thanks!`

export default async function ContactReceiptPreviewPage() {
  const html = await render(<ContactReceiptEmail name="Alex" message={sampleMessage} />)
  return (
    <EmailFrame
      file="contact-receipt"
      props='props: { name: "Alex", message: "..." }'
      html={html}
      height={1000}
      title="Contact Receipt Email Preview"
    />
  )
}
