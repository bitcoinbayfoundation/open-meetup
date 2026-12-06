import type { Category } from './glossary-types'

export const technology: Category = {
  id: 'technology',
  name: 'Technology & Engineering',
  description: 'Protocol, cryptography, mining, Layer 2, and technical terminology',
  terms: [
    {
      term: 'Block',
      definition:
        'A data structure containing transactions and a cryptographic link to the previous block, forming the blockchain.',
    },
    {
      term: 'Block Header',
      definition:
        'The 80-byte metadata portion of a block containing version, previous block hash, merkle root, timestamp, difficulty target, and nonce.',
    },
    {
      term: 'Merkle Root',
      definition:
        'A 32-byte hash representing the root of a Merkle tree built from all transactions in a block, enabling efficient transaction verification.',
    },
    {
      term: 'Blockchain',
      definition:
        'A distributed ledger of blocks linked cryptographically, where each block contains a hash of the previous block.',
    },
    {
      term: 'Genesis Block',
      definition:
        'The first block in the Bitcoin blockchain (Block 0), mined by Satoshi Nakamoto on January 3, 2009.',
    },
    {
      term: 'UTXO',
      definition:
        'Unspent Transaction Output - an output from a previous transaction available to be spent in a new transaction.',
    },
    {
      term: 'Transaction',
      definition:
        'A data structure that transfers value by spending UTXOs as inputs and creating new UTXOs as outputs.',
    },
    {
      term: 'Coinbase Transaction',
      definition:
        'The first transaction in a block, created by the miner, which introduces new bitcoin into circulation.',
    },
    {
      term: 'Private Key',
      definition:
        'A 256-bit random number used to sign transactions and prove ownership of bitcoin.',
    },
    {
      term: 'Public Key',
      definition:
        'A point on the secp256k1 elliptic curve derived from the private key, used to generate Bitcoin addresses.',
    },
    {
      term: 'Elliptic Curve Cryptography',
      definition:
        'The cryptographic system Bitcoin uses based on the secp256k1 curve for transaction signatures.',
    },
    {
      term: 'ECDSA',
      definition:
        'Elliptic Curve Digital Signature Algorithm - the signature algorithm used in Bitcoin for transaction authorization.',
    },
    {
      term: 'Schnorr Signature',
      definition:
        'A digital signature scheme (BIP 340) offering advantages over ECDSA including signature aggregation and batch verification.',
    },
    {
      term: 'SHA-256',
      definition:
        'The primary hash function used in Bitcoin, producing a 256-bit output for block headers and transaction IDs.',
    },
    {
      term: 'Mnemonic Seed',
      definition:
        'A human-readable representation (typically 12-24 words) of a master seed used to generate private keys (BIP 39).',
    },
    {
      term: 'HD Wallet',
      definition:
        'Hierarchical Deterministic Wallet (BIP 32) that generates all private keys from a single master seed.',
    },
    {
      term: 'Proof of Work',
      definition:
        'The consensus mechanism requiring computational effort to find a valid block hash below the target.',
    },
    {
      term: 'Mining',
      definition:
        'The process of creating new blocks by solving proof-of-work puzzles and earning block rewards.',
    },
    {
      term: 'Mining Difficulty',
      definition:
        'A parameter adjusting the computational effort required to find a valid block, ensuring 10-minute block times.',
    },
    {
      term: 'Nonce',
      definition:
        'A 32-bit field in the block header that miners iterate through to find a hash below the difficulty target.',
    },
    {
      term: 'Hashrate',
      definition:
        'The total computational power of the Bitcoin network, measured in hashes per second.',
    },
    {
      term: 'ASIC',
      definition:
        'Application-Specific Integrated Circuit - specialized hardware designed specifically for Bitcoin mining.',
    },
    {
      term: 'Mining Pool',
      definition:
        'A cooperative group of miners combining computational power and sharing rewards proportionally.',
    },
    {
      term: 'Node',
      definition:
        'A computer running Bitcoin software that validates blocks and transactions, maintaining the blockchain.',
    },
    {
      term: 'Full Node',
      definition:
        'A node that downloads and validates the entire blockchain, enforcing all consensus rules independently.',
    },
    {
      term: 'SPV',
      definition:
        'Simplified Payment Verification - a lightweight client method that verifies transactions using Merkle proofs without the full blockchain.',
    },
    {
      term: 'P2P Network',
      definition:
        "Bitcoin's decentralized peer-to-peer network where nodes communicate directly without central coordination.",
    },
    {
      term: 'Bitcoin Script',
      definition:
        'A stack-based, non-Turing-complete programming language used to define spending conditions in transaction outputs.',
    },
    {
      term: 'ScriptPubKey',
      definition:
        'The locking script in a transaction output that defines the conditions required to spend the funds.',
    },
    {
      term: 'P2PKH',
      definition:
        'Pay-to-Public-Key-Hash - the most common legacy transaction type sending bitcoin to a public key hash.',
    },
    {
      term: 'P2SH',
      definition:
        'Pay-to-Script-Hash - a transaction type (BIP 16) that sends bitcoin to a script hash, revealed only when spending.',
    },
    {
      term: 'Multisig',
      definition:
        'A script requiring multiple signatures to authorize spending, commonly used for enhanced security.',
    },
    {
      term: 'Timelock',
      definition:
        'A script condition restricting spending until a specified block height or time has been reached.',
    },
    {
      term: 'SegWit',
      definition:
        'Segregated Witness (BIP 141) - a protocol upgrade separating witness data from transaction structure, fixing malleability.',
    },
    {
      term: 'Bech32',
      definition:
        'A human-readable address format (BIP 173) for native SegWit addresses, designed for error detection.',
    },
    {
      term: 'Native SegWit',
      definition:
        'Transactions using SegWit from creation (P2WPKH/P2WSH), providing maximum fee savings.',
    },
    {
      term: 'Taproot',
      definition:
        'A major upgrade (BIP 341) combining Schnorr signatures and MAST to improve privacy and efficiency.',
    },
    {
      term: 'MAST',
      definition:
        'Merkelized Alternative Script Tree - a structure enabling complex scripts to reveal only the executed branch.',
    },
    {
      term: 'Lightning Network',
      definition:
        'A Layer 2 payment protocol enabling instant, low-fee Bitcoin transactions through payment channels.',
    },
    {
      term: 'Payment Channel',
      definition:
        'A two-party off-chain channel allowing multiple transactions without on-chain settlement for each.',
    },
    {
      term: 'HTLC',
      definition:
        'Hashed Timelock Contract - a conditional payment in Lightning requiring revealing a preimage or waiting for timeout.',
    },
    {
      term: 'Layer 2',
      definition:
        "Protocols built on top of Bitcoin enabling faster, cheaper transactions while leveraging Bitcoin's security.",
    },
    {
      term: 'BIP',
      definition:
        'Bitcoin Improvement Proposal - a design document proposing changes to the Bitcoin protocol or standards.',
    },
    {
      term: 'Soft Fork',
      definition:
        'A backward-compatible protocol upgrade where old nodes accept new blocks, though they may not understand all transaction types.',
    },
    {
      term: 'Hard Fork',
      definition:
        'A protocol change making previously invalid blocks valid, requiring all nodes to upgrade to remain on the same chain.',
    },
    {
      term: 'PSBT',
      definition:
        'Partially Signed Bitcoin Transaction (BIP 174) - a format enabling multi-party transaction signing workflows.',
    },
    {
      term: 'CoinJoin',
      definition:
        'A privacy technique where multiple parties combine inputs in a single transaction to obscure input-output relationships.',
    },
    {
      term: 'RBF',
      definition:
        'Replace-by-Fee (BIP 125) - allowing an unconfirmed transaction to be replaced with a higher-fee version.',
    },
    {
      term: 'CPFP',
      definition:
        'Child Pays For Parent - a fee bumping technique where a child transaction pays a high fee to incentivize including both.',
    },
    {
      term: 'Dust Limit',
      definition:
        'The minimum output value below which spending would cost more in fees than the output is worth.',
    },
    {
      term: 'Change Output',
      definition:
        'A transaction output returning excess funds to the sender when input amounts exceed payment plus fees.',
    },
    {
      term: 'Locktime',
      definition:
        'A transaction field specifying the earliest block height or time at which a transaction can be added to the blockchain.',
    },
    {
      term: 'OP_RETURN',
      definition:
        'An opcode that marks an output as provably unspendable, commonly used to embed data in the blockchain.',
    },
    {
      term: 'Signature Aggregation',
      definition:
        'A Schnorr signature feature allowing multiple signatures to be combined into a single signature.',
    },
    {
      term: 'Miniscript',
      definition:
        'A language for expressing Bitcoin scripts in a structured way, enabling better analysis and composition.',
    },
    {
      term: 'Descriptors',
      definition:
        'A language for describing sets of scriptPubKeys, simplifying wallet backup and key management.',
    },
    {
      term: 'SIGHASH Flags',
      definition:
        'Modifiers controlling which parts of a transaction a signature commits to, enabling different signing behaviors.',
    },
  ],
}
