import type { Category } from './glossary-types'

export const adversaries: Category = {
  id: 'adversaries',
  name: 'Adversaries & Controversies',
  description: "Scams, hacks, contentious debates, and Bitcoin's challenges",
  terms: [
    {
      term: 'Mt. Gox Hack',
      definition:
        "Tokyo-based exchange that collapsed in 2014 after losing approximately 850,000 BTC in a years-long hack, triggering Bitcoin's first major crisis.",
    },
    {
      term: 'Bitfinex Hack (2016)',
      definition:
        'Exchange breach where 119,756 BTC were stolen; all users suffered a 36% loss. Stolen bitcoins were partially recovered by US authorities in 2022.',
    },
    {
      term: 'Bitconnect',
      definition:
        'Ponzi scheme disguised as a lending platform promising up to 40% monthly returns before collapsing in January 2018, causing $2B+ in losses.',
    },
    {
      term: 'PlusToken',
      definition:
        'Chinese Ponzi scheme accumulating over $3B worth of cryptocurrency before operators were arrested in 2019; involved significant Bitcoin selling pressure.',
    },
    {
      term: 'OneCoin',
      definition:
        'Multi-billion dollar Ponzi scheme claiming to be a cryptocurrency but having no actual blockchain; founder Ruja Ignatova remains a fugitive.',
    },
    {
      term: 'Block Size Wars',
      definition:
        "Contentious 2015-2017 debate over Bitcoin's scalability, pitting 'big blockers' against 'small blockers' on the approach to scaling.",
    },
    {
      term: 'SegWit2x',
      definition:
        'Failed November 2017 hard fork proposal intending to double block size to 2MB; called off due to lack of consensus.',
    },
    {
      term: 'UASF',
      definition:
        'User Activated Soft Fork - community-driven movement to activate SegWit via a flag day regardless of miner support (BIP148).',
    },
    {
      term: 'Bitcoin Cash (BCH)',
      definition:
        'Hard fork from Bitcoin on August 1, 2017, increasing block size to 8MB; led by big blockers dissatisfied with SegWit.',
    },
    {
      term: 'Bitcoin SV (BSV)',
      definition:
        "November 2018 fork from Bitcoin Cash led by Craig Wright, advocating for very large blocks and claiming to represent 'true' Bitcoin.",
    },
    {
      term: 'Silk Road',
      definition:
        'Dark web marketplace (2011-2013) that popularized Bitcoin for illegal purchases; FBI seizure of 144,000 BTC became a landmark case.',
    },
    {
      term: 'FTX Collapse',
      definition:
        'November 2022 bankruptcy of major exchange after revelations of commingled customer funds and fraudulent practices; ripple effects across the industry.',
    },
    {
      term: 'Three Arrows Capital',
      definition:
        'Crypto hedge fund that collapsed in July 2022 after over $600M in liquidations; contagion impacted numerous lending platforms.',
    },
    {
      term: 'Terra/Luna',
      definition:
        'May 2022 collapse of the Terra ecosystem and its algorithmic stablecoin UST, wiping out $60B+ in value and triggering market turmoil.',
    },
    {
      term: 'Celsius Network',
      definition:
        'Crypto lending platform that froze withdrawals in June 2022 and filed for bankruptcy; revealed risky investment strategies.',
    },
    {
      term: 'QuadrigaCX',
      definition:
        "Canadian exchange that collapsed in 2019 after founder Gerald Cotten's death left $190M in cryptocurrency inaccessible; investigations revealed potential fraud.",
    },
    {
      term: 'China Bitcoin Bans',
      definition:
        'Series of regulatory actions including 2013 banking restrictions, 2017 ICO/exchange ban, and 2021 comprehensive crackdown on mining and trading.',
    },
    {
      term: 'FinCEN Guidance (2013)',
      definition:
        'First major US regulatory guidance classifying certain Bitcoin activities as money transmission, requiring registration and compliance.',
    },
    {
      term: 'Nouriel Roubini',
      definition:
        "Economist known as 'Dr. Doom' who became a prominent Bitcoin critic, calling it 'the mother of all scams.'",
    },
    {
      term: 'Peter Schiff',
      definition:
        'Economist and gold advocate who consistently criticizes Bitcoin as a bubble and store of value.',
    },
    {
      term: 'Warren Buffett',
      definition:
        "Legendary investor who called Bitcoin 'rat poison squared' and criticized it as lacking intrinsic value.",
    },
    {
      term: 'Jamie Dimon',
      definition:
        'JPMorgan Chase CEO who has repeatedly called Bitcoin a fraud while his bank develops blockchain products.',
    },
    {
      term: 'Charlie Munger',
      definition:
        "Berkshire Hathaway vice chairman who called cryptocurrency 'disgusting and contrary to the interests of civilization.'",
    },
    {
      term: 'Faketoshi',
      definition:
        'Derogatory term for individuals claiming to be Satoshi Nakamoto without cryptographic proof, particularly Craig Wright.',
    },
    {
      term: 'Tether Controversy',
      definition:
        'Long-standing questions about whether USDT stablecoin is fully backed by reserves, including 2017 Paradise Papers revelations.',
    },
    {
      term: 'Hash Wars',
      definition:
        'November 2018 conflict between BCH ABC and BCH SV chains where both sides attempted to dominate hash rate.',
    },
    {
      term: '2017 ICO Bubble',
      definition:
        'Speculative mania where thousands of token sales raised billions with little regulatory oversight, leading to enforcement actions.',
    },
    {
      term: 'NiceHash Hack (2017)',
      definition:
        'Mining marketplace hack where approximately 4,700 BTC (worth $70M) were stolen; company eventually reimbursed users.',
    },
    {
      term: 'Bitcoin Gold 51% Attack',
      definition:
        'Multiple 51% attacks on Bitcoin Gold network demonstrated vulnerabilities of smaller proof-of-work networks.',
    },
    {
      term: 'Willy Bot',
      definition:
        'Alleged automated trading bot at Mt. Gox that artificially inflated Bitcoin prices through fraudulent trades using phantom funds.',
    },
  ],
}
