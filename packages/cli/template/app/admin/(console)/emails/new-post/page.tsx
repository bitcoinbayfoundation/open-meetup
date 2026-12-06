import { render } from '@react-email/render'
import { NewPostEmail } from '@/emails/new-post'
import config from '@/site.config'
import { EmailFrame } from '../email-frame'

export default async function NewPostPreviewPage() {
  const html = await render(
    <NewPostEmail
      title="Running a Bitcoin Node on a Raspberry Pi"
      excerpt="A step-by-step guide to setting up a full Bitcoin node on a Raspberry Pi 5. We cover the hardware, the software, and why running your own node matters for sovereignty and the network."
      author={config.org.name}
      postUrl={`${config.url}/posts/running-a-bitcoin-node-on-raspberry-pi`}
      image="/brand/logo.svg"
    />,
  )
  return (
    <EmailFrame
      file="new-post"
      props="props: { title, excerpt, author, postUrl, image }"
      html={html}
      height={900}
      title="New Post Email Preview"
    />
  )
}
