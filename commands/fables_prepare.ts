import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROMAN_NUMERAL = /^[IVXLCDM]+\.?$/
const BOOK_START = /\[Illustration:?\s*LIVRE\s+(\d+)\.?/i
const BOOK_END = /^FIN DU LIVRE/
const BACK_MATTER = /^(ÉPITAPHE|TABLE DES FABLES|\*\*\* END OF THE PROJECT GUTENBERG)/
const SKIP_LINE = /^\s*\[Illustration/
const FOOTNOTE_LINE = /^\s*(\[\d+\]|\(_.*_\))/
const FOOTNOTE_REF = /\[\d+\]/g
const TITLE_END = ''
const FABLE_END = '§'

const ROMAN_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
}

function romanToInt(roman: string): number {
  const clean = roman.replace(/\./g, '').toUpperCase()
  let total = 0
  for (let i = 0; i < clean.length; i++) {
    const current = ROMAN_VALUES[clean[i]]
    const next = ROMAN_VALUES[clean[i + 1]] ?? 0
    total += current < next ? -current : current
  }
  return total
}

function isAllCaps(line: string): boolean {
  return /\p{L}/u.test(line) && !/\p{Ll}/u.test(line)
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

interface Fable {
  book: number
  number: number
  titleLines: string[]
  bodyStart: number
  start: number
}

export default class FablesPrepare extends BaseCommand {
  static commandName = 'fables:prepare'
  static description = 'Extract La Fontaine fables from data/pg56327.txt into one file per fable'

  static options: CommandOptions = {}

  async run() {
    const sourcePath = this.app.makePath('data', 'pg56327.txt')
    const outputDir = this.app.makePath('data', 'fables')
    rmSync(outputDir, { recursive: true, force: true })
    mkdirSync(outputDir, { recursive: true })
    this.logger.info(`Extracting fables from ${sourcePath} into ${outputDir}`)

    if (!existsSync(sourcePath)) {
      this.logger.error(`Source file not found: ${sourcePath}`)
      return
    }

    const lines = readFileSync(sourcePath, 'utf-8').split(/\r?\n/)

    const fables: Fable[] = []
    const bookEnds: number[] = []
    let inBook = false
    let book = 0

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim()

      const bookMatch = trimmed.match(BOOK_START)
      if (bookMatch) {
        inBook = true
        book = Number.parseInt(bookMatch[1], 10)
        continue
      }
      if (BOOK_END.test(trimmed) || BACK_MATTER.test(trimmed)) {
        inBook = false
        bookEnds.push(i)
        continue
      }
      if (!inBook || !ROMAN_NUMERAL.test(trimmed)) continue

      // Look ahead for the all-caps title block that follows the numeral.
      const titleLines: string[] = []
      let bodyStart = -1
      for (let j = i + 1; j < Math.min(i + 30, lines.length); j++) {
        const candidate = lines[j].trim()
        if (candidate === '') continue
        if (isAllCaps(candidate)) {
          titleLines.push(candidate.replace(FOOTNOTE_REF, '').trim())
          continue
        }
        bodyStart = j
        break
      }

      if (titleLines.length === 0 || bodyStart === -1) continue

      fables.push({
        book,
        number: romanToInt(trimmed),
        titleLines,
        bodyStart,
        start: i,
      })
      i = bodyStart - 1
    }

    const usedNames = new Set<string>()
    const assembled: string[] = []
    let written = 0

    for (let f = 0; f < fables.length; f++) {
      const fable = fables[f]
      const nextStart = fables[f + 1]?.start ?? Infinity
      const bookEnd = bookEnds.find((idx) => idx > fable.start) ?? Infinity
      const bodyEnd = Math.min(nextStart, bookEnd)

      const body: string[] = []
      let inFootnote = false
      for (let i = fable.bodyStart; i < bodyEnd; i++) {
        const line = lines[i]
        if (lines[i].trim() === 'ÉPILOGUE') break
        if (SKIP_LINE.test(line)) continue
        if (FOOTNOTE_LINE.test(line)) {
          inFootnote = true
          continue
        }
        if (inFootnote) {
          if (lines[i].trim() === '') inFootnote = false
          continue
        }
        const cleaned = line
          .replace(FOOTNOTE_REF, '')
          .replace(/^ {1,2}/, '')
          .replace(/_/g, '')
          .trimEnd()
        body.push(cleaned)
      }

      while (body.length && body[0] === '') body.shift()
      while (body.length && body[body.length - 1] === '') body.pop()
      const compacted = body.join('\n').replace(/\n{3,}/g, '\n\n')

      const title = fable.titleLines.join(' ')
      let filename = `livre-${String(fable.book).padStart(2, '0')}-fable-${String(fable.number).padStart(2, '0')}-${slugify(title)}.txt`
      let suffix = 2
      while (usedNames.has(filename)) {
        filename = filename.replace(/\.txt$/, `-${suffix++}.txt`)
      }
      usedNames.add(filename)

      const content = [...fable.titleLines, '', compacted, ''].join('\n')
      writeFileSync(join(outputDir, filename), content, 'utf-8')
      written++

      assembled.push(
        [
          ...fable.titleLines,
          TITLE_END,
          compacted,
          FABLE_END,
          '',
        ].join('\n')
      )
    }

    const fullText = assembled.join('\n')

    writeFileSync(this.app.makePath('data', 'fables.txt'), fullText, 'utf-8')
    this.showStats(fullText)

    this.logger.success(
      `Extracted ${written} fables into ${outputDir} and ${this.app.makePath('data', 'fables.txt')}`
    )
  }

  /**
   * Get statistics from the full text: Count the total number of different characters and list all of them.
   * @param fullText
   */
  showStats(fullText: string) {
    const chars = new Set(fullText)
    this.logger.info(`Total number of different characters: ${chars.size}`)
    this.logger.info(`List of characters: ${Array.from(chars).join('')}`)
  }
}
