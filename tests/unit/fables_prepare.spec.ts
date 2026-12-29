import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import FablesPrepare from '#commands/fables_prepare'

const SOURCE_FIXTURE = `PREFACE DU LIVRE

  [Illustration: LIVRE 1.]

  [Illustration]

  I

  LA CIGALE ET LA FOURMI.[1]


  La cigale, ayant chanté
    Tout l'été,
  Se trouva fort dépourvue
  Quand la bise fut venue.

  [1] Une note de bas de page.

  (_Une autre note._)

  II

  LE LOUP ET L'AGNEAU

  Le loup dit à l'agneau :

    Tu m'as troublé la soif ?

  Je ne puis pas.

  ÉPILOGUE

  Ceci ne doit pas être inclus.

  III.

  Ceci est du corps de la fable précédente.

  [Illustration]

  FIN DU LIVRE PREMIER.

  [Illustration: LIVRE 2.]

  IV

  LE CORBEAU ET LE RENARD

  Le corbeau et le renard vivaient ensemble.

  [Illustration]

  FIN DU LIVRE DEUXIÈME.

  ÉPITAPHE

  TABLE DES FABLES

  Ceci ne doit rien produire.
`

const EXPECTED_FABLE_1 = `LA CIGALE ET LA FOURMI.

La cigale, ayant chanté
  Tout l'été,
Se trouva fort dépourvue
Quand la bise fut venue.
`

const EXPECTED_FABLE_2 = `LE LOUP ET L'AGNEAU

Le loup dit à l'agneau :

  Tu m'as troublé la soif ?

Je ne puis pas.
`

const EXPECTED_FABLE_4 = `LE CORBEAU ET LE RENARD

Le corbeau et le renard vivaient ensemble.
`

function makeTempDataDir(source: string | null): string {
  const dir = mkdtempSync(join(tmpdir(), 'fables-prepare-'))
  if (source !== null) {
    writeFileSync(join(dir, 'pg56327.txt'), source, 'utf-8')
  }
  return dir
}

function patchMakePath(dir: string) {
  const original = app.makePath.bind(app)
  app.makePath = ((...paths: string[]) =>
    paths[0] === 'data' ? join(dir, ...paths.slice(1)) : original(...paths)) as typeof app.makePath
  return () => {
    app.makePath = original
  }
}

function runCommand() {
  const ui = {
    logger: {
      info() {},
      success() {},
      error() {},
    },
  }
  const command = new FablesPrepare(app, null as never, null as never, ui as never, null as never)
  return command.run()
}

test.group('fables:prepare', (group) => {
  let tempDir: string
  let restore: () => void

  group.each.setup(() => {
    tempDir = makeTempDataDir(SOURCE_FIXTURE)
    restore = patchMakePath(tempDir)
    return () => {
      restore()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  test('extracts one file per fable with slugified names', async ({ assert }) => {
    await runCommand()

    const outputDir = join(tempDir, 'fables')
    const files = readdirSync(outputDir).sort()

    assert.deepEqual(files, [
      'livre-01-fable-01-la-cigale-et-la-fourmi.txt',
      'livre-01-fable-02-le-loup-et-l-agneau.txt',
      'livre-02-fable-04-le-corbeau-et-le-renard.txt',
    ])
  })

  test('writes title, cleaned body and strips footnotes', async ({ assert }) => {
    await runCommand()

    const outputDir = join(tempDir, 'fables')

    assert.equal(
      readFileSync(join(outputDir, 'livre-01-fable-01-la-cigale-et-la-fourmi.txt'), 'utf-8'),
      EXPECTED_FABLE_1
    )
    assert.equal(
      readFileSync(join(outputDir, 'livre-01-fable-02-le-loup-et-l-agneau.txt'), 'utf-8'),
      EXPECTED_FABLE_2
    )
    assert.equal(
      readFileSync(join(outputDir, 'livre-02-fable-04-le-corbeau-et-le-renard.txt'), 'utf-8'),
      EXPECTED_FABLE_4
    )
  })

  test('clears the output directory before extracting', async ({ assert }) => {
    const outputDir = join(tempDir, 'fables')

    // create stale output via a first successful run
    writeFileSync(join(tempDir, 'pg56327.txt'), SOURCE_FIXTURE, 'utf-8')
    await runCommand()
    assert.isTrue(existsSync(join(outputDir, 'livre-01-fable-01-la-cigale-et-la-fourmi.txt')))

    writeFileSync(join(tempDir, 'pg56327.txt'), 'no fables here', 'utf-8')
    await runCommand()

    assert.deepEqual(readdirSync(outputDir), [])
  })

  test('logs an error and writes nothing when the source file is missing', async ({ assert }) => {
    rmSync(join(tempDir, 'pg56327.txt'))

    await runCommand()

    assert.deepEqual(readdirSync(join(tempDir, 'fables')), [])
  })

  test('parses subtractive and multi-character roman numerals', async ({ assert }) => {
    writeFileSync(
      join(tempDir, 'pg56327.txt'),
      `[Illustration: LIVRE 1.]

IV.

LA QUATRIÈME FABLE

Corps de la fable quatre.

XXI

UNE FABLE NUMÉROTÉE VINGT ET UN

Corps vingt et un.
`,
      'utf-8'
    )

    await runCommand()

    const outputDir = join(tempDir, 'fables')
    const files = readdirSync(outputDir).sort()

    assert.deepEqual(files, [
      'livre-01-fable-04-la-quatrieme-fable.txt',
      'livre-01-fable-21-une-fable-numerotee-vingt-et-un.txt',
    ])
  })

  test('deduplicates identical filenames with a numeric suffix', async ({ assert }) => {
    writeFileSync(
      join(tempDir, 'pg56327.txt'),
      `[Illustration: LIVRE 1.]

I

MEME TITRE

Premier corps.

I

MEME TITRE

Second corps.
`,
      'utf-8'
    )

    await runCommand()

    const outputDir = join(tempDir, 'fables')
    const files = readdirSync(outputDir).sort()

    assert.deepEqual(files, [
      'livre-01-fable-01-meme-titre-2.txt',
      'livre-01-fable-01-meme-titre.txt',
    ])

    assert.include(
      readFileSync(join(outputDir, 'livre-01-fable-01-meme-titre.txt'), 'utf-8'),
      'Premier corps.'
    )
    assert.include(
      readFileSync(join(outputDir, 'livre-01-fable-01-meme-titre-2.txt'), 'utf-8'),
      'Second corps.'
    )
  })

  test('strips inline footnote references from the body', async ({ assert }) => {
    writeFileSync(
      join(tempDir, 'pg56327.txt'),
      `[Illustration: LIVRE 1.]

I

FABLE AVEC NOTES

Du texte[1] ici[23] et là.

[1] note un
[23] note vingt-trois
qui passe sur 2 lignes

Corps après la note.
`,
      'utf-8'
    )

    await runCommand()

    const content = readFileSync(
      join(tempDir, 'fables', 'livre-01-fable-01-fable-avec-notes.txt'),
      'utf-8'
    )

    assert.include(content, 'Du texte ici et là.')
    assert.notInclude(content, '[1]')
    assert.notInclude(content, '[23]')
    assert.notInclude(content, 'qui passe sur 2 lignes')
    assert.include(content, 'Corps après la note.')
  })

  test('stops a fable body at the end of the book marker', async ({ assert }) => {
    writeFileSync(
      join(tempDir, 'pg56327.txt'),
      `[Illustration: LIVRE 1.]

I

DERNIERE FABLE DU LIVRE

Corps de la fable.

FIN DU LIVRE PREMIER.

 ceci ne doit pas apparaître
`,
      'utf-8'
    )

    await runCommand()

    const content = readFileSync(
      join(tempDir, 'fables', 'livre-01-fable-01-derniere-fable-du-livre.txt'),
      'utf-8'
    )

    assert.include(content, 'Corps de la fable.')
    assert.notInclude(content, 'ceci ne doit pas apparaître')
  })

  test('stops a fable body at the end of the gutenberg marker', async ({ assert }) => {
    writeFileSync(
      join(tempDir, 'pg56327.txt'),
      `[Illustration: LIVRE 1.]

I

FABLE FINALE

Corps de la fable.

*** END OF THE PROJECT GUTENBERG ***

Traduction : Ceci ne doit pas apparaître.
`,
      'utf-8'
    )

    await runCommand()

    const content = readFileSync(
      join(tempDir, 'fables', 'livre-01-fable-01-fable-finale.txt'),
      'utf-8'
    )

    assert.include(content, 'Corps de la fable.')
    assert.notInclude(content, 'Traduction')
  })

  test('writes an empty fables.txt when the source contains no fables', async ({ assert }) => {
    writeFileSync(join(tempDir, 'pg56327.txt'), 'just some plain text\nwith no fables\n', 'utf-8')

    await runCommand()

    assert.deepEqual(readdirSync(join(tempDir, 'fables')), [])
    assert.equal(readFileSync(join(tempDir, 'fables.txt'), 'utf-8'), '')
  })

  test('handles CRLF line endings', async ({ assert }) => {
    writeFileSync(
      join(tempDir, 'pg56327.txt'),
      '[Illustration: LIVRE 1.]\r\n\r\nI\r\n\r\nFABLE CRLF\r\n\r\nCorps de la fable.\r\n',
      'utf-8'
    )

    await runCommand()

    const content = readFileSync(
      join(tempDir, 'fables', 'livre-01-fable-01-fable-crlf.txt'),
      'utf-8'
    )

    assert.equal(content, 'FABLE CRLF\n\nCorps de la fable.\n')
  })

  test('trims leading and trailing blank lines from the body', async ({ assert }) => {
    writeFileSync(
      join(tempDir, 'pg56327.txt'),
      `[Illustration: LIVRE 1.]

I

FABLE AVEC BLANC INITIAL

___

Corps de la fable.


`,
      'utf-8'
    )

    await runCommand()

    const content = readFileSync(
      join(tempDir, 'fables', 'livre-01-fable-01-fable-avec-blanc-initial.txt'),
      'utf-8'
    )

    assert.equal(content, 'FABLE AVEC BLANC INITIAL\n\nCorps de la fable.\n')
  })

  test('writes the assembled fables.txt with titles, bodies and separators', async ({ assert }) => {
    await runCommand()

    const fullText = readFileSync(join(tempDir, 'fables.txt'), 'utf-8')

    assert.include(fullText, 'LA CIGALE ET LA FOURMI.\n\nLa cigale, ayant chanté')
    assert.include(fullText, 'Je ne puis pas.\n§\n')
    assert.include(fullText, 'LE CORBEAU ET LE RENARD\n\nLe corbeau et le renard')
    assert.notInclude(fullText, 'ÉPILOGUE')
    assert.notInclude(fullText, 'PREFACE')
    assert.notInclude(fullText, 'TABLE DES FABLES')
  })
})
