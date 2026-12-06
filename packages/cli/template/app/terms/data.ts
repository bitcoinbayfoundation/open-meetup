import type { Category } from './glossary-types'
import { economics } from './glossary-economics'
import { technology } from './glossary-technology'
import { slang } from './glossary-slang'
import { participants } from './glossary-participants'
import { adversaries } from './glossary-adversaries'

export type { Term, Category } from './glossary-types'

export const glossaryData: Category[] = [economics, technology, slang, participants, adversaries]
